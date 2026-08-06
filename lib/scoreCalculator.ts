import type { AuditCheck } from '@/types/report';

export interface ScoreBreakdownItem {
  name: string;
  score: number;
  maxScore: number;
  percentage: number;
}

export interface ScoreCalculationResult {
  totalScore: number;
  maxScore: number;
  percentage: number;
  breakdown: ScoreBreakdownItem[];
}

export function calculateScore(checks: AuditCheck[]): ScoreCalculationResult {
  const breakdown = checks.map((check) => ({
    name: check.name,
    score: check.score,
    maxScore: check.maxScore,
    percentage: check.maxScore > 0 ? Math.round((check.score / check.maxScore) * 100) : 0,
  }));

  const totalScore = checks.reduce((sum, check) => sum + check.score, 0);
  const maxScore = checks.reduce((sum, check) => sum + check.maxScore, 0);
  const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

  return {
    totalScore,
    maxScore,
    percentage,
    breakdown,
  };
}