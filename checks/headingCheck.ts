import type { AuditCheckContext } from '@/types/report';

import {
  buildCheckResult,
  createEvidence,
  createRecommendation,
  normalizeText,
} from '@/lib/auditHelpers';
import { parseHtml } from '@/lib/html';

const MAX_SCORE = 15;

export async function headingCheck({ url, html }: AuditCheckContext) {
  const page = parseHtml(html);
  const headings = page
    .elements('h1', 'h2', 'h3', 'h4', 'h5', 'h6')
    .map((element) => ({
      tagName: element.name,
      text: normalizeText(page.text(element)),
    }))
    .filter((heading) => Boolean(heading.text));

  const h1Count = headings.filter((heading) => heading.tagName === 'h1').length;
  const headingLevels = headings.map((heading) => Number(heading.tagName.slice(1)));

  let score = 0;
  const evidence = [createEvidence('Page URL', url), createEvidence('Heading count', `${headings.length}`)];

  if (h1Count === 1) {
    score += 6;
  } else if (h1Count > 1) {
    score += 2;
  }

  if (headings.length > 0) {
    score += 4;
  }

  let skippedLevels = 0;
  for (let index = 1; index < headingLevels.length; index += 1) {
    if (headingLevels[index] - headingLevels[index - 1] > 1) {
      skippedLevels += 1;
    }
  }

  if (skippedLevels === 0 && headings.length > 1) {
    score += 5;
  } else if (skippedLevels === 1) {
    score += 2;
  }

  if (headings[0]?.tagName === 'h1') {
    evidence.push(createEvidence('Primary heading', headings[0].text));
  }

  const recommendationText =
    h1Count === 1
      ? 'Keep a single main heading and break the page into clear sections so AI systems can extract and summarize the content accurately.'
      : 'Use one clear primary heading and a logical section structure so answer engines can understand the page quickly.';

  return buildCheckResult({
    name: 'Heading Structure',
    description: 'Checks heading hierarchy and presence of a single strong H1.',
    score,
    maxScore: MAX_SCORE,
    evidence,
    businessImpact:
      'AI assistants use heading structure to map sections, pull supporting details, and decide which parts of the page are safe to quote in an answer.',
    recommendation: createRecommendation(
      'Fix the heading hierarchy',
      recommendationText,
      h1Count === 1 ? 'low' : 'high',
      h1Count === 1 ? 'Low' : 'Medium',
      h1Count === 1
        ? '<main>\n  <h1>Primary page topic for AI answers</h1>\n  <h2>Supporting section</h2>\n</main>'
        : '<main>\n  <h1>Single primary topic</h1>\n  <h2>Supporting section</h2>\n  <h3>Subsection detail</h3>\n</main>'
    ),
  });
}