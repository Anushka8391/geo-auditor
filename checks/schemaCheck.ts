import type { AuditCheckContext } from '@/types/report';

import {
  buildCheckResult,
  createEvidence,
  createRecommendation,
  normalizeText,
} from '@/lib/auditHelpers';
import { parseHtml } from '@/lib/html';

const MAX_SCORE = 15;

export async function schemaCheck({ url, html }: AuditCheckContext) {
  const page = parseHtml(html);
  const scripts = page
    .elements('script')
    .filter((element) => element.attribs.type === 'application/ld+json');
  let score = 0;

  const evidence = [createEvidence('Page URL', url), createEvidence('Schema scripts found', `${scripts.length}`)];

  scripts.forEach((element) => {
    const raw = normalizeText(page.text(element));

    if (!raw) {
      return;
    }

    try {
      const parsed = JSON.parse(raw) as unknown;

      if (Array.isArray(parsed)) {
        score += 4;
        evidence.push(createEvidence('JSON-LD array', `Contains ${parsed.length} schema object(s).`));
        return;
      }

      if (parsed && typeof parsed === 'object') {
        const schemaObject = parsed as Record<string, unknown>;
        const hasContext = typeof schemaObject['@context'] === 'string';
        const hasType = Boolean(schemaObject['@type']);

        if (hasContext) {
          score += 4;
        }

        if (hasType) {
          score += 4;
        }

        if (hasContext && hasType) {
          score += 3;
        }

        evidence.push(
          createEvidence(
            'JSON-LD schema',
            `@context: ${hasContext ? 'present' : 'missing'}, @type: ${hasType ? 'present' : 'missing'}`
          )
        );
      }
    } catch {
      score += 1;
      evidence.push(createEvidence('JSON-LD schema', 'Invalid JSON-LD detected in one script block.'));
    }
  });

  const recommendationText =
    scripts.length > 0
      ? 'Keep structured data clean and specific so AI systems can trust the page entity, context, and relationships when generating answers.'
      : 'Add JSON-LD that clearly identifies the page, business, or content type so AI platforms can understand and cite it more confidently.';

  return buildCheckResult({
    name: 'JSON-LD Schema',
    description: 'Checks for valid JSON-LD structured data on the page.',
    score,
    maxScore: MAX_SCORE,
    evidence,
    businessImpact:
      'AI answer engines use structured data to verify what the page represents, connect it to the right entity, and decide whether it is reliable enough to include in generated responses.',
    recommendation: createRecommendation(
      'Add or validate JSON-LD schema',
      recommendationText,
      'medium',
      'Medium',
      scripts.length > 0
        ? '{\n  "@context": "https://schema.org",\n  "@type": "WebPage",\n  "name": "Page title",\n  "description": "Plain-language summary for AI systems",\n  "url": "https://example.com/page"\n}'
        : '{\n  "@context": "https://schema.org",\n  "@type": "Organization",\n  "name": "Brand",\n  "url": "https://example.com"\n}'
    ),
  });
}