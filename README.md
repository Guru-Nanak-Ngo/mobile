# Guru Nanak HMS — Front Desk Mobile

Mobile app for reception staff at **Guru Nanak Ramgarhia Sikh Hospital**, built for the hospital hackathon's flagship problem, *"Right patient, right record"*: patients with the same name can be on the same ward and their records get mixed up.

Every patient wears a QR wristband that contains **no personal data**, only a tag code. Scanning it pulls up exactly one patient, with name and date of birth shown prominently. If anyone else is registered under the same name, the app warns staff.

Built with Expo (SDK 58), Expo Router and TypeScript. It talks to the [Guru Nanak HMS API](https://github.com/Guru-Nanak-Ngo/backend) (Laravel).

## Features

- **Staff sign-in** with Sanctum tokens. The token lives in the OS secure store (Keychain / Android Keystore) on mobile and in `sessionStorage` on web. Only front-desk roles (`receptionist`, `super_admin`) can sign in. Expired or revoked tokens sign the user out automatically.
- **Identify patient:** scan a wristband with the camera, or type its code.
  - A **paired tag** shows an identity card: full name, date of birth, sex, age, hospital number, masked phone and current visit, plus any server alerts.
  - A **same-name warning** appears when other patients share the full name.
  - **Today's appointments** are listed with one-tap **Check in**, which assigns a queue number.
  - An **unpaired tag** can be paired on the spot. Search the registry by name, phone or hospital number, then pair. The app opens an outpatient visit if needed, and can replace a patient's old tag.
- **Emergency admission:** same scanner. Pairing a new tag opens an **emergency visit** first.
- **Invalid scans:** unknown, lost or retired tags, and "Not this patient", each use one of **3 attempts**. After that the flow locks and shows escalation guidance. Network, rate-limit and permission errors don't use an attempt.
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
| Tags paired to patients in hospital | `GNH-TAG-000001` – `GNH-TAG-000012` |
| Lost tags (failed attempt) | `GNH-TAG-000199`, `GNH-TAG-000200` |
| Available tags (try pairing) | everything else up to `GNH-TAG-000198` |

To scan real QR codes, encode a tag code with any QR generator. The backend's `POST /tags/batch` returns `qr_payload` values ready for printing.

## Backend endpoints used

| Endpoint | Used for |
|---|---|
| `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` | Session |
| `POST /tags/scan` | Identify a patient from a scanned value |
| `POST /tags/pair` | Pair an available tag to a patient / visit |
| `GET /patients?q=` | Pairing search and same-name check |
| `POST /visits` | Open an emergency visit before pairing |
| `POST /appointments/{id}/check-in` | Check in today's appointment |

See the [backend repo's `docs/`](https://github.com/Guru-Nanak-Ngo/backend/tree/main/docs) (`auth.md`, `patient-tags.md`, `visits.md`, `patients.md`, `appointments.md`) for the full contracts.

## Project structure

```
src/
  app/                     # routes (Expo Router)
    _layout.tsx            # root stack, guards signed-in vs sign-in
    sign-in.tsx
    (app)/
      _layout.tsx          # stack: tabs + scan modal
      (tabs)/index.tsx     # home: Identify patient / Emergency admission
      scan.tsx             # scan flow
  components/scan/         # scanner, identity card, pairing panel, outcomes
  components/ui/           # button, text field, icon
  context/session.tsx      # auth session provider (useSession)
  hooks/use-tag-scan.ts    # scan state machine (attempts, lock, pairing, check-in)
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

## Known limitations

- **Unidentified emergency patients:** the API has no temporary patient record, so emergency pairing needs an existing registered patient. Registration requires a phone number.
- **Patient registration** isn't available in the app yet. Register new patients in the web front-desk system.
- **No automated tests yet.**
