# Instance Ledger

A Hevy companion for lifters whose bodies set the rules. **Measure. Stamp conditions. Grade. Adjust.**

Instance Ledger grades your Hevy sessions — lifting on volume (lbs), density, RPE creep, muscle split, idle tail, consistency and plateau signal; walks/cardio on duration, distance (mi) and pace, with consistency counted separately so a dog walk never reads as a 0-lb lifting session — with every line expandable to the exact sets behind it. Next-session proposals draft from your latest lifting session, never from a walk. Personal Constraint Profiles (hernia-aware, heart-condition-aware, or your own limits) flag sessions STOP / CAUTION / NOTE against *your stated limits*. It never claims a session was medically safe. Next-session proposals write back to Hevy only after explicit approval. Consistency over maxing out; no cheerleading, no black-box score.

Built for **Hevy Labs** (Best Niche Solution). Not sponsored or endorsed by Hevy.

## Stack & storage design

Next.js (App Router, TypeScript) — one deployable for Vercel / Netlify / Render free tiers. **No database:** Hevy tokens + constraint profile live in an AES-256-GCM encrypted, HttpOnly cookie; workouts are fetched live from Hevy on sync and never stored server-side. Disconnect clears the cookie, which deletes the only copy. Trade-off: profiles don't roam across devices, and webhook idempotency is in-memory (harmless — sync is on-demand, retries just re-acknowledge). Refresh tokens rotate single-use per Hevy docs; the rotated pair is saved before the new access token is used.

## Hevy integration

- OAuth app scopes: `read-workout`, `modify-routine` (includes read-routine; approval-gated write-back only), `read-exercise`. No `modify-workout` — history is graded, never rewritten.
- Authorize: `https://hevy.com/oauth/authorize` with random `state` (CSRF-checked, HttpOnly cookie). Token exchange + refresh server-side at `https://hevy.com/api/token`; secret never reaches the browser.
- API: `https://api.hevyapp.com/v1` — `GET /workouts`, `/routines`, `/exercise_templates` (paginated), `POST /routines` on approval.
- Webhook: `POST /api/webhook/hevy`, HMAC-SHA256 verified against the client secret over the raw body, idempotent on retries, acknowledges <5s.
- Weights arrive as `weight_kg`; all display math converts to lbs.

## Run locally

```bash
cp .env.example .env.local   # fill in the four values
npm install
npm run dev                  # http://localhost:3000
npm test                     # grader / guardrails / OAuth state / webhook tests
npm run build
```

Register `http://localhost:3000/oauth/callback` as a redirect URI in the Hevy developer portal (already done for this project). Demo mode works with no credentials beyond `SESSION_SECRET`.

## Deploy (free tier)

1. Push to a public GitHub repo (no secrets — `.env*` is gitignored except `.env.example`).
2. Import the repo into Vercel (or Netlify/Render). Set env vars: `HEVY_CLIENT_ID`, `HEVY_CLIENT_SECRET`, `SESSION_SECRET` (long random string), `APP_URL=https://<your-domain>`, `HEVY_REDIRECT_URI=https://<your-domain>/oauth/callback`.
3. In the Hevy developer portal, add the production redirect URI (Edit → Redirect URIs) and set the webhook URL to `https://<your-domain>/api/webhook/hevy`.
4. Connect your own Hevy account, sync, approve a proposal, confirm the routine lands in Hevy.
5. Apply for integration review in the portal before judges test (app works for 10 accounts pre-review).

## Submission checklist (Hevy Labs, closes Jan 16, 2027 11:59 PM PST)

- [ ] Live link judges can open and connect with their own Hevy accounts
- [ ] Public repo link (this repo), no secrets in history
- [ ] Three screenshots: (1) graded session with evidence expanded, (2) guardrail flags + constraint profile, (3) next-session proposal approval gate
- [ ] Main category: Best Niche Solution
- [ ] Integration review applied for in the developer portal
- [ ] Testing instructions: connect → sync → expand evidence → set profile → draft proposal → approve
- [ ] Demo mode note for empty judge accounts (badged DEMO)

## Privacy

See `/privacy` in the app. Short version: no database, no data sale, no AI training on Hevy data, delete = disconnect.
