# Implementation Plan: Reddit AI News Aggregator

**Branch**: `001-reddit-ai-news` | **Date**: 2026-03-07 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/001-reddit-ai-news/spec.md`

## Summary

Build a Next.js 15 (App Router) web application that fetches, deduplicates, categorizes, and displays AI news articles from 5 Reddit subreddits (r/MachineLearning, r/artificial, r/LocalLLaMA, r/OpenAI, r/singularity). A server-side Route Handler proxies Reddit OAuth2 API calls (bypassing browser CORS restrictions), caches the normalized feed via ISR every 60 minutes, and exposes it to a React frontend. Client-side filtering, manual refresh via `router.refresh()`, and `localStorage` bookmarks complete the feature set.

## Technical Context

**Language/Version**: TypeScript 5.x
**Primary Dependencies**: Next.js 15 (App Router), React 19, `normalize-url` (URL canonicalization), OpenAI SDK (`gpt-4o-mini` for categorization fallback)
**Storage**: Browser `localStorage` (bookmarks); Next.js data cache with ISR (feed, 60-min revalidation)
**Testing**: Jest + React Testing Library (unit/component), Playwright (e2e)
**Target Platform**: Web (modern browsers: Chrome 100+, Firefox 100+, Safari 15+); deployed on Vercel
**Project Type**: Web application
**Performance Goals**: Feed available < 5s on first load (via ISR pre-rendering, SC-001); filter/clear updates < 1s client-side in-memory (SC-005)
**Constraints**: No server-side user state; no user accounts; bookmarks offline-accessible via `localStorage` (SC-007); Reddit OAuth2 credentials server-side only (never exposed to client)
**Scale/Scope**: 5 subreddits; up to 500 raw posts per refresh cycle (100 per subreddit); deduplicated to ~100–250 articles; single-user device bookmarks

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

The project constitution (`.specify/memory/constitution.md`) is an unfilled template — no enforced gates exist. No violations to evaluate.

*Post-Design Re-check*: No constitution constraints apply. Design proceeds without gate violations.

## Project Structure

### Documentation (this feature)

```text
specs/001-reddit-ai-news/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── feed-api.md      # /api/feed Route Handler contract
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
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
├── component/                     # Jest + React Testing Library: components/
└── e2e/                           # Playwright: full user flows
```

**Structure Decision**: Single Next.js project. No separate backend service — Reddit API proxying is handled by Next.js Route Handlers (serverless functions on Vercel), eliminating the need for a standalone backend deployment while solving the CORS constraint.
