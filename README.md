# Lorong 37 — paket GitHub dan Netlify

Paket ini berisi website, dokumentasi foto dan video, dashboard admin, serta fungsi server untuk Netlify. Kode ini merupakan proyek baru untuk Netlify; jangan unggah folder `node_modules`, `dist`, `.env`, atau data rahasia ke GitHub.

## Persiapan

1. Instal Node.js 22 atau lebih baru dan siapkan akun GitHub serta Netlify.
2. Ekstrak paket. Buka terminal pada folder yang berisi `package.json` dan jalankan `npm ci`.
3. Jalankan `npm run admin:hash`. Ketik password admin saat diminta. Karakter tidak ditampilkan. Untuk pratinjau awal kamu dapat menggunakan password sementara yang sudah disepakati, lalu menggantinya sebelum website dibuka untuk umum.
4. Salin hasil `scrypt:...` dari terminal dan simpan secara rahasia. Nilai ini digunakan sebagai `ADMIN_PASSWORD_HASH`; jangan taruh di repository publik, screenshot, atau chat.

## Unggah ke GitHub

1. Buat repository baru di GitHub. Gunakan repository privat selama tahap pratinjau, khususnya karena folder berisi dokumentasi warga.
2. Unggah **isi folder proyek ini** ke repository, termasuk `netlify.toml`, `netlify/`, `public/`, `src/`, `package.json`, dan `package-lock.json`.
3. Pastikan file `.env`, `node_modules`, dan `dist` tidak ikut terunggah. File `.gitignore` sudah disediakan.

## Hubungkan ke Netlify

1. Di Netlify, pilih **Add new project → Import an existing project → GitHub** dan pilih repository tadi.
2. Pastikan build command adalah `npm run build`, publish directory adalah `dist`, dan Node version adalah `22`. Pengaturan ini juga tersedia dalam `netlify.toml`.
3. Sebelum deploy, masukkan environment variables berikut melalui pengaturan Netlify. Atur scope agar tersedia untuk **Functions** dan, bila dipakai, **Builds**:
   - `ADMIN_USERNAME`: `admin`
   - `ADMIN_PASSWORD_HASH`: hasil perintah `npm run admin:hash`.
4. Tandai nilai password hash sebagai **secret**, lalu deploy. Bila variabel ditambahkan setelah deploy pertama, jalankan deploy ulang agar Functions menerima konfigurasinya.
5. Buka `https://alamat-situs.netlify.app/admin`, masuk dengan username dan password yang dipakai saat membuat hash, lalu uji simpan konten, kirim ulasan, dan unggah foto.

Netlify Functions memakai Netlify Blobs yang dibuat untuk proyek Netlify tersebut. Penyimpanan bersifat terpisah dari versi ChatGPT Sites yang lama. Konten awal dan arsip bawaan sudah disertakan dalam repository. Data yang ditambahkan setelahnya di satu layanan tidak tersalin otomatis ke layanan lain. Contoh ulasan diberi tanda pratinjau. Ulasan Google Maps belum tersambung otomatis.

## Penting untuk penggunaan

- Halaman Netlify pada umumnya dapat diakses publik begitu diterbitkan. Atur akses pratinjau di Netlify sesuai kebutuhan sebelum membagikan URL. Dashboard dilindungi username dan password; website publik tidak memerlukan login.
- Ganti password sementara dengan password yang kuat sebelum digunakan secara publik. Untuk mengganti, jalankan kembali `npm run admin:hash`, perbarui `ADMIN_PASSWORD_HASH` di Netlify, dan deploy ulang. Sesi login yang sudah ada akan kedaluwarsa paling lambat dalam 12 jam.
- Pengunggahan baru lewat dashboard versi ini dibatasi **4 MB per file**, karena batas payload Functions Netlify. Dua belas video dokumentasi bawaan tetap tersedia. Untuk video baru yang lebih besar, diperlukan penyimpanan dan mekanisme unggah khusus; jangan mengasumsikan batas 25 MB dari versi sebelumnya berlaku di Netlify.
- Jumlah kepala keluarga dan warga masih kosong hingga pengurus mengisinya. Pastikan nama, tanggal, dan keterangan dokumentasi diperiksa sebelum publikasi.
- Netlify Blobs merupakan penyimpanan untuk data, ulasan, saran, sesi dan media baru. Pantau kuota dan penggunaan sesuai paket akun Netlify. Cadangkan data sebelum pergantian layanan atau penghapusan proyek.

## Pengujian lokal

`npm test` menjalankan pengujian alur API dengan penyimpanan tiruan. `npm run build` memeriksa pembuatan situs. `npm run dev` hanya untuk melihat tampilan; gunakan Netlify CLI dan `netlify dev` untuk menguji Functions dan Blobs dalam lingkungan Netlify. Pengujian lokal tidak membuktikan deployment atau pengaturan akun Netlify sudah benar.
