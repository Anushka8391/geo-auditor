# GEO Auditor

Enter a URL and get a score for how ready that page is to be read and cited by AI answer engines
(ChatGPT, Gemini, Claude, Perplexity). GEO means Generative Engine Optimization.

The score is a **heuristic** built from on-page signals. It does not query any AI engine and does not
predict whether a page will actually be cited.

## Checks

| Check | Points | What is looked at |
|---|---|---|
| Title tag | 15 | Present, length, not generic |
| Meta description | 15 | Present, length |
| Heading structure | 15 | Single H1, no skipped levels |
| JSON-LD | 15 | Parses, has `@context` and `@type` |
| robots.txt | 10 | Policy and sitemap line; which AI user agents may read this page |
| sitemap.xml | 10 | `/sitemap.xml` is a sitemap with `<loc>` entries |
| Open Graph | 20 | `og:title`, `og:description`, `og:image`, `og:url`, `twitter:card` |

Each result carries the evidence found, a priority and a suggested fix.

## Security

The server fetches URLs typed by users, so it is exposed to server-side request forgery (SSRF).
`lib/safeFetch.ts` handles this:

- only `http`/`https` on ports 80 and 443, with no credentials in the URL;
- private, loopback, link-local and reserved addresses are refused (IPv4 and IPv6);
- the check runs inside the DNS lookup used by the connection, so DNS rebinding cannot slip past it;
- every redirect hop is checked again (at most 5);
- one 10 second deadline and a 5 MB limit after decompression for each fetch.

The API allows 10 audits per minute per client and 60 in total. This is **in memory, per server
process**, and client IPs come from proxy headers. For a multi-instance deployment use a shared store.

## Running

Needs Node.js 22 or newer. No API keys or environment variables.

```bash
npm ci
npm run dev        # http://localhost:3000
npm test
npm run lint
npm run typecheck
npm run build
```

## Limitations

- One page per audit, from raw HTML. JavaScript is not executed, so client-rendered content is missed.
- Text is decoded as UTF-8.
- JSON-LD using a top-level `@graph` or an array is scored lower than it deserves.
- Only `/sitemap.xml` is checked, not the sitemap address listed in robots.txt.
- Scoring weights are a judgement call and have not been validated against real AI answers.

## Stack

Next.js (App Router), TypeScript, Tailwind CSS, htmlparser2, Vitest.

The screenshots in `reports/` were taken before the robots.txt scoring changed.
