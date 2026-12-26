# corazoncp-landing

Public website for **El Corazón como Portal** (Azucena Sánchez — Seva Surpreet Kaur), live at [elcorazoncomoportal.com](https://elcorazoncomoportal.com).

---

## Purpose & Current Capabilities

A static-first, mobile-first Spanish website built to introduce Azu's holistic practice and convert visitors directly into WhatsApp Business conversations (`+57 321 542 8972`) without form friction:

- **Grounded Brand Narrative:** Hero and section structure aligned with Azu's approved copy and brand palette (`Porcelain Mist` `#F4F1EA`, `Gris Oscuro` `#303030`).
- **Outcome-First Service Catalog:** 5-card service grid and complementary paths with per-service pre-filled WhatsApp inquiry links.
- **Static Edge Delivery:** Zero runtime JS dependencies or backend services on `main`; deployed automatically to Cloudflare Pages.

---

## Technical Stack

- **Build & Dev:** [Vite+](https://vite.dev) (`vp`) with Tailwind CSS v4 (`@tailwindcss/vite`) and a build-time HTML partial plugin (`scripts/html-partials-plugin.ts`).
- **Linting & Formatting:** Biome (`biome check .`).
- **Contract Tests:** Hermetic `node:test` suites (`tests/*.test.js`: `hero-whatsapp.test.js`, `services-catalog.test.js`, `html-partials.test.js`, `nav-menu.test.js`, `kundalini-routes.test.js`, `clases-grupales.test.js`, `media-assets.test.js`, `a11y-foundations.test.js`, `wpo-and-404.test.js`, `volver-a-ti-rhythm.test.js`, `volver-a-ti-polish.test.js`) asserting against built `dist/` output via `pretest: vp build`.
- **Hosting & Security:** Cloudflare Pages with static security headers (`public/_headers`) and `public/robots.txt`.

---

## Multi-Page Structure

- **Routes (`vite.config.ts`):** Six static HTML entrypoints built into `dist/`:
  - `/` (`index.html`) — Main landing page
  - `/kundalini/` (`kundalini/index.html`) — Kundalini Yoga overview and class paths
  - `/volver-a-ti/` (`volver-a-ti/index.html`) — «Volver a ti» program details and enrollment
  - `/clases-grupales/` (`clases-grupales/index.html`) — Weekly group Kundalini Yoga classes, pricing tiers, schedule, and precautions
  - `/descargo/` (`descargo/index.html`) — Practice disclaimer and informed-consent terms
  - `/404.html` (`404.html`) — Branded fallback page with shared partials and home CTA
- **Shared Partials (`src/partials/`):** `header.html`, `footer.html`, and `whatsapp-fab.html`, inlined at build time by `scripts/html-partials-plugin.ts`.
- **Client ES Modules (`src/scripts/`):**
  - `nav-menu.js` — Mobile disclosure navigation behavior.
  - `volver-a-ti.js` — Disclaimer-acknowledgment gating for enrollment payment links and the accessible 4-tab explorer (`Cuatro Modalidades`) on `/volver-a-ti/`.

---

## Developer Commands

With Nix flakes and `direnv` enabled:

```bash
# Start local development server
direnv exec . pnpm dev

# Run automated contract tests (builds dist/ first via pretest)
direnv exec . pnpm test

# Run linter and formatter checks
direnv exec . pnpm lint

# Production build and local preview
direnv exec . pnpm build
direnv exec . pnpm preview
```

---

## Repository Navigation

- **Repository Rules & Planning Contract:** [`AGENTS.md`](./AGENTS.md)
- **Active Specifications (`docs/specs/`):**
  - [Landing Page Brief](./docs/specs/landing-page-brief.md)
  - [Visual Canvas & Layout Specifications](./docs/specs/visual-canvas-and-layout.md)
  - [Slice 3 Disambiguation & Reconciliation](./docs/specs/slice-3-disambiguation-and-reconciliation.md)
  - [Kundalini Yoga & «Volver a ti» Integration Design](./docs/specs/kundalini-volver-a-ti-design.md)
- **Project Tracking:**
  - Organization Board: [El Corazón como Portal — Roadmap](https://github.com/orgs/corazoncp/projects/1)
  - Repository Milestones: [corazoncp-landing/milestones](https://github.com/corazoncp/corazoncp-landing/milestones)
