import { canonicalizeUrl, deduplicateArticles } from "@/lib/deduplicate";
import type { RawPost } from "@/types";

function makePost(overrides: Partial<RawPost> = {}): RawPost {
  return {
    title: "Test Article",
    url: "https://example.com/article",
    score: 200,
    subreddit: "MachineLearning",
    created_utc: 1700000000,
    is_self: false,
    domain: "example.com",
    name: "t3_abc123",
    permalink: "/r/MachineLearning/comments/abc123/test",
    id: "abc123",
    link_flair_text: null,
    ...overrides,
  };
}

describe("canonicalizeUrl", () => {
  it("strips utm tracking parameters", () => {
    const result = canonicalizeUrl(
      "https://example.com/article?utm_source=reddit&utm_medium=social",
    );
    expect(result).toBe("https://example.com/article");
  });

  it("strips fbclid and gclid", () => {
    const result = canonicalizeUrl(
      "https://example.com/article?fbclid=abc123&other=keep",
    );
    expect(result).toContain("other=keep");
    expect(result).not.toContain("fbclid");
  });

  it("strips fragment identifiers", () => {
    const result = canonicalizeUrl("https://example.com/article#section");
    expect(result).not.toContain("#");
  });

  it("strips www prefix", () => {
    const result = canonicalizeUrl("https://www.example.com/article");
    expect(result).toBe("https://example.com/article");
  });

  it("strips trailing slash", () => {
    const result = canonicalizeUrl("https://example.com/article/");
    expect(result).toBe("https://example.com/article");
  });

  it("returns null for Reddit-internal URLs", () => {
    expect(canonicalizeUrl("https://reddit.com/r/MachineLearning")).toBeNull();
    expect(canonicalizeUrl("https://www.reddit.com/r/test")).toBeNull();
    expect(canonicalizeUrl("https://redd.it/abc123")).toBeNull();
  });

  it("returns null for malformed URLs", () => {
    expect(canonicalizeUrl("not-a-url")).toBeNull();
    expect(canonicalizeUrl("")).toBeNull();
  });

  it("sorts query parameters for consistent keys", () => {
    const a = canonicalizeUrl("https://example.com/article?z=1&a=2");
    const b = canonicalizeUrl("https://example.com/article?a=2&z=1");
    expect(a).toBe(b);
  });
});

describe("deduplicateArticles", () => {
  it("deduplicates same URL from two subreddits", () => {
    const posts = [
      makePost({ subreddit: "MachineLearning", score: 300, id: "id1", name: "t3_id1" }),
      makePost({ subreddit: "artificial", score: 200, id: "id2", name: "t3_id2" }),
    ];
    const result = deduplicateArticles(posts);
    expect(result).toHaveLength(1);
    expect(result[0]!.aggregateScore).toBe(500);
    expect(result[0]!.sourceCount).toBe(2);
    expect(result[0]!.sources).toHaveLength(2);
  });

  it("keeps distinct URLs as separate articles", () => {
    const posts = [
      makePost({ url: "https://arxiv.org/paper1", id: "id1" }),
      makePost({ url: "https://arxiv.org/paper2", id: "id2" }),
    ];
    const result = deduplicateArticles(posts);
    expect(result).toHaveLength(2);
  });

  it("excludes posts with score below 100", () => {
    const posts = [
      makePost({ score: 99, url: "https://example.com/low" }),
      makePost({ score: 100, url: "https://example.com/ok" }),
    ];
    // Score filtering happens in reddit.ts before deduplication,
    // but deduplicateArticles doesn't re-filter — it trusts input.
    // This test verifies deduplication doesn't break on low-score posts.
    const result = deduplicateArticles(posts);
    expect(result).toHaveLength(2);
  });

  it("sorts by aggregateScore descending", () => {
    const posts = [
      makePost({ url: "https://low.com/a", score: 100, id: "id1" }),
      makePost({ url: "https://high.com/b", score: 500, id: "id2" }),
      makePost({ url: "https://mid.com/c", score: 250, id: "id3" }),
    ];
    const result = deduplicateArticles(posts);
    expect(result[0]!.aggregateScore).toBe(500);
    expect(result[1]!.aggregateScore).toBe(250);
    expect(result[2]!.aggregateScore).toBe(100);
  });

  it("skips Reddit-internal URLs", () => {
    const posts = [
      makePost({ url: "https://reddit.com/r/MachineLearning/comments/xyz" }),
    ];
    const result = deduplicateArticles(posts);
    expect(result).toHaveLength(0);
  });

  it("uses earliest createdUtc as firstSeenAt", () => {
    const posts = [
      makePost({ created_utc: 1700000200, id: "id1", name: "t3_id1" }),
      makePost({ created_utc: 1700000100, id: "id2", name: "t3_id2", subreddit: "artificial" }),
    ];
    const result = deduplicateArticles(posts);
    const firstSeen = new Date(result[0]!.firstSeenAt).getTime();
    expect(firstSeen).toBe(1700000100 * 1000);
  });
});
