@AGENTS.md

# Project context — health_hackathon_mobile

## Product

- **What the app does:** Front-desk app for Guru Nanak Ramgarhia Sikh Hospital (hackathon flagship: "Right patient, right record"). Receptionists identify patients by scanning the QR tag they are given, so same-name patients are never mixed up.
- **Users:** receptionists, doctors and lab technicians (only `AllowedRoles` in `src/constants/api.ts` may sign in). Navigation is role-based: `useAppActions()` (`src/hooks/use-app-actions.ts`) turns permissions into the user's actions and drives the **tab bar**, the **home tiles** and the **drawer** together. Tabs: receptionist → Home, Check in, Check out (+ Emergency tile → modal); doctor → Home, Scan, Record; lab → Home, Verify. Sign out lives in the side drawer (menu button in every tab's `ScreenHeader`, or swipe from the edge).
- **Core flows:**
  1. Sign in (done) — `src/app/sign-in.tsx`, session in `src/context/session.tsx`.
  2. Scan wristband (`src/app/(app)/scan.tsx?mode=standard|emergency`, state machine in `src/hooks/use-tag-scan.ts`) → `POST /tags/scan`:
     - Paired tag → identity card (name + DOB prominent, same-name warning via patient search), visit, alerts, today's appointments with **Check in** (`POST /appointments/{id}/check-in`).
     - Unpaired tag → **Pair to a patient**: search `GET /patients?q=` → `POST /tags/pair` (`open_visit: true`); in emergency mode `POST /visits {type: emergency}` first, then pair with `visit_id`. 409 "already wears" offers `replace: true`.
     - 404 unknown tag, lost/retired tag, or "Not this patient" → failed attempt; 3 failures (`MaxScanAttempts`) → locked. Network/429/403 errors don't count.
  3. Gap: the API has no temporary/unidentified patient, so emergency pairing needs an existing patient record.
  6. Reception checkout (`visits.checkout` + `tags.scan`): home **Check out patient** → `scan.tsx?mode=checkout` → `POST /visits/checkout/scan` (`src/lib/checkout-api.ts`). Preview (`confirm: false`) → `checkout-preview` (blockers red + **Check again**, warnings amber) → confirm (`confirm: true`, same scanned value) → `checked-out` ("return card X to the card box"). Checkout unpairs the card (`available`); it is NOT `/tags/{id}/retire` (permanent). 422 (blank/released/lost/retired card) → failed attempt `not_checkout_ready`. Contract: `../backend/docs/reception-checkout.md`.
  5. Lab verification (lab technicians, `lab_orders.collect` or `lab_orders.record_results`): home **Verify patient** → `scan.tsx?mode=lab` → `POST /lab/scan` (`src/lib/lab-api.ts`, no `lab_order_id`, identification only). Paired wristband → `lab-verified` ("Patient verified" = admitted). Unpaired/lost/retired/404 → failed attempt (`not_admitted`, `lost`, `retired`, `not_registered`). No other lab actions in the app. Contract: `../backend/docs/lab.md`.
  4. Take notes (doctors, `consultations.conduct`; contract in `../backend/docs/consultations.md`). The app **only streams audio**; the API transcribes (Azure Speech) and drafts notes (Claude).
     - Entry: Scan tab success → `StartConsultationButton` (`POST /appointments/{id}/start` for a checked-in appointment, then `GET /appointments/{id}/consultation`, then push the consultation screen), or the **Record** tab (`(tabs)/notes.tsx`) which polls `GET /consultations/active` while focused and opens it.
     - `consultation/[consultationId].tsx` + `use-consultation-session.ts`: consent (`en-KE`/`sw-KE`) → `use-chunked-recorder.ts` (expo-audio `useAudioStream`, 16 kHz mono int16, WAV file rotated every 10 s, converted by `src/lib/audio/wav.ts` if the hardware rate differs) → `UploadQueue` (`src/lib/upload-queue.ts`, in order, backoff 2–60 s, 4xx set aside) → multipart `POST /consultations/{id}/audio` with `sequence` from `next_sequence`. Files are deleted after 200/201.
     - Pause/stop flush the queue first (server refuses audio once paused/stopped). Stop → poll while `processing` → show `draft_notes` read-only; review/sign happens on the web.
     - Backgrounding pauses (no background recording configured). Works in Expo Go; not on web (`AudioStream` is native only).
- **API wrappers:** `src/lib/{tags,patients,visits,appointments}-api.ts` (types mirror `../backend/docs/patient-tags.md`, `visits.md`, `patients.md`, `appointments.md`). UI permission checks via `useCan()` in `src/hooks/use-can.ts`.
- **Seed data (non-production):** tags `GNH-TAG-000001`–`000012` are paired to in-hospital patients, `000199`–`000200` are lost, the rest are available.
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
| Camera / QR | `expo-camera` (`CameraView`, `barcodeTypes: ['qr']`); `expo-haptics` for scan feedback |
| Secure storage | `expo-secure-store` (auth token) |
| Audio | `expo-audio` `useAudioStream` (PCM → WAV chunks), `expo-file-system` (chunk files), `expo-keep-awake` while recording |
| Node | **>= 22.13** (required by Expo SDK 58) |
| Package manager | **npm** (`package-lock.json`) — use `npx`, not `bunx` |
| Web output | `server` (see `app.json` → `web.output`) |

## Commands

```bash
npm install               # install deps
npx expo start            # dev server (press i / a / w for iOS / Android / web)
npx expo install <pkg>    # add a dependency (never plain `npm install <pkg>`)
npx expo lint             # lint (eslint-config-expo, see eslint.config.js)
npx tsc --noEmit          # typecheck
npx expo-doctor           # check dependency/config health
```

Run `npx expo lint` and `npx tsc --noEmit` before calling a task done. There is no test runner set up yet.

Known pre-existing failure from the starter template (not ours): lint on `src/hooks/use-color-scheme.web.ts`. Typed routes (`.expo/types/router.d.ts`) are regenerated by `npx expo start`; run it once after adding routes or `tsc` will reject the new hrefs.

## Project layout

```
src/
  app/            # routes only (Expo Router)
    _layout.tsx   # root Stack; Stack.Protected guards (app) vs sign-in by session
    sign-in.tsx   # public
    (app)/        # signed-in only; Stack: (drawer) + scan / consultation full-screen modals
      (drawer)/   # side drawer (profile, shortcuts, Sign out) — components/navigation/app-drawer-content.tsx
        (tabs)/   # role-based tabs: index (Home), identify, notes (Record), checkout, verify
      scan.tsx    # full-screen scanner for non-tab flows (?mode=emergency) and deep links
  context/        # React context providers (session.tsx)
  lib/            # api-client, *-api.ts endpoint wrappers, token storage, format helpers
  components/
    scan/         # scanner view, identity card, pairing panel, outcome panels
    ui/           # button, text-field, icon (SF Symbols / Material Symbols)
  constants/      # theme.ts (Colors, CameraChrome, Spacing…), api.ts (base URL, AllowedRoles)
  hooks/          # use-theme, use-tag-scan, use-patient-search, use-same-name-count, use-can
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
- **Text and fonts:** always render text with `ThemedText` (or `TextField`). Both use the bundled **Inter** font (`Fonts.sans`, weights 400/500/600/700) and cap system font scaling at `MaxFontSizeMultiplier`. Fonts live in `assets/fonts/`, are embedded at build time by the `expo-font` plugin in `app.json`, and are also loaded at startup by `useAppFonts()` (Expo Go/web). The splash stays up until they're ready. Don't rely on device fonts: OEM fonts can lack glyphs or clip bold text.
- **Icons:** use `<Icon name=… />` from `@/components/ui/icon`, never `SymbolView` directly. Add new icons to `src/components/ui/icons.ts` with an SF Symbol name (iOS, `icon.ios.tsx`) **and** the Material Symbols codepoint (Android/web glyph from the bundled `MaterialSymbols` font, `icon.tsx`). Verify the codepoint exists in `assets/fonts/MaterialSymbols_400Regular.ttf`.
- **Theming:** get colors via `useTheme()` or use `ThemedText` / `ThemedView`. Add new colors to both `light` and `dark` in `Colors`. Never hardcode a hex color in a screen.
- **Layout:** wrap screens in `SafeAreaView` from `react-native-safe-area-context`. Add `BottomTabInset` to bottom padding on tab screens, and cap width with `MaxContentWidth` for web/tablet.
- **React Compiler is on:** don't add `useMemo` / `useCallback` / `React.memo` just for performance unless profiling shows a need.
- **Navigation:** a new action goes in `useAppActions()` first. If it's a tab, also add a route in `src/app/(app)/(drawer)/(tabs)/` and a `NativeTabs.Trigger` (with `hidden={!action}`) in `src/components/app-tabs.tsx`; the web tab bar and drawer pick it up automatically. Android tab icons are PNGs rendered from the bundled font: add the codepoint to `scripts/generate-tab-icons.py` and run it (don't use the `md` prop, it relies on the lazy font load that showed empty boxes). Scan stations reuse `ScanTabScreen` / `ScanFlow` (camera only while the tab is focused). Android allows at most 5 tabs.
