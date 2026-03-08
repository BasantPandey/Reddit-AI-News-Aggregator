"use client";

import { useState, useEffect } from "react";
import type { Article } from "@/types";
import { addBookmark, removeBookmark, isBookmarked } from "@/lib/bookmarks";

interface BookmarkButtonProps {
  article: Article;
}

export function BookmarkButton({ article }: BookmarkButtonProps) {
  const [saved, setSaved] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [quotaError, setQuotaError] = useState(false);

  // Initialise from localStorage on mount
  useEffect(() => {
    setSaved(isBookmarked(article.canonicalUrl));
  }, [article.canonicalUrl]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  }

  function handleToggle() {
    if (saved) {
      removeBookmark(article.canonicalUrl);
      setSaved(false);
      showToast("Removed");
    } else {
      const ok = addBookmark(article);
      if (ok) {
        setSaved(true);
        showToast("Bookmarked");
      } else {
        setQuotaError(true);
        setTimeout(() => setQuotaError(false), 4000);
      }
    }
  }

  return (
    <div className="relative flex-shrink-0">
      <button
        onClick={handleToggle}
        aria-label={saved ? "Remove bookmark" : "Bookmark article"}
        className={`p-1.5 rounded-full transition-colors ${
          saved
            ? "text-blue-600 hover:text-blue-700"
            : "text-gray-300 hover:text-gray-500"
        }`}
      >
        <svg
          className="w-5 h-5"
          fill={saved ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth={1.5}
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z"
          />
        </svg>
      </button>

      {/* Toast confirmation */}
      {toast && (
        <span className="absolute right-0 top-8 z-20 whitespace-nowrap rounded bg-gray-800 text-white text-xs px-2 py-1 shadow">
          {toast}
        </span>
      )}

      {/* Quota error */}
      {quotaError && (
        <span className="absolute right-0 top-8 z-20 whitespace-nowrap rounded bg-red-700 text-white text-xs px-2 py-1 shadow">
          Storage full — cannot bookmark
        </span>
      )}
    </div>
  );
}
