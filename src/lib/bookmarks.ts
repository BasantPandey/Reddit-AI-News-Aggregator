import type { Article, BookmarkEntry, BookmarksStore } from "@/types";
import { SUBREDDIT_DISPLAY } from "@/types";

const STORAGE_KEY = "ai_news_bookmarks";

function readStore(): BookmarksStore {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as BookmarksStore) : {};
  } catch {
    return {};
  }
}

function writeStore(store: BookmarksStore): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch (err) {
    // QuotaExceededError or SecurityError
    if (err instanceof DOMException && err.name === "QuotaExceededError") {
      return false;
    }
    return false;
  }
}

/**
 * Add or update a bookmark for the given article.
 * Returns true on success, false if storage quota is exceeded.
 */
export function addBookmark(article: Article): boolean {
  const store = readStore();
  const entry: BookmarkEntry = {
    url: article.canonicalUrl,
    title: article.title,
    category: article.category,
    subreddits: article.sources.map((s) => SUBREDDIT_DISPLAY[s.subreddit]),
    savedAt: new Date().toISOString(),
  };
  store[article.canonicalUrl] = entry;
  return writeStore(store);
}

/**
 * Remove the bookmark for the given canonical URL.
 */
export function removeBookmark(url: string): void {
  const store = readStore();
  delete store[url];
  writeStore(store);
}

/**
 * Check whether an article URL is currently bookmarked.
 */
export function isBookmarked(url: string): boolean {
  const store = readStore();
  return url in store;
}

/**
 * Return all bookmarks sorted by savedAt descending (most recent first).
 */
export function getAllBookmarks(): BookmarkEntry[] {
  const store = readStore();
  return Object.values(store).sort((a, b) =>
    b.savedAt.localeCompare(a.savedAt),
  );
}
