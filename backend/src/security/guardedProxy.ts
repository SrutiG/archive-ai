/**
 * A loopback HTTP proxy for the headless browser.
 *
 * Chromium resolves names and follows redirects itself, so checking the first URL is not enough.
 * Sending all of its traffic through this proxy applies the URL guard to redirects, scripts,
 * frames and WebSockets as well.
 */
import http from 'http';
import net, { type AddressInfo } from 'net';
import { assertPublicUrl, type Resolver } from './urlGuard';

const IDLE_TIMEOUT_MS = 60_000;

export function createGuardedProxy(resolver?: Resolver): http.Server {
  const server = http.createServer(async (req, res) => {
    try {
      const { url, addresses } = await assertPublicUrl(req.url ?? '', resolver);
      const headers: http.OutgoingHttpHeaders = { ...req.headers, host: url.host };
      delete headers['proxy-connection'];
      delete headers['proxy-authorization'];

      const upstream = http.request(
        {
          host: addresses[0].address,
          port: url.port || 80,
          method: req.method,
          path: `${url.pathname}${url.search}`,
          headers,
          timeout: IDLE_TIMEOUT_MS,
        },
        upstreamRes => {
          res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers);
          upstreamRes.on('error', () => res.destroy());
          upstreamRes.pipe(res);
        }
      );
      upstream.on('timeout', () => upstream.destroy());
      upstream.on('error', () => {
        if (!res.headersSent) {
          res.writeHead(502);
        }
        res.end();
      });
      res.on('close', () => upstream.destroy());
      req.pipe(upstream);
    } catch {
      res.writeHead(403).end();
    }
  });

  server.on('connect', async (req, socket: net.Socket, head: Buffer) => {
    socket.on('error', () => socket.destroy());
    try {
      // The scheme only makes the authority parseable. The tunnel carries whatever the browser sends.
      const { url, addresses } = await assertPublicUrl(`https://${req.url}`, resolver);
      const upstream = net.connect(Number(url.port || 443), addresses[0].address, () => {
        socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        upstream.write(head);
        upstream.pipe(socket).pipe(upstream);
      });
      upstream.setTimeout(IDLE_TIMEOUT_MS, () => upstream.destroy());
      upstream.on('error', () => socket.destroy());
      upstream.on('close', () => socket.destroy());
      socket.on('close', () => upstream.destroy());
    } catch {
      socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    }
  });

  return server;
}

let sharedProxyUrl: Promise<string> | null = null;

function getGuardedProxyUrl(): Promise<string> {
  sharedProxyUrl ??= new Promise((resolve, reject) => {
    const server = createGuardedProxy();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.unref();
      resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    });
  });
  return sharedProxyUrl;
}

/** Chromium flags that send all traffic, loopback included, through the guarded proxy. */
export function guardedBrowserArgs(proxyUrl: string): string[] {
  return [
    `--proxy-server=${proxyUrl}`,
    '--proxy-bypass-list=<-loopback>',
    '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
  ];
}

export async function getGuardedBrowserArgs(): Promise<string[]> {
  return guardedBrowserArgs(await getGuardedProxyUrl());
}
