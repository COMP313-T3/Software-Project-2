# TopSend web app

React with TypeScript, built with Vite and styled with Tailwind CSS. Use Node.js 24 LTS.

## Setup

1. Start the API first. See `server/README.md`.
2. Install packages: `npm install`
3. Start the app: `npm run dev`
4. Open http://localhost:5173, which opens the log in page. Logging in opens the dashboard at `/dashboard`.

To run the app and the API together, run `npm run dev` in the TopSend folder instead. Each line of output is labelled [client] or [server], and one Ctrl+C stops both. Once both are ready (the API has connected to the database), it opens the app in your default browser, in a new tab each time it starts. To turn that off, add `BROWSER=none` to `client/.env`. In Command Prompt, Windows still asks "Terminate batch job (Y/N)?" because npm itself is a batch file there; PowerShell, the VS Code default, doesn't ask, and neither does `node --run dev`.

In development, the Vite server forwards every request under `/api` to the API at http://localhost:4000. The app and the API then share one origin, so cookies work with no extra setup. If you change the API's port, change the proxy in `vite.config.ts` to match.

## Scripts

- `npm run dev`: start the dev server with hot reload
- `npm run build`: type-check and build for production into `dist/`. Vite warns that one chunk is larger than 500 kB. That chunk is three.js for the 3D scenes of the landing page and the log in page, and it only loads on those two pages, once the page is idle.
- `npm run preview`: serve the production build locally
- `npm test`: run the tests
- `npm run lint`: check the code with Oxlint

## Structure

- `src/main.tsx`: entry point. Wraps the app in the router.
- `src/App.tsx`: every page route. Add new pages here, and wrap a page that needs a login in `RequireSession`.
- `src/pages/`: one component per page.
- `src/components/`: components used by the pages, grouped by feature. `auth/` holds the log in, forgot password, reset password, and create account forms, the climbing mascot, and `LoginFog`, the fog along the bottom of the page that the mouse sweeps away. It's drawn with three.js (`fogScene.ts`, `fogShader.ts`, and `fogSweep.ts`). `legal/` holds the Terms and Conditions and the Privacy Policy, shown in a pop-up during sign-up and at `/terms` and `/privacy`. `session/` holds `SessionProvider`, which wraps the app; `useSession`, which tells a page who is logged in and offers `logIn` and `logOut`; `RequireSession`, which sends anyone not logged in to the log in page and brings them back afterwards; and the warning shown before an idle session ends. `common/` holds small shared parts, such as `Tooltip`.
- `src/lib/apiClient.ts`: the only place that calls `fetch`. Use `apiRequest` for every API call. It sends cookies, times out after 10 seconds, retries failed reads, and throws an `ApiError` with the API's error code and message.
- `src/lib/usersApi.ts`: calls for the `/api/users` routes, such as creating a climber account.
- `src/lib/authApi.ts`: calls for the `/api/auth` routes: asking for a reset link, checking it, and saving the new password.
- `src/lib/sessionApi.ts`: calls for logging in, refreshing, logging out, the current user, and the keep-alive.
- `src/lib/sessionClient.ts`: keeps the access token in memory only, never in browser storage, and refreshes it with the refresh cookie when it runs out. It sends the CSRF token that login, refresh, and log out need, and refreshes in one tab at a time.
- `src/lib/sessionTimer.ts`, `sessionStore.ts`, and `sessionChannel.ts`: the session timeout. A login ends after 60 minutes without activity (the API's `SESSION_IDLE_MINUTES`) and 12 hours after logging in. Activity sends a keep-alive at most every 5 minutes, a warning with a countdown appears 2 minutes before the end on pages that need a login, and every tab shares the timer and logs out together. When a session ends, keys starting with `topsend.` in browser storage are deleted, so name any key the app stores that way.
- `src/lib/recaptcha.ts`: loads Google's reCAPTCHA script once, for the create account form and the Request Gym Admin access form, which opens in the Log in card.
- `src/lib/googleMaps.ts`: loads Google Maps once, for address suggestions, the location pickers on sign-up, Add gym, and Gym details, and competition discovery, including the place a search starts from.
- `src/lib/currentLocation.ts`: asks the browser where the Climber is when they choose Use my location on Discover competitions. The location is rounded to about 110 m, used for up to 10 minutes, kept only in memory until the browser is asked again or the Climber logs out, and never put in the page address.
- `src/lib/geocodeApi.ts`: calls for the `/api/geocode` routes, which look up the address of a picked suggestion or a point on the map.
- `src/lib/leaderboardFeed.ts` and `src/lib/scorecardFeed.ts`: follow the live leaderboard and the Climber's own scorecard over Socket.IO.
- `src/lib/finalResultsApi.ts`, `resultsFiles.ts`, `resultsPdf.ts`, and `resultsImage.ts`: read an ended competition's final rankings and make the CSV, the PDF, and the picture a Gym Administrator downloads, or a Climber from their final leaderboard (US-037). The files are made in the browser: the PDF is written directly, with the standard Helvetica fonts and the TopSend logo, and the picture is drawn on a canvas.
- `src/lib/calendarApi.ts` and `src/components/events/`: add a Climber's upcoming competitions to their calendar from My Events (US-038). Google Calendar and Outlook open their own page to add one competition, and Apple Calendar and other apps get an .ics file from the Climber's private calendar link, which a calendar app can also follow to stay in sync.
- `src/lib/liveChanges.ts` and `src/components/common/useLiveReload.ts`: follow the live page updates over one Socket.IO connection that every page shares, and reload a page when data it shows changes. A page passes `paused` while it holds input that isn't saved, or a change is being confirmed or saved, and reloads once it's free. Its own reads carry the `X-TopSend-Automatic` header, so they don't keep the session going.
- The other `src/lib/*Api.ts` files: the calls for the API routes of a feature, such as results, leaderboards, scorecards, display settings, user accounts, the System Administrator dashboard and settings, and the AI Route Assistant.
- `src/content/legal.ts`: version, effective date, operator and contact email shown on the legal pages.
- `src/constants/`: shared values, such as the account roles, countries and genders.
- `public/`: files served as they are: the browser tab icon (`favicon.ico`, in 16, 32 and 48 pixels) and the home screen icon for phones (`apple-touch-icon.png`), both made from the TopSend badge. Browsers keep tab icons for a long time, so when the icon changes, raise the `?v=` number on its link in `index.html`.

## Tests

Every test starts logged out, without reaching the API: `src/test/setup.ts` replaces `src/lib/sessionApi.ts` with stand-ins. A test that needs a login sets what they answer, as `src/pages/Session.test.tsx` does. No page opens the live page updates in a test either: `liveUpdates()` from `src/test/liveUpdates.ts` lets a test announce a change to the pages that listen.

## Environment

Copy `.env.example` to `.env` only if you need to change a setting. Everything in it ends up in the browser, so never put a secret there.

While `VITE_RECAPTCHA_SITE_KEY` is empty, development uses Google's reCAPTCHA test key, so the box says it is for testing only and every check passes. A production build needs the real site key.

The Competition Map View, the place search on Discover competitions, and the location pickers on sign-up, Add gym, and Gym details use Google Maps. Set `VITE_GOOGLE_MAPS_API_KEY` in `client/.env` and, when using a regular key, set `VITE_GOOGLE_MAPS_MAP_ID` to a Map ID from the same Google Cloud project. The map ID defaults to Google's `DEMO_MAP_ID` for development. Enable Maps JavaScript API and Places API (New) for the browser key; restrict it to HTTP referrers such as `http://localhost:5173/*` for local development and the exact HTTPS origins used by the deployed app. Also restrict the key to the APIs it needs. Browser keys are visible to users and must never contain server secrets.

The server-side address lookups use `GOOGLE_MAPS_SERVER_KEY` in `server/.env`, not the browser key. Restrict that key to the Geocoding API and, where supported by the hosting provider, the server's outgoing IP addresses. See `client/.env.example` and `server/.env.example`; do not commit real keys. Without the browser key, Google Maps features show a clear unavailable state; competition discovery remains available in List View, and its starting point can still be the Climber's current or saved location. Use my location needs HTTPS outside `localhost`, and a page served with a Permissions-Policy header must allow `geolocation=(self)`.
