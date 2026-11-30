# MediaVerse frontend

See the [repository setup and Vercel deployment guide](../README.md).

Copy `.env.example` to `.env`, set `VITE_API_URL` to the Express API origin, run `npm install`, then `npm run dev`. Production builds use `npm run build` and output to `dist/`.

Firebase is not used. Images upload through the authenticated backend to Supabase Storage.

Run `npm run test:responsive` from the repository root to build the app and check all 39 routes, including user, company, and admin pages, at widths of 320, 390, 768, 1024, and 1440 pixels. The checks also open review dialogs, watchlist tabs, discussion details, notifications, and mobile navigation. Chrome or Chromium and the backend development dependencies must be installed. Set `BROWSER_PATH` if the browser executable is not detected automatically.

The browser checks use a fresh in-memory database loaded with dummy data and do not connect to Supabase. They use local ports 5300 and 9223 and write results to `.tmp/responsive-report.json`. Set `RESPONSIVE_SCREENSHOTS=1` to save phone and tablet screenshots in `.tmp/`, or set `RESPONSIVE_WIDTHS=320,768` for a shorter run.

Set `RESPONSIVE_NAV_ONLY=1` to check the user, studio, and admin navigation without visiting every page. These checks cover active links, dropdowns, notifications, keyboard dismissal, outside clicks, and desktop link overlap. The shared navigation component and its scoped styles are in `src/component/navigation/`.
