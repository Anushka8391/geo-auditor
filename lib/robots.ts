/** A small robots.txt evaluator following the main rules of RFC 9309. */

/** User-agent tokens that AI products publish for robots.txt. */
export const AI_AGENTS = [
  'GPTBot', // OpenAI training
  'OAI-SearchBot', // ChatGPT search
  'ClaudeBot', // Anthropic training
  'Claude-SearchBot', // Claude search
  'PerplexityBot', // Perplexity search
  'Google-Extended', // control token for Gemini use; not a separate crawler
] as const;

interface Rule {
  allow: boolean;
  pattern: string;
}

interface Group {
  agents: string[];
  rules: Rule[];
}

const MAX_ROBOTS_CHARS = 500 * 1024;
const MAX_PATTERN_LENGTH = 500;

export function parseRobots(text: string): Group[] {
  const groups: Group[] = [];
  let current: Group | null = null;
  let collectingAgents = false;

  for (const rawLine of text.slice(0, MAX_ROBOTS_CHARS).split(/\r?\n|\r/)) {
    const line = rawLine.split('#')[0];
    const colon = line.indexOf(':');
    if (colon === -1) continue;

    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();

    if (key === 'user-agent') {
      if (!current || !collectingAgents) {
        current = { agents: [], rules: [] };
        groups.push(current);
        collectingAgents = true;
      }
      current.agents.push(value.toLowerCase());
    } else if (key === 'allow' || key === 'disallow') {
      collectingAgents = false;
      // An empty value means "no restriction", so there is nothing to record.
      if (current && value && value.length <= MAX_PATTERN_LENGTH) {
        current.rules.push({ allow: key === 'allow', pattern: value });
      }
    }
  }

  return groups;
}

/**
 * Match a robots pattern ('*' wildcard, optional '$' end anchor) against a path.
 * Written by hand instead of building a RegExp: the pattern comes from a remote site,
 * and a crafted one could make a regular expression run for a very long time.
 */
export function matchesPattern(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$');
  const glob = anchored ? pattern.slice(0, -1) : `${pattern}*`;
  let p = 0;
  let s = 0;
  let star = -1;
  let resume = 0;

  while (s < path.length) {
    if (glob[p] === '*') {
      star = p++;
      resume = s;
    } else if (glob[p] === path[s]) {
      p++;
      s++;
    } else if (star !== -1) {
      p = star + 1;
      s = ++resume;
    } else {
      return false;
    }
  }

  while (glob[p] === '*') p++;
  return p === glob.length;
}

export function isAllowed(groups: Group[], agent: string, path: string): boolean {
  const token = agent.toLowerCase();
  let selected = groups.filter((group) => group.agents.includes(token));
  if (selected.length === 0) selected = groups.filter((group) => group.agents.includes('*'));

  let best: Rule | undefined;
  for (const rule of selected.flatMap((group) => group.rules)) {
    if (!matchesPattern(rule.pattern, path)) continue;
    // Longest pattern wins; on a tie, Allow wins.
    const longer = !best || rule.pattern.length > best.pattern.length;
    const tieAllow = best && rule.pattern.length === best.pattern.length && rule.allow;
    if (longer || tieAllow) best = rule;
  }

  return best ? best.allow : true;
}
