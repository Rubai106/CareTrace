<div align="center">

# CareTrace

**Emergency referral coordination for Bangladesh — a hospital's promise, requirement by requirement, checked again on arrival.**

![Node](https://img.shields.io/badge/Node-%E2%89%A520-green)
![Tests](https://img.shields.io/badge/tests-5%20passing-brightgreen)
![Dependencies](https://img.shields.io/badge/production%20deps-0-blue)
![License](https://img.shields.io/badge/license-MIT-teal)

</div>

> **Emergency? Call 999.** CareTrace is a coordination record tool — not a medical
> service, not a booking system, and not a guarantee of care. It does not connect
> to any hospital system; responses are recorded by people.

A family describes an emergency once. CareTrace asks each hospital to confirm
what it can provide — requirement by requirement, with a responder name, a time
and an expiry — then checks the promise again when the patient arrives.

Built by Team Aegis Protocol (Rubai, Brinto Das, Simanta Das, Ayeasha Reaz) for
Aethermind 2026. The entry did not advance; the product is built anyway.
Pitch video: https://www.youtube.com/watch?v=32KJjsfG7IM

**Live demo:** https://caretrace-nq12.onrender.com (free instance — first load may take ~50s to wake)

## The seven steps, now real

1. **New Referral** — case with patient initials (not full names), age, condition,
   referring clinician/facility. Stored persistently; honest empty states, no fake data.
2. **Requirements** — ICU/HDU bed, oxygen, ventilator, specialist, blood, dialysis,
   surgery, NICU, isolation, ambulance… each tagged critical / important / preferred.
3. **Hospital Responses** — per hospital: confirm / decline / unknown for *every*
   requirement, responder name, timestamp, and a confirmation expiry (5 min – 24 h).
   Expired confirmations are flagged everywhere, never silently trusted.
4. **Referral Passport** — printable/shareable summary with a case code, destination,
   who confirmed what and until when. Expired destination confirmations warn on the passport.
5. **In Transit** — departed → en route → delayed → arrived → handed over, timestamped.
6. **Alternatives** — hospitals ranked from their real responses: confirmed critical
   requirements first, expiry and distance factored in. Computed, never invented.
7. **Arrival Audit** — promised vs delivered per requirement, with a discrepancy log
   when a confirmed requirement was not there on arrival.

A clearly labelled demo case can be seeded from the UI ("Add labelled demo case");
nothing demo is ever presented as live data.

## Run locally

Requires Node.js 20+. Zero production dependencies.

```bash
npm start          # http://localhost:4173
npm test           # engine + API end-to-end tests
```

Data persists to `data/store.json` (atomic writes; override with
`CARETRACE_DATA_FILE`). Rate limiting (120 req/min/IP) and input validation are built in.

## API

| Route | Purpose |
|---|---|
| `GET /healthz` | Health + case count |
| `GET /api/stats` | Totals by status, responses, discrepancies |
| `GET/POST /api/cases` | List / create referral cases |
| `GET/PATCH/DELETE /api/cases/:id` | Read, set status / chosen destination, delete |
| `POST/DELETE /api/cases/:id/requirements[/:reqId]` | Manage requirements |
| `POST /api/cases/:id/responses` | Record a hospital response with expiry |
| `GET /api/cases/:id/alternatives` | Ranked hospitals from real responses |
| `GET /api/cases/:id/passport` | Referral passport JSON |
| `POST /api/cases/:id/transit` | Transit status update |
| `POST /api/cases/:id/audit` | Arrival audit (promised vs delivered) |
| `POST /api/demo-seed` | Add the labelled demo case (`{"confirm":"seed-demo"}`) |

## Deploy free on Render

`render.yaml` is a ready Blueprint (free web service, health check `/healthz`, no card).
Note: the free instance sleeps when idle (~50s wake) and its disk is **ephemeral** —
cases reset on restart/redeploy until a persistent disk or database is attached.

## Honest limitations

- **No hospital integration.** Hospitals don't respond inside CareTrace yet; a
  coordinator records what each hospital said. Confirmation quality depends on that record.
- **No authentication yet.** Anyone with the link can create/edit cases — add auth
  and per-role access before any real patient use.
- **Ephemeral free hosting** (above); single-instance JSON store, not a medical record system.
- Patient data is minimised by design (initials + age + condition), but real
  deployments still need consent, retention and privacy review.
- The earlier single-file prototype (GitHub Pages) is superseded by this app;
  the root `index.html` is the same frontend and needs the server API to function.

## License

MIT — see [LICENSE](LICENSE).
