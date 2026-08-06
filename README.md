# GEO Auditor

A backend-first GEO (Generative Engine Optimization) auditing tool that evaluates how visible a website is for AI answer engines like ChatGPT, Gemini, Claude, and Perplexity.

The application analyzes publicly available website metadata, calculates an AI visibility score, provides evidence for every finding, and recommends prioritized fixes based on impact and implementation effort.

---

## Why I built this

Traditional SEO focuses on Google rankings.

Large Language Models select sources differently.

Instead of only checking keyword rankings, this project evaluates whether a website contains signals that help AI systems understand, verify and cite the content.

The goal was to create an audit report that a business owner could immediately understand and act upon.

---

## Current Checks

### 1. Title Tag
Checks:
- Exists
- Descriptive
- Length

Why?

LLMs frequently use page titles to understand page intent.

---

### 2. Meta Description

Checks:
- Exists
- Length
- Content quality

Why?

Meta descriptions summarize pages for search engines and AI systems.

---

### 3. Heading Structure

Checks:
- H1 exists
- Heading hierarchy
- Total headings

Why?

Headings provide semantic structure that AI systems use when extracting information.

---

### 4. JSON-LD Schema

Checks:
- JSON-LD present
- Valid schema
- @context
- @type

Why?

Structured data helps AI engines identify entities and improves confidence in generated answers.

---

### 5. robots.txt

Checks:
- Exists
- Reachable

Why?

AI crawlers often rely on robots.txt before indexing pages.

---

### 6. sitemap.xml

Checks:
- Exists
- Reachable

Why?

Sitemaps improve discoverability and crawling efficiency.

---

### 7. Open Graph Tags

Checks:
- og:title
- og:description
- og:image
- og:url
- twitter:card

Why?

Although originally designed for social sharing, Open Graph metadata increasingly improves AI previews and citation quality.

---

## Scoring

Every check contributes a weighted score.

Each section shows:

- Score
- Maximum score
- Evidence
- Business impact
- Priority
- Estimated effort
- Copy-paste fix

The final GEO score is calculated from the sum of all individual check scores.

---

## Product Decisions

Instead of implementing many shallow checks, I focused on a smaller number of high-confidence signals.

This follows the project requirement of prioritizing quality over quantity.

Every reported issue includes actual evidence extracted from the website.

---

## Tech Stack

- Next.js 16
- TypeScript
- TailwindCSS
- Axios
- Cheerio

---

## Future Improvements

If given more time I would add:

- llms.txt validation
- AI citation analysis
- Entity consistency
- E-E-A-T analysis
- Content chunk quality
- Internal linking analysis
- Page speed
- Accessibility
- Multi-page crawling
- AI readiness recommendations using LLMs

---

## Running

npm install

npm run dev

Visit:

http://localhost:3000
"# geo-auditor" 
