# خزانة التوثيق التاريخي — Historical Figures Investigative Archive

A mobile-first Arabic RTL web platform built with **Next.js (App Router) + Tailwind CSS + SQLite (`node:sqlite`)** for publishing investigative historical figure reports (`.md`) linked directly to scanned book pages & highlighted covers.

## Quick Start

For development (hot reload):
```bash
cd web
npm install
npm run dev
```

For maximum production speed (recommended for everyday reading & mobile testing):
```bash
cd web
npm run build
npm run start
```

Open:
- **Public Reader:** `http://localhost:3000`
- **Admin Dashboard:** `http://localhost:3000/admin` (default password in `.env.local`: `admin1234`)

On first startup, the database automatically initializes at `web/data/archive.db` and imports the existing **أنس بن مالك الأنصاري** report along with all 31 document scans into `web/data/uploads/anas-ibn-malik-ansari/`.

## How to Add a New Historical Figure

1. Go to `/admin` and sign in.
2. Click **«إضافة شخصية جديدة»**.
3. Upload your `.md` report (matching the same pattern: optional frontmatter, `## § ...` axes, inline citations like `` `[1]` ``, and the bottom table `## 📚 ثبت الوثائق والمصادر المصوّرة` with filenames like `1.jpg`, `12.png`).
4. Optionally upload a cover/portrait photo for the figure card.
5. Drag & drop all scanned book page images at once — the Admin Studio automatically matches every filename to its `[N]` reference and flags any missing image.
6. Click **«حفظ ونشر»** to publish immediately!

## Security Before Production Deployment

Edit `.env.local` (or set environment variables on your VPS/Docker host):
- `ADMIN_PASSWORD`: choose a strong password.
- `ADMIN_SESSION_SECRET`: set a long random secret string.
