"use client";

import type { Category, Subreddit } from "@/types";
import { CATEGORIES, SUBREDDITS, SUBREDDIT_DISPLAY } from "@/types";

interface FeedFilterProps {
  selectedSubreddit: Subreddit | "";
  selectedCategory: Category | "";
  onSubredditChange: (value: Subreddit | "") => void;
  onCategoryChange: (value: Category | "") => void;
  onClear: () => void;
}

export function FeedFilter({
  selectedSubreddit,
  selectedCategory,
  onSubredditChange,
  onCategoryChange,
  onClear,
}: FeedFilterProps) {
  const hasFilter = selectedSubreddit !== "" || selectedCategory !== "";

  return (
    <div className="flex flex-wrap items-center gap-3 py-3">
      {/* Subreddit filter */}
      <select
        value={selectedSubreddit}
        onChange={(e) => onSubredditChange(e.target.value as Subreddit | "")}
        className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        aria-label="Filter by subreddit"
      >
        <option value="">All subreddits</option>
        {SUBREDDITS.map((sub) => (
          <option key={sub} value={sub}>
            {SUBREDDIT_DISPLAY[sub]}
          </option>
        ))}
      </select>

      {/* Category filter */}
      <select
        value={selectedCategory}
        onChange={(e) => onCategoryChange(e.target.value as Category | "")}
        className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        aria-label="Filter by category"
      >
        <option value="">All categories</option>
        {CATEGORIES.map((cat) => (
          <option key={cat} value={cat}>
            {cat}
          </option>
        ))}
      </select>

      {/* Clear button */}
      {hasFilter && (
        <button
          onClick={onClear}
          className="text-sm text-gray-500 hover:text-gray-700 underline transition-colors"
          aria-label="Clear all filters"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}
