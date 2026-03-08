import normalizeUrl from "normalize-url";
import type { Article, ArticleSource, RawPost } from "@/types";

// Tracking parameters to strip (FR-005, research.md Decision 4)
const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "fbclid",
  "gclid",
  "ref",
  "mc_eid",
  "_hsenc",
  "_hsmi",
  "smid",
  "igshid",
]);

// Known archive domains where the original URL is embedded in the path
const ARCHIVE_DOMAINS = ["archive.ph", "archive.today", "archive.md"];

/**
 * Extract the original URL from an archive.ph-style URL.
 * e.g. https://archive.ph/https://nytimes.com/article → https://nytimes.com/article
 */
function extractFromArchive(url: string): string {
  try {
    const parsed = new URL(url);
    if (ARCHIVE_DOMAINS.some((d) => parsed.hostname.endsWith(d))) {
      // The original URL is the pathname after the first /
      const embedded = parsed.pathname.slice(1);
      if (embedded.startsWith("http")) return embedded;
    }
  } catch {
    // ignore malformed URLs
  }
  return url;
}

/**
 * Strip known tracking query parameters from a URL object in-place.
 */
function stripTrackingParams(parsed: URL): void {
  const keysToDelete: string[] = [];
  parsed.searchParams.forEach((_val, key) => {
    if (TRACKING_PARAMS.has(key) || key.startsWith("utm_")) {
      keysToDelete.push(key);
    }
  });
  for (const key of keysToDelete) {
    parsed.searchParams.delete(key);
  }
}

/**
 * Normalize a URL to a canonical form for deduplication.
 * Returns null if the URL is invalid or Reddit-internal.
 */
export function canonicalizeUrl(rawUrl: string): string | null {
  // Resolve archive wrappers first
  const url = extractFromArchive(rawUrl);

  // Exclude Reddit-internal links
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host === "reddit.com" || host.endsWith(".reddit.com")) return null;
    if (host === "redd.it") return null;
  } catch {
    return null;
  }

  // Strip tracking params before passing to normalize-url
  try {
    const parsed = new URL(url);
    stripTrackingParams(parsed);
    const cleaned = parsed.toString();

    return normalizeUrl(cleaned, {
      stripTextFragment: true,
      stripWWW: true,
      removeTrailingSlash: true,
      sortQueryParameters: true,
      stripAuthentication: true,
      normalizeProtocol: true,
      forceHttps: false,
      stripHash: true,
    });
  } catch {
    return null;
  }
}

/**
 * Deduplicate raw Reddit posts by canonical URL.
 * - Merges posts for the same URL across subreddits (FR-005)
 * - Sums scores; tracks all sources
 * - Returns articles sorted by aggregateScore descending
 */
export function deduplicateArticles(posts: RawPost[]): Article[] {
  const now = new Date().toISOString();
  const map = new Map<string, Article>();

  for (const post of posts) {
    const canonical = canonicalizeUrl(post.url);
    if (!canonical) continue; // skip Reddit-internal and invalid URLs

    const source: ArticleSource = {
      subreddit: post.subreddit,
      redditPostId: post.id,
      redditPermalink: post.permalink,
      score: post.score,
      createdUtc: post.created_utc,
      flairText: post.link_flair_text,
    };

    const existing = map.get(canonical);
    if (existing) {
      // Merge: add source, sum score, update sourceCount
      existing.sources.push(source);
      existing.aggregateScore += post.score;
      existing.sourceCount += 1;
      // Update firstSeenAt to the earliest post
      const postTime = new Date(post.created_utc * 1000).toISOString();
      if (postTime < existing.firstSeenAt) {
        existing.firstSeenAt = postTime;
      }
      // Update permalink to the highest-score source
      const topSource = existing.sources.reduce((a, b) =>
        a.score >= b.score ? a : b,
      );
      existing.permalink = topSource.redditPermalink;
    } else {
      map.set(canonical, {
        canonicalUrl: canonical,
        title: post.title,
        domain: post.domain,
        category: "News & Announcements", // placeholder until categorized
        aggregateScore: post.score,
        sourceCount: 1,
        sources: [source],
        firstSeenAt: new Date(post.created_utc * 1000).toISOString(),
        lastUpdatedAt: now,
        permalink: post.permalink,
      });
    }
  }

  return [...map.values()].sort((a, b) => b.aggregateScore - a.aggregateScore);
}
