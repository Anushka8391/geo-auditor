import type { AuditCheckContext } from '@/types/report';

import {
  buildCheckResult,
  createEvidence,
  createRecommendation,
  getOrigin,
  resolvePathFromBase,
} from '@/lib/auditHelpers';
import { AI_AGENTS, isAllowed, parseRobots } from '@/lib/robots';
import { safeFetch, SafeFetchError } from '@/lib/safeFetch';

const MAX_SCORE = 10;

const NAME = 'robots.txt';
const DESCRIPTION = 'Checks whether robots.txt lets AI crawlers read this page.';
const EXAMPLE =
  'User-agent: *\nAllow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nSitemap: https://example.com/sitemap.xml\n';

export async function robotsCheck({ url }: AuditCheckContext) {
  const robotsUrl = resolvePathFromBase(getOrigin(url), '/robots.txt');
  const businessImpact =
    'AI crawlers that follow robots.txt will not read a page it disallows, so a blocked page is unlikely to be quoted or cited by those products.';

  let robotsTxt: string;
  try {
    robotsTxt = (await safeFetch(robotsUrl)).body;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'robots.txt could not be fetched.';
    const status = error instanceof SafeFetchError ? error.status : undefined;
    // RFC 9309: a 4xx answer means there are no rules, so crawlers may fetch anything.
    const missing = status !== undefined && status >= 400 && status < 500 && status !== 429;

    return buildCheckResult({
      name: NAME,
      description: DESCRIPTION,
      score: missing ? 5 : 0,
      maxScore: MAX_SCORE,
      evidence: [
        createEvidence('robots.txt URL', robotsUrl),
        createEvidence('Fetch result', message),
        createEvidence('AI crawler access', missing ? 'No rules published, so nothing is blocked' : 'Unknown'),
      ],
      businessImpact,
      recommendation: createRecommendation(
        'Publish a robots.txt file',
        'Publish a robots.txt file that states your crawl policy and points to the sitemap.',
        'medium',
        'Low',
        EXAMPLE
      ),
    });
  }

  const groups = parseRobots(robotsTxt);
  const { pathname, search } = new URL(url);
  const path = `${pathname}${search}`.slice(0, 2048);
  const blocked = AI_AGENTS.filter((agent) => !isAllowed(groups, agent, path));
  const hasUserAgent = groups.length > 0;
  const hasSitemap = /^\s*sitemap\s*:/im.test(robotsTxt);

  // 3 points for a usable policy, 2 for a sitemap line, 5 shared across the AI agents.
  const score =
    (hasUserAgent ? 3 : 0) +
    (hasSitemap ? 2 : 0) +
    Math.floor((5 * (AI_AGENTS.length - blocked.length)) / AI_AGENTS.length);

  return buildCheckResult({
    name: NAME,
    description: DESCRIPTION,
    score,
    maxScore: MAX_SCORE,
    evidence: [
      createEvidence('robots.txt URL', robotsUrl),
      createEvidence('User-agent directive', hasUserAgent ? 'Found' : 'Missing'),
      createEvidence('Sitemap directive', hasSitemap ? 'Found' : 'Missing'),
      createEvidence(
        'AI crawlers blocked for this page',
        blocked.length > 0 ? blocked.join(', ') : 'None',
        `Checked: ${AI_AGENTS.join(', ')}.`
      ),
    ],
    businessImpact,
    priority: blocked.length > 0 ? 'high' : undefined,
    recommendation: createRecommendation(
      'Review robots.txt for AI crawlers',
      blocked.length > 0
        ? 'Some AI user agents are disallowed for this page. If you want to appear in their answers, allow them. Blocking training crawlers can also be a deliberate choice.'
        : 'Keep the crawl rules current and keep the sitemap reference in place.',
      blocked.length > 0 ? 'high' : 'low',
      'Low',
      EXAMPLE
    ),
  });
}
