import { execFileSync } from 'child_process';
import dns from 'dns';
import fs from 'fs';
import net, { type AddressInfo } from 'net';
import os from 'os';
import path from 'path';
import tls from 'tls';
import { connectToServer } from '../database/connection';

const HOST = 'aws-0-test.pooler.supabase.com';

/** Stands in for the real certificate, whose private key only Supabase has. */
const mockTrusted = { certificate: '' };
jest.mock('../database/supabaseCertificate', () => ({
  get SUPABASE_CERTIFICATE() {
    return mockTrusted.certificate;
  },
}));

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'certificate-'));

function makeCertificate(name: string, host: string) {
  const [key, cert] = [path.join(folder, `${name}.key`), path.join(folder, `${name}.crt`)];
  execFileSync('openssl', [
    'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', `/CN=${host}`,
    '-addext', `subjectAltName=DNS:${host}`, '-keyout', key, '-out', cert,
  ], { stdio: 'ignore' });
  return { key: fs.readFileSync(key, 'utf8'), cert: fs.readFileSync(cert, 'utf8') };
}

/** A server that agrees to encrypt, as PostgreSQL does, and notes the first thing it is then sent. */
async function startServer(identity: { key: string; cert: string }) {
  const signIns: string[] = [];
  const server = net.createServer(socket => {
    socket.on('error', () => undefined);
    socket.once('data', () => {
      socket.write('S');
      const secure = new tls.TLSSocket(socket, { isServer: true, ...identity });
      secure.on('error', () => undefined);
      secure.once('data', message => {
        signIns.push(message.toString());
        secure.destroy();
      });
    });
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  return { signIns, port: (server.address() as AddressInfo).port, close: () => server.close() };
}

async function signInTo(identity: { key: string; cert: string }, options = '') {
  const server = await startServer(identity);
  const database = connectToServer(`postgresql://someone:secret@${HOST}:${server.port}/postgres${options}`);
  const error = await database.query('SELECT 1').catch(reason => reason);
  await database.close();
  server.close();
  return { signIns: server.signIns, error };
}

const genuine = makeCertificate('genuine', HOST);
const impostor = makeCertificate('impostor', HOST);
const otherHost = makeCertificate('other', 'elsewhere.example');

beforeAll(() => {
  jest.spyOn(dns, 'lookup').mockImplementation(((_host: string, options: { all?: boolean }, done: Function) =>
    options.all ? done(null, [{ address: '127.0.0.1', family: 4 }]) : done(null, '127.0.0.1', 4)) as never);
});

afterAll(() => {
  jest.restoreAllMocks();
  fs.rmSync(folder, { recursive: true });
});

it('signs in to a server with a certificate from Supabase', async () => {
  mockTrusted.certificate = genuine.cert;
  const { signIns } = await signInTo(genuine);
  expect(signIns[0]).toContain('someone');
});

it.each(['', '?sslmode=no-verify', '?sslmode=disable', '?ssl=0'])(
  'sends nothing to a server that only claims to be Supabase, with %p in the address',
  async options => {
    mockTrusted.certificate = genuine.cert;
    const { signIns, error } = await signInTo(impostor, options);
    expect(error.message).toMatch(/certificate/);
    expect(signIns).toEqual([]);
  }
);

it('sends nothing when the certificate belongs to another host', async () => {
  mockTrusted.certificate = otherHost.cert;
  const { signIns, error } = await signInTo(otherHost);
  expect(error.message).toMatch(/does not match certificate/);
  expect(signIns).toEqual([]);
});
