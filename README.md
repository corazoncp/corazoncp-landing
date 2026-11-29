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

- **Build & Dev:** [Vite+](https://vite.dev) (`vp`) with Tailwind CSS v4 (`@tailwindcss/vite`).
- **Linting & Formatting:** Biome (`biome check .`).
- **Contract Tests:** Hermetic `node:test` suites (`tests/*.test.js`) asserting against built `dist/` output via `pretest: vp build`.
- **Hosting & Security:** Cloudflare Pages with static security headers (`public/_headers`) and `public/robots.txt`.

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
