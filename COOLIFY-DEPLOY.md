# Deploying to Contabo VPS with Coolify + Cloudflare

This guide deploys the **Verified Islamic History** web app (`web/`) directly onto your existing **Contabo VPS running Coolify**, preserving SQLite (`archive.db`) and all uploaded book scans across every redeploy.

---

## 1. Push `web/` to GitHub (or GitLab)

If this repository has multiple folders (`web/`, `videos/`, etc.), set Coolify's **Base Directory** to `/web` (or push `web/` as its own repo with Base Directory `/`).

---

## 2. Create the Application in Coolify

1. In Coolify: **Projects → New Resource → Application → Git Repository**.
2. **Build Pack:** `Dockerfile`
3. **Base Directory:** `/web` (or `/` if `web/` is the repo root)
4. **Dockerfile Location:** `/Dockerfile`
5. **Ports Exposes:** `3000`
6. **Healthcheck:**
   - Enable Healthcheck → Path: `/api/health`, Port: `3000`, Method: `GET`.

---

## 3. Add Persistent Storage (CRITICAL for SQLite & Book Scans!)

In Coolify → Your Application → **Storages (Persistent Storage)**:
- Click **+ Add Volume**
  - **Name:** `archive-data`
  - **Destination Path (inside container):** `/app/data`

> [!IMPORTANT]
> Without mounting `/app/data` as a Persistent Volume, every redeploy would wipe `archive.db` and uploaded book page images! With this mount, all reports and scans persist permanently.

---

## 4. Set Environment Variables in Coolify

In Coolify → **Environment Variables**, add:

| Variable | Value |
| :--- | :--- |
| `ADMIN_PASSWORD` | Strong password for `/admin` |
| `ADMIN_SESSION_SECRET` | Random 64-char hex string (`openssl rand -hex 32`) |
| `NEXT_PUBLIC_SITE_URL` | `https://yourdomain.com` |

---

## 5. Attach Domain + Cloudflare CDN

1. Buy your domain on **Cloudflare Registrar** (or point your registrar's nameservers to Cloudflare).
2. In **Cloudflare DNS**:
   - Add an `A` record: `@` → `<Your Contabo VPS IP>` (Proxied ☁️ Orange Cloud).
   - Add an `A` record: `www` → `<Your Contabo VPS IP>` (Proxied ☁️ Orange Cloud).
3. In **Cloudflare SSL/TLS**:
   - Set mode to **Full (Strict)** (or **Full** if Coolify's Traefik/Caddy generates Let's Encrypt certs).
4. In **Coolify → General → Domains**:
   - Set `https://yourdomain.com`
5. Click **Deploy**!

> [!TIP]
> Because `/api/media/*` already sends `Cache-Control: public, max-age=31536000, immutable`, Cloudflare automatically caches your WebP book scans at edge locations worldwide — protecting your Contabo server even if a YouTube video goes viral!

---

## 6. Copy Your Existing 2 Reports & 83 Book Scans to Production

You have two easy ways:

### Option A (Easiest — via `/admin` UI)
1. Open `https://yourdomain.com/admin` and log in.
2. Click **«إعدادات الموقع»** → enter your final brand name, domain, and YouTube channel URL.
3. Click **«إضافة ملف جديد»**, select section **«الشخصيات والتراجم»**, upload each `.md` file + drag-and-drop its scanned images, set short codes (`anas` and `mughira`), and publish!

### Option B (Fast SCP copy of existing `web/data/`)
Copy your local `web/data/archive.db` and `web/data/uploads/` directly into Coolify's mounted Docker volume directory on your Contabo server, then restart the container.

---

## 7. Automated Daily Backup (Recommended on Contabo)

Add a simple daily cron job on your Contabo host (or Coolify Backup) to back up the `/app/data` volume (`archive.db` + `uploads/`) to Cloudflare R2 / S3 or another folder:

```bash
# Example safe SQLite online backup + uploads archive
docker exec <container_name> node -e "const {DatabaseSync}=require('node:sqlite'); new DatabaseSync('/app/data/archive.db').exec(\"VACUUM INTO '/app/data/archive-backup.db'\");"
```
