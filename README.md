# CareTrace

Case-level emergency access assurance for medical emergencies in Bangladesh.

**Live prototype:** https://rubai106.github.io/CareTrace/
**Repo:** https://github.com/Rubai106/CareTrace

CareTrace is the Aethermind 2026 (BUCC at BRACU) Round 1 entry by Rubai, Brinto Das, Simanta Das and Ayeasha Reaz.

## What it is

A family describes an emergency once. CareTrace asks each hospital to confirm what it can provide — requirement by requirement, with a name, a time and an expiry — then checks the promise again when the patient arrives.

The live prototype walks through one case in seven steps:

1. New Referral
2. Requirements
3. Hospital Responses
4. Referral Passport
5. In Transit
6. Alternatives
7. Arrival Audit

The case shown is **CT-2612-0147 — Abdul Karim, 67, difficulty breathing**, referred by Dr. Samira Haque, Badda Community Clinic.

## What is in this repo

- `index.html` — the whole prototype in one self-contained file. Open it in a browser, or use the live link above. There is no build step, no backend and no database.
- `LICENSE` — MIT License.
- `README.md` — this file.

## Demo data — please read

All names, hospitals, figures and cases in the prototype are **illustrative demo data only**. No real patient data is used, and nothing here is a live medical service, a booking, or a guarantee of care. The prototype shows the flow; it does not connect to any hospital system.

## AI tools and APIs — disclosure

- **Prototype:** the `index.html` prototype was drafted with AI assistance.
- **Deployment:** Muse (Meta's personal AI assistant) assisted with pushing the prototype to this repo and enabling GitHub Pages.
- **Runtime:** the page itself calls **no AI model and no external API at runtime**. It is a static page — it makes no network calls to an AI service, sends no data anywhere, and uses no API keys. The 3D scene is rendered locally in the browser.
- **Pitch video (not in this repo):** the team's 3-minute pitch video uses Narakeet for the Bangla voiceover.

## License

MIT — see [LICENSE](LICENSE).
