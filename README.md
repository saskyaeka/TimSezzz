# PAOLOTORY Enterprise

Platform web **Enterprise Resource Planning (ERP) Rantai Pasok Mikro**, **Point of Sale (POS) Toko Pusat**, **Logistik Distribusi**, dan **Manajemen Titip-Jual (Konsinyasi) Bakpau**.

Aplikasi ini mengintegrasikan alur operasional dari pengadaan bahan baku dan produksi dapur, penjualan ritel di toko pusat, pengiriman oleh kurir, hingga pencatatan stok, penjualan, retur, dan tagihan di gerai mitra titip-jual.

---

## 1. Latar Belakang & Solusi

Model bisnis kuliner berbasis produk bakpau bertumpu pada distribusi titip-jual (*reseller* / mitra) serta penjualan langsung di toko pusat. Operasional manual menimbulkan beberapa kendala utama:

- **Ketiadaan visibilitas stok mengambang (*floating stock*):** Sulit memantau sisa stok riil di tiap gerai mitra secara langsung.
- **Risiko ketidaksesuaian retur dan penagihan:** Pengajuan retur produk tidak terjual dan perhitungan tagihan bersih rentan selisih jika dicatat manual.
- **Fragmentasi dapur, toko pusat, dan distribusi:** Kebutuhan bahan baku dapur, stok *cold storage*, penjualan ritel toko pusat, dan pasokan mitra perlu terhubung dalam satu sistem buku besar stok.

**PAOLOTORY Enterprise** memusatkan lima mata rantai operasional tersebut dalam satu platform web berbasis **Node.js + Express**, **PostgreSQL**, dan **React + Vite**, dilengkapi pencatatan mutasi stok (*inventory & partner ledger*), kontrol akses berbasis peran (RBAC), dan jejak audit (*audit logs*).

---

## 2. Target Pengguna & Hak Akses (RBAC)

Sistem menerapkan kontrol akses berbasis peran di sisi server (`server/src/utils/roles.js`) dan pemetaan area kerja di antarmuka web (`client/src/utils/roles.js`):

| Role (Database / API) | Label Antarmuka | Ruang Lingkup Hak Akses |
| :--- | :--- | :--- |
| `owner` | **Pemilik** (`owner`) | Otoritas penuh atas seluruh area kerja: ringkasan rantai pasok & log audit, manajemen gerai mitra, pengaturan harga pusat & mitra, manajemen aset perlengkapan dapur, persetujuan pesanan & klaim retur, rekap settlement, manajemen manifes manual, serta pengelolaan akun pengguna. |
| `kitchen` | **Produksi & Gudang** (`produksi`) | Mengelola master bahan baku & batas *reorder point* (ROP), Purchase Order (PO) bahan baku & penerimaan barang, master resep & *Bill of Materials* (BOM), eksekusi SPK produksi (mode otomatis/manual) dengan perhitungan HPP, pelacakan batch & kedaluwarsa (FEFO), serta penyesuaian pengurangan bahan baku. |
| `pos` | **Kasir** (`kasir`) | Mengelola buka/tutup shift kasir (setoran buta / *blind drop*), transaksi penjualan ritel toko pusat (produk hangat, pack beku dari *cold storage*, dan menu tambahan kasir) dengan pembayaran tunai maupun pencatatan QRIS, serta pelaporan produk rusak (*spoilage*). |
| `courier` | **Kurir** (`pengantar`) | Melihat manifes rute pengantaran harian yang dikelompokkan berdasarkan zona mitra, mengklaim tugas pengiriman, serta mencatat konfirmasi serah terima digital (*e-POD*) dengan foto kamera langsung dan koordinat GPS. |
| `partner` | **Reseller / Mitra** (`mitra`) | Akses terisolasi khusus gerainya: memantau sisa stok & pasokan dalam perjalanan, mencatat penjualan harian, mengajukan pesanan stok baru, mengajukan klaim retur, serta melihat dan menyalin ringkasan tagihan setoran bersih. |

> **Catatan Registrasi Publik:** Pendaftaran melalui `/api/auth/register` selalu membuat akun dengan role `partner` dan status `pending`. Pemilik (`owner`) harus menautkan akun ke gerai (`partner_id`) dan mengubah status menjadi `aktif` sebelum akun tersebut dapat login.

---

## 3. Arsitektur & Tumpukan Teknologi

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                          CLIENT TIER (React + Vite)                     │
│  [Pemilik]   [Produksi & Gudang]   [Kasir POS]   [Kurir]   [Portal Mitra]│
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ HTTPS / REST API (/api/*)
┌────────────────────────────────────▼────────────────────────────────────┐
│                    APPLICATION TIER (Node.js + Express 5)               │
│  ┌─────────────────────┐  ┌─────────────────────┐  ┌─────────────────┐  │
│  │ Auth (JWT) & RBAC   │  │ Kitchen MRP & BOM   │  │ POS & Shift Kas │  │
│  └─────────────────────┘  └─────────────────────┘  └─────────────────┘  │
│  ┌─────────────────────┐  ┌─────────────────────┐  ┌─────────────────┐  │
│  │ Logistics & e-POD   │  │ Partner & Settlement│  │ Audit & Reports │  │
│  └─────────────────────┘  └─────────────────────┘  └─────────────────┘  │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ SQL Transactions (pg)
┌────────────────────────────────────▼────────────────────────────────────┐
│                       DATA TIER (PostgreSQL)                            │
│  users, partners, ingredients, recipes, bill_of_materials, batches,     │
│  manifests, orders, claims, purchase_orders, production_runs,           │
│  pos_shifts, pos_sales, partner_sales, assets, audit_logs               │
└─────────────────────────────────────────────────────────────────────────┘
```

### Tumpukan Teknologi Aktual
- **Frontend (`client/`):**
  - React 19 + Vite 8
  - React Router DOM 7
  - React Hook Form + Zod (`@hookform/resolvers`) untuk validasi form autentikasi
  - Styling menggunakan CSS modular (`client/src/styles/auth.css`, `dashboard.css`, `navbar.css`)
- **Backend (`server/`):**
  - Node.js + Express 5 (CommonJS)
  - Autentikasi & Keamanan: JSON Web Token (`jsonwebtoken`, algoritma `HS256`), hashing kata sandi `bcrypt`, `helmet`, `cors`, dan `express-rate-limit` pada endpoint login
  - Logging HTTP: `morgan`
- **Database:**
  - PostgreSQL menggunakan driver `pg` dengan transaksi atomik (`BEGIN` / `COMMIT` / `ROLLBACK`) dan *advisory lock* untuk menjaga konsistensi alokasi stok *cold storage* dan penomoran batch

---

## 4. Alur Operasional & Fitur Utama

```text
[1. PENGADAAN & PRODUKSI DAPUR]
PO Bahan Baku -> Penerimaan PO (Update Stok & Harga) -> SPK Produksi (Potong Bahan via BOM)
   │
   └──> Hasil Jadi: Batch Produk Beku (BPK-YYYYMMDD-XX) di Cold Storage
           │
           ├───────────────────────────────────────────┐
           ▼                                           ▼
[2. KASIR RITEL TOKO PUSAT]                 [3. LOGISTIK & PENGIRIMAN]
Buka Shift -> Jual Produk Hangat /          Pesanan Disetujui / Manifes Manual
Pack Beku (Tunai / QRIS) ->                 -> Klaim Kurir -> Serah Terima e-POD
Tutup Shift (Setoran Buta)                     (Foto Kamera + GPS) -> Stok Gerai Bertambah
                                                       │
                                                       ▼
[5. REKONSILIASI & SETTLEMENT]              [4. OPERASIONAL GERAI MITRA]
Pemilik Verifikasi Retur & Pesanan          Catat Penjualan Harian -> Pesan Stok
-> Kalkulasi Setoran Bersih Mitra           -> Ajukan Retur -> Cek Tagihan Pasokan
```

### Rincian Fitur Terimplementasi
1. **Pengendalian Bahan Baku & Produksi Dapur (Kitchen MRP):**
   - Manajemen daftar bahan baku, satuan, harga beli terkini, dan indikator *Reorder Point* (ROP).
   - Penerbitan dan penerimaan Purchase Order (PO) bahan baku yang otomatis memperbarui stok, harga bahan, dan catatan `inventory_movements`.
   - Manajemen banyak resep (*multi-recipe*) dan *Bill of Materials* (BOM) aktif beserta hasil per resep (*yield*) dan biaya operasional (*opex*).
   - Eksekusi SPK produksi mode **otomatis** (sesuai takaran BOM) maupun **manual** (mengisi pemakaian riil bahan dengan pencatatan selisih), menghasilkan batch `BPK-YYYYMMDD-XX` dan HPP aktual per butir.
   - Pengurangan bahan non-produksi (tumpah, rusak, kedaluwarsa, selisih *stock opname*) serta pemantauan batch dengan prinsip **FEFO** (*First Expired, First Out*).
2. **Kasir Toko Pusat (Central POS):**
   - Pembukaan shift dengan modal awal dan penutupan shift menggunakan mekanisme **setoran buta** (*blind drop*) untuk menghitung selisih kas fisik vs kas sistem.
   - Katalog produk standar (`Bakpau hangat`, `Pack beku isi 6`, `Pack beku isi 12`) serta fitur tambah/hapus menu kustom kasir.
   - Pencatatan pembayaran tunai (hitung kembalian otomatis) dan QRIS (konfirmasi manual setelah pembayaran diterima), serta pencatatan produk rusak toko (*spoilage*) yang otomatis memotong stok batch *cold storage*.
3. **Logistik & e-POD Kurir:**
   - Pengelompokan manifes pengantaran berdasarkan zona gerai mitra.
   - Kurir dapat mengklaim tugas manifes dan mengonfirmasi serah terima (*e-POD*) dengan pengambilan foto langsung melalui kamera perangkat dan pencatatan koordinat GPS.
4. **Portal Reseller / Mitra:**
   - Pemantauan sisa stok gerai, jumlah terjual, dan pasokan dalam perjalanan.
   - Pencatatan penjualan harian dengan validasi agar tidak melebihi stok tersedia.
   - Pengajuan pesanan stok baru, pengajuan retur bakpau tidak terjual, serta tampilan rincian tagihan yang dapat disalin ke *clipboard*.
5. **Dashboard Pemilik, Aset Dapur & Settlement:**
   - Ringkasan rantai pasok *real-time*, *live floating stock*, rasio retur jaringan, peringkat produktivitas gerai, dan buku besar mutasi dari `audit_logs`.
   - Persetujuan pesanan stok mitra (otomatis membuat manifes kurir dan mengalokasikan batch FEFO) serta konfirmasi/penolakan klaim retur mitra.
   - Manajemen aset perlengkapan dapur (`Baik`, `Layak`, `Tidak layak`) beserta persetujuan penghapusan (*write-off*) untuk aset tidak layak.
   - Rekap *settlement* seluruh mitra berdasarkan jumlah terjual dikalikan harga satuan mitra (`sold * price_per_unit`).

---

## 5. Struktur Proyek

```text
.
├── .github/workflows/
│   └── ci.yml                  # CI pipeline (build client, unit test, & integrasi PostgreSQL)
├── client/                     # Aplikasi Frontend (React + Vite)
│   ├── src/
│   │   ├── api/                # apiClient, authService, erpService
│   │   ├── components/         # Komponen UI reusable
│   │   ├── layout/             # Navbar
│   │   ├── pages/              # LoginPage, RegisterPage, DashboardPage, & tampilan per role
│   │   ├── schemas/            # Skema validasi Zod
│   │   ├── styles/             # CSS modular
│   │   └── utils/              # Formatters, role mapping, dan helper perhitungan ERP
│   └── vite.config.js          # Proxy /api -> http://localhost:5001
├── docs/
│   ├── api_specifications.md   # Spesifikasi endpoint REST API
│   └── database_scheme.sql     # Skema database dasar PostgreSQL
├── server/                     # Aplikasi Backend (Node.js + Express)
│   ├── src/
│   │   ├── config/             # Koneksi PostgreSQL & validasi konfigurasi JWT
│   │   ├── controllers/        # authController & controllers/operations/*
│   │   ├── db/                 # operations_schema.sql (skema operasional tambahan)
│   │   ├── middlewares/        # Auth JWT, RBAC authorization, error handler, rate limiter
│   │   ├── models/             # Model akses data
│   │   ├── routes/             # authRoutes & operationsRoutes
│   │   ├── scripts/            # setupDb, seedDb, seedRecipes, createOwner, resetDb
│   │   └── utils/              # Validasi input, httpError, roles
│   └── tests/                  # Unit test & PostgreSQL integration test
└── package.json                # Skrip Orkestrasi Root
```

---

## 6. Panduan Instalasi & Menjalankan Aplikasi

### Prasyarat
- **Node.js** v20 atau lebih baru & **npm**
- **PostgreSQL** (disarankan v16 atau lebih baru)

### Langkah Setup

1. **Instalasi dependensi server dan client:**
   ```bash
   npm --prefix server install
   npm --prefix client install
   ```

2. **Konfigurasi environment backend (`server/.env`) & frontend (`client/.env`, opsional):**
   Salin `server/.env.example` menjadi `server/.env`, lalu isi konfigurasi database (mendukung `DATABASE_URL` seperti Supabase/hosting dengan SSL otomatis untuk host non-lokal, atau variabel PostgreSQL lokal `DB_*`) serta JWT (minimal 32 byte untuk `JWT_SECRET`):
   ```env
   PORT=5001
   CLIENT_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
   DATABASE_URL=postgresql://user:password@host:5432/postgres
   # Alternatif lokal jika DATABASE_URL kosong:
   # DB_HOST=localhost
   # DB_PORT=5432
   # DB_USER=postgres
   # DB_PASSWORD=postgres
   # DB_NAME=paolotory

   JWT_SECRET=ganti_dengan_kunci_rahasia_minimal_32_karakter_aman
   JWT_EXPIRES_IN=1d
   ```
   Untuk frontend (opsional, lihat `client/.env.example`), Anda dapat mengatur `VITE_PROXY_TARGET` jika backend berjalan selain di `http://localhost:5001`, atau `VITE_API_URL` saat deployment lintas domain.

3. **Inisialisasi skema database PostgreSQL:**
   Pastikan database target (misalnya `paolotory`) sudah dibuat di PostgreSQL, lalu jalankan:
   ```bash
   npm run db:setup
   ```
   Perintah ini menjalankan `docs/database_scheme.sql` dilanjutkan `server/src/db/operations_schema.sql`.

4. **Isi data awal / buat akun Owner:**
   - **Opsi A — Seed data demo lengkap (untuk pengembangan/pengujian):**
     ```bash
     npm run db:seed
     npm run db:seed:recipes
     ```
   - **Opsi B — Bootstrap hanya akun Owner pertama (untuk lingkungan produksi):**
     Tambahkan sementara `BOOTSTRAP_OWNER_EMAIL`, `BOOTSTRAP_OWNER_NAME`, dan `BOOTSTRAP_OWNER_PASSWORD` (minimal 12 karakter, berisi huruf & angka) ke `server/.env`, jalankan:
     ```bash
     npm run create:owner
     ```
     Hapus variabel bootstrap dari `server/.env` setelah selesai.

5. **Jalankan server dan client (di dua terminal terpisah):**
   ```bash
   # Terminal 1 - Backend API (http://localhost:5001)
   npm run dev:server

   # Terminal 2 - Frontend Vite (http://localhost:5173)
   npm run dev:client
   ```

### Akun Demo (Hasil `npm run db:seed`)
| Role | Email | Kata Sandi |
| :--- | :--- | :--- |
| Pemilik (`owner`) | `owner@paolotory.id` | `OwnerPaolotory123` |
| Produksi & Gudang (`kitchen`) | `produksi@paolotory.id` | `Produksi123` |
| Kasir (`pos`) | `kasir@paolotory.id` | `Kasir12345` |
| Kurir (`courier`) | `kurir@paolotory.id` | `Kurir12345` |
| Mitra (`partner` - gerai `p1`) | `mitra@paolotory.id` | `Mitra12345` |

---

## 7. Pengujian & Build

- **Unit test backend (tanpa koneksi database langsung):**
  ```bash
  npm test
  ```
- **Integration test PostgreSQL (membutuhkan database test & env `TEST_DATABASE_URL`):**
  ```bash
  npm --prefix server run test:integration
  ```
- **Lint & build production frontend:**
  ```bash
  npm --prefix client run lint
  npm run build:client
  ```

---

## 8. Dokumentasi Teknis Lainnya

- Spesifikasi REST API: [`docs/api_specifications.md`](docs/api_specifications.md)
- Skema Database Dasar: [`docs/database_scheme.sql`](docs/database_scheme.sql)
- Skema Operasional & Ledger: [`server/src/db/operations_schema.sql`](server/src/db/operations_schema.sql)
