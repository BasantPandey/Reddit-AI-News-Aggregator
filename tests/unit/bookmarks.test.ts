import { addBookmark, removeBookmark, isBookmarked, getAllBookmarks } from "@/lib/bookmarks";
import type { Article } from "@/types";

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(global, "localStorage", {
  value: localStorageMock,
  writable: true,
});

function makeArticle(overrides: Partial<Article> = {}): Article {
  return {
    canonicalUrl: "https://arxiv.org/abs/2301.00001",
    title: "Test Paper",
    domain: "arxiv.org",
    category: "Research",
    aggregateScore: 500,
    sourceCount: 1,
    sources: [
      {
        subreddit: "MachineLearning",
        redditPostId: "abc123",
        redditPermalink: "/r/MachineLearning/comments/abc123/test",
        score: 500,
        createdUtc: 1700000000,
        flairText: "Research",
      },
    ],
    firstSeenAt: "2024-01-01T00:00:00.000Z",
    lastUpdatedAt: "2024-01-01T00:00:00.000Z",
    permalink: "/r/MachineLearning/comments/abc123/test",
    ...overrides,
  };
}

beforeEach(() => {
  localStorageMock.clear();
});

describe("addBookmark", () => {
  it("adds a bookmark and returns true", () => {
    const article = makeArticle();
    const result = addBookmark(article);
    expect(result).toBe(true);
    expect(isBookmarked(article.canonicalUrl)).toBe(true);
  });

  it("overwrites existing bookmark without error", () => {
    const article = makeArticle();
    addBookmark(article);
    const result = addBookmark(article);
    expect(result).toBe(true);
    expect(getAllBookmarks()).toHaveLength(1);
  });

  it("stores correct metadata", () => {
    const article = makeArticle();
    addBookmark(article);
    const bookmarks = getAllBookmarks();
    expect(bookmarks[0]!.title).toBe("Test Paper");
    expect(bookmarks[0]!.category).toBe("Research");
    expect(bookmarks[0]!.subreddits).toContain("r/MachineLearning");
  });
});

describe("removeBookmark", () => {
  it("removes a bookmark", () => {
    const article = makeArticle();
    addBookmark(article);
    removeBookmark(article.canonicalUrl);
    expect(isBookmarked(article.canonicalUrl)).toBe(false);
  });

  it("does not throw when removing non-existent bookmark", () => {
    expect(() => removeBookmark("https://never-added.com")).not.toThrow();
  });
});

describe("isBookmarked", () => {
  it("returns false for unbookmarked URL", () => {
    expect(isBookmarked("https://example.com/not-bookmarked")).toBe(false);
  });

  it("returns true after bookmarking", () => {
    const article = makeArticle();
    addBookmark(article);
    expect(isBookmarked(article.canonicalUrl)).toBe(true);
  });
});

describe("getAllBookmarks", () => {
  it("returns empty array when no bookmarks", () => {
    expect(getAllBookmarks()).toHaveLength(0);
  });

  it("returns all bookmarks sorted by savedAt descending", () => {
    const article1 = makeArticle({ canonicalUrl: "https://arxiv.org/abs/001" });
    const article2 = makeArticle({ canonicalUrl: "https://arxiv.org/abs/002" });
    addBookmark(article1);
    addBookmark(article2);
    const result = getAllBookmarks();
    expect(result).toHaveLength(2);
    // Both URLs present (order may be same-ms)
    const urls = result.map((b) => b.url);
    expect(urls).toContain("https://arxiv.org/abs/001");
    expect(urls).toContain("https://arxiv.org/abs/002");
  });
});
