# Tasks: Reddit AI News Aggregator

**Input**: Design documents from `/specs/001-reddit-ai-news/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/feed-api.md, quickstart.md

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no shared dependencies on in-progress tasks)
- **[Story]**: Which user story this task belongs to (US1–US4)
- Exact file paths included in every task description

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Initialize the Next.js 15 project and configure tooling so all team members and story phases start from a consistent baseline.

- [x] T001 Initialize Next.js 15 project with TypeScript, App Router, and Tailwind CSS via `npx create-next-app@latest` at repository root
- [x] T002 Install additional runtime dependencies: `npm install normalize-url openai`
- [x] T003 [P] Configure TypeScript strict mode in `tsconfig.json` (`"strict": true`, `"noUncheckedIndexedAccess": true`)
- [x] T004 [P] Configure Jest + React Testing Library: create `jest.config.ts` and `jest.setup.ts` at repository root with Next.js Jest transform preset
- [x] T005 [P] Configure Playwright for end-to-end tests: create `playwright.config.ts` at repository root targeting `http://localhost:3000`
- [x] T006 [P] Create `.env.local.example` at repository root documenting all required environment variables: `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, `REDDIT_USERNAME`, `REDDIT_APP_NAME`, `OPENAI_API_KEY`, `FEED_REVALIDATE_SECONDS`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core shared types, library functions, and the Route Handler that ALL user stories depend on (US1, US2, US3) or reference (US4). No user story work can begin until this phase is complete.

**⚠️ CRITICAL**: US1, US2, and US3 all depend on the `/api/feed` Route Handler (T011). US4 (bookmarks) depends only on T007 (types). Complete this phase before starting story phases.

- [x] T007 Define all shared TypeScript interfaces in `src/types/index.ts`: `Article`, `ArticleSource`, `Category` (union type), `Subreddit` (union type), `FeedResponse`, `BookmarkEntry`, `BookmarksStore` — use exact field names from `data-model.md`
- [x] T008 [P] Implement URL normalization and deduplication in `src/lib/deduplicate.ts`: normalize URLs using `normalize-url` (strip fragments, tracking params `utm_*`/`fbclid`/`gclid`/`ref`, sort query params, strip trailing slash, strip `www.`/`m.`/AMP segments); deduplicate array of raw Reddit posts into `Map<string, Article>` merging sources and summing scores; export `deduplicateArticles(posts: RawPost[]): Article[]`
- [x] T009 [P] Implement hybrid categorization pipeline in `src/lib/categorize.ts`: rule-based classifier first (domain allowlists and title keyword patterns per category per `research.md` Decision 3); GPT-4o-mini fallback via OpenAI SDK for articles not matched by rules; export `categorizeArticle(title: string, domain: string, subreddit: string, flairText: string | null): Promise<Category>`
- [x] T010 Implement Reddit OAuth2 client in `src/lib/reddit.ts` (depends on T007): fetch application-only access token via `POST https://www.reddit.com/api/v1/access_token`; cache token in module scope until expiry; fetch up to 100 hot posts from a subreddit via `GET https://oauth.reddit.com/r/{subreddit}/hot.json?limit=100`; set `User-Agent` header; filter raw posts where `is_self === false` and `score >= 100`; log warning when `X-Ratelimit-Remaining < 10`; export `fetchSubredditPosts(subreddit: Subreddit): Promise<RawPost[]>`
- [x] T011 Implement `GET /api/feed` Route Handler in `src/app/api/feed/route.ts` (depends on T007, T008, T009, T010): call `fetchSubredditPosts` for all 5 subreddits concurrently via `Promise.allSettled`; pass fulfilled results to `deduplicateArticles`; call `categorizeArticle` for each deduplicated article; sort by `aggregateScore` descending; return `FeedResponse` JSON (200 with partial results on subreddit errors, 503 only when all fail); set `export const revalidate = 3600`

**Checkpoint**: `GET /api/feed` returns a valid `FeedResponse` with articles from multiple subreddits, deduplicated, categorized, filtered to score ≥ 100, and no self posts.

---

## Phase 3: User Story 1 — Browse Unified AI News Feed (Priority: P1) 🎯 MVP

**Goal**: User opens the app and sees a unified, scrollable feed of 25+ AI news articles from multiple subreddits, each showing title, source subreddit(s), category tag, score, and an external link.

**Independent Test**: Load `/` — verify articles from at least 3 subreddits appear, each card shows title/subreddit/category/score, clicking an article opens an external URL, duplicate URLs appear once with all subreddits attributed, at least 25 articles are present.

- [x] T012 [P] [US1] Create `ArticleCard` component in `src/components/ArticleCard.tsx`: accepts `Article` prop; renders title as external link (`target="_blank" rel="noopener noreferrer"`) to `canonicalUrl`; displays source subreddit badges (one per entry in `sources`), category tag, and `aggregateScore`; shows `sourceCount > 1` multi-source indicator when article appears in multiple subreddits
- [x] T013 [P] [US1] Create `LoadingState` component in `src/components/LoadingState.tsx`: accepts `isLoading: boolean`, `error: string | null`, and `children: React.ReactNode` props; renders a loading spinner overlay on top of children (children remain visible and scrollable) when `isLoading` is true; renders an inline error banner when `error` is non-null; renders children normally otherwise
- [x] T014 [US1] Create `FeedList` client component in `src/components/FeedList.tsx` (depends on T012, T013): accepts `initialArticles: Article[]` and `fetchedAt: string` props; renders the article list using `ArticleCard`; wraps content in `LoadingState`; no filtering logic yet (added in US2)
- [x] T015 [US1] Create feed page in `src/app/page.tsx` (depends on T011, T014): React Server Component; calls `/api/feed` and passes `articles` and `fetchedAt` to `FeedList`; handles 503 by passing an error prop; set `export const revalidate = 3600` to match Route Handler ISR cadence

**Checkpoint**: User Story 1 fully functional — `npm run dev`, open `http://localhost:3000`, see 25+ deduplicated articles from multiple subreddits with working external links.

---

## Phase 4: User Story 2 — Filter Feed by Subreddit or Category (Priority: P2)

**Goal**: User selects a subreddit or category filter to narrow the feed; can combine or clear filters; sees a "no articles found" message (not a blank screen) when the filter yields no results.

**Independent Test**: Apply subreddit filter → only articles from that subreddit shown; apply category filter → only matching category shown; clear all → full feed restored; apply filter with zero matches → "no articles found" message visible.

- [x] T016 [P] [US2] Create `FeedFilter` component in `src/components/FeedFilter.tsx`: renders a subreddit `<select>` (options: all 5 configured subreddits + "All") and a category `<select>` (options: 4 categories + "All"); renders a "Clear filters" button; accepts `onSubredditChange`, `onCategoryChange`, `onClear` callback props and current `selectedSubreddit` / `selectedCategory` values; updates in under 1 second (purely client-side callbacks, no network)
- [x] T017 [US2] Extend `FeedList` in `src/components/FeedList.tsx` to integrate `FeedFilter` (depends on T016): add `selectedSubreddit` and `selectedCategory` state; compute `filteredArticles` via `useMemo` filtering `initialArticles` by selected values; render `FeedFilter` above the article list; pass filtered articles to `ArticleCard` rendering
- [x] T018 [US2] Add empty state to `FeedList` in `src/components/FeedList.tsx`: when `filteredArticles.length === 0` and at least one filter is active, render a clear "No articles found for the selected filters." message in place of the article list (not a blank screen, per US2 acceptance scenario 4)

**Checkpoint**: User Story 2 fully functional — subreddit and category filters narrow feed independently; Clear restores full feed; zero-result filter shows message.

---

## Phase 5: User Story 3 — Refresh Feed for Latest Articles (Priority: P3)

**Goal**: User triggers a manual refresh and sees the feed update with new content; a loading indicator is shown over existing content during the fetch; a clear error message is shown (with content preserved) if the refresh fails.

**Independent Test**: Click Refresh → loading indicator appears, existing articles remain visible underneath; refresh completes → updated feed displayed; disconnect network, click Refresh → error message appears, previous content is preserved and still visible.

- [x] T019 [P] [US3] Create `RefreshButton` component in `src/components/RefreshButton.tsx`: button that calls `router.refresh()` on click; accepts `isPending: boolean` prop and shows a spinner/disabled state when pending; labels: "Refresh" (idle), "Refreshing…" (pending)
- [x] T020 [US3] Integrate `RefreshButton` into `FeedList` in `src/components/FeedList.tsx` (depends on T019): use `useTransition` to wrap `router.refresh()` call; pass `isPending` from transition to `RefreshButton`; pass `isPending` to `LoadingState` so loading overlay appears over existing article list (existing content stays visible, not replaced)
- [x] T021 [US3] Add 60-minute auto-refresh in `src/components/FeedList.tsx`: `useEffect` that sets a `setInterval` for 3,600,000ms and listens to `document.visibilitychange`; on interval tick or on `visibilityState === "visible"` if ≥ 60 min elapsed since last fetch (`fetchedAt` prop), call `router.refresh()` via transition; clear interval on unmount
- [x] T022 [US3] Wire error display for failed refresh in `src/app/page.tsx` and `src/components/FeedList.tsx`: pass `subredditErrors` from `FeedResponse` to `FeedList`; when Route Handler returns 503, render an error banner ("Could not load articles. Showing previously cached content." or similar) via `LoadingState`; when subreddit errors are partial, show a warning banner listing the unavailable subreddits

**Checkpoint**: User Story 3 fully functional — manual refresh shows loading overlay with existing content visible; auto-refresh fires after 60 min of inactivity; network errors produce error banner without losing the previous feed.

---

## Phase 6: User Story 4 — Bookmark Articles for Later Reading (Priority: P4)

**Goal**: User bookmarks an article from the feed (visual confirmation), navigates to a bookmarks view, and finds bookmarks still present after closing and reopening the app. Removing a bookmark removes it immediately.

**Independent Test**: Bookmark an article → button changes to bookmarked state; close and reopen browser → navigate to `/bookmarks`, article still present with correct title/category/subreddits; remove bookmark → immediately disappears from list; bookmarks page loads without a network connection.

- [x] T023 [US4] Implement localStorage bookmark utilities in `src/lib/bookmarks.ts`: `addBookmark(article: Article): void` (upsert by canonical URL, wraps `setItem` in `try/catch` for `QuotaExceededError`, calls provided `onQuotaError` callback); `removeBookmark(url: string): void`; `isBookmarked(url: string): boolean`; `getAllBookmarks(): BookmarkEntry[]` (sorted by `savedAt` descending); use `localStorage` key `ai_news_bookmarks` as `BookmarksStore`; export each function individually
- [x] T024 [P] [US4] Create `BookmarkButton` component in `src/components/BookmarkButton.tsx` (depends on T023): accepts `article: Article` prop; reads `isBookmarked(article.canonicalUrl)` on mount to set initial visual state; on click: toggle bookmark via `addBookmark`/`removeBookmark`; update button visual (filled icon = bookmarked, outline = not); show a brief confirmation toast ("Bookmarked" / "Removed") after toggle; handle `QuotaExceededError` by showing user-facing error message
- [x] T025 [US4] Integrate `BookmarkButton` into `ArticleCard` in `src/components/ArticleCard.tsx` (depends on T024): add `BookmarkButton` positioned within the card (e.g., top-right corner); pass the full `Article` object
- [x] T026 [US4] Create bookmarks page in `src/app/bookmarks/page.tsx` (depends on T023, T024): client component (`"use client"`); calls `getAllBookmarks()` on mount; renders a list of `BookmarkEntry` items showing title (as external link to `url`), category tag, and source subreddit labels; each entry has a remove button that calls `removeBookmark(url)` and updates local state immediately; renders "No bookmarks saved yet." when list is empty; add navigation link from feed page (`src/app/page.tsx`) to `/bookmarks`

**Checkpoint**: User Story 4 fully functional — bookmark/unbookmark from feed; `/bookmarks` shows saved articles with correct metadata; bookmarks persist across app restarts; works offline.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Test coverage, deployment configuration, and validation that all user stories work together.

- [x] T027 [P] Write unit tests for `src/lib/deduplicate.ts` in `tests/unit/deduplicate.test.ts`: test URL normalization (tracking param strip, fragment strip, www strip, AMP strip), deduplication (same URL from 2 subreddits → 1 article with 2 sources, summed score), score filter (< 100 excluded), self-post filter
- [x] T028 [P] Write unit tests for `src/lib/categorize.ts` in `tests/unit/categorize.test.ts`: test domain rules (arxiv.org → Research, github.com → Tools & Products), title keyword rules, fallback category on LLM error, correct GPT-4o-mini prompt structure (mock OpenAI client)
- [x] T029 [P] Write unit tests for `src/lib/bookmarks.ts` in `tests/unit/bookmarks.test.ts`: addBookmark, removeBookmark, isBookmarked, getAllBookmarks ordering, QuotaExceededError handling (mock localStorage)
- [ ] T030 [P] Write component tests for `src/components/ArticleCard.tsx` in `tests/component/ArticleCard.test.tsx`: renders title as external link, renders all source subreddit badges, renders category tag, renders aggregate score, shows multi-source indicator when sourceCount > 1
- [ ] T031 [P] Write component tests for `src/components/FeedFilter.tsx` in `tests/component/FeedFilter.test.tsx`: subreddit select calls onSubredditChange, category select calls onCategoryChange, Clear button calls onClear, all 5 subreddits and 4 categories appear as options
- [ ] T032 Write e2e test for primary feed flow in `tests/e2e/feed.spec.ts`: covers US1 acceptance scenarios — articles from ≥ 3 subreddits visible, each shows title/subreddit/category/score, external links open correctly, duplicate URLs appear once, ≥ 25 articles on initial load (use mock `/api/feed` response)
- [ ] T033 Write e2e test for filter flow in `tests/e2e/filter.spec.ts`: covers US2 acceptance scenarios — subreddit filter narrows feed, category filter narrows feed, clear restores full feed, empty filter result shows message
- [ ] T034 Write e2e test for bookmarks flow in `tests/e2e/bookmarks.spec.ts`: covers US4 acceptance scenarios — bookmark persists after page reload, bookmarks page shows saved article, removing bookmark removes it immediately
- [ ] T035 [P] Configure Vercel deployment: create `vercel.json` at repository root (if custom configuration needed); document all required environment variables in `quickstart.md` Vercel section; verify `FEED_REVALIDATE_SECONDS` override works via env var
- [ ] T036 Validate all `quickstart.md` test scenarios manually against the running app: run through each row in the "Key Behaviours to Verify Locally" table and confirm expected behaviour; fix any discrepancies found

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately; T003–T006 can all run in parallel after T001–T002
- **Foundational (Phase 2)**: Requires Phase 1 complete — T008 and T009 can run in parallel; T010 requires T007; T011 requires T007, T008, T009, T010
- **US1 (Phase 3)**: Requires T011 — T012 and T013 can run in parallel; T014 requires T012 + T013; T015 requires T014
- **US2 (Phase 4)**: Requires T014 — T016 can run in parallel with T017 setup; T017 requires T016; T018 requires T017
- **US3 (Phase 5)**: Requires T014 — T019 can run in parallel; T020 requires T019; T021 requires T020; T022 requires T020
- **US4 (Phase 6)**: Requires T007 (types) and T012 (ArticleCard) — T023 and T024 can run in parallel; T025 requires T024; T026 requires T023 + T024
- **Polish (Phase 7)**: Requires all story phases complete — T027–T031 and T035 can all run in parallel

### User Story Dependencies

| Story | Depends on | Can start after |
|-------|-----------|----------------|
| US1 (P1) | Phase 2 complete (T011) | Foundational checkpoint |
| US2 (P2) | US1 T014 (FeedList exists to extend) | US1 checkpoint |
| US3 (P3) | US1 T014 (FeedList exists to extend) | US1 checkpoint — parallel with US2 |
| US4 (P4) | Phase 2 T007 (types) + US1 T012 (ArticleCard exists to extend) | US1 checkpoint — parallel with US2, US3 |

US2, US3, and US4 can all begin as soon as US1 is complete. They do not depend on each other.

### Within Each User Story

- Parallel tasks ([P]) can start simultaneously
- Models/types before services, services before components, components before pages
- Each story's checkpoint must be reached before the next story begins (sequential) OR other stories can proceed in parallel if team capacity allows

---

## Parallel Execution Examples

### Phase 2: Foundational (can parallelize T008 + T009 while T007 is being written)

```
[parallel] T008 deduplicate.ts
[parallel] T009 categorize.ts
[sequential after T007 done] T010 reddit.ts
[sequential after T007+T008+T009+T010] T011 route.ts
```

### Phase 3: User Story 1

```
[parallel] T012 ArticleCard.tsx
[parallel] T013 LoadingState.tsx
[sequential after T012+T013] T014 FeedList.tsx
[sequential after T014] T015 page.tsx
```

### Phase 6: User Story 4

```
[parallel] T023 bookmarks.ts
[parallel] T024 BookmarkButton.tsx
[sequential after T024] T025 ArticleCard.tsx (add BookmarkButton)
[sequential after T023+T024] T026 bookmarks/page.tsx
```

### Phase 7: Polish (all [P] tasks fully parallel)

```
[parallel] T027 + T028 + T029 + T030 + T031 + T035
[sequential after all above] T032 + T033 + T034
[sequential last] T036
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (**critical — blocks all stories**)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Load `http://localhost:3000`, confirm 25+ articles from multiple subreddits with external links, deduplication working, categories assigned
5. Deploy to Vercel to validate ISR and live Reddit API integration

### Incremental Delivery

1. Setup + Foundational → Route Handler live, feed data confirmed
2. **US1** → Users can browse unified feed (MVP deployed)
3. **US2** → Users can filter by subreddit/category (UX improvement)
4. **US3** → Users can refresh on demand (content freshness)
5. **US4** → Users can bookmark for later (persistence feature)
6. Each story delivers value independently; no story breaks previous stories

### Parallel Team Strategy

After Foundational phase completes:
- Developer A → US1 (feed display)
- Developer B → US4 (bookmarks — only needs types + ArticleCard integration point)
- US2 and US3 start after US1 (both extend FeedList)

---

## Notes

- Tests are NOT requested in the spec — test tasks in Phase 7 are supplementary and can be deferred
- All [P] tasks target different files; verify no two parallel tasks edit the same file
- `src/lib/reddit.ts` is `server-only` — never import it from a client component
- `src/lib/bookmarks.ts` is client-only (uses `localStorage`) — never import it from an RSC
- Each user story checkpoint is an independently deployable increment; validate before proceeding
- US2 and US3 both modify `src/components/FeedList.tsx` — if worked in parallel, use a shared branch or coordinate carefully to avoid conflicts
