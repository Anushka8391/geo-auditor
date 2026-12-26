import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import http, { type IncomingMessage } from 'node:http';
import https from 'node:https';
import { isIP, type LookupFunction } from 'node:net';
import type { Readable } from 'node:stream';
import zlib from 'node:zlib';

import { isPublicAddress } from '@/lib/addressGuard';

/** An error whose message is safe to show to the person using the app. */
export class SafeFetchError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'SafeFetchError';
  }
}

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  /** The three options below exist so tests can use a local server. The app never sets them. */
  isAddressAllowed?: (address: string) => boolean;
  resolve?: (hostname: string) => Promise<LookupAddress[]>;
  allowAnyPort?: boolean;
}

export interface SafeFetchResult {
  body: string;
  finalUrl: string;
}

const DEFAULTS = { timeoutMs: 10_000, maxBytes: 5 * 1024 * 1024, maxRedirects: 5 };
const BLOCKED_MESSAGE = 'This address is not allowed. Only public websites can be audited.';
const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);

const systemResolve = (hostname: string) =>
  new Promise<LookupAddress[]>((resolve, reject) => {
    dnsLookup(hostname, { all: true }, (error, addresses) => (error ? reject(error) : resolve(addresses)));
  });

function assertAllowedUrl(url: URL, options: SafeFetchOptions) {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new SafeFetchError('Only http and https URLs are supported.');
  }
  if (url.username || url.password) {
    throw new SafeFetchError('URLs containing a username or password are not allowed.');
  }
  // url.port is empty for the default port of the scheme.
  if (url.port && !options.allowAnyPort) {
    throw new SafeFetchError('Only the standard web ports (80 and 443) are allowed.');
  }
}

/**
 * The HTTP client calls this to resolve the host, and connects only to what we return.
 * Checking here (not in a separate earlier step) means DNS cannot change between
 * the check and the connection ("DNS rebinding").
 */
function guardedLookup(options: SafeFetchOptions): LookupFunction {
  const resolve = options.resolve ?? systemResolve;
  const allowed = options.isAddressAllowed ?? isPublicAddress;

  return (hostname, lookupOptions, callback) => {
    resolve(hostname).then(
      (addresses) => {
        if (addresses.length === 0) {
          callback(new SafeFetchError('Could not resolve the host name.'), '', 4);
        } else if (!addresses.every((entry) => allowed(entry.address))) {
          callback(new SafeFetchError(BLOCKED_MESSAGE), '', 4);
        } else if (lookupOptions.all) {
          callback(null, addresses);
        } else {
          callback(null, addresses[0].address, addresses[0].family);
        }
      },
      () => callback(new SafeFetchError('Could not resolve the host name.'), '', 4)
    );
  };
}

function requestOnce(url: URL, options: SafeFetchOptions, signal: AbortSignal): Promise<IncomingMessage> {
  assertAllowedUrl(url, options);

  // Node does not call `lookup` for literal IP addresses, so check those here.
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host) && !(options.isAddressAllowed ?? isPublicAddress)(host)) {
    throw new SafeFetchError(BLOCKED_MESSAGE);
  }

  return new Promise((resolve, reject) => {
    const client = url.protocol === 'https:' ? https : http;
    const request = client.request(
      url,
      {
        method: 'GET',
        agent: false, // no connection reuse, so every request goes through the lookup
        lookup: guardedLookup(options),
        signal,
        headers: {
          'User-Agent': 'GEO-Auditor/0.1',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
        },
      },
      resolve
    );
    request.on('error', reject);
    request.end();
  });
}

function decompressed(response: IncomingMessage): Readable {
  const encoding = (response.headers['content-encoding'] ?? '').toLowerCase();
  const decoder =
    encoding === 'gzip' ? zlib.createGunzip()
    : encoding === 'deflate' ? zlib.createInflate()
    : encoding === 'br' ? zlib.createBrotliDecompress()
    : null;

  if (!decoder) return response;
  response.on('error', (error) => decoder.destroy(error));
  return response.pipe(decoder);
}

async function readBody(response: IncomingMessage, maxBytes: number): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;

  try {
    // The limit applies after decompression, so a small "zip bomb" cannot fill memory.
    for await (const chunk of decompressed(response)) {
      size += (chunk as Buffer).length;
      if (size > maxBytes) {
        throw new SafeFetchError('The response is too large to audit.');
      }
      chunks.push(chunk as Buffer);
    }
  } finally {
    response.destroy();
  }

  return Buffer.concat(chunks).toString('utf8');
}

/** Fetch a user-supplied URL. Every redirect hop is checked like the first URL. */
export async function safeFetch(input: string, options: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const { timeoutMs, maxBytes, maxRedirects } = { ...DEFAULTS, ...options };
  const signal = AbortSignal.timeout(timeoutMs); // one deadline for all hops and the body

  try {
    let url = new URL(input);

    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      const response = await requestOnce(url, options, signal);
      const status = response.statusCode ?? 0;
      const location = response.headers.location;

      if (REDIRECT_CODES.has(status) && location) {
        response.destroy();
        url = new URL(location, url);
        continue;
      }

      if (status < 200 || status >= 300) {
        response.destroy();
        throw new SafeFetchError(`Request failed with HTTP ${status}.`, status);
      }

      return { body: await readBody(response, maxBytes), finalUrl: url.toString() };
    }

    throw new SafeFetchError('Too many redirects.');
  } catch (error) {
    if (signal.aborted) throw new SafeFetchError('Request timed out.');
    if (error instanceof SafeFetchError) throw error;
    // Do not pass low-level network errors to the client: they can reveal server details.
    throw new SafeFetchError('Could not connect to the website.');
  }
}
