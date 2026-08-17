# FitVision AI — Virtual Try-On MVP

A Next.js 14 (App Router) + TypeScript + Tailwind virtual try-on web app. Upload
body photos from three angles, drop in a garment image, position it on the
interactive canvas, and generate a photorealistic AI render via Replicate's
[`yisol/idm-vton`](https://replicate.com/yisol/idm-vton) model.

Fully demoable **without** a Replicate account thanks to a built-in mock
fallback for both API routes.

## Quick start

```bash
npm install
cp .env.example .env.local   # optional — only if you have a Replicate token
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Enabling real Replicate calls

1. Create an account at [replicate.com](https://replicate.com) and add a card
   (`yisol/idm-vton` costs roughly $0.02–$0.05 per try-on).
2. Copy your token into `.env.local`:
   ```bash
   REPLICATE_API_TOKEN=r8_xxx...
   ```
3. Restart `npm run dev`. Both `/api/try-on` and `/api/extract-garment` will
   now hit Replicate.

If the token is missing the API routes return mock responses instead — the
try-on endpoint echoes the user photo, and the extract-garment endpoint
returns the original URL unchanged. This keeps the entire UI flow working
end-to-end for local development.

## Tech stack

- **Framework:** Next.js 14 (App Router) + TypeScript
- **Styling:** Tailwind CSS, Lucide React icons
- **AI:** Replicate Node SDK — `yisol/idm-vton` (try-on) + `cjwbw/rembg`
  (background removal)
- **Canvas:** CSS transforms with pointer-event based drag / scale / rotate

## Project structure

```
app/
  layout.tsx                  Root shell + Header
  page.tsx                    Split-screen dashboard, owns shared state
  globals.css                 Tailwind base + custom keyframes
  api/
    try-on/route.ts           POST → Replicate idm-vton (or mock)
    extract-garment/route.ts  POST → Replicate rembg (or mock)
components/
  Header.tsx                  Top nav w/ FitVision AI branding
  Sidebar.tsx                 Tabbed Body Photos / Garment Selection
  CanvasWorkspace.tsx         Interactive stage w/ draggable garment
  ResultPreview.tsx           Draft vs AI-rendered comparison
  AngleSelector.tsx           Front / Side / Back toggle
types/
  try-on.ts                   Shared TypeScript interfaces
lib/
  replicate.ts                Replicate client + mock fallback
  utils.ts                    cn(), fileToDataUrl(), clamp(), uid()
```

## Notes & trade-offs

- Uploaded images are converted to **base64 data URIs** client-side and sent
  straight to Replicate — no S3/Cloudinary needed. Cap: ~5 MB per image.
- The "Saved Gallery" button is a `localStorage`-backed stub.
- The "Draft Overlay" download is a link to the underlying garment/photo; a
  flattened composite would need `html-to-image` (documented follow-up).

## License

MIT — build cool stuff.
