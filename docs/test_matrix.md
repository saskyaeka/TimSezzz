# Matriks Pengujian Awal (Sprint 1 - Autentikasi & Fondasi Sistem)

Dokumen ini berfungsi untuk mendefinisikan skenario pengujian awal untuk modul autentikasi pengguna/mitra, kontrol akses berbasis peran (RBAC), dan fondasi kualitas kode sistem.

| ID Uji | Modul | Skenario Pengujian | Input | Hasil yang Diharapkan | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| TC-AUTH-01 | Auth - Register | Registrasi akun mitra baru dengan data lengkap dan valid (*positive case*) | Nama mitra, email unik valid, password >= 8 karakter | Akun berhasil disimpan dengan password ter-hash (`bcrypt`), sistem mengembalikan respon HTTP 201 | Planned |
| TC-AUTH-02 | Auth - Register | Registrasi ditolak karena format email tidak valid (*negative case*) | Email tidak sesuai pola (`mitra@`), password valid | Validasi menolak permintaan dan mengembalikan pesan galat input, HTTP 400 | Planned |
| TC-AUTH-03 | Auth - Register | Registrasi ditolak karena panjang password kurang dari 8 karakter (*boundary case*) | Email valid, password 7 karakter (`1234567`) | Sistem menolak dengan peringatan panjang minimal password 8 karakter, HTTP 400 | Planned |
| TC-AUTH-04 | Auth - Register | Registrasi ditolak karena email sudah terdaftar di sistem (*negative case*) | Email duplikat yang sudah tersimpan di database | Sistem menolak pendaftaran ganda dan mengembalikan respon HTTP 409 | Planned |
| TC-AUTH-05 | Auth - Login | Login berhasil menggunakan email dan password yang sesuai (*positive case*) | Email terdaftar dan password benar | Autentikasi berhasil, server menerbitkan token JWT valid, respon HTTP 200 | Planned |
| TC-AUTH-06 | Auth - Login | Login ditolak karena kata sandi tidak cocok (*negative case*) | Email terdaftar dan password salah | Autentikasi gagal dengan pesan kredensial tidak valid, respon HTTP 401 | Planned |
| TC-RBAC-01 | Middleware RBAC | Akses ke endpoint terproteksi tanpa token autentikasi (*negative case*) | Permintaan HTTP tanpa header `Authorization: Bearer <token>` | Middleware menolak akses karena tidak terautentikasi, respon HTTP 401 | Planned |
| TC-RBAC-02 | Middleware RBAC | Akses endpoint khusus peran Admin/Owner menggunakan token peran Mitra (*negative case*) | Token JWT valid milik akun dengan role `mitra` | Middleware RBAC menolak akses karena hak akses tidak mencukupi, respon HTTP 403 | Planned |
| TC-QA-01 | QA & Linter | Verifikasi konsistensi sintaks dan gaya kode di `server/` dan `client/` | Eksekusi perintah `npm run lint` | Seluruh berkas sumber lolos pemeriksaan ESLint tanpa error | Passed |