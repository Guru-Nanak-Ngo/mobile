# Guru Nanak HMS — Staff Mobile

Mobile app for reception staff, doctors and lab technicians at **Guru Nanak Ramgarhia Sikh Hospital**, built for the hospital hackathon's flagship problem, *"Right patient, right record"*: patients with the same name can be on the same ward and their records get mixed up.

Every patient wears a QR wristband that contains **no personal data**, only a tag code. Scanning it pulls up exactly one patient, with name and date of birth shown prominently. If anyone else is registered under the same name, the app warns staff.

Built with Expo (SDK 58), Expo Router and TypeScript. It talks to the [Guru Nanak HMS API](https://github.com/Guru-Nanak-Ngo/backend) (Laravel).

## Features

**Navigation** is built around each user's job. Every action has a name and appears in three places: the **tab bar**, the **home screen** tiles and the **side drawer**.

| Role | Tabs | Also on Home |
|---|---|---|
| Receptionist | Home · **Check in** · **Check out** | Emergency admission |
| Doctor | Home · **Scan** · **Record** | |
| Lab technician | Home · **Verify** | |

Open the drawer with the menu button at the top left, or swipe from the left edge. It shows who is signed in, shortcuts to every action, and **Sign out** (with a confirmation).

- **Staff sign-in** with Sanctum tokens. The token lives in the OS secure store (Keychain / Android Keystore) on mobile and in `sessionStorage` on web. Only `receptionist`, `doctor`, `lab_technician` and `super_admin` can sign in, and the home screen shows actions based on each user's permissions. Expired or revoked tokens sign the user out automatically.
- **Identify patient:** scan a wristband with the camera, or type its code.
  - A **paired tag** shows an identity card: full name, date of birth, sex, age, hospital number, masked phone and current visit, plus any server alerts.
  - A **same-name warning** appears when other patients share the full name.
  - **Today's appointments** are listed with one-tap **Check in**, which assigns a queue number.
  - An **unpaired tag** can be paired on the spot. Search the registry by name, phone or hospital number, then pair. The app opens an outpatient visit if needed, and can replace a patient's old tag.
- **Check out patient (reception):** scan the patient's card when they leave (`POST /visits/checkout/scan`).
  - **Preview** (changes nothing): shows who the card belongs to, the visit, and the card code, plus:
    - **Blockers** in red, such as an unpaid bill. Checkout stays disabled; the receptionist settles the bill at the billing desk, then taps **Check again**.
    - **Warnings** in amber, such as an uncollected prescription, a lab order in progress or an unfinished consultation, to tell the patient about.
  - **Check out and free the card:** closes the visit and **unpairs the card** (status `available`). The success screen says which card to return to the card box.
  - **Errors:** a blank, already-released, lost or retired card counts as a failed attempt and shows the server's message.
  - This doesn't use `POST /tags/{id}/retire`, which removes a card from service permanently.
- **Emergency admission:** same scanner. Pairing a new tag opens an **emergency visit** first.
- **Invalid scans:** unknown, lost or retired tags, and "Not this patient", each use one of **3 attempts**. After that the flow locks and shows escalation guidance. Network, rate-limit and permission errors don't use an attempt.
- **Verify patient (lab technicians):** the lab's only action in the app.
  - Scan the wristband (`POST /lab/scan`).
  - **Paired wristband:** the patient is admitted. The app shows **Patient verified** with name, date of birth, age, sex and hospital number, plus the same-name warning.
  - **Unpaired, lost or retired wristband, or unknown tag:** treated as a failed verification. The same 3-attempt limit and lock apply.
- **Take notes (doctors):** record the consultation and let the backend do the rest.
  - **Opening it:** on the **Scan** tab, scan the patient and tap **Start consultation** (or **Open consultation** if it's already running). The **Record** tab shows the doctor's current consultation, including one started from the web doctor queue, and opens it.
  - **Before recording:** the doctor confirms the patient's consent and picks English or Kiswahili.
  - **Recording:** the app streams the microphone to the API as ~10 s, 16 kHz mono WAV chunks.
  - **On the server:** Azure Speech transcribes each chunk, and the returned text appears as a live transcript. The audio is deleted on the phone and the server once accepted.
  - **Controls:** pause, resume, and **Stop and write notes**. Stop sends any remaining audio, then the AI drafts structured notes. The app waits for the draft and shows it, with red flags and missing information at the top. Review and signing happen in the web app.
  - **Failures:** failed uploads retry with backoff, which is safe because the API ignores repeated sequence numbers. The screen warns before leaving with unsent audio.
- **Usable at a busy desk:** torch toggle, haptic feedback, manual code entry when a band won't scan, and light and dark mode.

```mermaid
flowchart TD
    A[Scan wristband] -->|POST /tags/scan| B{Result}
    B -->|paired| C[Identity card + appointments]
    C -->|Check in| D[POST /appointments/id/check-in]
    C -->|Not this patient| F
    B -->|available| E[Pair to a patient]
    E -->|search + POST /tags/pair| C
    B -->|404 / lost / retired| F[Failed attempt]
    F -->|attempts left| A
    F -->|3 failures| G[Locked: escalate]
```

## Getting started

Prerequisites: **Node.js 22.13 or later** (Expo SDK 58 does not support older versions), npm, and a phone with [Expo Go](https://expo.dev/go) or an Android/iOS simulator.

```bash
npm install
cp .env.example .env.local   # optional: point at a different API
npx expo start               # scan the QR code with Expo Go, or press a / i / w
```

The camera only works on a real device or in the browser. Simulators can still use manual code entry.

Recording uses `expo-audio` (`AudioStream`), which is included in Expo Go, so no development build is needed. Recording works on Android and iOS only, not in the browser.

### Configuration

| Variable | Default | Purpose |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `https://nanak-api.techlup.co.ke/api/v1` | Backend base URL. For a local backend on a physical device, use your machine's LAN IP, e.g. `http://192.168.1.10:8000/api/v1` |

`EXPO_PUBLIC_*` values are bundled into the app, so never put secrets in them.

### Demo data

On non-production backends seeded with `php artisan migrate --seed`:

| What | Value |
|---|---|
| Receptionist login | `receptionist@gurunanak.test` / `password` |
| Doctor login | `doctor@gurunanak.test` / `password` |
| Lab technician login | `lab.technician@gurunanak.test` / `password` |
| Tags paired to patients in hospital | `GNH-TAG-000001` – `GNH-TAG-000012` |
| Lost tags (failed attempt) | `GNH-TAG-000199`, `GNH-TAG-000200` |
| Available tags (try pairing) | everything else up to `GNH-TAG-000198` |

To scan real QR codes, encode a tag code with any QR generator. The backend's `POST /tags/batch` returns `qr_payload` values ready for printing.

## Backend endpoints used

| Endpoint | Used for |
|---|---|
| `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` | Session |
| `POST /tags/scan` | Identify a patient from a scanned value |
| `POST /lab/scan` | Lab technicians: confirm the wristband belongs to an admitted patient |
| `POST /visits/checkout/scan` | Reception checkout by card: preview (`confirm: false`), then check out and unpair the card (`confirm: true`) |
| `POST /tags/pair` | Pair an available tag to a patient / visit |
| `GET /patients?q=` | Pairing search and same-name check |
| `POST /visits` | Open an emergency visit before pairing |
| `POST /appointments/{id}/check-in` | Check in today's appointment |
| `POST /appointments/{id}/start`, `GET /appointments/{id}/consultation` | Start or open today's consultation from the scan screen |
| `GET /consultations/active` | **Record** tab: the doctor's current session (polled while the tab is open) |
| `GET /consultations/{id}` | Load the session; poll while the AI draft is `processing` |
| `POST /consultations/{id}/consent` | Record patient consent and language (`en-KE` / `sw-KE`) |
| `POST /consultations/{id}/audio` | **Streaming:** one multipart WAV chunk (`chunk`, `sequence`, `duration_ms`) |
| `POST /consultations/{id}/pause` · `/resume` · `/stop` | Session controls |
| `POST /consultations/{id}/draft` | Retry the AI draft after `failed` |

How the audio is streamed (`src/hooks/use-chunked-recorder.ts`, `src/hooks/use-consultation-session.ts`):

- **Capture:** a continuous 16 kHz mono 16-bit PCM stream is written to WAV files, and a new file starts every 10 s (about 320 KB; the server limit is 1 MB). If the device delivers a different rate or format, the chunk is converted to 16 kHz mono 16-bit WAV before upload (`src/lib/audio/wav.ts`).
- **Sequence numbers:** these start at the session's `next_sequence` and go up by 1 per chunk. Chunks upload one at a time, in order.
- **Errors:**

  | Response | What the app does |
  |---|---|
  | Network error, `502`, `503`, `429` | Retries with backoff (2 s doubling, up to 60 s). Retrying the same `sequence` is safe. |
  | `422` (e.g. paused, no consent, AI turned off) | Stops the mic and shows the server's message. |

- **Pause / stop:** both first finish uploading the recorded chunks, because the server refuses audio once paused or stopped. If chunks still can't be uploaded, **Stop** offers *Retry uploads* or *Stop anyway*.

See the [backend repo's `docs/`](https://github.com/Guru-Nanak-Ngo/backend/tree/main/docs) (`auth.md`, `patient-tags.md`, `visits.md`, `patients.md`, `appointments.md`) for the full contracts.

## Project structure

```
src/
  app/                     # routes (Expo Router)
    _layout.tsx            # root stack, guards signed-in vs sign-in
    sign-in.tsx
    (app)/
      _layout.tsx          # stack: drawer + full-screen modals
      (drawer)/_layout.tsx # side drawer (profile, shortcuts, Sign out)
      (drawer)/(tabs)/     # role-based tabs: index, identify, notes, checkout, verify
      scan.tsx             # full-screen scanner (Emergency admission)
  components/scan/         # scanner, identity card, pairing panel, outcomes
  components/ui/           # button, text field, icon
  context/session.tsx      # auth session provider (useSession)
  hooks/use-tag-scan.ts    # scan state machine (attempts, lock, pairing, check-in)
  hooks/use-consultation-session.ts  # take-notes session: consent, streaming, pause/stop, draft polling
  hooks/use-chunked-recorder.ts      # mic → 10 s 16 kHz WAV chunks (expo-audio AudioStream)
  app/(app)/consultation/  # [consultationId].tsx (record / take notes)
  hooks/use-app-actions.ts # permissions → the user's actions (tabs, home tiles, drawer)
  components/navigation/   # drawer content, screen header, scan tab screen
  components/scan/scan-flow.tsx  # shared scan → result flow (tabs and modal)
  lib/                     # API client + endpoint wrappers
```

## Scripts

| Command | What it does |
|---|---|
| `npx expo start` | Start the dev server |
| `npx expo lint` | Lint |
| `npx tsc --noEmit` | Typecheck |
| `npx expo install <pkg>` | Add a dependency at the SDK-compatible version |
| `npx expo-doctor` | Check dependency and config health |

`ios/` and `android/` are generated (Continuous Native Generation), so configure native behaviour in `app.json` instead.

## Fonts and icons

Text and icons use fonts bundled in `assets/fonts/`, so they render the same on every device:

- **Inter** (400/500/600/700) for all text (OFL licence in `assets/fonts/Inter-OFL.txt`).
- **Material Symbols** for icons on Android and web (Apache 2.0 licence in `assets/fonts/MaterialSymbols-LICENSE.txt`). iOS uses native SF Symbols.

They're embedded natively by the `expo-font` plugin in `app.json` and also loaded at startup (`src/hooks/use-app-fonts.ts`) for Expo Go and web. **After changing fonts or `app.json`, rebuild the native app** (`npx expo run:android` or a new EAS build) so the embedded copies update.

## Known limitations

- **Unidentified emergency patients:** the API has no temporary patient record, so emergency pairing needs an existing registered patient. Registration requires a phone number.
- **Patient registration** isn't available in the app yet. Register new patients in the web front-desk system.
- **No background recording.** Leaving the screen or locking the phone pauses the consultation (on the server too). The doctor taps **Resume** to continue. The screen is kept awake while recording.
- **The upload queue is in memory.** If the app is killed, queued chunks are lost. The consultation itself survives: the **Record** tab reopens it and recording continues from `next_sequence`.
- **Reviewing, editing and signing notes** happen in the web app. The mobile app shows the draft read-only.
- **No automated tests yet.**
