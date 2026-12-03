# Shopify Search & Discovery — Full-Stack Storefront Intelligence

Implementasi full-stack modular (**BE 70% / FE 30%**) dari **Shopify Search & Discovery** berbasis **TypeScript, Express 5, React 19, Vite, Tailwind CSS v4**, dan **Node.js 24 built-in `node:sqlite`** (tanpa perlu kompilasi native `node-gyp` / C++ Build Tools di RDP Windows maupun Linux).

Dirancang dengan peningkatan di atas batasan native Shopify:
- **Hybrid Search Engine** (BM25 + Damerau-Levenshtein Typo Tolerance + Bilingual Synonyms + Semantic Concept Expansion + Deterministic Exact SKU Priority + adapter cluster Typesense).
- **Variant-Level Stock Accuracy** (memverifikasi kombinasi varian & stok per SKU secara akurat, bukan level produk induk).
- **Verified Shopify / Emisell Image Endpoint** (`PATCH /api/admin/products/:id/image` + `POST /api/admin/sync/emisell`): memvalidasi `Content-Type: image/*`, auto-resolve JSON produk & `og:image`, memblokir URL 404/non-gambar/SSRF, lalu otomatis menyinkronkan SQLite → Search Engine → Recommendations → Cache invalidation.
- **LRU/TTL Query Cache** (`X-Cache: HIT | MISS`), **Async Indexing Job Queue** (deduplikasi `X-Shopify-Webhook-Id` + retry exponential backoff), dan **Emisell Scope Guard** (`emisell.app.json`).
- **4 Modul Utama + Live Storefront Sandbox**: `Overview` (Area, Donut, Line Charts), `Filters`, `Search` (`Product boosts` & `Synonyms`), `Recommendations` (`Edit Pairings` + `Add Shopify Image Endpoint` + Drag-and-Drop / Up-Down reorder), dan `Settings` (Emisell Connector, ngrok tunnel, engine behavior, redirects, HMAC webhook simulator).

---

## 1. Prasyarat di RDP (Windows / Linux)

Pastikan di RDP sudah terpasang:
1. **Node.js v24+** (WAJIB v24+ karena aplikasi menggunakan modul bawaan `node:sqlite`):
   ```bash
   node -v
   # Harus v24.x.x (contoh: v24.15.0)
   ```
   Download di: https://nodejs.org/
2. **Git**:
   ```bash
   git --version
   ```
3. **ngrok** *(opsional, jika ingin expose ke URL publik HTTPS untuk testing / Emisell / Shopify)*:
   Download di: https://ngrok.com/download

---

## 2. Cara Clone & Jalankan di RDP

### Langkah 1 — Clone Repository
```bash
git clone https://github.com/andikarizkiharahap32-star/Shopify_Research.git
cd Shopify_Research
```

### Langkah 2 — Install Dependencies
```bash
npm install
```

### Langkah 3 — Buat File `.env`
Salin template `.env.example` menjadi `.env`:

**PowerShell (Windows RDP):**
```powershell
Copy-Item .env.example .env
```

**Bash (Linux/macOS RDP):**
```bash
cp .env.example .env
```

Isi variabel utama di `.env` (untuk mode lokal/sandbox, konfigurasi default sudah langsung jalan):
```env
PORT=3001
DATABASE_PATH=./data/meridian.sqlite

# Emisell Apps Platform Integration
EMISELL_API_BASE_URL=https://api.emisell.dev
EMISELL_ACCESS_TOKEN=
EMISELL_GRANTED_SCOPES=read_catalogs,read_collections,read_inventory,read_orders,read_products
TUNNEL_PUBLIC_URL=

# Shopify (opsional)
SHOPIFY_SHOP_DOMAIN=atelier-meridian.myshopify.com
SHOPIFY_ADMIN_ACCESS_TOKEN=
SHOPIFY_WEBHOOK_SECRET=meridian_webhook_secret_dev
```
> **Catatan:** Database `data/meridian.sqlite` akan **otomatis dibuat dan di-seed** (12 produk multi-varian, 25 SKU, 4 koleksi, filter, sinonim, aturan boost, rekomendasi, dan analitik) saat server dijalankan pertama kali.

### Langkah 4 — Verifikasi Test & Build
```bash
# Jalankan 12 suite automated backend test
npm test

# Build frontend production ke folder dist/
npm run build
```

### Langkah 5 — Jalankan Aplikasi

#### Mode A: Production / Single-Port (Direkomendasikan untuk RDP & ngrok)
Server Express di port `3001` sekaligus melayani API dan UI hasil `npm run build` (`dist/`):
```bash
npm run build
npm start
```
Akses di browser RDP: **`http://localhost:3001`**

#### Mode B: Development (Hot-Reload API + Vite)
```bash
npm run dev
```
- Frontend Vite: **`http://localhost:5173`**
- Backend Express API: **`http://localhost:3001`** (Health check: `http://localhost:3001/api/health`)

---

## 3. Menjalankan Tunneling dengan ngrok (di RDP)

Agar aplikasi di RDP bisa diakses dari luar atau dihubungkan ke Emisell / Shopify:

1. Login token ngrok sekali saja di RDP:
   ```bash
   ngrok config add-authtoken <TOKEN_NGROK_ANDA>
   ```
2. Pastikan aplikasi sudah di-build dan berjalan di port `3001`:
   ```bash
   npm run build
   npm start
   ```
3. Buka terminal baru lalu jalankan tunnel:
   ```bash
   npm run tunnel
   # (menjalankan: ngrok http 3001)
   ```
4. Salin URL publik HTTPS dari ngrok (contoh: `https://xxxx.ngrok-free.dev`) dan (opsional) masukkan ke `TUNNEL_PUBLIC_URL` di `.env`.

---

## 4. Cara Mengganti Gambar Produk dengan Link Shopify / Emisell Asli

Ada 2 cara resmi yang sudah terintegrasi penuh ke database, Search, dan Recommendations:

### Cara 1 — Per Produk dari UI (`Overview` → `Edit pairings →`)
1. Buka menu **Overview** atau **Recommendations**, lalu klik **`Edit pairings →`** pada produk yang ingin diubah.
2. Di kolom **Add Shopify Image Endpoint** (`PATCH /api/admin/products/:id/image`), tempel:
   - **URL langsung Shopify CDN** (`https://cdn.shopify.com/s/files/1/.../product.jpg`), atau
   - **Endpoint JSON produk** Emisell/Shopify (backend otomatis mengekstrak `imageUrl` / `featuredImage.url` / `images[0].src`), atau
   - **URL halaman produk** yang memiliki `<meta property="og:image">`.
3. Klik **`Save Image Endpoint`**. Backend akan memverifikasi bahwa URL mengembalikan `image/*` (HTTP 200) sebelum menyimpan ke SQLite (`products.image_url`), me-reindex Search Engine, dan mengosongkan cache. Jika URL mati (404/403) atau bukan gambar, server menolak dengan **HTTP `422`** agar database tidak corrupt.

### Cara 2 — Sinkronisasi Massal dari Emisell (`Settings` → `Emisell Connector`)
1. Pastikan scope pada `emisell.app.json` telah diberikan (`read_catalogs`, `read_collections`, `read_inventory`, `read_orders`, `read_products`).
2. Isi `EMISELL_API_BASE_URL` dan `EMISELL_ACCESS_TOKEN` (atau masukkan langsung di panel **Settings**), lalu klik sync untuk menarik produk & gambar CDN asli dari `GET /v1/products`.

---

## 5. Daftar Endpoint API Utama

| Method | Endpoint | Fungsi |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Status server, engine aktif, statistik cache & job queue |
| `POST` | `/api/storefront/search` | Pencarian hybrid + faceted filtering + typo/sinonim/redirect |
| `GET` | `/api/storefront/predictive-search?q=...` | Predictive autocomplete real-time |
| `GET` | `/api/storefront/recommendations/:id` | Rekomendasi Complementary & Related (blended manual + ML) |
| `GET` | `/api/admin/analytics` | Metrik pencarian, zero-result queries, dan revenue atribusi |
| `PATCH` | `/api/admin/products/:id/image` | Verifikasi & simpan URL gambar Shopify/Emisell ke SQLite + re-index |
| `PUT` | `/api/admin/recommendations/:productId` | Simpan urutan posisi Complementary & Related products |
| `GET/POST/DELETE` | `/api/admin/merchandising` | Kelola Product boosts |
| `GET/POST/DELETE` | `/api/admin/synonyms` | Kelola Synonym groups |
| `GET` | `/api/admin/sync/emisell-manifest` | Manifest scope & status konektor Emisell |
| `POST` | `/api/admin/sync/emisell` | Tarik produk & gambar asli dari endpoint Emisell |
| `POST` | `/api/webhooks/shopify` | Receiver webhook Shopify dengan verifikasi HMAC-SHA256 & idempotency |

---

## 6. Struktur Folder Proyek

```text
├── src/
│   ├── shared/types/          # Kontrak TypeScript bersama (catalog, discovery, search)
│   ├── server/                # Backend Express 5 + SQLite + Hybrid Search Engine (BE 70%)
│   │   ├── config/            # Validasi environment (.env)
│   │   ├── database/          # Koneksi node:sqlite, repository, dan auto-seeder
│   │   ├── engines/           # Embedded Hybrid Engine & Typesense Adapter
│   │   ├── middleware/        # Validasi payload, Emisell scope guard, error handler
│   │   ├── routes/            # Health, Storefront, Admin, dan Webhook routes
│   │   ├── services/          # Image resolver, Emisell client, cache, job queue, analytics
│   │   └── __tests__/         # 12 automated backend test suites
│   └── client/                # Frontend React 19 + Tailwind CSS v4 (FE 30%)
│       ├── layout/            # AdminShell (top bar + sidebar fokus 4 fitur utama)
│       ├── features/admin/    # Overview (Charts), Filters, Search, Recommendations, Settings
│       └── features/storefront/ # Live Storefront Sandbox & Predictive Search
├── extensions/                # Shopify Theme App Extension (Liquid blocks + <6KB JS)
├── emisell.app.json           # Deklarasi scope Emisell (urutan alfabetis)
├── shopify.app.toml           # Konfigurasi Shopify App
└── docker-compose.yml         # Opsional: Typesense + PostgreSQL + Redis
```

---

## 7. Troubleshooting Cepat di RDP

- **Error `node:sqlite` tidak ditemukan**: pastikan versi Node.js di RDP minimal **v24.0.0** (`node -v`).
- **Port `3001` sudah dipakai**: ubah `PORT=3002` di `.env` lalu jalankan `ngrok http 3002`.
- **Perubahan UI belum terlihat saat akses via ngrok**: jalankan ulang `npm run build` lalu restart `npm start`, kemudian hard-refresh browser (`Ctrl + Shift + R`).
