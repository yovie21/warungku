# Warungku — Backend API

Backend untuk aplikasi manajemen warung. Branch `master` berisi REST API Next.js, Prisma, dan MySQL untuk autentikasi serta pengelolaan produk, stok, transaksi, dan laporan.

Demo aplikasi: <https://warungku-ymr4.vercel.app>

## Fitur API

- Autentikasi JWT dan otorisasi berbasis peran: `admin`, `kasir`, `gudang`.
- Produk, kategori, satuan, barcode, dan impor produk.
- Penjualan, detail transaksi, struk, serta metode pembayaran.
- Stok: riwayat, penyesuaian, retur, dan pembelian dari pemasok.
- Pemasok, promosi, rekonsiliasi kas, dan audit log.
- Ringkasan dashboard, analitik, laporan penjualan/stok/utang, ekspor PDF.

## Teknologi

- Next.js 16.3.6 App Router, React 19, TypeScript
- Prisma 6.4, MySQL
- JWT (`jose`), bcrypt (`bcryptjs`)

## Persyaratan

Node.js yang mendukung Next.js 16, npm, dan database MySQL yang dapat diakses aplikasi.

## Setup lokal

```bash
npm install
```

Buat `.env` di root branch ini:

```env
DATABASE_URL="mysql://USER:PASSWORD@HOST:3306/DATABASE"
JWT_SECRET="ganti-dengan-random-rahasia-panjang"
```

Jangan commit `.env` atau rahasia ke Git. Siapkan skema dan data awal:

```bash
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
```

Jalankan development server:

```bash
npm run dev
```

API lokal tersedia di <http://localhost:3000/api>. Endpoint login: `POST /api/auth/login`.

Seed membuat akun demo `admin`, `kasir`, dan `gudang`, semuanya dengan kata sandi `password123`. Ganti kredensial demo sebelum memakai sistem dengan data nyata.

## Perintah

```bash
npm run dev       # development server
npm run build     # generate Prisma Client dan build Next.js
npm start         # jalankan build produksi
npm run lint      # ESLint
```

## Deployment

Backend ini memerlukan MySQL dan Prisma; deploy sebagai aplikasi Next.js server-side (misalnya Vercel), bukan GitHub Pages static export. Atur `DATABASE_URL` dan `JWT_SECRET` sebagai environment variables di hosting, lalu siapkan skema database sebelum menerima trafik.

API saat ini mengizinkan CORS dari semua origin (`Access-Control-Allow-Origin: *`). Batasi origin ke domain frontend yang dipercaya sebelum memakai data nyata.

## Struktur

```text
app/api/             REST API routes
lib/                 Autentikasi, Prisma, HTTP helpers, stok, invoice
prisma/schema.prisma  Skema database
prisma/seed.ts       Data awal
```

## Branch

Branch `master` berisi backend API dan skema database. Branch [`main`](https://github.com/yovie21/warungku/tree/main) berisi kerangka frontend Next.js; kedua branch belum otomatis terintegrasi.
