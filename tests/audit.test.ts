import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/safeFetch', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/safeFetch')>();
  const pages: Record<string, string> = {
    'https://site.test/': `<html><head>
      <title>A reasonably descriptive page title here</title>
      <meta name="description" content="Short description">
      <meta property="og:title" content="OG title">
      <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebPage"}</script>
      </head><body><h1>Main <em>topic</em></h1><h2>Section</h2></body></html>`,
    'https://site.test/robots.txt': 'User-agent: GPTBot\nDisallow: /\nSitemap: https://site.test/sitemap.xml',
    'https://site.test/sitemap.xml': '<?xml version="1.0"?><urlset><url><loc>https://site.test/</loc></url></urlset>',
  };
  return {
    ...real,
    safeFetch: async (url: string) => {
      if (!(url in pages)) return real.safeFetch(url);
      return { body: pages[url], finalUrl: url };
    },
  };
});

import { POST } from '@/app/api/audit/route';
import { clientKey, createRateLimiter } from '@/lib/rateLimit';

const audit = (url: unknown, ip: string) =>
  POST(
    new Request('http://localhost/api/audit', {
      method: 'POST',
      headers: { 'x-real-ip': ip },
      body: JSON.stringify({ url }),
    })
  );

describe('POST /api/audit', () => {
  it('scores a page', async () => {
    const response = await audit('https://site.test/', '1.1.1.1');
    const { report } = await response.json();
    const byName = Object.fromEntries(
      report.breakdown.checks.map((check: { name: string; score: number }) => [check.name, check.score])
    );

    expect(response.status).toBe(200);
    expect(byName).toEqual({
      'Title Tag': 15,
      'Meta Description': 10,
      'Heading Structure': 15,
      'JSON-LD Schema': 11,
      'robots.txt': 9, // one of six AI agents is blocked
      'sitemap.xml': 10,
      'Open Graph Tags': 5,
    });
    const robots = report.checks.find((check: { issue: string }) => check.issue === 'robots.txt');
    expect(robots.evidence.at(-1).value).toBe('GPTBot');
  });

  it('refuses a private address', async () => {
    const response = await audit('http://169.254.169.254/', '2.2.2.2');
    expect(response.status).toBe(502);
    expect((await response.json()).error).toContain('not allowed');
  });

  it('validates input', async () => {
    expect((await audit(42, '3.3.3.3')).status).toBe(400);
    expect((await audit('ftp://x', '3.3.3.3')).status).toBe(400);
  });

  it('limits one client to 10 requests a minute', async () => {
    for (let i = 0; i < 10; i += 1) await audit('', '4.4.4.4');
    const response = await audit('', '4.4.4.4');
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBeTruthy();
  });
});

describe('rate limiter', () => {
  it('frees a slot after the window passes', () => {
    const take = createRateLimiter(1, 1000);
    expect(take('a', 0).allowed).toBe(true);
    expect(take('a', 500).allowed).toBe(false);
    expect(take('a', 1001).allowed).toBe(true);
  });

  it('reads the client address from proxy headers', () => {
    expect(clientKey(new Headers({ 'x-forwarded-for': '9.9.9.9, 10.0.0.1' }))).toBe('9.9.9.9');
    expect(clientKey(new Headers())).toBe('unknown');
  });
});
