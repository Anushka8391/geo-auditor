import type { AuditCheckContext } from '@/types/report';

import {
  buildCheckResult,
  createEvidence,
  createRecommendation,
  getOrigin,
  resolvePathFromBase,
} from '@/lib/auditHelpers';
import { parseHtml } from '@/lib/html';
import { safeFetch } from '@/lib/safeFetch';

const MAX_SCORE = 10;

export async function sitemapCheck({ url }: AuditCheckContext) {
  const sitemapUrl = resolvePathFromBase(getOrigin(url), '/sitemap.xml');

  try {
    const { body } = await safeFetch(sitemapUrl);
    const sitemap = parseHtml(body, { xml: true });
    const roots = sitemap.elements('urlset', 'sitemapindex');
    const sitemapEntries = sitemap
      .elements('url', 'sitemap')
      .filter((entry) => entry.parent && roots.includes(entry.parent as (typeof roots)[number]));
    const locCount = sitemap.elements('loc').length;
    const isValidSitemapDocument = roots.length > 0;

    let score = 0;

    if (isValidSitemapDocument) {
      score += 4;
    }

    if (locCount > 0) {
      score += 4;
    }

    if (sitemapEntries.length > 0) {
      score += 2;
    }

    return buildCheckResult({
      name: 'sitemap.xml',
      description: 'Checks whether the site exposes a valid XML sitemap.',
      score,
      maxScore: MAX_SCORE,
      evidence: [
        createEvidence('sitemap.xml URL', sitemapUrl),
        createEvidence('Document type', isValidSitemapDocument ? 'Valid sitemap structure detected' : 'Unexpected XML structure'),
        createEvidence('Location count', `${locCount}`),
      ],
      businessImpact:
        'AI search engines use sitemaps to discover your most valuable URLs quickly, which increases the chance that fresh and authoritative pages are pulled into generated answers.',
      recommendation: createRecommendation(
        'Improve sitemap coverage',
        isValidSitemapDocument
          ? 'Keep the sitemap current and make sure it only lists the pages you want AI systems to trust and cite.'
          : 'Publish a clean XML sitemap that lists your most important canonical pages so AI systems can discover them faster.',
        'medium',
        'Low',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://example.com/</loc>\n    <lastmod>2026-08-06</lastmod>\n  </url>\n  <url>\n    <loc>https://example.com/services</loc>\n    <lastmod>2026-08-06</lastmod>\n  </url>\n</urlset>'
      ),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'sitemap.xml could not be fetched.';

    return buildCheckResult({
      name: 'sitemap.xml',
      description: 'Checks whether the site exposes a valid XML sitemap.',
      score: 0,
      maxScore: MAX_SCORE,
      evidence: [createEvidence('sitemap.xml URL', sitemapUrl), createEvidence('Fetch result', message)],
      businessImpact:
        'Without a sitemap, AI crawlers can take longer to find your best pages, which reduces how often your brand is surfaced in answer engines and research tools.',
      recommendation: createRecommendation(
        'Create a sitemap.xml file',
        'Generate and publish a sitemap that lists your most important pages so AI systems can find and index them with less friction.',
        'high',
        'Low',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://example.com/</loc>\n    <lastmod>2026-08-06</lastmod>\n  </url>\n  <url>\n    <loc>https://example.com/services</loc>\n    <lastmod>2026-08-06</lastmod>\n  </url>\n</urlset>'
      ),
    });
  }
}