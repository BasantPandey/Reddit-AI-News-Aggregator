import type { RawPost, Subreddit } from "@/types";
import { SUBREDDITS } from "@/types";

// server-only — never import this from a client component

const REDDIT_BASE = "https://oauth.reddit.com";
const TOKEN_URL = "https://www.reddit.com/api/v1/access_token";
const MIN_SCORE = 100; // FR-010
const POST_LIMIT = 100;

// Module-level token cache (per serverless function instance)
let cachedToken: string | null = null;
let tokenExpiry = 0;

function userAgent(): string {
  const app = process.env["REDDIT_APP_NAME"] ?? "reddit-ai-news";
  const user = process.env["REDDIT_USERNAME"] ?? "unknown";
  return `web:${app}:v1.0 (by /u/${user})`;
}

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;

  const clientId = process.env["REDDIT_CLIENT_ID"];
  const clientSecret = process.env["REDDIT_CLIENT_SECRET"];

  if (!clientId || !clientSecret) {
    throw new Error(
      "Missing REDDIT_CLIENT_ID or REDDIT_CLIENT_SECRET environment variables",
    );
  }

  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString(
    "base64",
  );

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "User-Agent": userAgent(),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) {
    throw new Error(`Reddit token fetch failed: ${res.status} ${res.statusText}`);
  }

  const data = (await res.json()) as {
    access_token: string;
    expires_in: number;
  };

  cachedToken = data.access_token;
  // Expire 60 seconds early to be safe
  tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return cachedToken;
}

function checkRateLimit(headers: Headers): void {
  const remaining = headers.get("X-Ratelimit-Remaining");
  const reset = headers.get("X-Ratelimit-Reset");
  if (remaining && parseFloat(remaining) < 10) {
    console.warn(
      `[reddit] Rate limit low: ${remaining} requests remaining, resets in ${reset}s`,
    );
  }
}

function isRedditInternal(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return (
      hostname === "reddit.com" ||
      hostname.endsWith(".reddit.com") ||
      hostname === "redd.it"
    );
  } catch {
    return true; // treat malformed URLs as internal
  }
}

/**
 * Fetch up to 100 hot posts from a subreddit and return qualifying raw posts.
 * Filters: is_self === false AND score >= MIN_SCORE AND external URL (FR-002, FR-010)
 */
export async function fetchSubredditPosts(
  subreddit: Subreddit,
): Promise<RawPost[]> {
  const token = await getAccessToken();
  const url = `${REDDIT_BASE}/r/${subreddit}/hot.json?limit=${POST_LIMIT}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      "User-Agent": userAgent(),
    },
    // 10 second timeout
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(
      `Reddit API error for r/${subreddit}: ${res.status} ${res.statusText}`,
    );
  }

  checkRateLimit(res.headers);

  const json = (await res.json()) as {
    data: {
      children: Array<{ data: Record<string, unknown> }>;
    };
  };

  const posts: RawPost[] = [];

  for (const child of json.data.children) {
    const d = child.data;
    const isSelf = d["is_self"] as boolean;
    const score = d["score"] as number;
    const url = d["url"] as string;

    // Apply filters: FR-002 (external links only) + FR-010 (score ≥ 100)
    if (isSelf) continue;
    if (score < MIN_SCORE) continue;
    if (isRedditInternal(url)) continue;

    posts.push({
      title: d["title"] as string,
      url,
      score,
      subreddit,
      created_utc: d["created_utc"] as number,
      is_self: isSelf,
      domain: d["domain"] as string,
      name: d["name"] as string,
      permalink: d["permalink"] as string,
      id: d["id"] as string,
      link_flair_text: (d["link_flair_text"] as string | null) ?? null,
    });
  }

  return posts;
}

// Re-export SUBREDDITS for use in the Route Handler
export { SUBREDDITS };
