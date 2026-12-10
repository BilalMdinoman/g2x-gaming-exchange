<p align="center">
  <img src="public/brand/g2x-logo.png" alt="G2X logo" width="120" />
</p>

<h1 align="center">G2X — The Gaming Exchange</h1>

<p align="center">
  <strong>Compete. Connect. Trade. Build your gaming identity.</strong>
</p>

<p align="center">
  <a href="https://g2x-gaming-exchang.netlify.app">Live site</a>
  ·
  <a href="#features">Features</a>
  ·
  <a href="#tech-stack">Stack</a>
  ·
  <a href="#getting-started">Run locally</a>
  ·
  <a href="#deploy-on-netlify">Deploy</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Tailwind-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind" />
  <img src="https://img.shields.io/badge/Netlify-00C7B7?style=for-the-badge&logo=netlify&logoColor=white" alt="Netlify" />
</p>

---

G2X is a full-stack gaming platform for players in Nigeria and beyond: **tournaments and leaderboards** in the Arena, a **trusted marketplace** for gaming accounts and digital assets, **player profiles and community**, plus **admin tooling** for payments, disputes, payouts, and content.

## Features

| Area | What you get |
|------|----------------|
| **Arena** | Tournaments, registration, fixtures, standings, knockout brackets, prize claims |
| **Marketplace** | Listings, checkout with manual bank transfer + proof upload, orders and delivery |
| **Identity** | Gaming profiles, public player pages, rankings and featured players |
| **Community** | Posts, follows, comments, DMs and notifications |
| **Admin** | Payments, disputes, payouts, player moderation, announcements, finance ledgers |
| **Support** | In-app help widget with optional Gemini-powered assistant (Aria) |

## Tech stack

- **Framework:** [Next.js 16](https://nextjs.org/) (App Router, Server Actions)
- **UI:** [React 19](https://react.dev/) + [Tailwind CSS](https://tailwindcss.com/)
- **Backend:** [Supabase](https://supabase.com/) (Postgres, Auth, Storage, Realtime)
- **Hosting:** [Netlify](https://www.netlify.com/) with `@netlify/plugin-nextjs`

Database migrations live in [`supabase/migrations/`](supabase/migrations/).

## Getting started

### Prerequisites

- Node.js **20+**
- A Supabase project with migrations applied

### Install and run

```bash
git clone https://github.com/BilalMdinoman/g2x-gaming-exchange.git
cd g2x-gaming-exchange
cp .env.example .env.local
# Fill in your Supabase URL and anon key in .env.local
npm install --legacy-peer-deps
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon (public) key |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical site URL (SEO, OG, sitemap) |
| `GEMINI_API_KEY` | No | Enables AI support assistant |
| `GEMINI_MODEL` | No | Defaults to `gemini-flash-latest` |

## Deploy on Netlify

1. Connect this repository to Netlify (build command and plugin are defined in [`netlify.toml`](netlify.toml)).
2. In **Site configuration → Environment variables**, add the same variables as in `.env.example` (at minimum the two `NEXT_PUBLIC_SUPABASE_*` values). Scope must include **Builds** and **Functions**.
3. Set `NEXT_PUBLIC_SITE_URL` to your Netlify URL (e.g. `https://g2x-gaming-exchang.netlify.app`).
4. Deploy. Netlify runs `npm run build` with the Open Next.js adapter via `@netlify/plugin-nextjs`.

> **Note:** Auth middleware only runs on protected routes (dashboard, admin, checkout, etc.) so public pages stay fast on Netlify Edge and avoid timeouts.

### Supabase must be reachable

G2X depends on a live Supabase project. In [Supabase Dashboard](https://supabase.com/dashboard), confirm the project is **active** (not paused or deleted) and that **Project URL** + **anon/public key** match the Netlify environment variables. If the project was recreated, run the SQL in `supabase/migrations/` on the new database, then update Netlify env and redeploy.

### Supabase must be reachable

G2X depends on a live Supabase project. In [Supabase Dashboard](https://supabase.com/dashboard), confirm the project is **active** (not paused or deleted) and that **Project URL** + **anon/public key** match the Netlify environment variables. If the project was recreated, run the SQL in `supabase/migrations/` on the new database, then update Netlify env and redeploy.

## Project layout

```
src/
  app/          # Routes (marketing, arena, marketplace, dashboard, admin)
  components/   # UI building blocks
  lib/          # Data access, Supabase helpers, domain logic
supabase/
  migrations/   # SQL schema and RLS policies
public/brand/   # Logos, icons, hero art
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serve production build |
| `npm run lint` | ESLint |

## License

Private platform code — © G2X / Bilal Mdinoman. All rights reserved unless a license file is added later.

## Contact

Built by **Bilal Mdinoman** · [bilalmuhammadd1b1@gmail.com](mailto:bilalmuhammadd1b1@gmail.com)