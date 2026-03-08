import { render, screen, fireEvent, act } from "@testing-library/react";
import { ArticleCard } from "@/components/ArticleCard";
import type { Article } from "@/types";

// Mock localStorage for BookmarkButton
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
  };
})();
Object.defineProperty(global, "localStorage", { value: localStorageMock, writable: true });

function makeArticle(overrides: Partial<Article> = {}): Article {
  return {
    canonicalUrl: "https://arxiv.org/abs/2301.00001",
    title: "Attention Is All You Need",
    domain: "arxiv.org",
    category: "Research",
    aggregateScore: 1234,
    sourceCount: 1,
    sources: [
      {
        subreddit: "MachineLearning",
        redditPostId: "abc123",
        redditPermalink: "/r/MachineLearning/comments/abc123/test",
        score: 1234,
        createdUtc: 1700000000,
        flairText: null,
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

describe("ArticleCard", () => {
  describe("title link", () => {
    it("renders the article title", () => {
      render(<ArticleCard article={makeArticle()} />);
      expect(screen.getByText("Attention Is All You Need")).toBeInTheDocument();
    });

    it("links to the canonical URL", () => {
      render(<ArticleCard article={makeArticle()} />);
      const link = screen.getByRole("link", { name: /Attention Is All You Need/i });
      expect(link).toHaveAttribute("href", "https://arxiv.org/abs/2301.00001");
    });

    it("opens in a new tab with noopener", () => {
      render(<ArticleCard article={makeArticle()} />);
      const link = screen.getByRole("link", { name: /Attention Is All You Need/i });
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    });
  });

  describe("metadata", () => {
    it("displays the domain", () => {
      render(<ArticleCard article={makeArticle()} />);
      expect(screen.getByText("arxiv.org")).toBeInTheDocument();
    });

    it("displays the category badge", () => {
      render(<ArticleCard article={makeArticle()} />);
      expect(screen.getByText("Research")).toBeInTheDocument();
    });

    it("applies the correct color class for Research category", () => {
      render(<ArticleCard article={makeArticle({ category: "Research" })} />);
      const badge = screen.getByText("Research");
      expect(badge.className).toContain("bg-purple-100");
      expect(badge.className).toContain("text-purple-700");
    });

    it("applies the correct color class for Tools & Products category", () => {
      render(<ArticleCard article={makeArticle({ category: "Tools & Products" })} />);
      const badge = screen.getByText("Tools & Products");
      expect(badge.className).toContain("bg-green-100");
    });

    it("applies the correct color class for News & Announcements category", () => {
      render(<ArticleCard article={makeArticle({ category: "News & Announcements" })} />);
      const badge = screen.getByText("News & Announcements");
      expect(badge.className).toContain("bg-blue-100");
    });

    it("applies the correct color class for Discussion & Opinion category", () => {
      render(<ArticleCard article={makeArticle({ category: "Discussion & Opinion" })} />);
      const badge = screen.getByText("Discussion & Opinion");
      expect(badge.className).toContain("bg-orange-100");
    });

    it("displays the aggregate score formatted with locale", () => {
      render(<ArticleCard article={makeArticle({ aggregateScore: 1234 })} />);
      // toLocaleString output depends on locale; check number is present
      expect(screen.getByText(/1[,.]?234/)).toBeInTheDocument();
    });

    it("displays source subreddit as a link", () => {
      render(<ArticleCard article={makeArticle()} />);
      const subredditLink = screen.getByRole("link", { name: "r/MachineLearning" });
      expect(subredditLink).toHaveAttribute(
        "href",
        "https://reddit.com/r/MachineLearning/comments/abc123/test"
      );
      expect(subredditLink).toHaveAttribute("target", "_blank");
    });
  });

  describe("multi-source indicator", () => {
    it("does not show subreddit count badge for single source", () => {
      render(<ArticleCard article={makeArticle({ sourceCount: 1 })} />);
      expect(screen.queryByText(/subreddit/)).not.toBeInTheDocument();
    });

    it("shows subreddit count badge when sourceCount > 1", () => {
      render(
        <ArticleCard
          article={makeArticle({
            sourceCount: 3,
            sources: [
              {
                subreddit: "MachineLearning",
                redditPostId: "p1",
                redditPermalink: "/r/MachineLearning/comments/p1/",
                score: 500,
                createdUtc: 1700000000,
                flairText: null,
              },
              {
                subreddit: "artificial",
                redditPostId: "p2",
                redditPermalink: "/r/artificial/comments/p2/",
                score: 400,
                createdUtc: 1700000001,
                flairText: null,
              },
              {
                subreddit: "LocalLLaMA",
                redditPostId: "p3",
                redditPermalink: "/r/LocalLLaMA/comments/p3/",
                score: 334,
                createdUtc: 1700000002,
                flairText: null,
              },
            ],
          })}
        />
      );
      expect(screen.getByText("3 subreddits")).toBeInTheDocument();
    });
  });

  describe("bookmark button", () => {
    it("renders the bookmark button", () => {
      render(<ArticleCard article={makeArticle()} />);
      expect(screen.getByRole("button", { name: "Bookmark article" })).toBeInTheDocument();
    });

    it("toggles bookmark state on click", async () => {
      render(<ArticleCard article={makeArticle()} />);
      const btn = screen.getByRole("button", { name: "Bookmark article" });
      await act(async () => { fireEvent.click(btn); });
      expect(screen.getByRole("button", { name: "Remove bookmark" })).toBeInTheDocument();
    });
  });
});
