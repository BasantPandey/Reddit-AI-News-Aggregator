# Contract: Feed API Route Handler

**Branch**: `001-reddit-ai-news` | **Date**: 2026-03-07 | **Phase**: 1

## Overview

Internal HTTP contract for the Next.js Route Handler at `/api/feed`. This is the only server-side interface — the frontend feed page reads directly from this handler (or from its ISR-cached version). External callers (browsers, third parties) are not a supported use case.

---

## GET /api/feed

Fetches, deduplicates, filters, and categorizes articles from all 5 configured Reddit subreddits.

### Request

```
GET /api/feed
```

No query parameters, headers, or body required. The Route Handler is called server-side by the feed page RSC; not directly by browser fetch in the happy path.

### Response

**Status 200 — Success (full or partial)**

```typescript
{
  "articles": Article[],         // See data-model.md → Article
  "fetchedAt": string,           // ISO 8601 timestamp of when this response was generated
  "subredditsPolled": string[],  // Subreddits successfully fetched (subset of all 5 if errors)
  "subredditErrors": string[]    // Subreddits that failed (empty array on full success)
}
```

> A 200 is returned even if some subreddits fail, as long as ≥ 1 subreddit succeeds (SC-006 partial failure requirement). Callers must inspect `subredditErrors` to determine if the feed is complete.

**Status 503 — All subreddits failed**

```typescript
{
  "error": "All subreddit fetches failed",
  "subredditErrors": string[]    // All 5 subreddits listed
}
```

Returned only when every configured subreddit fails to respond. The caller should display the error state defined in FR-009.

### Article object (response element)

```typescript
{
  "canonicalUrl": string,         // Normalized external article URL
  "title": string,                // Article/post title
  "domain": string,               // e.g., "arxiv.org"
  "category": "Research"
           | "Tools & Products"
           | "News & Announcements"
           | "Discussion & Opinion",
  "aggregateScore": number,       // Sum of scores across all contributing subreddits
  "sourceCount": number,          // Number of distinct subreddits that linked this URL
  "sources": [
    {
      "subreddit": string,        // e.g., "MachineLearning"
      "redditPostId": string,     // e.g., "abc123"
      "redditPermalink": string,  // e.g., "/r/MachineLearning/comments/abc123/..."
      "score": number,            // Upvote score of this specific post
      "createdUtc": number,       // Unix timestamp (seconds)
      "flairText": string | null
    }
  ],
  "firstSeenAt": string,          // ISO 8601 — earliest created_utc across sources
  "lastUpdatedAt": string,        // ISO 8601 — timestamp of this fetch cycle
  "permalink": string             // Reddit permalink of the highest-score source
}
```

### Response invariants

- `articles` sorted by `aggregateScore` descending
- No self posts (`is_self === true` excluded at fetch)
- No Reddit-internal links (domain starting with `reddit.com` or `redd.it` excluded)
- No articles with `aggregateScore < 100` (FR-010 threshold enforced)
- No duplicate canonical URLs (FR-005 deduplication applied)
- `articles.length >= 25` under normal operating conditions (SC-001); may be fewer if Reddit API returns sparse results

---

## Caching Behaviour

| Environment | Behaviour |
|-------------|-----------|
| Production (Vercel ISR) | Response cached for 3600 seconds; revalidated in background when stale |
| Development (`npm run dev`) | No caching; Route Handler executes on every request |

The `fetchedAt` field in the response reflects when the cached version was generated, not when the client requested it.

---

## Reddit API calls made internally

For each of the 5 subreddits, the handler makes:

```
GET https://oauth.reddit.com/r/{subreddit}/hot.json?limit=100
Authorization: Bearer {token}
User-Agent: web:reddit-ai-news:v1.0 (by /u/{username})
```

Subreddits fetched in parallel (`Promise.allSettled`). A subreddit that returns a non-200 status or times out is added to `subredditErrors`; successfully fetched subreddits proceed to deduplication and categorization.

The handler monitors `X-Ratelimit-Remaining` on each Reddit response. If remaining < 10, a warning is logged to stderr.

---

## Error handling summary

| Scenario | Handler behaviour | Response to caller |
|----------|------------------|-------------------|
| Single subreddit returns 4xx/5xx | Skip; continue with others | 200 with subreddit in `subredditErrors` |
| Single subreddit times out (> 10s) | Skip; continue with others | 200 with subreddit in `subredditErrors` |
| All subreddits fail | Return error response | 503 |
| Reddit OAuth token fetch fails | Return error response | 503 |
| Categorization LLM call fails | Default to "News & Announcements"; log warning | 200 (graceful degradation) |
| Short URL resolution fails | Use un-resolved URL as canonical key; log warning | 200 (graceful degradation) |
