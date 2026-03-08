"use client";

import { useState, useTransition, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import type { Article, Category, Subreddit } from "@/types";
import { ArticleCard } from "./ArticleCard";
import { FeedFilter } from "./FeedFilter";
import { LoadingState } from "./LoadingState";
import { RefreshButton } from "./RefreshButton";

const AUTO_REFRESH_INTERVAL = 60 * 60 * 1000; // 60 minutes in ms

interface FeedListProps {
  initialArticles: Article[];
  fetchedAt: string;
  subredditErrors?: Subreddit[];
  errorMessage?: string;
}

export function FeedList({
  initialArticles,
  fetchedAt,
  subredditErrors = [],
  errorMessage,
}: FeedListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedSubreddit, setSelectedSubreddit] = useState<Subreddit | "">(
    "",
  );
  const [selectedCategory, setSelectedCategory] = useState<Category | "">("");
  const [refreshError, setRefreshError] = useState<string | null>(
    errorMessage ?? null,
  );
  const lastFetchRef = useRef(new Date(fetchedAt).getTime());

  // Client-side filtering (US2) — runs in <1s in-memory (SC-005)
  const filteredArticles = useMemo(() => {
    return initialArticles.filter((article) => {
      if (
        selectedSubreddit &&
        !article.sources.some((s) => s.subreddit === selectedSubreddit)
      ) {
        return false;
      }
      if (selectedCategory && article.category !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [initialArticles, selectedSubreddit, selectedCategory]);

  function handleRefresh() {
    setRefreshError(null);
    startTransition(() => {
      router.refresh();
      lastFetchRef.current = Date.now();
    });
  }

  function handleClearFilters() {
    setSelectedSubreddit("");
    setSelectedCategory("");
  }

  // 60-minute auto-refresh + Page Visibility API (US3)
  useEffect(() => {
    const interval = setInterval(() => {
      if (Date.now() - lastFetchRef.current >= AUTO_REFRESH_INTERVAL) {
        handleRefresh();
      }
    }, AUTO_REFRESH_INTERVAL);

    function handleVisibilityChange() {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastFetchRef.current >= AUTO_REFRESH_INTERVAL
      ) {
        handleRefresh();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasFilter = selectedSubreddit !== "" || selectedCategory !== "";

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <FeedFilter
          selectedSubreddit={selectedSubreddit}
          selectedCategory={selectedCategory}
          onSubredditChange={setSelectedSubreddit}
          onCategoryChange={setSelectedCategory}
          onClear={handleClearFilters}
        />
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-400 hidden sm:block">
            {initialArticles.length} articles
          </span>
          <RefreshButton isPending={isPending} onClick={handleRefresh} />
        </div>
      </div>

      {/* Partial subreddit failure warning */}
      {subredditErrors.length > 0 && (
        <div className="mb-4 px-4 py-2 rounded-lg bg-yellow-50 border border-yellow-200 text-yellow-700 text-sm">
          Could not load {subredditErrors.map((s) => `r/${s}`).join(", ")}.
          Showing available articles.
        </div>
      )}

      <LoadingState isLoading={isPending} error={refreshError}>
        {filteredArticles.length === 0 && hasFilter ? (
          <div className="py-20 text-center text-gray-400">
            <p className="text-base">No articles found for the selected filters.</p>
            <button
              onClick={handleClearFilters}
              className="mt-3 text-sm text-blue-600 hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="py-20 text-center text-gray-400">
            <p>No articles available. Try refreshing.</p>
          </div>
        ) : (
          <ol className="space-y-3">
            {filteredArticles.map((article) => (
              <li key={article.canonicalUrl}>
                <ArticleCard article={article} />
              </li>
            ))}
          </ol>
        )}
      </LoadingState>
    </div>
  );
}
