# Quickstart: Reddit AI News Aggregator

**Branch**: `001-reddit-ai-news` | **Date**: 2026-03-07

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | 20+ | Runtime |
| npm | 10+ | Package management |
| Reddit API credentials | — | OAuth2 application-only access |
| OpenAI API key | — | GPT-4o-mini for categorization fallback |

### Obtain Reddit API credentials

1. Go to [reddit.com/prefs/apps](https://www.reddit.com/prefs/apps)
2. Click **"create another app..."**
3. Select type: **script**
4. Set redirect URI: `http://localhost:3000`
5. Note your **Client ID** (shown under app name) and **Client Secret**

> As of 2025, Reddit requires an access request for high-volume API use. For development (< 60 req/min), existing credentials work without approval.

---

## Environment Variables

Create `.env.local` at the repository root:

```env
# Reddit OAuth2 (application-only / script app)
REDDIT_CLIENT_ID=your_client_id_here
REDDIT_CLIENT_SECRET=your_client_secret_here
REDDIT_USERNAME=your_reddit_username_here
REDDIT_APP_NAME=reddit-ai-news

# OpenAI (for article categorization fallback)
OPENAI_API_KEY=sk-...

# Optional: override default 60-minute revalidation (seconds)
# FEED_REVALIDATE_SECONDS=3600
```

**Never commit `.env.local`** — it is in `.gitignore` by default with Next.js.

---

## Local Setup

```bash
# Clone and enter the repo
git clone <repo-url>
cd <repo-dir>

# Install dependencies
npm install

# Start the development server
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

In development, the Route Handler (`/api/feed`) fetches live from Reddit on every request (no ISR caching). This makes local iteration fast without waiting for revalidation.

---

## Project Structure

```
src/
├── app/
│   ├── page.tsx                   # Feed page (ISR, revalidate=3600)
│   ├── bookmarks/
│   │   └── page.tsx               # Bookmarks view
│   └── api/
│       └── feed/
│           └── route.ts           # Reddit API proxy Route Handler
├── components/
│   ├── ArticleCard.tsx            # Article display card
│   ├── FeedFilter.tsx             # Subreddit/category filter controls
│   ├── FeedList.tsx               # Client component: filter + render feed
│   ├── BookmarkButton.tsx         # Bookmark toggle
│   ├── RefreshButton.tsx          # Manual refresh trigger
│   └── LoadingState.tsx           # Loading/error states
├── lib/
│   ├── reddit.ts                  # Reddit API client (server-only)
│   ├── categorize.ts              # Hybrid categorization (rules + GPT-4o-mini)
│   ├── deduplicate.ts             # URL normalization + deduplication
│   └── bookmarks.ts               # localStorage bookmark utilities
└── types/
    └── index.ts                   # Shared TypeScript interfaces

tests/
├── unit/                          # Jest: lib/ functions
├── component/                     # Jest + React Testing Library
└── e2e/                           # Playwright
```

---

## Running Tests

```bash
# Unit + component tests
npm test

# Watch mode
npm run test:watch

# End-to-end (requires dev server running)
npx playwright test
```

---

## Deployment (Vercel)

```bash
# Install Vercel CLI
npm install -g vercel

# Deploy (first time: follow prompts to link project)
vercel

# Set environment variables in Vercel dashboard or via CLI:
vercel env add REDDIT_CLIENT_ID
vercel env add REDDIT_CLIENT_SECRET
vercel env add REDDIT_USERNAME
vercel env add REDDIT_APP_NAME
vercel env add OPENAI_API_KEY
```

ISR revalidation runs automatically on Vercel. The feed page rebuilds in the background every 60 minutes; users always receive the cached pre-built page.

---

## Key Behaviours to Verify Locally

| Scenario | How to test |
|----------|-------------|
| Feed loads with articles from multiple subreddits | Open `/` — check subreddit badges on cards |
| Subreddit filter narrows feed | Select a subreddit from the filter UI |
| Category filter works | Select a category; verify only matching articles show |
| Clear filters restores full feed | Press "Clear" after filtering |
| Manual refresh shows loading state | Click Refresh; observe loading indicator over existing content |
| Bookmark persists across reload | Bookmark an article; reload page; check bookmarks view |
| Bookmark removed immediately | Remove a bookmark; verify it disappears from bookmarks view |
| No articles when filter yields empty | Apply a filter that returns 0 results; verify "no articles found" message |

---

## Rate Limit Notes

The Route Handler fetches 5 subreddits per cycle (5 requests). With OAuth2 credentials (60 req/min limit), this is well within bounds. The handler reads `X-Ratelimit-Remaining` from Reddit's response headers and logs a warning if remaining < 10.

During local development, fetching on every page reload may exhaust unauthenticated limits if credentials are not set. Always configure `.env.local` before developing.
