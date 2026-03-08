// ============================================================
// Shared TypeScript interfaces — Reddit AI News Aggregator
// Source of truth: specs/001-reddit-ai-news/data-model.md
// ============================================================

export type Category =
  | "Research"
  | "Tools & Products"
  | "News & Announcements"
  | "Discussion & Opinion";

export type Subreddit =
  | "MachineLearning"
  | "artificial"
  | "LocalLLaMA"
  | "OpenAI"
  | "singularity";

export const SUBREDDITS: Subreddit[] = [
  "MachineLearning",
  "artificial",
  "LocalLLaMA",
  "OpenAI",
  "singularity",
];

export const CATEGORIES: Category[] = [
  "Research",
  "Tools & Products",
  "News & Announcements",
  "Discussion & Opinion",
];

export const SUBREDDIT_DISPLAY: Record<Subreddit, string> = {
  MachineLearning: "r/MachineLearning",
  artificial: "r/artificial",
  LocalLLaMA: "r/LocalLLaMA",
  OpenAI: "r/OpenAI",
  singularity: "r/singularity",
};

// One (subreddit, post) pair that linked to an article
export interface ArticleSource {
  subreddit: Subreddit;
  redditPostId: string;
  redditPermalink: string;
  score: number;
  createdUtc: number; // Unix timestamp (seconds)
  flairText: string | null;
}

// Deduplicated article aggregated across subreddits (FR-005)
export interface Article {
  canonicalUrl: string;
  title: string;
  domain: string;
  category: Category;
  aggregateScore: number; // sum of scores across all sources
  sourceCount: number; // number of distinct subreddits
  sources: ArticleSource[];
  firstSeenAt: string; // ISO 8601 — earliest createdUtc across sources
  lastUpdatedAt: string; // ISO 8601 — timestamp of fetch cycle
  permalink: string; // Reddit permalink of highest-score source
}

// Shape returned by GET /api/feed (contracts/feed-api.md)
export interface FeedResponse {
  articles: Article[];
  fetchedAt: string; // ISO 8601
  subredditsPolled: Subreddit[];
  subredditErrors: Subreddit[];
}

// One saved bookmark in localStorage
export interface BookmarkEntry {
  url: string; // canonical article URL
  title: string;
  category: Category;
  subreddits: string[]; // display labels e.g. ["r/LocalLLaMA"]
  savedAt: string; // ISO 8601
}

// Full localStorage structure keyed by canonical URL
export type BookmarksStore = Record<string, BookmarkEntry>;

// Raw Reddit post shape as returned by the Reddit API
export interface RawPost {
  title: string;
  url: string;
  score: number;
  subreddit: Subreddit;
  created_utc: number;
  is_self: boolean;
  domain: string;
  name: string; // fullname e.g. "t3_abc123"
  permalink: string;
  id: string;
  link_flair_text: string | null;
}
