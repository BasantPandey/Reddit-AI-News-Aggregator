# Data Model: Reddit AI News Aggregator

**Branch**: `001-reddit-ai-news` | **Date**: 2026-03-07 | **Phase**: 1

## Entities

### Article

The core deduplicated entity. One `Article` per unique canonical URL, aggregated across all subreddits.

```typescript
interface Article {
  // Identity
  canonicalUrl: string;         // Normalized URL (dedup key)
  title: string;                // Post title (from highest-scoring Reddit post)
  domain: string;               // e.g., "arxiv.org", "github.com"

  // Classification
  category: Category;           // One of the 4 topic categories (FR-004)

  // Aggregation (FR-005)
  aggregateScore: number;       // Sum of scores across all contributing subreddits
  sourceCount: number;          // Number of distinct subreddits that linked this URL
  sources: ArticleSource[];     // Attribution detail per subreddit

  // Temporal
  firstSeenAt: string;          // ISO 8601 — earliest created_utc across all sources
  lastUpdatedAt: string;        // ISO 8601 — timestamp of last fetch cycle that updated this

  // Display
  permalink: string;            // Reddit post permalink (highest-score source)
}
```

**Validation rules**:
- `aggregateScore` must be ≥ 100 (FR-010 threshold enforced before Article is created)
- `sources` must be non-empty (at least one subreddit attributed)
- `category` must be exactly one of the four defined values
- `canonicalUrl` must be a fully normalized, non-empty string

**State transitions**:
```
Reddit post fetched
  → is_self === false AND score >= 100 (filter, FR-002, FR-010)
    → URL normalized (canonicalize)
      → Article exists in Map? → merge source + add score
      → Article absent in Map? → create new Article
        → categorize (hybrid rules + LLM, FR-004)
          → Article ready for display
```

---

### ArticleSource

One record per (article, subreddit) pair. Multiple sources per Article when the same URL was posted in multiple subreddits (FR-005).

```typescript
interface ArticleSource {
  subreddit: Subreddit;         // Source subreddit
  redditPostId: string;         // Reddit post ID (e.g., "abc123")
  redditPermalink: string;      // e.g., "/r/MachineLearning/comments/abc123/..."
  score: number;                // Upvote score of this specific post
  createdUtc: number;           // Unix timestamp (seconds)
  flairText: string | null;     // Reddit post flair (used as categorization signal)
}
```

---

### Category

Enum representing the four mutually exclusive topic classifications (FR-004).

```typescript
type Category =
  | "Research"
  | "Tools & Products"
  | "News & Announcements"
  | "Discussion & Opinion";
```

**Classification signals** (see research.md Decision 3 for full rule set):
- **Research**: arxiv.org, openreview.net; title phrases "we propose", "benchmark", "dataset"
- **Tools & Products**: github.com, huggingface.co; title phrases "open source", release versions
- **News & Announcements**: major tech news domains; title phrases "raises $", "acquired", "regulation"
- **Discussion & Opinion**: substack.com, medium.com, personal blogs; opinion language patterns

---

### Subreddit

Enum of the 5 fixed configured subreddits (FR-001). Not end-user configurable in this version.

```typescript
type Subreddit =
  | "MachineLearning"
  | "artificial"
  | "LocalLLaMA"
  | "OpenAI"
  | "singularity";

const SUBREDDIT_DISPLAY_LABELS: Record<Subreddit, string> = {
  MachineLearning: "r/MachineLearning",
  artificial: "r/artificial",
  LocalLLaMA: "r/LocalLLaMA",
  OpenAI: "r/OpenAI",
  singularity: "r/singularity",
};
```

---

### Bookmark

A locally stored reference to an article saved by the user (FR-011). Persisted in `localStorage` under key `ai_news_bookmarks`.

```typescript
interface BookmarkEntry {
  url: string;                  // Canonical article URL (lookup key in localStorage)
  title: string;                // Article title at time of bookmarking
  category: Category;           // Category at time of bookmarking
  subreddits: string[];         // Display labels of source subreddits (e.g., ["r/LocalLLaMA"])
  savedAt: string;              // ISO 8601 timestamp
}

// Full localStorage structure:
type BookmarksStore = Record<string, BookmarkEntry>; // keyed by canonical URL
```

**Persistence**: `localStorage` key `ai_news_bookmarks`. Max realistic size: thousands of entries; well within 5 MB browser limit.

**Operations**:
- `addBookmark(article: Article): void` — upserts entry; wraps `setItem` in `try/catch` for `QuotaExceededError`
- `removeBookmark(url: string): void` — deletes entry by canonical URL
- `isBookmarked(url: string): boolean` — key existence check
- `getAllBookmarks(): BookmarkEntry[]` — returns sorted by `savedAt` descending

---

### FeedResponse

The shape returned by the `/api/feed` Route Handler to the frontend.

```typescript
interface FeedResponse {
  articles: Article[];          // Deduplicated, filtered, categorized articles
  fetchedAt: string;            // ISO 8601 — when this feed was generated
  subredditsPolled: Subreddit[]; // Which subreddits contributed (all 5 under normal conditions)
  subredditErrors: Subreddit[]; // Subreddits that failed to fetch (partial failure, SC-006)
}
```

**Invariants**:
- `articles` are sorted by `aggregateScore` descending by default
- `articles.length >= 25` under normal operating conditions (SC-001)
- `articles` contain no self posts, no Reddit-internal links, no posts with score < 100 (FR-002, FR-010)
- Each article URL appears exactly once (FR-005)
- `subredditErrors` may be non-empty; feed is still returned if ≥ 1 subreddit succeeds (SC-006)

---

## Relationships

```
FeedResponse
  └── articles: Article[]
        ├── category: Category  (one of 4 values)
        └── sources: ArticleSource[]
              └── subreddit: Subreddit  (one of 5 values)

localStorage["ai_news_bookmarks"]
  └── BookmarksStore
        └── [canonicalUrl]: BookmarkEntry
```

---

## Data Flow

```
Fetch cycle (every 60 min via ISR):
  5 subreddits → Reddit API (OAuth2)
    → raw posts (up to 100 each)
      → filter: is_self=false, score≥100
        → normalize URL → deduplicate into Map<url, Article>
          → categorize (rules → LLM fallback)
            → FeedResponse
              → Next.js data cache (60 min TTL)
                → ISR-rendered feed page

User action (bookmark):
  Article card → BookmarkButton click
    → addBookmark(article) → localStorage["ai_news_bookmarks"]
      → visual confirmation on BookmarkButton
```
