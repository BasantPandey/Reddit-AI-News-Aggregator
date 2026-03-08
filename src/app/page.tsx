import type { FeedResponse } from "@/types";
import { FeedList } from "@/components/FeedList";

// ISR: revalidate every 60 minutes (FR-007, SC-001)
export const revalidate = 3600;

async function getFeed(): Promise<FeedResponse | null> {
  try {
    const baseUrl = process.env["VERCEL_URL"]
      ? `https://${process.env["VERCEL_URL"]}`
      : "http://localhost:3000";

    const res = await fetch(`${baseUrl}/api/feed`, {
      next: { revalidate: 3600 },
    });

    if (!res.ok) return null;
    return res.json() as Promise<FeedResponse>;
  } catch {
    return null;
  }
}

export default async function FeedPage() {
  const feed = await getFeed();

  if (!feed) {
    return (
      <div>
        <h2 className="text-lg font-medium mb-4">Latest AI News</h2>
        <FeedList
          initialArticles={[]}
          fetchedAt={new Date().toISOString()}
          errorMessage="Could not load articles. Check your connection and refresh."
        />
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-lg font-medium mb-1">Latest AI News</h2>
      <p className="text-xs text-gray-400 mb-4">
        {feed.articles.length} articles from{" "}
        {feed.subredditsPolled.map((s) => `r/${s}`).join(", ")}
      </p>
      <FeedList
        initialArticles={feed.articles}
        fetchedAt={feed.fetchedAt}
        subredditErrors={feed.subredditErrors}
      />
    </div>
  );
}
