import { describe, expect, it } from 'vitest';

import { isAllowed, matchesPattern, parseRobots } from '@/lib/robots';

const groups = parseRobots(`
# comment
User-agent: *
Disallow: /private/
Allow: /private/press

User-agent: GPTBot
User-agent: ClaudeBot
Disallow: /
`);

describe('robots.txt rules', () => {
  it('uses the specific group instead of the * group', () => {
    expect(isAllowed(groups, 'GPTBot', '/blog')).toBe(false);
    expect(isAllowed(groups, 'ClaudeBot', '/blog')).toBe(false);
    expect(isAllowed(groups, 'PerplexityBot', '/blog')).toBe(true);
  });

  it('prefers the longest matching rule', () => {
    expect(isAllowed(groups, 'PerplexityBot', '/private/notes')).toBe(false);
    expect(isAllowed(groups, 'PerplexityBot', '/private/press')).toBe(true);
  });

  it('allows everything when there are no rules', () => {
    expect(isAllowed(parseRobots('User-agent: *\nDisallow:'), 'GPTBot', '/')).toBe(true);
    expect(isAllowed(parseRobots('<html>not robots</html>'), 'GPTBot', '/')).toBe(true);
  });

  it('supports * and $', () => {
    expect(matchesPattern('/*.pdf$', '/files/a.pdf')).toBe(true);
    expect(matchesPattern('/*.pdf$', '/files/a.pdf?x=1')).toBe(false);
    expect(matchesPattern('/a*b', '/a-long-b-tail')).toBe(true);
  });

  it('stays fast on a hostile pattern', () => {
    const started = Date.now();
    expect(matchesPattern(`/${'*a'.repeat(200)}b`, `/${'a'.repeat(2000)}`)).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});
