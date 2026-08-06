import type { AuditCheckContext } from '@/types/report';

import {
  buildCheckResult,
  createEvidence,
  createRecommendation,
  fetchTextResource,
  getOrigin,
  resolvePathFromBase,
} from '@/lib/auditHelpers';

const MAX_SCORE = 10;

export async function robotsCheck({ url }: AuditCheckContext) {
  const robotsUrl = resolvePathFromBase(getOrigin(url), '/robots.txt');

  try {
    const robotsTxt = await fetchTextResource(robotsUrl);
    const hasUserAgent = /user-agent\s*:/i.test(robotsTxt);
    const hasSitemap = /sitemap\s*:/i.test(robotsTxt);

    let score = 0;

    if (hasUserAgent) {
      score += 5;
    }

    if (hasSitemap) {
      score += 5;
    }

    const evidence = [
      createEvidence('robots.txt URL', robotsUrl),
      createEvidence('User-agent directive', hasUserAgent ? 'Found' : 'Missing'),
      createEvidence('Sitemap directive', hasSitemap ? 'Found' : 'Missing'),
    ];

    return buildCheckResult({
      name: 'robots.txt',
      description: 'Checks whether the site exposes a usable robots.txt file.',
      score,
      maxScore: MAX_SCORE,
      evidence,
      businessImpact:
        'AI search crawlers use robots.txt to decide whether they can access your content, so a clear file improves the odds that ChatGPT, Gemini, Claude, and Perplexity can retrieve the page and use it in answers.',
      recommendation: createRecommendation(
        'Improve robots.txt',
        hasUserAgent && hasSitemap
          ? 'Keep the crawl rules current and keep the sitemap reference visible so AI crawlers can find your most important content quickly.'
          : 'Publish a clear crawl policy that allows important content and points AI systems to your sitemap.',
        'medium',
        'Low',
        'User-agent: *\nAllow: /\nSitemap: https://example.com/sitemap.xml\n'
          + '# Keep this file accessible at the site root so AI crawlers can reach it.'
      ),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'robots.txt could not be fetched.';

    return buildCheckResult({
      name: 'robots.txt',
      description: 'Checks whether the site exposes a usable robots.txt file.',
      score: 0,
      maxScore: MAX_SCORE,
      evidence: [createEvidence('robots.txt URL', robotsUrl), createEvidence('Fetch result', message)],
      businessImpact:
        'If AI crawlers cannot read your robots.txt file, they may skip important pages or miss the sitemap, which weakens the chance of your content being included in AI-generated answers.',
      recommendation: createRecommendation(
        'Create a robots.txt file',
        'Publish a robots.txt file that clearly allows important pages and points AI systems to the sitemap so discovery happens consistently.',
        'high',
        'Low',
        'User-agent: *\nAllow: /\nSitemap: https://example.com/sitemap.xml\n'
          + '# Keep this file at the root of your domain for reliable AI discovery.'
      ),
    });
  }
}