# Research: Reddit AI News Aggregator

**Branch**: `001-reddit-ai-news` | **Date**: 2026-03-07 | **Phase**: 0

## Decision 1: Target Platform & Architecture

**Decision**: Next.js 15 (App Router) web application deployed on Vercel, with Route Handlers as server-side Reddit API proxy and ISR for 60-minute feed caching.

**Rationale**:
- Reddit's API blocks CORS from browsers. The OAuth token endpoint (`/api/v1/access_token`) and authenticated API (`oauth.reddit.com`) return no `Access-Control-Allow-Origin` header — confirmed long-standing behavior. A pure SPA calling Reddit directly is not viable in production.
- Next.js Route Handlers run server-side (serverless functions on Vercel), solving CORS. Reddit credentials stay in environment variables, never exposed to clients.
- ISR (`revalidate = 3600`) pre-renders the feed page every 60 minutes. Users receive a pre-built static page — meeting SC-001 (25+ articles within 5 seconds) even on cold loads.
- Vercel free tier covers this use case entirely (no persistent server, no infrastructure management).
- Single codebase, single `git push` deployment.

**Alternatives considered**:

| Option | Verdict | Reason rejected |
|--------|---------|----------------|
| Pure SPA (React calling Reddit directly) | Eliminated | CORS blocks OAuth; unauthenticated `.json` fragile under shared-IP rate limits |
| React + separate Express/FastAPI backend | Viable but heavier | Requires maintaining an always-on server process; no benefit over Route Handlers |
| Static site (Astro/11ty + GitHub Actions cron) | Too inflexible | No on-demand revalidation; GitHub Actions scheduling drifts 10–30 min; content staleness exceeds 60-min spec |

---

## Decision 2: Reddit API Access

**Decision**: Reddit OAuth2 Application-Only (client credentials) flow, called server-side from Route Handlers.

**Rationale**:
- OAuth2 raises rate limit from 10 req/min (unauthenticated) to 60–100 req/min. For 5 subreddits per refresh cycle, this provides ample headroom on shared Vercel IP pools.
- Access tokens are cached server-side; never sent to the browser.

**Key API details**:

| Detail | Value |
|--------|-------|
| Auth token endpoint | `POST https://www.reddit.com/api/v1/access_token` |
| Feed endpoint | `GET https://oauth.reddit.com/r/{subreddit}/hot.json?limit=100` |
| Auth header | `Authorization: Bearer {token}` |
| User-Agent (required) | `web:reddit-ai-news:v1.0 (by /u/{username})` |
| Max posts per request | 100 |
| Unauthenticated rate limit | 10 req/min (rolling 10-min window) |
| OAuth2 rate limit | 60–100 req/min |
| Rate-limit headers | `X-Ratelimit-Used`, `X-Ratelimit-Remaining`, `X-Ratelimit-Reset` |

**Key fields returned per post** (at `data.children[n].data`):

| Field | Type | Use |
|-------|------|-----|
| `title` | string | Display; categorization input |
| `url` | string | External article URL (or Reddit permalink for self posts) |
| `score` | integer | Filter (≥ 100 required per FR-010); aggregate score |
| `subreddit` | string | Attribution; filter |
| `created_utc` | float | Freshness; sort |
| `is_self` | boolean | Exclude when `true` (FR-002) |
| `domain` | string | Categorization signal; self posts return `self.{subreddit}` |
| `name` | string | Pagination cursor (`t3_{id}`) |
| `permalink` | string | Link back to Reddit post |
| `link_flair_text` | string | Categorization signal (e.g., r/MachineLearning uses "Research") |

**Hot algorithm**: Effective time window ~24–36 hours. Posts decay aggressively after ~12.5 hours per unit of equivalent vote weight. No `t=` parameter applies to `/hot`.

**Alternatives considered**:
- Unauthenticated `.json` endpoint: Works but fragile (10 req/min shared). Insufficient for shared IPs.
- PRAW (Python library): Adds Python dependency; raw HTTP in TypeScript is simpler for a read-only aggregator.

---

## Decision 3: Article Categorization

**Decision**: Hybrid pipeline — high-confidence domain/subreddit rules first, GPT-4o-mini for the remainder.

**Rationale**:
- Rule-based alone: realistic accuracy ceiling 65–75% due to overlapping AI vocabulary. Does not reliably meet SC-003 (80% accuracy target).
- GPT-4o-mini zero-shot: 85–92% accuracy on well-structured 4-category schemas. Cost: ~$0.03 per 1,000 articles — negligible.
- Hybrid: rules handle 20–35% of articles with ~97% precision; LLM handles the rest. Overall accuracy: 87–92%. Cost reduced 25–35% vs all-LLM.

**Rule signals by category**:

| Category | High-confidence domains | Title keyword signals |
|----------|------------------------|----------------------|
| Research | arxiv.org, semanticscholar.org, paperswithcode.com, openreview.net, aclanthology.org | "we present", "we propose", "benchmark", "dataset", "preprint", "empirical", "survey" |
| Tools & Products | github.com, huggingface.co, producthunt.com, pypi.org | "open source", "v{N}.{N}", "release", "now available", "demo", "repo", "weights released" |
| News & Announcements | techcrunch.com, theverge.com, reuters.com, bloomberg.com, venturebeat.com, wired.com | "raises $", "acquired", "announces", "partnership", "regulation", "policy", "funding" |
| Discussion & Opinion | substack.com, medium.com, lesswrong.com | "why", "the problem with", "should we", "my take", "unpopular opinion", "the case for" |

**Evolution path**:
1. **Now (0 labels)**: Rules + GPT-4o-mini. Estimated accuracy: 87–90%.
2. **After 50–100 human-verified labels**: Train SetFit (Hugging Face few-shot framework). Replace LLM calls. Near-zero marginal cost.
3. **Ongoing**: LLM only for low-confidence SetFit predictions (< 0.75 confidence score).

**Hardest boundary**: Research vs. Tools (model-release papers that also announce a GitHub repo). Accept dual-label or "Research/Tools" edge case.

**Alternatives considered**:
- Rule-based only: Does not hit 80% target.
- LLM-only: Strictly dominated by hybrid (same accuracy, higher cost).
- fastText: Requires thousands of labeled examples — too data-hungry at launch.
- Hugging Face zero-shot BART-MNLI: 75–82% accuracy; below hybrid.

---

## Decision 4: URL Deduplication

**Decision**: Canonical URL normalization via `normalize-url` (npm) + custom tracking-param strip, stored in a JavaScript `Map<canonicalUrl, Article>` during in-process ingestion. Aggregate score = sum of per-subreddit scores; `source_count` as secondary signal.

**Normalization pipeline (in order)**:
1. Lowercase scheme + host
2. Strip fragment (`#...`)
3. Strip tracking params: `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `fbclid`, `gclid`, `ref`, `mc_eid`, `_hsenc`, `_hsmi`
4. Sort remaining query params alphabetically
5. Strip default ports (`:80` on HTTP, `:443` on HTTPS)
6. Strip trailing slash from path
7. Strip `www.` prefix
8. Strip AMP path segments (`/amp/`, `/amp`)
9. Strip mobile subdomain (`m.`)
10. Resolve shortened URLs (t.co, bit.ly) via HTTP HEAD redirect-following at ingestion; cache expansions

**Archive site handling**: Extract source URL from `archive.ph`/`archive.today` path; use original URL as canonical key.

**Aggregate score**: `sum(scores per contributing subreddit)` as primary; `source_count` (distinct subreddits) as secondary sort and displayed attribute. Apply freshness decay on top of score if needed.

**Data structure**: `Map<string, Article>` (in-process, per fetch cycle). The Route Handler fetches all 5 subreddits, deduplicates in memory, returns the merged array. Next.js data cache stores the result for 60 minutes — no persistent database needed.

**Alternatives considered**:
- Max score: Discards the cross-subreddit breadth signal. Sum is richer.
- Database-backed deduplication (SQLite/Postgres): Overkill for stateless serverless functions with 60-min caching.
- Content-similarity dedup (NLP/simhash): Handles mirror sites but too complex for v1. Out of scope.

---

## Decision 5: Bookmarks Storage

**Decision**: Browser `localStorage`, single JSON key `ai_news_bookmarks`, structured as `Record<canonicalUrl, BookmarkEntry>`.

**Rationale**:
- 5 MB localStorage limit accommodates thousands of bookmark entries (each < 1 KB of metadata). Far exceeds realistic user need.
- Synchronous API acceptable for small data sets.
- Survives app closure and network loss — meets SC-007 (bookmarks accessible offline, persist across sessions).
- No backend required; no user accounts.

**Structure**: Key = canonical article URL; value = `{ url, title, category, subreddits: string[], savedAt: string (ISO 8601) }`.

**Error handling**: All `setItem` calls wrapped in `try/catch`; `QuotaExceededError` surfaces a user-facing toast/message.

**Alternatives considered**:
- IndexedDB: Async, larger quota, structured queries — but significantly more complex API for a simple list of metadata objects. Over-engineered for this scale.
- Server-side bookmarks: Out of scope per spec.

---

## Decision 6: Client-Side Refresh Strategy

**Decision**: `setInterval` (60-minute period) combined with the Page Visibility API `visibilitychange` event. On tab re-focus after ≥ 60 minutes since last fetch, call `router.refresh()` (Next.js App Router).

**Rationale**:
- Browsers throttle `setInterval` in backgrounded/hidden tabs. The `visibilitychange` listener compensates by triggering a refresh when the user returns to the tab if enough time has elapsed.
- `router.refresh()` fetches the revalidated RSC payload (soft navigation) — no full page reload, client state preserved.
- SSE/WebSockets: Appropriate for server-push at unpredictable intervals. Fixed 60-minute cadence does not justify the overhead.
- Service Workers: Add complexity with no meaningful benefit over `setInterval + visibilitychange` for this use case.

---

## Resolved NEEDS CLARIFICATION Items

All Technical Context fields resolved. No open unknowns remain.
