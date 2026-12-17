# Warungku — Backend API

REST API untuk aplikasi manajemen warung Warungku. Backend berjalan dengan Next.js App Router, Prisma, dan MySQL.

- **Repository:** <https://github.com/yovie21/warungku>
- **Branch backend:** `master`
- **API production:** <https://warungku-brown.vercel.app/api>
- **Aplikasi Flutter:** <https://github.com/yovie21/frontend>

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

Jangan commit `.env` atau kredensial ke Git. Siapkan Prisma Client dan skema:

```bash
npx prisma generate
npx prisma db push
```

Untuk mengisi data awal, jika `prisma/seed.ts` tersedia:

```bash
npx tsx prisma/seed.ts
```

Jalankan development server:

```bash
npm run dev
```

API lokal: <http://localhost:3000/api>.

## Endpoint utama

| Method | Endpoint | Keterangan |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Login dan memperoleh token |
| `GET` | `/api/auth/me` | Informasi pengguna aktif |
| `GET` | `/api/products` | Daftar produk |
| `GET` | `/api/categories` | Daftar kategori |
| `GET` | `/api/sales` | Riwayat penjualan |
| `GET` | `/api/dashboard/summary` | Ringkasan dashboard |

Endpoint terlindungi memerlukan header `Authorization: Bearer <token>`. Lihat implementasi di `app/api/` untuk daftar endpoint dan payload lengkap.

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

Branch `master` adalah branch utama untuk backend production. Kode aplikasi Flutter berada di repository terpisah [`yovie21/frontend`](https://github.com/yovie21/frontend).
