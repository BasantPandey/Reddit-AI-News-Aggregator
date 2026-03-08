"use client";

import { useState, useEffect } from "react";
import type { BookmarkEntry } from "@/types";
import { getAllBookmarks, removeBookmark } from "@/lib/bookmarks";

const CATEGORY_COLORS: Record<string, string> = {
  Research: "bg-purple-100 text-purple-700",
  "Tools & Products": "bg-green-100 text-green-700",
  "News & Announcements": "bg-blue-100 text-blue-700",
  "Discussion & Opinion": "bg-orange-100 text-orange-700",
};

export default function BookmarksPage() {
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setBookmarks(getAllBookmarks());
    setLoaded(true);
  }, []);

  function handleRemove(url: string) {
    removeBookmark(url);
    setBookmarks((prev) => prev.filter((b) => b.url !== url));
  }

  if (!loaded) {
    return (
      <div className="py-20 text-center text-gray-400 text-sm">Loading…</div>
    );
  }

  return (
    <div>
      <h2 className="text-lg font-medium mb-4">
        Bookmarks
        {bookmarks.length > 0 && (
          <span className="ml-2 text-sm font-normal text-gray-400">
            {bookmarks.length}
          </span>
        )}
      </h2>

      {bookmarks.length === 0 ? (
        <div className="py-20 text-center text-gray-400">
          <p className="text-base">No bookmarks saved yet.</p>
          <a href="/" className="mt-3 inline-block text-sm text-blue-600 hover:underline">
            Browse the feed
          </a>
        </div>
      ) : (
        <ol className="space-y-3">
          {bookmarks.map((bookmark) => {
            const colorClass =
              CATEGORY_COLORS[bookmark.category] ?? "bg-gray-100 text-gray-700";
            return (
              <li
                key={bookmark.url}
                className="bg-white border border-gray-200 rounded-lg p-4 flex items-start justify-between gap-3"
              >
                <div className="flex-1 min-w-0">
                  <a
                    href={bookmark.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-base font-medium text-gray-900 hover:text-blue-600 transition-colors leading-snug line-clamp-2"
                  >
                    {bookmark.title}
                  </a>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                    <span className={`px-2 py-0.5 rounded-full font-medium ${colorClass}`}>
                      {bookmark.category}
                    </span>
                    {bookmark.subreddits.map((sub) => (
                      <span key={sub} className="text-gray-400">
                        {sub}
                      </span>
                    ))}
                    <span className="text-gray-300">
                      {new Date(bookmark.savedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handleRemove(bookmark.url)}
                  aria-label="Remove bookmark"
                  className="flex-shrink-0 p-1.5 text-gray-300 hover:text-red-500 transition-colors rounded"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
