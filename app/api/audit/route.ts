import { NextResponse } from 'next/server';

import { headingCheck } from '@/checks/headingCheck';
import { metaCheck } from '@/checks/metaCheck';
import { openGraphCheck } from '@/checks/openGraphCheck';
import { robotsCheck } from '@/checks/robotsCheck';
import { schemaCheck } from '@/checks/schemaCheck';
import { sitemapCheck } from '@/checks/sitemapCheck';
import { titleCheck } from '@/checks/titleCheck';
import { calculateScore } from '@/lib/scoreCalculator';
import { fetchWebsite } from '@/lib/fetchWebsite';
import { clientKey, createRateLimiter } from '@/lib/rateLimit';
import { SafeFetchError } from '@/lib/safeFetch';
import type {
	AuditCheck,
	AuditFinding,
	AuditRecommendation,
	AuditReport,
	AuditSummary,
	Priority,
} from '@/types/report';

// One audit makes up to three outbound requests, so keep the limits low.
const perClient = createRateLimiter(10, 60_000);
// Backstop in case a caller fakes the client IP headers.
const overall = createRateLimiter(60, 60_000);
const MAX_URL_LENGTH = 2048;

type AuditRequestBody = {
	url?: unknown;
};

type CheckRunner = (input: { url: string; html: string }) => Promise<AuditCheck>;

const CHECKS: CheckRunner[] = [
	titleCheck,
	metaCheck,
	headingCheck,
	schemaCheck,
	robotsCheck,
	sitemapCheck,
	openGraphCheck,
];

const PRIORITY_ORDER: Priority[] = ['critical', 'high', 'medium', 'low'];

function toPriorityRank(priority: Priority): number {
	return PRIORITY_ORDER.indexOf(priority);
}

function buildFindings(checks: AuditCheck[]): AuditFinding[] {
	return checks.map((check) => ({
		issue: check.name,
		status: check.status,
		evidence: check.evidence,
		businessImpact: check.businessImpact,
		priority: check.priority,
		recommendedFix: check.copyPasteFix,
	}));
}

function buildRecommendations(checks: AuditCheck[]): AuditRecommendation[] {
	return checks
		.slice()
		.sort((left, right) => {
			const priorityDelta = toPriorityRank(left.priority) - toPriorityRank(right.priority);
			return priorityDelta !== 0 ? priorityDelta : right.score - left.score;
		})
		.map((check) => ({
			issue: check.name,
			priority: check.priority,
			recommendedFix: check.copyPasteFix,
			businessImpact: check.businessImpact,
			evidence: check.evidence,
		}));
}

function getAiReadinessLevel(percentage: number): 'Excellent' | 'Good' | 'Fair' | 'Poor' {
	if (percentage >= 85) {
		return 'Excellent';
	}

	if (percentage >= 70) {
		return 'Good';
	}

	if (percentage >= 50) {
		return 'Fair';
	}

	return 'Poor';
}

function formatEstimatedImprovement(percentage: number): string {
	const improvement = Math.max(0, 100 - percentage);

	return `Up to ${improvement} percentage points if the flagged gaps are addressed.`;
}

function formatEstimatedFixTime(checks: AuditCheck[]): string {
	const criticalOrHigh = checks.filter((check) => check.priority === 'critical' || check.priority === 'high').length;
	const medium = checks.filter((check) => check.priority === 'medium').length;

	if (criticalOrHigh >= 4) {
		return '3 to 5 business days';
	}

	if (criticalOrHigh >= 2 || medium >= 4) {
		return '1 to 2 business days';
	}

	if (medium >= 2) {
		return '4 to 8 hours';
	}

	return '1 to 3 hours';
}

function buildExecutiveSummary(checks: AuditCheck[], percentage: number): AuditSummary['executiveSummary'] {
	const sortedByPriority = checks.slice().sort((left, right) => {
		const priorityOrder: Record<AuditCheck['priority'], number> = {
			critical: 0,
			high: 1,
			medium: 2,
			low: 3,
		};

		const delta = priorityOrder[left.priority] - priorityOrder[right.priority];
		return delta !== 0 ? delta : left.score - right.score;
	});

	const highestPriorityIssue = sortedByPriority[0];
	const strengths = checks
		.filter((check) => check.status === 'pass')
		.map((check) => `${check.name}: ready for AI discovery`)
		.slice(0, 3);
	const weaknesses = checks
		.filter((check) => check.status !== 'pass')
		.map((check) => `${check.name}: limits AI visibility in search answers`)
		.slice(0, 3);

	return {
		'Overall AI Visibility': `AI visibility is ${getAiReadinessLevel(percentage).toLowerCase()} at ${percentage}% overall readiness.`,
		'Highest Priority Issue': highestPriorityIssue
			? `${highestPriorityIssue.name} needs attention first because it has the biggest negative effect on AI discovery and answer inclusion.`
			: 'No major issues were detected.',
		'Estimated Improvement': formatEstimatedImprovement(percentage),
		'Estimated Fix Time': formatEstimatedFixTime(checks),
		Strengths: strengths.length > 0 ? strengths : ['The page already has some signals that support AI discovery.'],
		Weaknesses: weaknesses.length > 0 ? weaknesses : ['No major weaknesses detected.'],
	};
}

function buildSummary(checks: AuditCheck[], overallScore: number, maxScore: number, percentage: number): AuditSummary {
	const passedChecks = checks.filter((check) => check.status === 'pass').length;
	const warningChecks = checks.filter((check) => check.status === 'warning').length;
	const failingChecks = checks.filter((check) => check.status === 'fail').length;
	const aiReadinessLevel = getAiReadinessLevel(percentage);

	return {
		overallScore,
		maxScore,
		percentage,
		aiReadinessLevel,
		totalChecks: checks.length,
		passedChecks,
		warningChecks,
		failingChecks,
		executiveSummary: buildExecutiveSummary(checks, percentage),
	};
}

async function runChecks(url: string, html: string): Promise<AuditCheck[]> {
	const results = await Promise.all(CHECKS.map((check) => check({ url, html })));

	return results;
}

export async function POST(request: Request) {
	let limit = perClient(clientKey(request.headers));
	if (limit.allowed) limit = overall('all');
	if (!limit.allowed) {
		return NextResponse.json(
			{ success: false, error: 'Too many audits. Please wait a minute and try again.' },
			{ status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
		);
	}

	let body: AuditRequestBody;

	try {
		body = (await request.json()) as AuditRequestBody;
	} catch {
		return NextResponse.json(
			{ success: false, error: 'Invalid JSON payload.' },
			{ status: 400 }
		);
	}

	const url = typeof body?.url === 'string' ? body.url.trim() : '';

	if (!url) {
		return NextResponse.json(
			{ success: false, error: 'The "url" field is required.' },
			{ status: 400 }
		);
	}

	if (url.length > MAX_URL_LENGTH) {
		return NextResponse.json({ success: false, error: 'The URL is too long.' }, { status: 400 });
	}

	if (!/^https?:\/\//i.test(url)) {
		return NextResponse.json(
			{
				success: false,
				error: 'The "url" field must start with http:// or https://.',
			},
			{ status: 400 }
		);
	}

	try {
		const { body: html, finalUrl } = await fetchWebsite(url);
		// Check the site we actually landed on (for example after a redirect to "www").
		const checks = await runChecks(finalUrl, html);
		const score = calculateScore(checks);
		const findings = buildFindings(checks);
		const recommendations = buildRecommendations(checks);
		const summary = buildSummary(checks, score.totalScore, score.maxScore, score.percentage);

		const report: AuditReport = {
			url,
			overallScore: score.totalScore,
			maxScore: score.maxScore,
			percentage: score.percentage,
			breakdown: {
				totalScore: score.totalScore,
				maxScore: score.maxScore,
				percentage: score.percentage,
				checks: score.breakdown,
			},
			checks: findings,
			recommendations,
			summary,
		};

		return NextResponse.json({ success: true, report });
	} catch (error) {
		if (!(error instanceof SafeFetchError)) console.error('Audit failed:', error);
		// Only our own messages reach the client.
		const message = error instanceof SafeFetchError ? error.message : 'The audit could not be completed.';

		return NextResponse.json(
			{ success: false, error: message },
			{ status: 502 }
		);
	}
}
