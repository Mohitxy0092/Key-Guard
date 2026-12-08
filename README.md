# KeyGuard — Continuous Authentication Using Keystroke Dynamics

A complete educational **MERN stack** implementation of the uploaded B.Tech synopsis, *Continuous Authentication Using Keystroke Dynamics: A Behavioral Biometric Approach to Session-Level Security in Web Applications*.

**Technologies:** React + Vite + Chart.js, Node.js + Express, MongoDB + Mongoose, JWT in `HttpOnly` cookie, bcrypt password hashing, plain JavaScript statistics. No machine learning frameworks and no Python service.

> This is a research/demo implementation, **not a production-ready identity assurance system**. Browser-provided timing values can be manipulated. Keystroke dynamics are a complementary signal, not a replacement for strong authentication and device security. Risk thresholds are starting values, not calibrated scientific findings.

## 1. Quick start

**Prerequisites:** Node.js **20.19+** (22+ recommended), npm, and MongoDB (either installed locally or via Docker).

1. From the project folder, launch MongoDB:

   ```bash
   docker compose up -d mongo
   ```

   If you already have MongoDB running locally on port `27017`, skip Docker.

2. Copy and edit the server configuration:

   ```bash
   cp server/.env.example server/.env
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

   Copy the long generated hex string into `JWT_SECRET=` inside `server/.env`. Never commit `.env`. For MongoDB Atlas, change `MONGODB_URI` to your cluster connection string.

3. Install and start from the **project root**:

   ```bash
   npm install
   npm run dev
   ```

4. Open **http://localhost:5173** and register an account. API health check: **http://localhost:5000/api/health**.

5. The frontend and backend run together. To run them separately: `npm run dev -w server` and `npm run dev -w client` in two terminals.

### Windows (PowerShell)

Use `Copy-Item server/.env.example server/.env` in step 2. All other commands are the same (assuming Docker and Node are installed).

### Tests

```bash
npm test
npm run build
```

`npm test` includes deterministic scoring, evaluation formula, policy and input-validation tests. `npm run build` creates the frontend bundle in `client/dist`.

## 2. Walkthrough for a working demo

1. **Register / Login:** Register with a name, email, password of at least 10 characters. Passwords are bcrypt-hashed and sessions are signed JWTs stored as `HttpOnly` cookies.
2. **Enroll:** Open **Enrollment**. Type the *exact displayed passage*, without pasting, **five times**. The browser collects keydown/keyup timing and submits only aggregated code-based dwell and flight timings. The API builds a profile containing per-feature mean and standard deviation.
3. **Monitor:** Open **Live monitoring** and select **Enable monitoring**. Type normally in the dedicated editor. Every ~60 key presses, the next window is scored automatically; you may manually score after 40. Lower normalized distance means closer to your baseline. Monitor the chart and risk event timeline.
4. **Risk actions:** A medium score triggers password re-verification. One high-risk window is logged; two **consecutive** high-risk windows revoke the server-side session. Low-risk windows reset the streak. Inconclusive windows are recorded without forcing logout. This conservative two-high policy is a deliberate safeguard against false lockouts.
5. **Evaluate:** In **Evaluation lab**, collect typing samples from the enrolled owner (`genuine`) and separately from a **consenting** volunteer (`impostor`) using the same passage and account session, supervised for research. Each attempt is **labeled with known ground truth** and scored but **does not affect session enforcement**. See FAR/FRR at multiple thresholds. With no samples in a class, the corresponding rate is displayed as unavailable (not zero).
6. **Review:** Use **Overview** for Chart.js distance trends, **Activity log** for risk decisions and login/audit events, **Privacy & settings** to erase behavioral data.

### Optional admin dashboard

There is intentionally no public admin signup. Register your own admin account, then run:

```bash
npm run admin -w server -- your-email@example.com
```

Log out and back in. **Administrator** will appear in the navigation, showing account totals and recent monitored risk events across accounts.

## 3. Project structure

```text
keyguard-mern/
├── package.json                  npm workspaces + combined dev command
├── docker-compose.yml            MongoDB for local development
├── server/
│   ├── .env.example
│   ├── src/
│   │   ├── index.js              startup, Mongo connection, graceful shutdown
│   │   ├── app.js                Express, headers, CORS, rate limiting, error handler
│   │   ├── config/env.js         environment validation and thresholds
│   │   ├── middleware/auth.js    JWT verification, session revocation, RBAC
│   │   ├── models/index.js       User, Session, TypingSample, TypingProfile,
│   │   │                         SessionRiskEvent, EvaluationSample, AuditEvent
│   │   ├── services/
│   │   │   ├── timing.js         feature averages, profile, distance, FAR/FRR
│   │   │   ├── policy.js         risk-to-action state machine
│   │   │   └── validation.js     Zod request validation
│   │   └── routes/
│   │       ├── auth.js           account lifecycle + password step-up
│   │       ├── profile.js        enroll, profile status, erase data
│   │       ├── monitor.js        live session scoring + revocation
│   │       ├── evaluation.js     labeled research samples + FAR/FRR
│   │       └── dashboard.js      user/admin dashboards
│   ├── scripts/promote-admin.js
│   └── test/                     Node built-in test runner
└── client/
    ├── vite.config.js            dev proxy to :5000
    ├── index.html
    └── src/
        ├── App.jsx               authenticated workspace, navigation, step-up
        ├── styles.css            responsive theme
        ├── hooks/useKeystrokeCapture.js
        ├── lib/{api.js,constants.js}
        └── components/           auth, enrollment, monitoring, evaluation,
                                  overview, activity, settings, admin
```

## 4. System design

```text
                       React / Vite (browser)
                    ┌─────────────────────────┐
                    │ Login + Enrollment      │
                    │ Opt-in Practice Editor  │
                    │ Dashboards + Evaluation │
                    └────────────┬────────────┘
                      /api over HTTP(S)
                                 │
                  Express API + Middleware
               ┌─────────────────┴─────────────────┐
               │ Session auth (JWT + DB + bcrypt)  │
               │ Sample validation (Zod)           │
               ├─────────────────┬─────────────────┤
               │ Plain-JS stats  │ Risk policy     │
               │ (RMS z-distance)│ (step-up/revoke)│
               └─────────────────┬─────────────────┘
                                 │
                         MongoDB / Mongoose
            User, Session, TypingSample, TypingProfile,
           SessionRiskEvent, EvaluationSample, AuditEvent
```

**Feature extraction** uses browser `performance.now()`: `dwell = keyup - keydown` and `flight = next keydown - previous keyup`. The client sends **timing arrays grouped by keyboard code** (such as `KeyA` or `KeyA~KeyB`), not typed characters. The backend reduces each feature to a mean per window.

**Profile:** With five enrollment repetitions, compute `mean` and `std` for each feature seen in at least three repetitions. Enrollment summary samples are stored temporarily; raw character sequences and raw timestamp streams are **not stored**. Profiles are not updated on the basis of ordinary monitoring windows, preventing accidental drift of the baseline.

**Distance:** For every shared feature `i`, calculate:

```text
z_i = min(8, |liveMean_i − baselineMean_i| / max(baselineStd_i, floor_i))
distance = sqrt( (sum over shared features of z_i²) / sharedFeatureCount )
```

The stability floors are 25 ms for dwell and 35 ms for flight. To call a window *scored*, it must share at least seven dwell features, five flight features, twelve combined, and 25% of its features with the baseline. Otherwise the result is `inconclusive`, **no logout**. The score is a **distance**, not a calibrated probability or confidence percentage.

**Risk thresholds** (configurable in `.env`):

| Distance | Risk | Demo action |
|---|---|---|
| `< 1.9` | Low | None, reset high streak |
| `1.9 – < 3.3` | Medium | Require password step-up |
| `>= 3.3`, first consecutive window | High | Log warning |
| `>= 3.3`, second consecutive window | High | Revoke DB session |
| Inconclusive | Inconclusive | Wait for more evidence |

These thresholds **must be experimentally calibrated** before security use.

**Biometric metrics** using *scored samples only*:

```text
FAR(t) = (# impostor samples with distance < t) / (# scored impostor samples)
FRR(t) = (# genuine samples with distance >= t) / (# scored genuine samples)
```

A higher acceptance threshold tends to **increase FAR and decrease FRR**. The evaluation lab deliberately keeps the ground truth separate from the enforcement policy. Collect multiple samples across different volunteers before drawing any conclusions. No fabricated benchmark dataset or accuracy numbers are included.

## 5. API reference

All protected endpoints use the `HttpOnly` session cookie; JSON-changing requests include `X-App-Request: keyguard`. Browser requests additionally pass an origin check. The Vite frontend adds the header automatically.

| Verb | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | API availability |
| POST | `/api/auth/register` | Account signup; starts session |
| POST | `/api/auth/login` | Password login; starts session |
| GET | `/api/auth/me` | Authenticated account + step-up status |
| POST | `/api/auth/verify` | Re-enter password to clear step-up |
| POST | `/api/auth/logout` | Revoke current DB session |
| GET | `/api/profile` | Enrollment progress / metadata |
| POST | `/api/profile/enroll` | Submit one timed passage |
| POST | `/api/profile/reset` | Password-confirmed behavioral data erasure |
| POST | `/api/monitor/score` | Score window and enforce policy |
| POST | `/api/evaluation/sample` | Submit a consented, labeled attempt |
| GET | `/api/evaluation/metrics` | FAR/FRR across thresholds |
| GET | `/api/dashboard` | User's risk events and audit log |
| GET | `/api/dashboard/admin` | Aggregate admin data (admin role) |

Example body for `POST /api/monitor/score` (illustrative **incomplete** window; the real validator requires a sufficient number of key presses and timing values):

```json
{
  "keyCount": 60,
  "dwell": { "KeyA": [82, 91], "Space": [60] },
  "flight": { "KeyA~Space": [101], "Space~KeyB": [75] }
}
```

The actual client generates these automatically. Password values, textarea strings, and full key-event sequences are not sent to monitoring endpoints.

## 6. Security and scope notes

- `bcrypt` cost 12 for password hashes; signed JWT expires in 8 hours; MongoDB-backed sessions are revocable; cookies use `HttpOnly`, `SameSite=Strict`, and `Secure` under `NODE_ENV=production` (requires HTTPS).
- `helmet`, global/auth-specific rate limits, narrow CORS origin, custom request header, request origin checks, body-size limits, Zod schema validation, and admin-only authorization are applied server-side.
- Monitoring is **off by default** and never attaches global keyboard listeners; enrollment and evaluation are explicit user actions. Password inputs are deliberately never instrumented.
- Stored `TypingSample` data contains per-feature **aggregated** timings only and has a 30-day MongoDB TTL. Password-confirmed reset removes behavioral profiles, samples, risk events, and evaluation records; basic account audit and account data remain.
- `mfaEnabled` exists on the user schema to match the synopsis's model, but a full MFA/TOTP flow is **not implemented**. Medium-risk challenge currently uses password re-entry.
- The backend **cannot independently attest physical typing events** from browser JavaScript. Do not position this as a secure biometric solution against an attacker who controls their browser or session and can forge API traffic.
- Production enhancements include dedicated CSRF token defense, refresh/rotation design, WebAuthn or TOTP step-up, centralized audit retention policy, consent recording per legal jurisdiction, encrypted behavioral storage, availability/denial-of-service safeguards, monitoring accessibility studies, and more rigorous calibration of false-positive trade-offs.
- Use a fixed HTTPS reverse proxy and set `CLIENT_ORIGIN` to your exact deployed frontend origin. Do **not** deploy Vite's dev server as the production web host.

## 7. Troubleshooting

- **API says JWT secret missing:** add a random 32+ character `JWT_SECRET` in `server/.env`. The `.env.example` value intentionally does **not** work.
- **MongoDB connection failed:** start MongoDB, then confirm the `MONGODB_URI` and port.
- **403: Origin not allowed:** open the exact origin specified by `CLIENT_ORIGIN` (default `http://localhost:5173`, not `127.0.0.1:5173`), or update the env setting and restart the API.
- **Enrollment cannot submit:** type the sample exactly without pasting and allow at least 30 captured key presses; inaccurate input should be cleared and restarted.
- **Scoring inconclusive:** type more text with key/letter pairs that overlap the enrolled sentence. No forced logout occurs on an inconclusive result.
- **FAR/FRR is unavailable:** collect at least one valid scored sample of *both* known classes, preferably many from different volunteers.

---

**Research alignment:** The original synopsis requests four layers (presentation, application, data, policy), browser dwell/flight capture, five–ten enrollment repetitions, normalized RMS-style similarity, low/medium/high policies, a dashboard, and FAR/FRR. KeyGuard implements these while intentionally reducing raw behavioral data retention. The synopsis's proposed future outcome of **measured real-world FAR/FRR** still requires genuine volunteer trials; the project does not invent experimental results.
