# Chonglin Atelier

Mobile-friendly AI wardrobe stylist lookbook built with **Next.js App Router**, **Tailwind CSS**, **Vercel Blob**, **Neon Postgres**, and **NVIDIA NIM** free serverless APIs — designed in **Prism Frost** (dark borderless Liquid Glass).

Supports **BYOK / BYOB (Bring Your Own Keys & Backend)** for public Vercel hosting: users plug in their own NVIDIA API key, Neon Postgres URL, and Vercel Blob token on sign-in. Credentials are AES-256-GCM encrypted inside an `HttpOnly` cookie and never stored in any host database.

## Features

- **Closet (`/`)**: 4/3/2-column masonry garment board, live search, category & color-dot swatch filters, client-side WebP compression (≤800px, ~150 KB) with NVIDIA Vision auto-tagging, swipeable Pin Detail sheet with "Pairs well with" recommendations, inline Edit, and Delete (removes Neon row + Blob object).
- **Stylist (`/stylist`)**: Occasion & weather chips, custom notes, AI-composed **Outfit Shuffles** collage cards strictly referencing real closet UUIDs, wardrobe insight banner, and one-tap Save.
- **Saved (`/saved`)**: 2-column 3-up collage boards hydrated with live garment photos and Remove action.
- **Audit (`/audit`)**: Hybrid deterministic counts + AI gap analysis bento dashboard with category distribution bars, color spectrum bar, stop-buying overlaps, and top 3 missing pieces.
- **Demo Mode**: Explore a 9-piece sample closet immediately without any keys.

## Deploy on Vercel ($0/month Free Tiers)

### Public BYOK Hosting (Recommended)
1. Push this repo to GitHub and import it into Vercel.
2. Add a single environment variable:
   - `SESSION_SECRET` — a long random string (`openssl rand -base64 32`).
3. Deploy. Each visitor enters their own `NVIDIA_API_KEY`, `DATABASE_URL` (Neon Postgres free tier), and `BLOB_READ_WRITE_TOKEN` (Vercel Blob free tier) on the Sign-In Gate. Check **Auto-initialize tables** on first sign-in to run `db/schema.sql` automatically.

### Single-User Self-Hosting (Optional Env Fallback)
Set these in `.env.local` (or Vercel Environment Variables) to skip the Sign-In Gate:
- `NVIDIA_API_KEY` (from [build.nvidia.com](https://build.nvidia.com))
- `BLOB_READ_WRITE_TOKEN` (from Vercel Storage → Blob)
- `DATABASE_URL` (from Vercel Storage → Neon Postgres)
- Optional overrides: `VISION_MODEL`, `STYLIST_MODEL`

Initialize the database schema once:
```bash
npm run db:init
```

## Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
