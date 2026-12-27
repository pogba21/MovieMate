# MovieMate development log

This log records the main implementation checkpoints visible in the repository history and explains the technical decisions behind them. It is not intended to recreate every local edit; the Git history remains the source of commit dates.

## 14 December 2026 — Project foundation and navigation

I started by setting up the Angular application structure and the main navigation flow. I separated the application into feature areas instead of keeping the movie catalogue, movie details, watchlist and recommendations in one large component.

The current routes cover Discover, Watchlist, Import History, Recommendations, individual movie details and a not-found page. The feature pages load through Angular's lazy route configuration.

**Decision:** keep the application in the existing Angular and TypeScript toolchain and use the framework's existing build and test setup. This kept the foundation small while the core features were being developed.

## 14 December 2026 — Personalized recommendation engine

I implemented the recommendation logic as a separate data-access module so that ranking rules can be tested independently from the page that displays the results.

The profile is built from the user's ratings. A rating above the neutral midpoint contributes positive preference signals; a rating below it contributes negative signals. The profile looks at genres, keywords, directors, actors and release decades. The implementation requires at least three ratings before treating the profile as reliable.

Candidate movies are collected from a limited set of TMDB discovery and popular results. The service loads detailed metadata for a bounded candidate list, excludes titles already rated, watched or saved, scores the remaining movies, and selects a diverse set. The scoring breakdown is also used to produce a human-readable explanation for each personalized recommendation.

**Decision:** use content-based metadata matching rather than presenting recommendations as an unexplained list. The score has explicit weights and the result can show which preference signals contributed to it.

**Trade-off:** with very little rating data, a personalized profile would be unreliable. The application therefore uses popular TMDB titles as cold-start suggestions until enough ratings are available.

## 14 December 2026 — Protecting TMDB credentials

I moved TMDB requests behind a same-origin server-side proxy. The Angular application calls `/api/tmdb`; it does not call TMDB with a token embedded in browser code.

For local development, a small Node proxy receives the token from the current terminal environment. The production deployment uses a Vercel function and reads the token from a server-side environment variable.

**Decision:** keep the TMDB Read Access Token out of the frontend bundle, public assets and committed configuration. This required a little more deployment configuration, but avoids exposing the credential to every browser user.

## 14–15 December 2026 — Deployment routing adjustments

After introducing the server-side proxy, I made follow-up commits to configure the Vercel API function routing, correct the catch-all route, and use Vercel's Web Handler interface. These were deployment fixes to make the same proxy work in the production hosting environment as it did locally.

The sequence is visible in the commits:
- `Secure TMDB access through server-side proxy`
- `Configure Vercel API function routing`
- `Fix Vercel TMDB catch-all routing`
- `Use Vercel Web Handler for TMDB proxy`

## Design choices, alternatives and corrections

- **Movie matching:** I did not automatically save the first TMDB search result. The importer presents candidate matches and requires confirmation. When the top results are close in score, the match starts as ambiguous and the user must choose. This reduces the risk of adding a different film with a similar title.
- **Recommendation request size:** I did not retrieve detailed metadata for an unlimited number of results. The service builds a bounded candidate set and enriches up to 18 candidates with detailed TMDB data before ranking them. This keeps requests limited while still comparing more than the final eight recommendations.
- **Recommendation variety:** pure score order could produce a repetitive list, so the selection step applies a diversity penalty for repeated directors, overlapping genres and related franchise titles.
- **Backup restore:** import merges by movie ID instead of replacing the current local data. This avoids deleting existing movies when restoring a backup from another browser or an older point in time.
- **Deployment correction:** the TMDB proxy initially needed additional Vercel routing work after the server-side proxy was introduced. The subsequent routing and Web Handler commits record that correction; local proxy success alone was not treated as proof that production routing was correct.

## 27 December 2026 — Submission documentation

I reviewed the repository against the submission requirements and replaced the Angular CLI starter README with documentation describing the actual application, recommendation approach, development setup, deployment configuration and current limitations.

I also extended Letterboxd and IMDb CSV import to capture personal ratings when the source export includes them. IMDb scores remain on the 1–10 scale; Letterboxd half-star scores are converted to 1–10 after the user confirms the movie match. I implemented a complete, versioned JSON backup for the watchlist, watched history and personal ratings. The import validates all sections before applying changes, merges by movie ID without replacing existing entries, and retains support for older watchlist-only exports. Unit tests were added for full restore, invalid-file rejection, duplicate handling and legacy compatibility.

## Current technical decisions and limitations

- The recommendation weights and minimum rating threshold are explicit in the source code and covered by unit tests.
- Movie catalogue metadata comes from TMDB. The user's own ratings, watchlist and watched history are stored in browser local storage in this version.
- Letterboxd/IMDb CSV import asks the user to review and confirm TMDB matches before saving watched movies and any rating available in the source export.
- A complete JSON backup/import is now available for watchlist, ratings and watched history. All three stores remain local to the browser.
- The current repository does not contain a completed Supabase authentication/database integration. The local browser storage approach means data is not synchronized between devices.

These limitations are recorded here so that the project description matches the implementation that is actually in the repository.
