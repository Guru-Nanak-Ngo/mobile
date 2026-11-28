@AGENTS.md

# Project context — health_hackathon_mobile

## Product

- **What the app does:** Front-desk app for Guru Nanak Ramgarhia Sikh Hospital (hackathon flagship: "Right patient, right record"). Receptionists identify patients by scanning the QR tag they are given, so same-name patients are never mixed up.
- **User:** receptionist (only `AllowedRoles` in `src/constants/api.ts` may sign in).
- **Core flows:**
  1. Sign in (done) — `src/app/sign-in.tsx`, session in `src/context/session.tsx`.
  2. Scan patient QR (next). Valid code → valid state with the mapped patient. Invalid code → invalid state with "scan again"; after several failed attempts → final invalid state.
  3. Emergency patients: scan → temporary session; details filled in while being attended. Non-emergency (booked / walk-in): scan → mapped to existing record.
- **Backend:** Laravel API in sibling repo `../backend` (docs in `../backend/docs/`). Base URL from `EXPO_PUBLIC_API_URL` (default `https://nanak-api.techlup.co.ke/api/v1`).
  - Sanctum bearer tokens: `POST /auth/login` (`email`, `password`, `device_name`), `GET /auth/me`, `POST /auth/logout`. 5 login attempts/min.
  - Every response is `{ success, message, data, meta, errors }`; use `apiRequest` in `src/lib/api-client.ts`, which throws `ApiError` (`status`, `fieldErrors`). 401 on an authed call signs the user out automatically.
  - Demo login: `receptionist@gurunanak.test` / `password`.
- **Token storage:** `expo-secure-store` on native, `sessionStorage` on web (`src/lib/token-storage[.web].ts`).

### Health data rules
- Treat anything user-entered about health as sensitive. Never log it (`console.log`), never put it in URLs/route params, and never commit sample data containing real personal info.
- Secrets and API keys go in `.env` / `.env.local` (gitignored) and are read via `process.env.EXPO_PUBLIC_*` only when they are safe to ship to the client. Never hardcode them.

## Stack

| Thing | Version / choice |
| --- | --- |
| Expo SDK | **58** (`expo ~58.1.0`) — docs: https://docs.expo.dev/versions/v58.0.0/ |
| React Native | 0.88.1 |
| React | 19.3 (React Compiler **enabled**) |
| TypeScript | ~6.0, `strict: true` |
| Routing | Expo Router, typed routes enabled |
| Tabs | `NativeTabs` from `expo-router/native-tabs` |
| Animation | `react-native-reanimated` 4 + `react-native-worklets` |
| Package manager | **npm** (`package-lock.json`) — use `npx`, not `bunx` |
| Web output | `server` (see `app.json` → `web.output`) |

## Commands

```bash
npm install               # install deps
npx expo start            # dev server (press i / a / w for iOS / Android / web)
npx expo install <pkg>    # add a dependency (never plain `npm install <pkg>`)
npx expo lint             # lint (creates eslint config on first run)
npx tsc --noEmit          # typecheck
npx expo-doctor           # check dependency/config health
```

Run `npx expo lint` and `npx tsc --noEmit` before calling a task done. There is no test runner set up yet.

## Project layout

```
src/
  app/            # routes only (Expo Router)
    _layout.tsx   # root Stack; Stack.Protected guards (app) vs sign-in by session
    sign-in.tsx   # public
    (app)/        # signed-in only; _layout.tsx renders the tabs
  context/        # React context providers (session.tsx)
  lib/            # API client, endpoint wrappers, storage
  components/     # reusable UI (themed-text, themed-view, app-tabs, ui/…)
  constants/      # theme.ts — Colors, Fonts, Spacing, BottomTabInset, MaxContentWidth
  hooks/          # use-theme, use-color-scheme
  global.css      # web-only CSS variables (fonts)
assets/           # images, icons, splash (alias: @/assets/*)
scripts/          # reset-project.js
example/          # gitignored copy of the starter template — reference only, don't edit
```

## Conventions

- **Imports:** use the `@/` alias (`@/components/...`, `@/assets/...`) instead of relative paths. Group external imports first, then a blank line, then `@/` imports.
- **File names:** kebab-case (`themed-text.tsx`, `use-theme.ts`).
- **Exports:** route files in `src/app/` use `export default`; components and hooks use named exports.
- **Platform-specific code:** use `.web.tsx` / `.web.ts` (or `.ios` / `.android`) file suffixes rather than large `Platform.OS` branches (see `app-tabs.web.tsx`, `use-color-scheme.web.ts`).
- **Styling:** `StyleSheet.create` at the bottom of the file. Use `Spacing.*` from `@/constants/theme` for padding/margins/gaps instead of raw numbers.
- **Theming:** get colors via `useTheme()` or use `ThemedText` / `ThemedView`. Add new colors to both `light` and `dark` in `Colors`. Never hardcode a hex color in a screen.
- **Layout:** wrap screens in `SafeAreaView` from `react-native-safe-area-context`. Add `BottomTabInset` to bottom padding on tab screens, and cap width with `MaxContentWidth` for web/tablet.
- **React Compiler is on:** don't add `useMemo` / `useCallback` / `React.memo` just for performance unless profiling shows a need.
- **Navigation:** new tabs need both a route file in `src/app/` and a `NativeTabs.Trigger` in `src/components/app-tabs.tsx` (plus `app-tabs.web.tsx` for web).
