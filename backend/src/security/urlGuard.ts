/**
 * Keeps server-side requests for user-supplied URLs away from internal networks.
 *
 * Every hop is checked, and the socket connects only to an address that passed the check, so neither
 * a redirect nor a DNS answer that changes between check and connect can reach an internal host.
 */
import dns from 'dns';
import net from 'net';
import { Agent, fetch as undiciFetch, type RequestInit, type Response } from 'undici';

export class BlockedUrlError extends Error {
  readonly code = 'BLOCKED_URL';

  constructor(message: string) {
    super(message);
    this.name = 'BlockedUrlError';
  }
}

export interface ResolvedAddress {
  address: string;
  family: number;
}

export type Resolver = (hostname: string) => Promise<ResolvedAddress[]>;

const MAX_REDIRECTS = 5;
const ALLOWED_PORTS = new Set(['', '80', '443']);
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const blockedIPv4 = new net.BlockList();
(
  [
    ['0.0.0.0', 8], // "this" network
    ['10.0.0.0', 8], // private
    ['100.64.0.0', 10], // carrier-grade NAT
    ['127.0.0.0', 8], // loopback
    ['169.254.0.0', 16], // link-local, including cloud metadata
    ['172.16.0.0', 12], // private
    ['192.0.0.0', 24], // protocol assignments
    ['192.0.2.0', 24], // documentation
    ['192.88.99.0', 24], // 6to4 relay
    ['192.168.0.0', 16], // private
    ['198.18.0.0', 15], // benchmarking
    ['198.51.100.0', 24], // documentation
    ['203.0.113.0', 24], // documentation
    ['224.0.0.0', 4], // multicast
    ['240.0.0.0', 4], // reserved and broadcast
  ] as Array<[string, number]>
).forEach(([network, prefix]) => blockedIPv4.addSubnet(network, prefix, 'ipv4'));

// Only global unicast IPv6 is allowed. That already excludes loopback, link-local, unique-local,
// IPv4-mapped and NAT64 addresses; the ranges below are the special-use blocks inside it.
const globalIPv6 = new net.BlockList();
globalIPv6.addSubnet('2000::', 3, 'ipv6');
const blockedIPv6 = new net.BlockList();
(
  [
    ['2001::', 23], // protocol assignments, including Teredo
    ['2001:db8::', 32], // documentation
    ['2002::', 16], // 6to4, which embeds an IPv4 address
    ['3fff::', 20], // documentation
  ] as Array<[string, number]>
).forEach(([network, prefix]) => blockedIPv6.addSubnet(network, prefix, 'ipv6'));

export function isPublicAddress(address: string): boolean {
  switch (net.isIP(address)) {
    case 4:
      return !blockedIPv4.check(address, 'ipv4');
    case 6:
      return globalIPv6.check(address, 'ipv6') && !blockedIPv6.check(address, 'ipv6');
    default:
      return false;
  }
}

const systemResolver: Resolver = hostname => dns.promises.lookup(hostname, { all: true });

/** Resolves a hostname and rejects it if any of its addresses is internal. */
export async function resolvePublicAddresses(
  hostname: string,
  resolver: Resolver = systemResolver
): Promise<ResolvedAddress[]> {
  const host = hostname.replace(/^\[|\]$/g, '');
  const family = net.isIP(host);
  const addresses = family ? [{ address: host, family }] : await resolver(host);

  if (addresses.length === 0 || !addresses.every(({ address }) => isPublicAddress(address))) {
    throw new BlockedUrlError('This URL points to an address that is not allowed');
  }
  return addresses;
}

/** Validates scheme, credentials, port and destination, and returns the vetted addresses. */
export async function assertPublicUrl(
  rawUrl: string | URL,
  resolver?: Resolver
): Promise<{ url: URL; addresses: ResolvedAddress[] }> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new BlockedUrlError('This URL is not valid');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new BlockedUrlError('Only http and https URLs are allowed');
  }
  if (url.username || url.password) {
    throw new BlockedUrlError('URLs with embedded credentials are not allowed');
  }
  if (!ALLOWED_PORTS.has(url.port)) {
    throw new BlockedUrlError('This URL uses a port that is not allowed');
  }
  return { url, addresses: await resolvePublicAddresses(url.hostname, resolver) };
}

/** Connects only to vetted addresses, which closes the gap between the check and the connection. */
export function createGuardedAgent(resolver?: Resolver): Agent {
  return new Agent({
    connect: {
      lookup: (hostname, options, callback) => {
        resolvePublicAddresses(hostname, resolver).then(
          addresses => {
            if (options.all) {
              callback(null, addresses);
            } else {
              callback(null, addresses[0].address, addresses[0].family);
            }
          },
          error => callback(error, '', 0)
        );
      },
    },
  });
}

type FetchLike = (url: URL, init: RequestInit) => Promise<Response>;

export function createSafeFetch({
  resolver,
  fetchImpl = undiciFetch as FetchLike,
}: { resolver?: Resolver; fetchImpl?: FetchLike } = {}) {
  const dispatcher = createGuardedAgent(resolver);

  return async function safeFetch(rawUrl: string, init: RequestInit = {}): Promise<Response> {
    let next: string | URL = rawUrl;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const { url } = await assertPublicUrl(next, resolver);
      let response: Response;
      try {
        response = await fetchImpl(url, { ...init, redirect: 'manual', dispatcher });
      } catch (error) {
        const cause = (error as { cause?: unknown } | null)?.cause;
        throw cause instanceof BlockedUrlError ? cause : error;
      }

      const location = response.headers.get('location');
      if (!REDIRECT_STATUSES.has(response.status) || !location) {
        return response;
      }
      await response.body?.cancel();
      try {
        next = new URL(location, url);
      } catch {
        throw new BlockedUrlError('This URL redirects to an invalid address');
      }
    }

    throw new BlockedUrlError('This URL redirects too many times');
  };
}

export const safeFetch = createSafeFetch();
