# Chrono

Chrono is a browser-based Pomodoro timer built with React, TypeScript, and Vite. The home page opens directly to the timer, with a task queue and focus-session history beside it.

- Run focus, short-break, and long-break timers. Configure phase lengths, the long-break interval, and whether the next phase starts automatically.
- Organize tasks by category and estimated Pomodoros, select the active task, and track completed focus blocks against it.
- Review focus-session history in the Telemetry tab and import or export that history as JSON. Telemetry here means local session history, not server-side analytics.
- Use keyboard shortcuts shown in the app, toggle the HUD grid, or mute the synthesized audio cues.

## Run locally

Use Node.js 24.x and its bundled npm (verified with Node 24.24.0 and npm 11.21.3). From the repository root, install the locked dependencies:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To build and preview the production files:

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

The build type-checks the app and writes static files to `dist/`. The preview server is for local checks, not production hosting.

## Where data lives

Settings, tasks, the active task, the timer snapshot, and focus-session history and counts are stored in browser `localStorage` under `neon_chrono_state_v1`. They persist across refreshes in the same browser profile and origin (scheme, hostname, and port). Development, preview, and deployed URLs each have separate storage if their origins differ. Clearing site data removes it, and private browsing or blocked storage can prevent persistence. JSON export backs up session history only, not the task queue, timer, or settings.

## Deploy on Vercel

Import the repository as a Vercel project and use these build settings:

| Setting | Value |
| --- | --- |
| Framework preset | Vite |
| Root directory | Repository root (leave the default) |
| Node.js version | 24.x |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment variables | None required |

Serve the static output; there is no application server or database to configure. The page references Google Fonts for typography.

## Release smoke checklist

- **HTTP:** Build and start the loopback preview above. Check that `/` and the generated JavaScript and CSS referenced by `dist/index.html` return HTTP 200 with the expected content types. This confirms delivery, not browser behavior.
- **Browser:** Open that same preview URL in a fresh browser profile with site storage enabled. Confirm the timer and Queue render. Start Focus and watch the count go down; pause and verify it holds for several seconds. Click **Start** again to resume from the paused value, then **Reset** and verify the timer is idle at the configured phase duration.
- **Persistence:** Add a disposable task and select it, change the focus duration while idle, then start and pause the timer. Refresh the same URL and verify the task is still selected, the duration setting is retained, and the timer remains paused at the saved value. Resume and confirm the countdown continues; reset and check it returns to the new duration.
