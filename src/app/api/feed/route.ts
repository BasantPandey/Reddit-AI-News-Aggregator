import { NextResponse } from "next/server";
import type { Article, FeedResponse, Subreddit } from "@/types";
import { SUBREDDITS } from "@/types";
import { fetchSubredditPosts } from "@/lib/reddit";
import { deduplicateArticles } from "@/lib/deduplicate";
import { categorizeArticle } from "@/lib/categorize";

// ISR: revalidate feed every 60 minutes (FR-007)
export const revalidate = 3600;

export async function GET(): Promise<NextResponse<FeedResponse | { error: string; subredditErrors: Subreddit[] }>> {
  const fetchedAt = new Date().toISOString();
  const subredditsPolled: Subreddit[] = [];
  const subredditErrors: Subreddit[] = [];

  // Fetch all 5 subreddits concurrently — partial failure is acceptable (SC-006)
  const results = await Promise.allSettled(
    SUBREDDITS.map((sub) => fetchSubredditPosts(sub)),
  );

  const allPosts = [];
  for (let i = 0; i < results.length; i++) {
    const result = results[i]!;
    const sub = SUBREDDITS[i]!;
    if (result.status === "fulfilled") {
      subredditsPolled.push(sub);
      allPosts.push(...result.value);
    } else {
      console.error(`[feed] Failed to fetch r/${sub}:`, result.reason);
      subredditErrors.push(sub);
    }
  }

  // If ALL subreddits failed, return 503
  if (subredditsPolled.length === 0) {
    return NextResponse.json(
      {
        error: "All subreddit fetches failed",
        subredditErrors,
      },
      { status: 503 },
    );
  }

  // Deduplicate by canonical URL (FR-005)
  const deduped = deduplicateArticles(allPosts);

  // Categorize each article (FR-004) — run concurrently for speed
  const categorized: Article[] = await Promise.all(
    deduped.map(async (article) => {
      const topSource = article.sources.reduce((a, b) =>
        a.score >= b.score ? a : b,
      );
      const category = await categorizeArticle(
        article.title,
        article.domain,
        topSource.subreddit,
        topSource.flairText,
      );
      return { ...article, category };
    }),
  );

  // Sort by aggregateScore descending (already sorted by deduplicate, but re-sort after category assignment)
  categorized.sort((a, b) => b.aggregateScore - a.aggregateScore);

  const response: FeedResponse = {
    articles: categorized,
    fetchedAt,
    subredditsPolled,
    subredditErrors,
  };

  return NextResponse.json(response);
}
