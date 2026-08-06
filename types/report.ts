export type Priority = 'low' | 'medium' | 'high' | 'critical';

export type CheckStatus = 'pass' | 'warning' | 'fail';

export interface Evidence {
  label: string;
  value: string;
  details?: string;
  href?: string;
}

export interface Recommendation {
  title: string;
  description: string;
  priority: Priority;
  estimatedEffort: string;
  copyPasteFix: string;
}

export interface AuditFinding {
  issue: string;
  status: CheckStatus;
  evidence: Evidence[];
  businessImpact: string;
  priority: Priority;
  recommendedFix: string;
}

export interface AuditRecommendation {
  issue: string;
  priority: Priority;
  recommendedFix: string;
  businessImpact: string;
  evidence: Evidence[];
}

export interface AuditSummary {
  overallScore: number;
  maxScore: number;
  percentage: number;
  aiReadinessLevel: 'Excellent' | 'Good' | 'Fair' | 'Poor';
  totalChecks: number;
  passedChecks: number;
  warningChecks: number;
  failingChecks: number;
  executiveSummary: {
    'Overall AI Visibility': string;
    'Highest Priority Issue': string;
    'Estimated Improvement': string;
    'Estimated Fix Time': string;
    Strengths: string[];
    Weaknesses: string[];
  };
}

export interface AuditCheck {
  name: string;
  description: string;
  score: number;
  maxScore: number;
  status: CheckStatus;
  evidence: Evidence[];
  businessImpact: string;
  recommendation: Recommendation;
  priority: Priority;
  estimatedEffort: string;
  copyPasteFix: string;
}

export interface AuditScoreBreakdownItem {
  name: string;
  score: number;
  maxScore: number;
  percentage: number;
}

export interface AuditScoreBreakdown {
  totalScore: number;
  maxScore: number;
  percentage: number;
  checks: AuditScoreBreakdownItem[];
}

export interface AuditReport {
  url: string;
  overallScore: number;
  maxScore: number;
  percentage: number;
  breakdown: AuditScoreBreakdown;
  checks: AuditFinding[];
  recommendations: AuditRecommendation[];
  summary: AuditSummary;
}

export interface AuditCheckContext {
  url: string;
  html: string;
}