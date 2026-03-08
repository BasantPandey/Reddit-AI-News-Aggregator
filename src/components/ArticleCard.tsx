import type { Article } from "@/types";
import { SUBREDDIT_DISPLAY } from "@/types";
import { BookmarkButton } from "./BookmarkButton";

const CATEGORY_COLORS: Record<string, string> = {
  Research: "bg-purple-100 text-purple-700",
  "Tools & Products": "bg-green-100 text-green-700",
  "News & Announcements": "bg-blue-100 text-blue-700",
  "Discussion & Opinion": "bg-orange-100 text-orange-700",
};

interface ArticleCardProps {
  article: Article;
}

export function ArticleCard({ article }: ArticleCardProps) {
  const categoryColor =
    CATEGORY_COLORS[article.category] ?? "bg-gray-100 text-gray-700";

  return (
    <article className="bg-white border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          {/* Title — external link */}
          <a
            href={article.canonicalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-base font-medium text-gray-900 hover:text-blue-600 transition-colors leading-snug line-clamp-2"
          >
            {article.title}
          </a>

          {/* Meta row */}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
            {/* Domain */}
            <span className="text-gray-400">{article.domain}</span>

            {/* Category tag */}
            <span
              className={`px-2 py-0.5 rounded-full font-medium ${categoryColor}`}
            >
              {article.category}
            </span>

            {/* Score */}
            <span className="flex items-center gap-1">
              <svg
                className="w-3 h-3"
                fill="currentColor"
                viewBox="0 0 20 20"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                  clipRule="evenodd"
                />
              </svg>
              {article.aggregateScore.toLocaleString()}
            </span>

            {/* Source subreddits */}
            <span className="flex flex-wrap gap-1">
              {article.sources.map((s) => (
                <a
                  key={s.redditPostId}
                  href={`https://reddit.com${s.redditPermalink}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-400 hover:text-blue-500 transition-colors"
                >
                  {SUBREDDIT_DISPLAY[s.subreddit]}
                </a>
              ))}
            </span>

            {/* Multi-source indicator */}
            {article.sourceCount > 1 && (
              <span className="px-1.5 py-0.5 rounded bg-yellow-50 text-yellow-600 text-xs font-medium">
                {article.sourceCount} subreddits
              </span>
            )}
          </div>
        </div>

        {/* Bookmark button */}
        <BookmarkButton article={article} />
      </div>
    </article>
  );
}
