import type { AuditCheckContext } from '@/types/report';

import {
  buildCheckResult,
  createEvidence,
  createRecommendation,
  normalizeText,
} from '@/lib/auditHelpers';
import { parseHtml } from '@/lib/html';

const MAX_SCORE = 15;

export async function titleCheck({ url, html }: AuditCheckContext) {
  const page = parseHtml(html);
  const title = normalizeText(page.text(page.elements('title')[0] ?? []));
  let score = 0;

  const evidence = [createEvidence('Page URL', url)];

  if (title) {
    score += 7;
    evidence.push(createEvidence('Title tag', title, `Length: ${title.length} characters.`));

    if (title.length >= 30 && title.length <= 60) {
      score += 5;
    } else if (title.length >= 15 && title.length <= 70) {
      score += 3;
    }

    const genericTitles = new Set(['home', 'homepage', 'index', 'welcome']);
    if (!genericTitles.has(title.toLowerCase())) {
      score += 3;
    }
  }

  const recommendationText = title
    ? 'Use the title as a concise brand and topic signal so AI systems can confidently cite the page when answering related questions.'
    : 'Add a clear title that tells AI assistants what the page is about and why it is the best result to mention.';

  return buildCheckResult({
    name: 'Title Tag',
    description: 'Checks whether the page has a strong, indexable title tag.',
    score,
    maxScore: MAX_SCORE,
    evidence,
    businessImpact:
      'AI assistants rely on page titles to identify the topic, confirm relevance, and decide whether your page should be surfaced or cited in generated answers.',
    recommendation: createRecommendation(
      'Optimize the title tag',
      recommendationText,
      'medium',
      'Low',
      title
        ? '<head>\n  <title>Primary Topic for AI Answers | Brand Name</title>\n</head>'
        : '<head>\n  <title>Clear Topic Statement | Brand Name</title>\n</head>'
    ),
  });
}