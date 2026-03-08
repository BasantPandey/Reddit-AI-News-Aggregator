# Non-Functional Requirements Checklist: Reddit AI News Aggregator

**Purpose**: Validate the quality, completeness, and measurability of non-functional requirements — accessibility, performance, browser compatibility, security, and offline/resilience. The spec defines 3 performance success criteria (SC-001, SC-004, SC-005) but is entirely silent on accessibility, browser support, security constraints, and offline-feed behaviour.
**Created**: 2026-03-08
**Feature**: [spec.md](../spec.md)

**Note**: This checklist tests whether NFRs are *written* correctly — not whether the implementation satisfies them.

---

## Performance Requirements

- [ ] CHK001 - Are the measurement conditions for SC-001 ("25 articles within 5 seconds") explicitly defined — e.g., cold start vs. warm ISR cache, network tier (broadband vs. 3G), device class? [Clarity, Spec §SC-001]
- [ ] CHK002 - Is the 5-second load target in SC-001 decomposed into observable web performance metrics (e.g., LCP, TTFB, FCP), or does it remain an unmeasurable end-to-end wall-clock threshold? [Measurability, Spec §SC-001]
- [ ] CHK003 - Are performance requirements specified for the bookmarks view load time? The spec defines SC-001 for the feed page only; no analogous SLA exists for `/bookmarks`. [Gap]
- [ ] CHK004 - Is a minimum viable feed size defined for partial-failure scenarios? SC-006 requires the feed to load when one subreddit fails, but no lower bound on article count is specified (e.g., "at least 10 articles from ≥2 subreddits"). [Ambiguity, Spec §SC-006]
- [ ] CHK005 - Are performance requirements defined for degraded network conditions (e.g., 3G mobile, high-latency connections)? SC-001 implies fast loading but no network condition is specified. [Gap]

---

## Accessibility Requirements

- [ ] CHK006 - Is a WCAG conformance level (e.g., WCAG 2.1 AA) specified for the application? The spec contains no accessibility requirements whatsoever. [Gap]
- [ ] CHK007 - Are keyboard navigation requirements defined for all interactive elements — specifically the subreddit/category filter selects (FR-006), the manual refresh trigger (FR-008), and the bookmark toggle (FR-011)? [Gap]
- [ ] CHK008 - Are screen reader label requirements specified for icon-only interactive elements? FR-008 (refresh) and FR-011 (bookmark) both imply icon-button affordances with no visible text label — `aria-label` or equivalent requirements are absent. [Gap]
- [ ] CHK009 - Are color contrast requirements defined for category badges (Research, Tools & Products, News & Announcements, Discussion & Opinion) and subreddit attribution labels displayed per FR-003? [Gap]
- [ ] CHK010 - Is focus-management behaviour specified for the loading state overlay described in FR-009? When a loading overlay appears over existing content, the spec does not define whether focus should be preserved, trapped, or redirected. [Gap]
- [ ] CHK011 - Are reduced-motion preferences (e.g., `prefers-reduced-motion`) addressed in the loading indicator requirement (FR-009)? No motion/animation tolerance requirement is specified. [Gap]
- [ ] CHK012 - Are accessibility requirements consistent across the feed view and the bookmarks view? FR-011 defines bookmarks as a separate view, but no accessible-interaction requirements are stated for it. [Consistency, Gap]

---

## Browser & Platform Compatibility

- [ ] CHK013 - Is a supported browser matrix (browser names and minimum versions) specified anywhere in the requirements? The spec is silent on which browsers must be supported. [Gap]
- [ ] CHK014 - Are mobile/responsive design requirements defined? The spec does not state whether the feed and bookmarks views must be usable on mobile viewports, nor does it specify breakpoints or touch-interaction requirements. [Gap]
- [ ] CHK015 - Is the behaviour of `localStorage` (used by FR-011 for bookmarks) specified for private/incognito browsing mode, where `localStorage` may be partitioned, quota-restricted, or disabled by browser policy? [Gap, Spec §FR-011]
- [ ] CHK016 - Are requirements defined for touch interaction patterns on mobile devices? FR-006 (filter), FR-008 (refresh), and FR-011 (bookmark) all imply interactive controls; the spec does not address touch targets, swipe gestures, or tap affordances. [Gap]
- [ ] CHK017 - Is the minimum supported OS or device class specified? Without this, the "within 5 seconds" SLA in SC-001 cannot be validated across the intended deployment target. [Ambiguity, Spec §SC-001]

---

## Security & Data Privacy

- [ ] CHK018 - Are requirements specified for how Reddit OAuth2 credentials (`client_id`, `client_secret`) must be stored and protected in the deployment environment? The spec assumes no user authentication but relies on server-side API credentials with no documented handling constraint. [Gap, Assumption]
- [ ] CHK019 - Is HTTPS enforcement specified as a requirement? The spec does not state that the application must be served over HTTPS, which is a prerequisite for `localStorage` security and safe transmission of API credentials. [Gap]
- [ ] CHK020 - Are data privacy requirements defined for bookmark content stored in `localStorage`? Bookmarks contain article URLs and titles (FR-011) — the spec does not address whether this constitutes personal data or whether any retention/deletion requirement applies. [Gap, Spec §FR-011]
- [ ] CHK021 - Are output sanitisation requirements specified for article titles and URLs fetched from Reddit and rendered in the feed? The spec (FR-003) requires rendering external titles and links, but contains no requirement preventing XSS via malformed content from the Reddit API response. [Gap]

---

## Offline & Resilience Requirements

- [ ] CHK022 - Is the offline behaviour of the feed (as distinct from bookmarks) specified? SC-007 explicitly defines offline bookmark access, but no requirement addresses what the feed view should display when the network is unavailable — including whether a stale cached feed should be shown and for how long. [Gap, Spec §SC-007]
- [ ] CHK023 - Is a maximum cache staleness threshold defined beyond which the feed should surface a visible freshness warning? SC-004 requires content no older than 2 hours under "normal operating conditions," but does not specify what the system must communicate when the cache exceeds this threshold. [Ambiguity, Spec §SC-004]
- [ ] CHK024 - Are requirements specified for system behaviour when the Reddit API imposes rate-limiting (HTTP 429)? FR-009 addresses generic fetch failures, but rate-limiting is a distinct failure mode with a known retry-after signal that may require different handling. [Gap, Spec §FR-009]
- [ ] CHK025 - Is the behaviour of bookmark storage specified when `localStorage` is unavailable or full? FR-011 requires local bookmark storage but does not define a degradation path (e.g., silent failure, user-visible error, or maximum bookmark count) when storage is exhausted or blocked. [Gap, Spec §FR-011]

---

## Notes

- Items marked `[Gap]` identify NFRs entirely absent from the spec — resolution requires adding new requirements, not clarifying existing ones.
- Items marked `[Ambiguity]` identify requirements that exist but cannot be objectively verified in their current form.
- All 25 items reference at least one traceability marker (`[Spec §]`, `[Gap]`, `[Ambiguity]`, `[Assumption]`).
- Accessibility items (CHK006–CHK012) are the highest-risk gaps: they affect legal compliance obligations in several jurisdictions and cannot be retrofitted cheaply.
