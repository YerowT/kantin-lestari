# Kantin Lestari – Order Management System

Aplikasi internal pencatatan pesanan Kantin Lestari. Pelanggan tetap memesan melalui WhatsApp; pemilik/karyawan memasukkan pesanan ke aplikasi ini.

## Stack
- Vite + HTML/CSS/JavaScript
- Bootstrap 5 + Bootstrap Icons
- Supabase Auth + PostgreSQL + Row Level Security + Realtime
- Vercel static hosting

## 1. Persiapan lokal

1. Install Node.js LTS.
2. Buka folder proyek di VS Code.
3. Jalankan `npm install`.
4. Salin `.env.example` menjadi `.env`.
5. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` dari Supabase Settings → API Keys (Publishable key). Jangan gunakan Secret key atau service_role key. Kode juga masih menerima `VITE_SUPABASE_ANON_KEY` untuk kompatibilitas lama.
6. Jalankan `npm run dev` lalu buka alamat lokal yang ditampilkan Vite.

## 2. Menyiapkan Supabase

1. Buat project baru di https://supabase.com.
2. Buka SQL Editor dan jalankan seluruh isi `database/schema.sql`.
3. Buat akun pemilik pertama melalui Authentication → Users → Add user (email + password).
4. Salin UUID user tersebut dari Authentication → Users.
5. Jalankan SQL berikut dengan UUID yang benar:

   ```sql
   update public.users set role = 'owner', name = 'Nama Pemilik' where id = 'UUID-AKUN-PEMILIK';
   ```

6. Masukkan URL dan publishable/anon key project ke `.env`.
7. Untuk mengundang karyawan, gunakan Authentication → Users → Invite user. Trigger database akan membuat profil dengan role `employee` saat akun dibuat. Pengguna baru harus login sekali agar profilnya tersedia. Pemilik dapat mengatur nama, role, dan status akun di halaman Manajemen Pengguna.
8. Tambahkan menu awal melalui halaman Manajemen Menu.

### Catatan keamanan
- Password dikelola oleh Supabase Auth, tidak disimpan di tabel aplikasi.
- Aktifkan email confirmation sesuai kebijakan operasional. Untuk uji awal, pemilik dapat membuat user dengan email confirmed melalui Supabase Dashboard.
- Jangan pernah memasukkan service_role key ke frontend, GitHub, atau Vercel client environment.
- RLS wajib aktif. SQL menyediakan policy untuk tabel operasional serta fungsi RPC untuk penyimpanan pesanan dan perubahan status secara atomik.
- Sebelum dipakai untuk operasional nyata, uji akun owner dan employee secara terpisah, termasuk percobaan akses halaman/aksi yang tidak diizinkan.

## 3. Menjalankan dan build

```bash
npm install
npm run dev
npm run build
npm run preview
```

Hasil build berada di folder `dist/`.

## 4. Deploy ke Vercel

1. Push seluruh folder proyek ke repository GitHub.
2. Login ke https://vercel.com lalu pilih Add New → Project.
3. Import repository GitHub.
4. Framework Preset: Vite. Build Command: `npm run build`. Output Directory: `dist`.
5. Di Project Settings → Environment Variables, tambahkan:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
6. Deploy. Setiap perubahan di branch yang terhubung akan memicu deployment baru.
7. Uji URL HTTPS dari laptop dan smartphone.

## 5. Fitur yang tersedia pada source code

- Login Supabase Auth tanpa registrasi publik.
- Role owner/employee dan halaman pengguna khusus owner.
- Dashboard dengan statistik pesanan hari ini dari database.
- Input pesanan dengan beberapa item dan snapshot harga/nama menu.
- Nomor pesanan otomatis dan unik.
- Antrean aktif, pencarian, filter status.
- Detail pesanan dan kronologi status.
- Riwayat selesai/dibatalkan dengan filter tanggal.
- Manajemen menu tanpa menghapus data historis.
- Manajemen role dan aktivasi akun (undangan tetap dilakukan melalui Supabase Dashboard).
- Sinkronisasi perubahan order melalui Supabase Realtime.

## 6. Batasan dan pemeriksaan sebelum produksi

- Website belum terhubung ke project Supabase milik pengguna sampai URL dan key dikonfigurasi.
- Deployment belum dilakukan karena membutuhkan akun Supabase, GitHub, dan Vercel milik pemilik proyek.
- Pastikan konfigurasi SMTP/email Supabase sesuai kebutuhan undangan karyawan.
- Uji alur pickup dan delivery, validasi alamat, transisi status, role permissions, serta tampilan mobile sebelum digunakan untuk transaksi operasional.
