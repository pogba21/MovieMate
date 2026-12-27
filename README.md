# MovieMate

MovieMate is a movie discovery and recommendation web application. It lets users explore and search movies, view detailed movie information, maintain a personal watchlist, import watched films, rate movies, and receive recommendations based on their own ratings.

**Live application:** https://movie-mate-nine.vercel.app/  
**Source code:** https://github.com/pogba21/MovieMate

## Features

- **Discover movies:** browse popular, top-rated, now-playing and upcoming titles, filter by genre, and search the TMDB catalogue. Category, genre and search results are paginated, allowing up to 500 pages (up to 10,000 results) per TMDB query without loading the full catalogue into the browser at once.
- **Movie details:** view synopsis, release information, runtime, genres, director, cast, production companies and TMDB community rating.
- **Personal watchlist:** add and remove titles, with a complete MovieMate JSON backup/import that includes the watchlist, watched history and personal ratings.
- **Watched-history import:** upload a Letterboxd diary/watched CSV or IMDb ratings/watchlist CSV. MovieMate parses the file, searches for possible TMDB matches, lets the user review and confirm each match, and saves confirmed movies to watched history. When ratings are present, IMDb ratings are imported directly on a 1–10 scale and Letterboxd half-star ratings are converted from 0.5–5 to 1–10.
- **Personal ratings:** rate a movie from 1 to 10. Your rating is stored separately from the TMDB community rating.
- **Taste profile and recommendations:** ratings are used to identify positive and negative preference signals across genres, keywords, directors, actors and release decades. The recommendation engine scores candidate movies, provides explanations, excludes movies already rated, watched or saved, and applies a diversity adjustment.
- **Cold-start recommendations:** before a reliable profile exists, the application displays popular fallback suggestions. The current implementation considers a profile reliable after at least three rated movies.

## How recommendations work

MovieMate uses a content-based recommendation approach.

1. A preference profile is built from the user's movie ratings. The influence of each rating is calculated relative to the neutral midpoint of 5/10.
2. Movie metadata from TMDB is compared with the positive and negative profile signals. The current scoring weights are: genres 28%, keywords 22%, directors 18%, actors 18%, release periods 8%, and TMDB quality 6%.
3. The service gathers a broader candidate pool across multiple pages of personalized discovery, general discovery, popular and top-rated TMDB results. It loads detailed metadata for a bounded shortlist (up to 30 movies, with four detail requests in flight) to balance recommendation variety and API responsiveness.
4. Movies already present in the watched history, ratings or watchlist are excluded.
5. The highest-scoring results are selected with a diversity adjustment that discourages an overly repetitive list (for example, the same director, overlapping genres or the same franchise).
6. Each personalized recommendation includes an explanation based on the strongest matching or negative signals. When there are too few ratings for a reliable profile, popular fallback suggestions are shown instead.

The weights and threshold are implementation choices in the source code and can be reviewed in `src/app/data-access/recommendations/recommendation-engine.ts` and `src/app/data-access/preferences/preference-profile.ts`.

## AI use disclosure

AI assistance was used during planning, implementation, debugging, testing and documentation. The tools supported selected coding and reasoning tasks; suggestions were reviewed and adapted as part of the project workflow. See [AI Usage Disclosure](./AI_USAGE.md) for details.

## Technology

- Angular and TypeScript
- SCSS
- TMDB API for movie catalogue data and metadata
- RxJS for asynchronous data flows
- Vitest through the Angular unit-test builder
- Vercel for deployment and the server-side TMDB proxy

## Local development

### Requirements

- Node.js compatible with the project toolchain
- npm
- A TMDB Read Access Token

### Setup

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/pogba21/MovieMate.git
   cd MovieMate
   npm install
   ```

2. In PowerShell, set the TMDB token for the current terminal session and start the local API proxy:

   ```powershell
   $env:TMDB_READ_ACCESS_TOKEN = "your TMDB Read Access Token"
   npm run api:dev
   ```

3. In a second terminal, start Angular:

   ```bash
   npm start
   ```

4. Open http://localhost:4200/.

The Angular development server forwards `/api/tmdb` requests to the local proxy on port 8787. The browser does not receive the TMDB token.

### Useful commands

| Command | Purpose |
| --- | --- |
| `npm start` | Start the Angular development server |
| `npm run api:dev` | Start the local TMDB API proxy |
| `npm run build` | Create a production build |
| `npm test` | Run the unit tests |

## Deployment

The application is configured for Vercel. Set a project environment variable named `TMDB_READ_ACCESS_TOKEN` in the Vercel project settings, for the deployment environments that need it, and redeploy.

The Vercel function in `api/tmdb/[...path].ts` handles TMDB requests server-side. Do not place the token in Angular source files, public assets, environment files committed to the repository, or client-side configuration.

## Data storage and current limitations

The current application stores watchlist items, personal ratings and watched history in browser local storage. These records are local to the browser/device and are not currently synchronized through a user account or remote database.

The Watchlist page provides a versioned JSON backup of the watchlist, personal ratings and watched history. Import validates the complete backup before changing data, merges records by movie ID, and keeps existing records rather than overwriting them. Older watchlist-only JSON exports are still accepted. CSV import is a separate flow for adding watched movies and any available personal ratings from Letterboxd or IMDb exports.

Supabase authentication and remote database synchronization are not implemented in this version; user data remains local to the browser/device.

## Testing

Unit tests are located alongside the application features and data-access services. Run them with:

```bash
npm test
```

Create a production build with:

```bash
npm run build
```

## Third-party data and attribution

MovieMate uses the TMDB API for movie information and imagery. This product uses the TMDB API but is not endorsed or certified by TMDB.

MovieMate is an academic project. Movie metadata and community ratings are provided by TMDB; personal ratings are entered by the user.
