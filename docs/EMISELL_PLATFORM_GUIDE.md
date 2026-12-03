# Emisell Developer Platform — Comprehensive Technical Guide & Agent Spec

> **Target Readers:** Developer di Orca RDP & AI Coding Agents (GPT / Codex / Luna).
> **Source of Truth:** Penelusuran langsung seluruh 13 halaman dokumentasi resmi di `https://apps.emisell.dev/` (`Mulai`, `Bangun dan uji`, `Kelola app`).
> **Purpose:** Menjadi acuan wajib sebelum menulis kode, mengubah konfigurasi, atau melakukan integrasi aplikasi **Shopify Search & Discovery (`Shopify_Research`)** ke ekosistem **Emisell**.

---

## 0. Agent Execution Contract (WAJIB DIBACA OLEH AI AGENT)

Jika Anda adalah AI coding agent (GPT / Codex / Luna) yang membaca file ini di RDP:

1. **Jangan mengasumsikan API Shopify 100% sama dengan Emisell.** Ikuti spesifikasi aktual Emisell di bawah ini:
   - **File konfigurasi app resmi:** `emisell.app.toml` (format TOML).
   - **Scope aktif resmi:** `products:read` pada `[access_scopes]` (bukan `read_products`). Scope lain bertanda `planned` **tidak boleh diminta**.
   - **Endpoint baca produk resmi Emisell Main API:**
     - List: `GET https://api.emisell.dev/v1/extentions/public/products?limit=10`
     - Detail: `GET https://api.emisell.dev/v1/extentions/public/products/{PRODUCT_ID}`
     - Header: `Authorization: Bearer <RESOURCE_ACCESS_TOKEN>`
     - **PENTING:** Ejaan path `extentions` (dengan huruf `t`, bukan `extensions`) adalah ejaan resmi dari dokumentasi Emisell. **Jangan "memperbaiki" typo ini!**
2. **Jangan membangun fitur yang belum didukung runtime Emisell saat ini:**
   - **TIDAK tersedia:** GraphQL Admin API, Webhook delivery, Shopify Functions, App Proxy runtime, App Bridge, Shopify Polaris, Hosted App Home UI extensions, Checkout/Customer Account/POS extensions, `optional_scopes` incremental consent, image/font/SVG di dalam folder `assets/` theme extension.
3. **Keamanan wajib:**
   - Jangan pernah commit `.emisell/backend.json`, secret, token, atau `EMISELL_EMBEDDED_KEY_ID` ke Git.
   - Endpoint backend `/api/products` harus menolak override identitas toko dari query/header (identitas toko terikat ketat ke `RESOURCE_ACCESS_TOKEN`).

---

## 1. Goals (Tujuan Akhir Membangun Aplikasi di Emisell)

Aplikasi Emisell dianggap selesai (*Definition of Done*) apabila memenuhi 3 goal utama:

1. **Memberikan Nilai Fungsional di Surface Resmi Emisell:**
   - **Online Store (Theme Extension Liquid):** App Block (`target: "content"`) dan/atau App Embed (`target: "body"` atau `"head"`) terpasang rapi di Theme Builder dan tampil benar di Storefront Preview.
   - **Merchant Dashboard (Embedded App):** UI yang di-host developer terbuka lancar di dalam iframe Merchant Dashboard → menu `Apps` (dengan hingga 10 menu navigasi kustom), dan mampu membaca data produk asli toko lewat server-side backend.
2. **Keamanan & Isolasi Multi-Tenant:**
   - Menggunakan prinsip *least privilege* (`products:read`), sesi embedded berbasis *one-time launch exchange*, serta `RESOURCE_ACCESS_TOKEN` yang terikat ke `(app, active installation, store, approved scopes)`.
3. **Alur Rilis Terversi & Aman:**
   - Diuji lokal dengan tunnel (`emisell app dev`), di-upload sebagai draft (`--no-release`), diaktifkan & diuji di toko development, dan siap dirilis via **Private Pilot Release** dengan dukungan *rollback*.

---

## 2. Kapabilitas Platform (Tersedia vs. Belum Tersedia)

| Kategori | Tersedia & Siap Digunakan | Belum Tersedia (*Do Not Implement Against Emisell Runtime*) |
| :--- | :--- | :--- |
| **Dashboard Merchant** | Embedded developer-hosted app (iframe) + maks. 10 menu navigasi (`createAppNavigation`) | Hosted App Home UI extensions, Admin-page extensions, App Bridge, Polaris |
| **Online Store** | Liquid App Blocks (`target: "content"`) & App Embeds (`target: "body"`, `"head"`), `snippets/`, `assets/` (CSS & JS saja), `locales/` | Checkout, Customer Account, POS extensions; nested app blocks; resource picker; `available_if`; aset gambar/font/SVG di bundle extension |
| **API & Event** | REST API baca daftar & detail produk (`products:read`) via server-side resource token | GraphQL Admin API, Webhook delivery, Functions, App Proxy runtime |
| **Distribusi** | Development install & Private Pilot Release (izin owner) | Public App Marketplace & Public Billing |
| **Auth & Admin** | OAuth2 PKCE (`dashboard.emisell.dev`), CLI Device Approval (15 menit), rotasi secret (maks. 2 aktif/env) | Public keys, IP allowlist, Admin API token expiry setting, GCP Pub/Sub / AWS EventBridge, CLI automation token, Delete app permanen |

---

## 3. Alur Lengkap (*End-to-End Workflow*)

```text
[1. Install CLI & Prasyarat]
   Node.js 22+, Go 1.24+ (untuk starter embedded), @emisell/cli (0.1.0-dev.5)
        │
        ▼
[2. Init / Buat App]
   emisell app init --template embedded --name "..." --path ...
   (atau Create app di https://apps.emisell.dev/apps -> emisell app config link)
        │
        ▼
[3. Konfigurasi emisell.app.toml & Scopes]
   [access_scopes] scopes = "products:read"
   Validasi: emisell app config validate
        │
        ▼
[4. Bangun Fitur]
   ├── Theme Extension Liquid: emisell app generate extension --handle ...
   └── Embedded App Backend: emisell auth login --development-access -> emisell app credentials
        │
        ▼
[5. Local Development & Tunneling]
   emisell store list
   emisell auth login --configuration-preview --store MERCHANT_ID
   emisell app dev --store MERCHANT_ID --auto-tunnel (atau --tunnel-url / --use-localhost)
        │
        ▼
[6. Build & Upload Draft Development]
   emisell app build
   emisell auth login
   emisell app deploy --version <tag> --no-release
        │
        ▼
[7. Aktivasi & QA di Toko Development]
   Developer Dashboard -> Versions -> Activate development -> Overview -> Test app
   Approve scopes -> Uji di Builder / Storefront Preview / Merchant Dashboard Apps
        │
        ▼
[8. Release Private Pilot (Opsional Rollback)]
   emisell auth login --release-access
   emisell app deploy --version 0.2.0
   (Rollback: emisell app release --version TAG_LAMA)
```

---

## 4. Detail Teknis per Komponen

### 4.1. CLI & Konfigurasi (`emisell.app.toml`)
- **Instalasi CLI:**
  ```bash
  npm install -g ./emisell-cli-0.1.0-dev.5.tgz
  emisell version
  ```
- **Perintah Harian:**
  ```bash
  emisell app info
  emisell app config validate
  emisell auth status
  emisell auth login --catalog
  emisell app list
  emisell store list
  emisell app config link
  emisell app config pull
  ```
- **Multi-config / Sandbox:**
  ```bash
  emisell app config link --file-name sandbox
  emisell app info --config sandbox
  emisell app config validate --config sandbox
  emisell app config use sandbox
  ```
- **Contoh `emisell.app.toml`:**
  ```toml
  [access_scopes]
  scopes = "products:read"
  optional_scopes = []

  [build]
  automatically_update_urls_on_dev = true
  ```
- **Masa Berlaku Grant CLI:** Maksimal **15 menit** per approval. Grant terpisah untuk `--catalog`, `--configuration-preview`, `--development-access`, dan `--release-access`.

### 4.2. Theme Extension Liquid
- **Generate Extension:**
  ```bash
  emisell app generate extension --handle product-badge --name "Product Badge"
  ```
- **Struktur Direktori Wajib:**
  ```text
  extensions/<handle>/
  ├── shopify.extension.toml   # name, type = "theme", handle
  ├── blocks/                  # .liquid dengan {% schema %}
  ├── snippets/                # snippet internal ({% render 'badge', ... %})
  ├── assets/                  # .css & .js saja (dideduplikasi otomatis oleh runtime)
  └── locales/                 # en.default.json & en.default.schema.json
  ```
- **Target Schema:**
  - `"target": "content"` → **App Block** (dipasang di section yang mendukung `@app` atau `Add section → Apps`). `"section"` adalah alias legacy.
  - `"target": "body"` → **App Embed** floating UI (toggle di panel `App embeds`, default `off`).
  - `"target": "head"` → **App Embed** metadata di `<head>`.
- **Setting yang Didukung:** `text`, `checkbox`, `select`, `paragraph`.
- **Tema Uji Standar:** Salinan tema **`Ella`** (template `Product`).

### 4.3. Embedded App, Credentials & Backend API
- **Ambil Credentials Lokal (jangan commit ke Git!):**
  ```bash
  emisell auth login --development-access
  emisell app credentials
  # Menyimpan ke .emisell/backend.json
  ```
- **Environment Variables Backend:**
  ```bash
  export EMISELL_RUNTIME_API=https://apps.emisell.dev
  export MAIN_API_ORIGIN=https://api.emisell.dev
  export EMISELL_EMBEDDED_KEY_ID="GANTI_DENGAN_KEY_ID_EMBEDDED"
  export EMBEDDED_PARENT_ORIGINS="https://apps.emisell.dev,https://dashboard.emisell.dev"
  ```
- **Alur Session & Resource Token:**
  1. Merchant membuka app dari Merchant Dashboard → `Apps` (memicu *one-time launch*).
  2. Backend menukar launch token menjadi **Embedded Session** dengan Emisell Runtime (`apps.emisell.dev`).
  3. Browser memanggil `GET /api/products` ke backend app (port lokal default `4322`) dengan embedded session.
  4. Backend memverifikasi session, meminta **Resource Access Token** (`products:read`), lalu memanggil Main API server-side:
     ```http
     GET https://api.emisell.dev/v1/extentions/public/products?limit=10
     Authorization: Bearer RESOURCE_ACCESS_TOKEN
     ```
     (Detail produk: `GET https://api.emisell.dev/v1/extentions/public/products/PRODUCT_ID`)
  5. Verifikasi keamanan endpoint lokal tanpa login (wajib mengembalikan `401`):
     ```bash
     curl -sS -o /dev/null -w '%{http_code}\n' http://localhost:4322/api/products
     ```
- **Menu Navigasi Embedded Dashboard:**
  - Maksimal **10 item tambahan** di `createAppNavigation` (`cmd/app/app.js`) dengan `id` & `path` unik, dipasangkan dengan `<div data-app-page="<id>" hidden>` di `cmd/app/ui.html`.
- **Rotasi Secret (`Settings → Credentials`):**
  - `App ID` (immutable, registry), `Client ID` (identitas backend, tetap saat rotasi), `Credential ID` (record secret).
  - Urutan rotasi aman: `Rotate` → deploy secret baru → test launch → `Revoke` secret lama (maks. **2 secret aktif** per env).

### 4.4. Tunneling Development
Prasyarat: `emisell auth login --configuration-preview --store MERCHANT_ID`
- **Cloudflare Quick Tunnel (otomatis):**
  ```bash
  emisell app dev --store MERCHANT_ID --auto-tunnel
  ```
- **Custom HTTPS Tunnel (misal ngrok ke port 4322 / 3001):**
  ```bash
  emisell app dev --store MERCHANT_ID --tunnel-url https://dev-app.example.com:4322
  ```
- **HTTP Localhost (loopback lokal):**
  ```bash
  emisell app dev --store MERCHANT_ID --use-localhost --localhost-port 4322
  ```
- **Cleanup & Pulihkan Preview:**
  ```bash
  emisell app dev clean --store MERCHANT_ID
  emisell auth logout
  ```

### 4.5. Versioning, Draft & Private Pilot Release
- **Upload Draft:** `emisell app deploy --version badge-dev-1 --no-release`
- **Perbandingan 2 Versi di Dev Store yang Sama:**
  1. Build & deploy draft baru (`--version badge-dev-2 --no-release`).
  2. Klik `Activate development` pada versi baru di tab `Versions`.
  3. Bersihkan preview (`emisell app dev clean --store MERCHANT_ID`), **uninstall** instalasi versi lama, lalu **re-install** via `Overview → Test app` dan setujui scopes.
- **Private Pilot Release:**
  ```bash
  emisell auth login --release-access
  emisell app deploy --version 0.2.0
  # Flag non-interaktif: --allow-updates dan --allow-deletes
  ```
- **Rollback:** `emisell app release --version TAG_LAMA`

---

## 5. Troubleshooting Matrix

| Gejala / Kode HTTP | Akar Masalah | Langkah Perbaikan |
| :--- | :--- | :--- |
| Kode verifikasi CLI tidak muncul | CLI versi lama mengarah ke localhost / browser gagal buka | Cek `emisell version`, pakai `emisell app init --api https://apps.emisell.dev`, atau buka manual `https://apps.emisell.dev/cli` |
| `GET /api/products` → **`401`** | Embedded session tidak ada / kedaluwarsa | Tutup dan buka ulang app dari instalasi dev aktif di Merchant Dashboard |
| `GET /api/products` → **`403`** | Instalasi tidak aktif atau scope `products:read` belum disetujui | Cek status instalasi & approval scope `products:read` |
| `GET /api/products` → **`503`** | Gagal jalur backend → Main API | Cocokkan header `X-Request-ID` dengan log `products_proxy` (`upstream_http_error` vs `connection_refused`/`upstream_timeout`), cek `MAIN_API_ORIGIN` |
| Perubahan tidak muncul di Builder | Handle salah, belum `app build`, salah tema/toko, atau preview lama nyangkut | Jalankan `emisell app dev clean --store MERCHANT_ID`, cek handle & salinan tema `Ella` |

**Aturan Eskalasi:** Berikan hanya `App ID`, `version tag`, status HTTP, `X-Request-ID`, dan timestamp. **Jangan pernah kirim** secret, token, isi `.emisell/backend.json`, atau payload produk.

---

## 6. Checklist Integrasi Proyek `Shopify_Research` di Orca RDP

Untuk AI agent (GPT / Codex / Luna) yang melanjutkan integrasi proyek ini di RDP:

- [ ] Tambahkan / selaraskan `emisell.app.toml` di root proyek dengan `[access_scopes] scopes = "products:read"`.
- [ ] Perbarui `src/server/services/emisellClient.service.ts` agar mendukung endpoint resmi Emisell `GET ${EMISELL_API_BASE_URL}/v1/extentions/public/products?limit=50` dan detail `/v1/extentions/public/products/${id}`.
- [ ] Pastikan `EMISELL_EMBEDDED_KEY_ID`, `EMISELL_RUNTIME_API`, `MAIN_API_ORIGIN`, dan `EMBEDDED_PARENT_ORIGINS` disiapkan di `.env` RDP (tanpa di-commit).
- [ ] Uji konektivitas lokal dengan `npm test` (12/12 suite backend) + `npm run build` + `npm start` + tunnel HTTPS.
