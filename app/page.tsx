'use client';

import type { ReactNode } from 'react';
import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Loader2,
  Sparkles,
  Zap,
} from 'lucide-react';

import type {
  AuditFinding,
  AuditRecommendation,
  AuditReport,
  AuditScoreBreakdownItem,
  Priority,
} from '@/types/report';

type AuditApiResponse =
  | { success: true; report: AuditReport }
  | { success: false; error: string };

const PRIORITY_STYLES: Record<Priority, { label: string; className: string }> = {
  critical: { label: 'Critical', className: 'border-rose-500/30 bg-rose-500/10 text-rose-200' },
  high: { label: 'High', className: 'border-orange-500/30 bg-orange-500/10 text-orange-200' },
  medium: { label: 'Medium', className: 'border-amber-500/30 bg-amber-500/10 text-amber-200' },
  low: { label: 'Low', className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200' },
};

const STATUS_STYLES = {
  pass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200',
  warning: 'border-amber-500/30 bg-amber-500/10 text-amber-200',
  fail: 'border-rose-500/30 bg-rose-500/10 text-rose-200',
} as const;

function formatPriority(priority: Priority): string {
  return PRIORITY_STYLES[priority].label;
}

function getEffortFromPriority(priority: Priority): string {
  switch (priority) {
    case 'critical':
      return 'Immediate';
    case 'high':
      return '1-2 days';
    case 'medium':
      return 'Half day';
    case 'low':
    default:
      return '1-2 hours';
  }
}

function getPriorityRank(priority: Priority): number {
  const order: Priority[] = ['critical', 'high', 'medium', 'low'];
  return order.indexOf(priority);
}

function getScoreTint(percentage: number): string {
  if (percentage >= 85) return 'from-emerald-400 to-cyan-400';
  if (percentage >= 70) return 'from-cyan-400 to-sky-500';
  if (percentage >= 50) return 'from-amber-400 to-orange-500';
  return 'from-rose-400 to-red-500';
}

function summaryTone(level: AuditReport['summary']['aiReadinessLevel']): string {
  switch (level) {
    case 'Excellent':
      return 'text-emerald-200';
    case 'Good':
      return 'text-cyan-200';
    case 'Fair':
      return 'text-amber-200';
    default:
      return 'text-rose-200';
  }
}

function Badge({ children, className }: { children: ReactNode; className: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${className}`}
    >
      {children}
    </span>
  );
}

function SectionCard({
  title,
  icon,
  children,
  className = '',
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/20 backdrop-blur ${className}`}>
      <div className="mb-5 flex items-center gap-3">
        {icon ? <div className="rounded-2xl border border-white/10 bg-white/5 p-2 text-cyan-200">{icon}</div> : null}
        <h2 className="text-lg font-semibold text-white">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function EvidenceList({ evidence }: { evidence: AuditFinding['evidence'] }) {
  if (evidence.length === 0) {
    return <p className="text-sm text-slate-400">No evidence captured.</p>;
  }

  return (
    <ul className="space-y-3">
      {evidence.map((item) => (
        <li key={`${item.label}-${item.value}`} className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{item.label}</p>
          <p className="mt-2 text-sm text-slate-100">{item.value}</p>
          {item.details ? <p className="mt-1 text-xs leading-5 text-slate-400">{item.details}</p> : null}
        </li>
      ))}
    </ul>
  );
}

function AppPage() {
  const [url, setUrl] = useState('https://example.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<AuditReport | null>(null);

  const orderedRecommendations = useMemo(() => {
    if (!report) {
      return [] as AuditRecommendation[];
    }

    return [...report.recommendations].sort((left, right) => {
      const priorityDelta = getPriorityRank(left.priority) - getPriorityRank(right.priority);
      if (priorityDelta !== 0) {
        return priorityDelta;
      }

      return left.issue.localeCompare(right.issue);
    });
  }, [report]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      setError('Enter a website URL to analyze.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/audit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: trimmedUrl }),
      });

      const data = (await response.json()) as AuditApiResponse;

      if (!response.ok || !data.success) {
        throw new Error(!data.success ? data.error : 'The audit request could not be completed.');
      }

      setReport(data.report);
    } catch (submitError) {
      setReport(null);
      setError(submitError instanceof Error ? submitError.message : 'Something went wrong while analyzing the site.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(56,189,248,0.18),_transparent_28%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.16),_transparent_28%),linear-gradient(to_bottom,_rgba(2,6,23,0.92),_rgba(2,6,23,1))]" />
        <div className="absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-10 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          <section className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
            <div className="space-y-6">
              <Badge className="border-cyan-400/20 bg-cyan-500/10 text-cyan-100">AI Search Visibility Dashboard</Badge>

              <div className="space-y-4">
                <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl">
                  GEO Auditor for modern AI answer engines.
                </h1>
                <p className="max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
                  Analyze how ready a website is to appear in ChatGPT, Gemini, Claude, and Perplexity.
                  Get a clear score, executive summary, and prioritized fixes from one clean dashboard.
                </p>
              </div>

              <form onSubmit={onSubmit} className="space-y-4">
                <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-3 shadow-2xl shadow-black/20 backdrop-blur">
                  <label htmlFor="audit-url" className="mb-2 block text-sm font-medium text-slate-300">
                    Website URL
                  </label>
                  <div className="flex flex-col gap-3 md:flex-row">
                    <input
                      id="audit-url"
                      type="url"
                      inputMode="url"
                      autoComplete="url"
                      value={url}
                      onChange={(event) => setUrl(event.target.value)}
                      placeholder="https://example.com"
                      className="min-h-14 flex-1 rounded-2xl border border-white/10 bg-slate-950/70 px-4 text-sm text-white outline-none ring-0 placeholder:text-slate-500 focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20"
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-cyan-400 px-5 font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                      {loading ? 'Analyzing...' : 'Analyze Website'}
                    </button>
                  </div>
                </div>

                {error ? (
                  <div className="flex items-start gap-3 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                ) : null}
              </form>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <div className="rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-cyan-500/15 to-sky-500/5 p-6 shadow-2xl shadow-cyan-950/30">
                <div className="mb-5 flex items-center justify-between">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-cyan-200">
                    <Brain className="h-5 w-5" />
                  </div>
                  <Badge className="border-white/10 bg-white/5 text-white">Live Report</Badge>
                </div>
                <p className="text-sm text-slate-300">Built for decision-makers who want a quick read on AI visibility.</p>
                <div className="mt-4 grid gap-3 text-sm text-slate-200">
                  <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-3">Input a URL and get a structured audit report.</div>
                  <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-3">Prioritized recommendations are sorted by impact.</div>
                </div>
              </div>

              <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/20">
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-3 text-emerald-200">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-400">Architecture</p>
                    <p className="text-base font-semibold text-white">Backend-first reporting</p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-6 text-slate-300">
                  This interface consumes the existing <span className="font-medium text-white">POST /api/audit</span>
                  response exactly as delivered and only renders after a successful analysis.
                </p>
              </div>
            </div>
          </section>

          {report ? (
            <div className="space-y-8 pb-8">
              <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                <SectionCard
                  title="Overall GEO Score"
                  icon={<Zap className="h-4 w-4" />}
                  className="overflow-hidden"
                >
                  <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                      <div className="flex items-end gap-4">
                        <div className="text-6xl font-semibold tracking-tight text-white sm:text-7xl">
                          {report.overallScore}
                        </div>
                        <div className="pb-2 text-lg text-slate-400">/ {report.maxScore}</div>
                      </div>
                      <p className="mt-3 text-sm text-slate-400">Overall AI visibility score</p>
                    </div>

                    <div className="min-w-56 rounded-3xl border border-white/10 bg-slate-950/50 p-5">
                      <p className="text-sm text-slate-400">Percentage</p>
                      <div className="mt-2 flex items-end gap-3">
                        <span className={`bg-gradient-to-r bg-clip-text text-4xl font-semibold text-transparent ${getScoreTint(report.percentage)}`}>
                          {report.percentage}%
                        </span>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Badge className={`border-cyan-400/20 bg-cyan-500/10 ${summaryTone(report.summary.aiReadinessLevel)}`}>
                          AI Readiness: {report.summary.aiReadinessLevel}
                        </Badge>
                        <Badge className="border-white/10 bg-white/5 text-white">{`${report.summary.totalChecks} checks`}</Badge>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 h-3 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${getScoreTint(report.percentage)}`}
                      style={{ width: `${report.percentage}%` }}
                    />
                  </div>
                </SectionCard>

                <SectionCard title="Executive Summary" icon={<Brain className="h-4 w-4" />}>
                  <div className="grid gap-4">
                    <SummaryRow label="Overall AI Visibility" value={report.summary.executiveSummary['Overall AI Visibility']} />
                    <SummaryRow label="Highest Priority Issue" value={report.summary.executiveSummary['Highest Priority Issue']} />
                    <SummaryRow label="Estimated Improvement" value={report.summary.executiveSummary['Estimated Improvement']} />
                    <SummaryRow label="Estimated Fix Time" value={report.summary.executiveSummary['Estimated Fix Time']} />

                    <div className="grid gap-4 md:grid-cols-2">
                      <SummaryList
                        title="Strengths"
                        items={report.summary.executiveSummary.Strengths}
                        accent="text-emerald-200"
                      />
                      <SummaryList
                        title="Weaknesses"
                        items={report.summary.executiveSummary.Weaknesses}
                        accent="text-rose-200"
                      />
                    </div>
                  </div>
                </SectionCard>
              </section>

              <section className="grid gap-8 xl:grid-cols-[1fr_1fr]">
                <SectionCard title="Score Breakdown" icon={<ArrowRight className="h-4 w-4 rotate-45" />}>
                  <div className="space-y-4">
                    {report.breakdown.checks.map((item: AuditScoreBreakdownItem) => (
                      <BreakdownRow key={item.name} item={item} />
                    ))}
                  </div>
                </SectionCard>

                <SectionCard title="Recommendations" icon={<Sparkles className="h-4 w-4" />}>
                  <div className="space-y-4">
                    {orderedRecommendations.map((recommendation) => (
                      <RecommendationCard key={recommendation.issue} recommendation={recommendation} />
                    ))}
                  </div>
                </SectionCard>
              </section>

              <SectionCard title="Findings" icon={<AlertTriangle className="h-4 w-4" />}>
                <div className="grid gap-4 lg:grid-cols-2">
                  {report.checks.map((finding) => (
                    <FindingCard key={finding.issue} finding={finding} />
                  ))}
                </div>
              </SectionCard>
            </div>
          ) : (
            <section className="grid gap-6 lg:grid-cols-3">
              <PlaceholderCard
                title="Ready for analysis"
                text="Enter a website URL above to generate a full AI visibility report."
              />
              <PlaceholderCard
                title="What you’ll get"
                text="Score breakdown, findings, business impact, and prioritized recommendations."
              />
              <PlaceholderCard
                title="Designed for teams"
                text="Built for founders, marketers, and operators who need a clear action plan."
              />
            </section>
          )}
        </div>
      </div>
    </main>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <p className="mt-2 text-sm leading-6 text-slate-100">{value}</p>
    </div>
  );
}

function SummaryList({ title, items, accent }: { title: string; items: string[]; accent: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
      <p className={`text-xs uppercase tracking-[0.2em] ${accent}`}>{title}</p>
      <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-200">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 rounded-full bg-current opacity-70" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BreakdownRow({ item }: { item: AuditScoreBreakdownItem }) {
  const percentage = item.percentage;

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-medium text-white">{item.name}</p>
          <p className="text-sm text-slate-400">
            {item.score} / {item.maxScore} points
          </p>
        </div>
        <p className="text-sm font-semibold text-cyan-200">{percentage}%</p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${getScoreTint(percentage)}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function FindingCard({ finding }: { finding: AuditFinding }) {
  return (
    <article className="rounded-3xl border border-white/10 bg-slate-950/40 p-5 shadow-lg shadow-black/20">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-slate-500">Issue</p>
          <h3 className="mt-1 text-lg font-semibold text-white">{finding.issue}</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge className={STATUS_STYLES[finding.status]}>{finding.status.toUpperCase()}</Badge>
          <Badge className={PRIORITY_STYLES[finding.priority].className}>{formatPriority(finding.priority)}</Badge>
        </div>
      </div>

      <div className="mt-4 space-y-4 text-sm leading-6 text-slate-300">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Business Impact</p>
          <p className="mt-2 text-slate-200">{finding.businessImpact}</p>
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Evidence</p>
          <div className="mt-3">
            <EvidenceList evidence={finding.evidence} />
          </div>
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Recommended Fix</p>
          <p className="mt-2 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 p-4 text-cyan-50">
            {finding.recommendedFix}
          </p>
        </div>
      </div>
    </article>
  );
}

function RecommendationCard({ recommendation }: { recommendation: AuditRecommendation }) {
  return (
    <article className="rounded-3xl border border-white/10 bg-slate-950/40 p-5 shadow-lg shadow-black/20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Recommendation</p>
          <h3 className="mt-1 text-lg font-semibold text-white">{recommendation.issue}</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge className={PRIORITY_STYLES[recommendation.priority].className}>{formatPriority(recommendation.priority)}</Badge>
          <Badge className="border-white/10 bg-white/5 text-white">{getEffortFromPriority(recommendation.priority)}</Badge>
        </div>
      </div>

      <div className="mt-4 space-y-4 text-sm leading-6 text-slate-300">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Recommendation</p>
          <p className="mt-2 text-slate-200">{recommendation.businessImpact}</p>
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Estimated Effort</p>
          <p className="mt-2 text-slate-200">{getEffortFromPriority(recommendation.priority)}</p>
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Copy Paste Fix</p>
          <pre className="mt-2 overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/70 p-4 text-xs leading-6 text-cyan-100">
            <code>{recommendation.recommendedFix}</code>
          </pre>
        </div>
      </div>
    </article>
  );
}

function PlaceholderCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-white/10 bg-white/[0.03] p-6 text-left">
      <p className="text-base font-semibold text-white">{title}</p>
      <p className="mt-2 text-sm leading-6 text-slate-400">{text}</p>
    </div>
  );
}

export default AppPage;