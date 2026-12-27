import http from 'http';
import net, { type AddressInfo } from 'net';
import { Response } from 'undici';
import { createGuardedProxy } from '../security/guardedProxy';
import { assertPublicUrl, BlockedUrlError, createSafeFetch, isPublicAddress, type Resolver } from '../security/urlGuard';

const PUBLIC = [{ address: '93.184.215.14', family: 4 }];
const LOOPBACK = [{ address: '127.0.0.1', family: 4 }];
const publicResolver: Resolver = async () => PUBLIC;

const listen = async (server: http.Server): Promise<number> => {
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  return (server.address() as AddressInfo).port;
};

describe('isPublicAddress', () => {
  it.each([
    '0.0.0.0', '10.1.2.3', '100.64.0.1', '127.0.0.1', '169.254.169.254', '172.16.0.1', '172.31.255.255',
    '192.168.1.1', '198.18.0.1', '224.0.0.1', '255.255.255.255', '::', '::1', '::ffff:127.0.0.1',
    '::ffff:8.8.8.8', '64:ff9b::7f00:1', 'fc00::1', 'fd00:ec2::254', 'fe80::1', 'ff02::1', '2001::1',
    '2001:db8::1', '2002:7f00:1::', 'not-an-ip',
  ])('refuses %s', address => expect(isPublicAddress(address)).toBe(false));

  it.each(['8.8.8.8', '172.32.0.1', '100.128.0.1', '2606:4700:4700::1111'])('allows %s', address =>
    expect(isPublicAddress(address)).toBe(true)
  );
});

describe('assertPublicUrl', () => {
  it.each([
    'http://127.0.0.1/', 'http://2130706433/', 'http://0x7f.1/', 'http://0177.0.0.1/', 'http://127.1/',
    'http://[::1]/', 'http://[::ffff:169.254.169.254]/', 'http://169.254.169.254/latest/meta-data/',
    'http://localhost/', 'https://shop.example:5432/', 'https://user:pw@shop.example/',
    'file:///etc/passwd', 'ftp://shop.example/', 'nonsense',
  ])('refuses %s', async url => {
    // localhost uses the real resolver; everything else must be refused whatever DNS says
    const resolver = url.includes('localhost') ? undefined : publicResolver;
    await expect(assertPublicUrl(url, resolver)).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it('refuses a name when any of its addresses is internal', async () => {
    await expect(
      assertPublicUrl('https://shop.example/', async () => [...PUBLIC, { address: '10.0.0.5', family: 4 }])
    ).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it('allows a public shop page', async () => {
    const { url } = await assertPublicUrl('https://shop.example/item?id=1', publicResolver);
    expect(url.href).toBe('https://shop.example/item?id=1');
  });
});

describe('safeFetch', () => {
  const redirectTo = (location: string) => new Response(null, { status: 302, headers: { location } });

  it.each(['http://169.254.169.254/', '//127.0.0.1/admin', 'http://[::1]/', 'file:///etc/passwd'])(
    'refuses a redirect to %s',
    async location => {
      const fetchImpl = jest.fn(async () => redirectTo(location));
      const safeFetch = createSafeFetch({ resolver: publicResolver, fetchImpl });
      await expect(safeFetch('https://shop.example/')).rejects.toBeInstanceOf(BlockedUrlError);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  );

  it('checks every hop, not only the first redirect', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce(redirectTo('/step-two'))
      .mockResolvedValueOnce(redirectTo('http://10.0.0.1/'));
    const safeFetch = createSafeFetch({ resolver: publicResolver, fetchImpl });
    await expect(safeFetch('https://shop.example/')).rejects.toBeInstanceOf(BlockedUrlError);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('follows public redirects', async () => {
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce(redirectTo('/item'))
      .mockResolvedValueOnce(new Response('a coat'));
    const safeFetch = createSafeFetch({ resolver: publicResolver, fetchImpl });
    expect(await (await safeFetch('https://shop.example/')).text()).toBe('a coat');
  });

  it('gives up on endless redirects', async () => {
    const safeFetch = createSafeFetch({ resolver: publicResolver, fetchImpl: async () => redirectTo('/again') });
    await expect(safeFetch('https://shop.example/')).rejects.toThrow('too many times');
  });

  it('refuses to connect when DNS changes to an internal address after the check', async () => {
    const resolver = jest.fn().mockResolvedValueOnce(PUBLIC).mockResolvedValue(LOOPBACK);
    await expect(createSafeFetch({ resolver })('http://shop.example/')).rejects.toBeInstanceOf(BlockedUrlError);
    expect(resolver).toHaveBeenCalledTimes(2);
  });
});

describe('guarded browser proxy', () => {
  const hits = jest.fn();
  const internal = http.createServer((_req, res) => {
    hits();
    res.end('internal secret');
  });
  const proxy = createGuardedProxy();
  let internalPort: number;
  let proxyPort: number;

  beforeAll(async () => {
    internalPort = await listen(internal);
    proxyPort = await listen(proxy);
  });
  afterAll(() => {
    internal.close();
    proxy.close();
  });

  it('refuses plain requests to internal hosts', async () => {
    const status = await new Promise(resolve => {
      http.get({ host: '127.0.0.1', port: proxyPort, path: `http://127.0.0.1:${internalPort}/` }, res => {
        res.resume();
        resolve(res.statusCode);
      });
    });
    expect(status).toBe(403);
    expect(hits).not.toHaveBeenCalled();
  });

  it.each(['127.0.0.1:443', 'localhost:443', '169.254.169.254:80', '[::1]:443', '8.8.8.8:22'])(
    'refuses a tunnel to %s',
    async target => {
      const reply = await new Promise<string>(resolve => {
        const socket = net.connect(proxyPort, '127.0.0.1', () => socket.write(`CONNECT ${target} HTTP/1.1\r\n\r\n`));
        socket.once('data', data => resolve(data.toString()));
      });
      expect(reply).toMatch(/^HTTP\/1\.1 403/);
    }
  );
});
