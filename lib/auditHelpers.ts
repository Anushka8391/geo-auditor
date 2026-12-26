import type {
  AuditCheck,
  CheckStatus,
  Evidence,
  Priority,
  Recommendation,
} from '@/types/report';

export function normalizeText(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function createEvidence(
  label: string,
  value: string,
  details?: string,
  href?: string
): Evidence {
  return { label, value, details, href };
}

export function createRecommendation(
  title: string,
  description: string,
  priority: Priority,
  estimatedEffort: string,
  copyPasteFix: string
): Recommendation {
  return {
    title,
    description,
    priority,
    estimatedEffort,
    copyPasteFix,
  };
}

export function scoreToStatus(score: number, maxScore: number): CheckStatus {
  if (score >= maxScore) {
    return 'pass';
  }

  if (score >= maxScore * 0.5) {
    return 'warning';
  }

  return 'fail';
}

export function scoreToPriority(score: number, maxScore: number): Priority {
  if (score >= maxScore * 0.9) {
    return 'low';
  }

  if (score >= maxScore * 0.7) {
    return 'medium';
  }

  if (score >= maxScore * 0.4) {
    return 'high';
  }

  return 'critical';
}

export function scoreToEffort(score: number, maxScore: number): string {
  if (score >= maxScore * 0.9) {
    return 'Low';
  }

  if (score >= maxScore * 0.6) {
    return 'Medium';
  }

  return 'High';
}

export function buildCheckResult(input: {
  name: string;
  description: string;
  score: number;
  maxScore: number;
  evidence: Evidence[];
  businessImpact: string;
  recommendation: Recommendation;
  priority?: Priority;
  estimatedEffort?: string;
  copyPasteFix?: string;
}): AuditCheck {
  const clampedScore = Math.max(0, Math.min(input.score, input.maxScore));
  const priority = input.priority ?? scoreToPriority(clampedScore, input.maxScore);
  const estimatedEffort = input.estimatedEffort ?? scoreToEffort(clampedScore, input.maxScore);
  const copyPasteFix = input.copyPasteFix ?? input.recommendation.copyPasteFix;

  return {
    name: input.name,
    description: input.description,
    score: clampedScore,
    maxScore: input.maxScore,
    status: scoreToStatus(clampedScore, input.maxScore),
    evidence: input.evidence,
    businessImpact: input.businessImpact,
    recommendation: input.recommendation,
    priority,
    estimatedEffort,
    copyPasteFix,
  };
}

export function getOrigin(url: string): string {
  return new URL(url).origin;
}

export function resolvePathFromBase(baseUrl: string, pathname: string): string {
  return new URL(pathname, baseUrl).toString();
}