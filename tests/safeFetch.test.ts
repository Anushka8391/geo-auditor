import http from 'node:http';
import type { AddressInfo } from 'node:net';
import zlib from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { isPublicAddress } from '@/lib/addressGuard';
import { safeFetch, type SafeFetchOptions } from '@/lib/safeFetch';

let server: http.Server;
let port: number;

beforeAll(async () => {
  server = http.createServer((request, response) => {
    switch (request.url) {
      case '/ok':
        response.end('<title>hello</title>');
        break;
      case '/to-metadata':
        response.writeHead(302, { location: 'http://169.254.169.254/latest/meta-data/' }).end();
        break;
      case '/to-internal-name':
        response.writeHead(302, { location: `http://internal.test:${port}/ok` }).end();
        break;
      case '/to-file':
        response.writeHead(302, { location: 'file:///etc/passwd' }).end();
        break;
      case '/loop':
        response.writeHead(302, { location: '/loop' }).end();
        break;
      case '/big':
        response.end('x'.repeat(5000));
        break;
      case '/bomb':
        response.writeHead(200, { 'content-encoding': 'gzip' }).end(zlib.gzipSync('x'.repeat(100_000)));
        break;
      case '/gzip':
        response.writeHead(200, { 'content-encoding': 'gzip' }).end(zlib.gzipSync('zipped'));
        break;
      case '/slow-body':
        response.writeHead(200);
        response.write('start');
        break;
      case '/slow':
        break; // never answers
      default:
        response.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

// "public.test" plays a public host that happens to run on this machine.
// Only that exact loopback address is allowed; every other rule stays real.
const local: SafeFetchOptions = {
  allowAnyPort: true,
  resolve: async (host) => [{ address: host === 'internal.test' ? '10.0.0.5' : '127.0.0.1', family: 4 }],
  isAddressAllowed: (address) => address === '127.0.0.1' || isPublicAddress(address),
};
const get = (path: string, extra: SafeFetchOptions = {}) =>
  safeFetch(`http://public.test:${port}${path}`, { ...local, ...extra });

describe('isPublicAddress', () => {
  it.each([
    '127.0.0.1', '10.1.2.3', '172.31.0.1', '192.168.1.1', '169.254.169.254', '100.100.100.200',
    '0.0.0.0', '224.0.0.1', '255.255.255.255', '::', '::1', 'fe80::1', 'fd00::1', 'ff02::1',
    '::ffff:127.0.0.1', '::ffff:7f00:1', '64:ff9b::a00:1', '2002:7f00:1::', '2001:db8::1', 'not-an-ip',
  ])('blocks %s', (address) => expect(isPublicAddress(address)).toBe(false));

  it.each(['93.184.216.34', '8.8.8.8', '172.32.0.1', '2606:4700:4700::1111'])('allows %s', (address) =>
    expect(isPublicAddress(address)).toBe(true)
  );
});

describe('safeFetch with production rules', () => {
  it.each([
    'http://127.0.0.1/',
    'http://2130706433/', // 127.0.0.1 written as one number
    'http://0x7f.1/',
    'http://[::1]/',
    'http://[::ffff:169.254.169.254]/',
    'http://localhost/', // resolved by the real DNS lookup
  ])('blocks %s', async (url) => {
    await expect(safeFetch(url)).rejects.toThrow('not allowed');
  });

  it('blocks a public-looking name that resolves to a private address', async () => {
    const resolve = async () => [{ address: '192.168.0.10', family: 4 }];
    await expect(safeFetch('http://evil.test/', { resolve })).rejects.toThrow('not allowed');
  });

  it('blocks when any one of several resolved addresses is private', async () => {
    const resolve = async () => [
      { address: '93.184.216.34', family: 4 },
      { address: '127.0.0.1', family: 4 },
    ];
    await expect(safeFetch('http://mixed.test/', { resolve })).rejects.toThrow('not allowed');
  });

  it.each(['ftp://example.com/', 'http://user:pass@example.com/', 'http://example.com:22/'])(
    'rejects %s',
    async (url) => {
      await expect(safeFetch(url)).rejects.toThrow(/supported|allowed/);
    }
  );
});

describe('safeFetch against a local test server', () => {
  it('returns the body and final URL', async () => {
    await expect(get('/ok')).resolves.toEqual({
      body: '<title>hello</title>',
      finalUrl: `http://public.test:${port}/ok`,
    });
  });

  it('decompresses gzip', async () => {
    expect((await get('/gzip')).body).toBe('zipped');
  });

  it.each(['/to-metadata', '/to-internal-name'])('blocks the redirect from %s', async (path) => {
    await expect(get(path)).rejects.toThrow('not allowed');
  });

  it('blocks a redirect to another protocol', async () => {
    await expect(get('/to-file')).rejects.toThrow('http and https');
  });

  it('stops redirect loops', async () => {
    await expect(get('/loop')).rejects.toThrow('Too many redirects');
  });

  it.each(['/big', '/bomb'])('enforces the size limit on %s', async (path) => {
    await expect(get(path, { maxBytes: 1000 })).rejects.toThrow('too large');
  });

  it.each(['/slow', '/slow-body'])('times out on %s', async (path) => {
    await expect(get(path, { timeoutMs: 300 })).rejects.toThrow('timed out');
  });

  it('reports the HTTP status', async () => {
    await expect(get('/missing')).rejects.toMatchObject({ status: 404 });
  });
});
