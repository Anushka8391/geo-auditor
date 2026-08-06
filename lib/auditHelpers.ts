import axios from 'axios';
import { load } from 'cheerio';

import type {
  AuditCheck,
  CheckStatus,
  Evidence,
  Priority,
  Recommendation,
} from '@/types/report';

export function isValidHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

export function normalizeText(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function createDocument(html: string) {
  return load(html);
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

export async function fetchTextResource(url: string): Promise<string> {
  try {
    const response = await axios.get<string>(url, {
  responseType: "text",
  timeout: 15000,
  transformResponse: [(data) => data],
  validateStatus: () => true,
  maxRedirects: 5,
  headers: {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36",
    Accept:
      "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Cache-Control": "no-cache",
    Pragma: "no-cache",
  },
});

    if (response.status < 200 || response.status >= 300) {
      throw new Error(`Request failed with HTTP ${response.status}.`);
    }

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (error.code === 'ECONNABORTED') {
        throw new Error('Request timed out while fetching the resource.');
      }

      if (error.response) {
        throw new Error(`Request failed with HTTP ${error.response.status}.`);
      }

      throw new Error(error.message || 'Unable to fetch the resource.');
    }

    throw error instanceof Error ? error : new Error('Unable to fetch the resource.');
  }
}

export function getOrigin(url: string): string {
  return new URL(url).origin;
}

export function resolvePathFromBase(baseUrl: string, pathname: string): string {
  return new URL(pathname, baseUrl).toString();
}