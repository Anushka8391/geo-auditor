import type { AuditCheckContext } from '@/types/report';

import {
  buildCheckResult,
  createDocument,
  createEvidence,
  createRecommendation,
  normalizeText,
} from '@/lib/auditHelpers';

const MAX_SCORE = 20;

export async function openGraphCheck({ url, html }: AuditCheckContext) {
  const $ = createDocument(html);

  const title = normalizeText($('meta[property="og:title"]').attr('content') ?? '');
  const description = normalizeText($('meta[property="og:description"]').attr('content') ?? '');
  const image = normalizeText($('meta[property="og:image"]').attr('content') ?? '');
  const canonicalUrl = normalizeText($('meta[property="og:url"]').attr('content') ?? '');
  const card = normalizeText($('meta[name="twitter:card"]').attr('content') ?? '');

  let score = 0;
  const evidence = [createEvidence('Page URL', url)];

  if (title) {
    score += 5;
  }

  if (description) {
    score += 5;
  }

  if (image) {
    score += 5;
  }

  if (canonicalUrl) {
    score += 3;
  }

  if (card === 'summary' || card === 'summary_large_image') {
    score += 2;
  }

  evidence.push(
    createEvidence('og:title', title || 'Missing'),
    createEvidence('og:description', description || 'Missing'),
    createEvidence('og:image', image || 'Missing'),
    createEvidence('og:url', canonicalUrl || 'Missing'),
    createEvidence('twitter:card', card || 'Missing')
  );

  const recommendationText =
    title && description && image
      ? 'Keep the share metadata aligned with the page story so AI tools and social platforms can present a more persuasive preview when the content is mentioned or shared.'
      : 'Add complete share metadata so AI assistants and social apps can show a richer preview of the page.';

  return buildCheckResult({
    name: 'Open Graph Tags',
    description: 'Checks whether the page has social sharing metadata for Open Graph and Twitter cards.',
    score,
    maxScore: MAX_SCORE,
    evidence,
    businessImpact:
      'AI assistants increasingly blend web citations with share previews, so complete Open Graph metadata helps your content look authoritative and clickable when it appears in AI-generated recommendations or link cards.',
    recommendation: createRecommendation(
      'Add complete social metadata',
      recommendationText,
      'medium',
      'Low',
      '<head>\n  <meta property="og:title" content="Page title">\n  <meta property="og:description" content="Short share description">\n  <meta property="og:image" content="https://example.com/share.jpg">\n  <meta property="og:url" content="https://example.com/page">\n  <meta name="twitter:card" content="summary_large_image">\n</head>'
    ),
  });
}