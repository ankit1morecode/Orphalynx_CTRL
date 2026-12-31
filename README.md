# Orphalynx.CTRL

A MERN operations console for a distributed IoT prototype. All operational views display synthetic telemetry, events and workflow outcomes in **DEMO** mode. The backend runs no live MQTT client and exposes no device-control route.

## Run locally

Use Node.js 22.12 or later and a running MongoDB instance. The example configuration points to a local MongoDB on port 27017.

```powershell
Copy-Item .env.example .env
npm ci
npm run user:create -- demo-admin ADMINISTRATOR
npm run dev
```

Open [the local console](http://localhost:5173) and sign in with the generated password shown once by the account creation command. The administration page can create additional named accounts. Use `npm run build` and `npm start` to serve the compiled console from Express. For that local build, set `APP_ORIGIN=http://localhost:3000` in `.env` before starting.

## Console

| Area | Views |
| --- | --- |
| Monitor | Overview, device topology, node inventory, trust and authority |
| Respond | Incidents, evidence ancestry, migration, continuity, deception, quarantine, recovery and simulated requests |
| Review | Event ledger and filtered CSV/JSON export, analytics and settings |

Device freshness in the synthetic scenario changes to **Stale** at 30 seconds and **Offline** at 90 seconds. Missing evidence ancestry stays **Unknown**. Shared original reports count once per origin. A heartbeat interruption preview reaches **Suspected outage**. A migration preview keeps the current assignment active while the candidate is assessed. The current quarantine case and historical verification example are displayed independently.

Requests are scoped to the selected operation and target. MongoDB records the actor, unique request ID, reason, submission time and expiry. Retrying the same request key with the same inputs returns its original record. Each record exposes a time-based demo receipt with a separate final outcome. The ledger retains access to the latest 500 requests and identifies integrity as **Not checked**.

## Access and deployment

| Role | Access |
| --- | --- |
| Viewer | Dashboard reports and personal display settings |
| Operator | Viewer access plus health, investigation and independent-observation requests |
| Administrator | Operator access plus authority, migration, isolation and recovery review requests, account creation and audit export |
| Auditor | Viewer access plus ledger search and export |

Express enforces these roles. Passwords use scrypt with a unique salt. MongoDB stores hashes of opaque session tokens and expires sessions after eight hours. Sessions use HttpOnly and SameSite cookies. Writes require the configured browser origin and a bounded JSON body. The API rate-limits sign-in and request creation. CSV exports quote cells and neutralise formula prefixes.

For deployment, serve the app over HTTPS with `NODE_ENV=production` and the exact public HTTPS `APP_ORIGIN`. Put it behind an HTTPS reverse proxy and keep the default loopback bind when the proxy is local. Run MongoDB on a private network with authentication, TLS and a dedicated database user. Treat the configuration values for MongoDB as secrets. Scope the instance to its intended operators.

## 21st.dev component

The settings, recovery and request views use the shadcn Accordion listed on 21st.dev. The account menu and telemetry views use shadcn Dropdown Menu and Origin UI Tabs retrieved directly from 21st.dev. See [third-party notices](THIRD-PARTY-NOTICES.md).

To link your editor and project to your own 21st.dev account, run the official setup command from your project shell and complete sign-in.

```powershell
npx -y @21st-dev/cli@latest setup
```

## Verification

```powershell
npm test
npm run build
npm audit
```

Set `ORX_TEST_MONGO_URI` to a disposable MongoDB instance to run the integration test with `npm test`. It creates a uniquely named database and removes that database after the test.

## Live integration boundary

`server/telemetry.js` defines a reserved application-level validation schema and the disabled adapter status. Before connecting firmware, confirm message schemas and versions, timestamp units, broker authentication and ACLs, telemetry freshness policy, and controller-authenticated outcome handling. Trust, role assignment, continuity and enforcement decisions belong to the embedded authority and its enforcement plane.
