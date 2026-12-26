import type { AuditCheckContext } from '@/types/report';

import {
  buildCheckResult,
  createEvidence,
  createRecommendation,
  normalizeText,
} from '@/lib/auditHelpers';
import { parseHtml } from '@/lib/html';

const MAX_SCORE = 15;

export async function metaCheck({ url, html }: AuditCheckContext) {
  const page = parseHtml(html);
  const description = normalizeText(page.meta('name', 'description'));
  let score = 0;
  const evidence = [createEvidence('Page URL', url)];

  if (description) {
    score += 8;
    evidence.push(
      createEvidence('Meta description', description, `Length: ${description.length} characters.`)
    );

    if (description.length >= 120 && description.length <= 160) {
      score += 7;
    } else if (description.length >= 90 && description.length <= 180) {
      score += 4;
    } else {
      score += 2;
    }
  }

  const recommendationText = description
    ? 'Use the description to help AI systems summarize the page accurately when they build answers from your content.'
    : 'Add a short summary that gives AI assistants a ready-made explanation of the page value.';

  return buildCheckResult({
    name: 'Meta Description',
    description: 'Checks whether the page has a useful meta description.',
    score,
    maxScore: MAX_SCORE,
    evidence,
    businessImpact:
      'AI search products often use the meta description to summarize your page in generated answers, previews, and citations, so a strong description increases the chance your content is selected and understood.',
    recommendation: createRecommendation(
      'Improve the meta description',
      recommendationText,
      'medium',
      'Low',
      description
        ? '<head>\n  <meta name="description" content="A concise summary that helps AI tools explain the page to users.">\n</head>'
        : '<head>\n  <meta name="description" content="Summarize the page in a single sentence for AI answers and previews.">\n</head>'
    ),
  });
}