# KaamSetu

On-demand marketplace for skilled workers (mistris) in India — book a plumber, electrician, carpenter, painter, mason, welder, cleaner or helper the way you book a ride.

* **client/** — React 19 + Vite + Tailwind 4 + Leaflet + Socket.IO client (Hindi / English)
* **server/** — Express 5 + MongoDB (Mongoose) + Socket.IO

## Run locally

Requires Node 20+ and a MongoDB (local or Atlas).

```bash
# 1. API
cd server
cp .env.example .env        # set MONGO_URI and JWT_SECRET
npm install
npm run seed                # optional: 16 demo workers around New Delhi
npm run dev                 # http://localhost:8080

# 2. Web app
cd ../client
npm install
npm run dev                 # http://localhost:5173
```

Open the app on `localhost` (not a different hostname than the API) so the login cookie is sent.

### Try the whole flow alone
1. Log in as a **Customer** in one browser window, and as a **Mistri** (any other number, finish the profile) in a second window (or private window). Mistri taps **Go online**.
2. Customer books a job. The mistri window pops up the offer with a countdown; accept it.
3. Customer sees the mistri's live position/ETA and a 4-digit PIN. Mistri taps **I've arrived**, enters the PIN, **Complete job**, **Cash received**. Customer rates.

No second window? Seed demo workers and let a bot drive:
`npm run seed -- <lat> <lng>` then `npm run simulate -- 9000010000` (it goes online, auto-accepts, and streams GPS to the customer).

`npm run test:flow` runs an automated end-to-end check of the entire lifecycle against the running API.

## How the flow works (Uber / Rapido style)

| Step | Customer | Mistri | Socket.IO |
|---|---|---|---|
| Request | Pick trade, drop pin, describe, set offer | | `POST /jobs` |
| Matching | "Finding your plumber…" radar | Offer popup, 25 s countdown, sound | `offer:new`, `offer:closed`, `job:update` |
| Assigned | Mistri card, ETA, PIN, call/chat | Navigate button, customer info | `job:update` |
| En route | Live moving marker + ETA | GPS streamed every 4 s | `worker:location` → `job:location` |
| Arrive | "Arrived" + PIN | Enters customer PIN to start | `job:update` |
| Work → Done | Timer, then amount | Complete → collect cash | `job:update` |
| After | Rate (stars + tags) | Earnings dashboard | `job:update` |

* Matching: nearest online, free workers within 10 km, in waves of 3; first to accept wins (atomic); declined/expired offers move on to the next wave; 2 min search window, then "no mistri free" with retry / raise offer.
* If a mistri cancels after accepting, the job automatically returns to matching.
* Chat between customer and mistri over Socket.IO, only while the job is live.
* Workers dropped by a network blip stay online for a 20 s grace period.
* Screens re-sync from the server after every socket reconnect.

## Not included (by design, for now)
* **Authentication** is still the original mobile-number login (no OTP / passwords).
* **Payments** are cash only: the mistri confirms cash received.
* Scheduled (later) bookings.

## Production notes
* Set `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`; use HTTPS and `COOKIE_SAMESITE=none` if web and API are on different sites.
* Map tiles use CARTO/OSM and address lookup uses Nominatim — fine for testing; use a paid tile/geocoding provider at scale (`VITE_MAP_TILE_URL`).
* Socket.IO matching timers live in the API process; to run several API instances add the Socket.IO Redis adapter and move dispatch timers to a job queue.
