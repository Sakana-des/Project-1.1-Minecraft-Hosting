# 🎮 Game Server Tunnel Portal & Multiplayer Manager

Aplikasi web dashboard premium untuk meng-host server game (default: Minecraft Java Edition) secara lokal dari laptop Anda dan menghubungkannya dengan teman Anda yang berada di tempat atau koneksi Wi-Fi yang berbeda tanpa perlu melakukan port forwarding.

Sistem ini menggunakan **Playit.gg Tunnel** untuk menjembatani koneksi luar secara aman, gratis, dan ber-ping rendah.

---

## 📋 Prasyarat Sistem

Sebelum menjalankan aplikasi, pastikan laptop Anda sudah memiliki:
1. **Node.js** (Versi 18 ke atas) - Digunakan untuk menjalankan web dashboard.
2. **Java JDK** (JDK 17 atau lebih baru untuk Minecraft 1.20+) - Digunakan untuk menjalankan server game.

*Catatan: Sistem mendeteksi Java versi **24.0.2** telah terinstal dan siap digunakan di laptop Anda.*

---

## 🚀 Cara Menjalankan Portal

1. Hubungkan laptop Anda ke internet.
2. Masuk ke folder proyek ini.
3. Double-click file **`Mulai_Server_Portal.bat`**. Jendela command prompt akan terbuka dan server portal akan berjalan.
4. Buka browser di laptop Anda dan akses:
   👉 **[http://localhost:3000](http://localhost:3000)**

---

## 📖 Langkah Penggunaan (Bermain Multiplayer)

### 1. Menghubungkan Terowongan Koneksi (Tunnel)
* Pada halaman web dashboard, cari kartu **Control Center** dan klik tombol **"Start Tunnel (Playit)"**.
* **Pertama kali dijalankan:**
  * Dashboard akan mendeteksi status instalasi baru dan memunculkan tombol kuning **"Hubungkan Sekarang (Claim)"**.
  * Klik tombol tersebut. Anda akan diarahkan ke situs resmi Playit.gg untuk mendaftarkan agen terowongan Anda secara gratis.
  * Begitu registrasi selesai di browser Anda, dashboard akan otomatis terhubung.
* Setelah aktif, status tunnel akan berubah menjadi hijau **"Tunnel: Active"** dan alamat IP publik (misal: `namaserver.playit.gg:12345`) akan tampil di bagian **Multiplayer Connection**.
* Klik tombol salin (<i class="fa-regular fa-copy"></i>) di sebelah alamat tersebut dan kirimkan ke teman Anda.

### 2. Menjalankan Server Game
* Klik tombol **"Start Server"** di dashboard.
* **Pertama kali dijalankan:**
  * Sistem akan otomatis mendownload file server Minecraft (`paper.jar` versi 1.20.4) dan menyetujui perjanjian lisensi (EULA) secara otomatis.
  * Anda dapat memantau seluruh proses loading server game pada kolom **Console Log** di sebelah kanan.
* Begitu loading selesai, status akan berubah menjadi hijau **"Game Server: Online"**.

### 3. Masuk Ke World Game
* **Untuk Anda (Host):**
  * Buka game Minecraft Anda, pilih Multiplayer -> Add Server, masukkan `localhost` sebagai Server Address, dan masuk ke game.
* **Untuk Teman Anda (Berbeda Rumah/Wi-Fi):**
  * Teman Anda membuka game Minecraft mereka, pilih Multiplayer -> Add Server / Direct Connection, masukkan alamat IP tunnel yang Anda kirimkan (misal: `namaserver.playit.gg:12345`), lalu klik **Join Server**.
  * Teman Anda akan terhubung secara instan!

---

## ⚙️ Cara Mengubah Konfigurasi

Anda dapat mengubah pengaturan server langsung di dashboard pada bagian **Settings**:
* **RAM Game (GB):** Jumlah memori RAM yang dialokasikan khusus untuk Minecraft server (Disarankan 2 - 4 GB tergantung kapasitas RAM laptop Anda).
* **Game Type:** Pilihan tipe game.
* **Minecraft Version:** Memilih versi Minecraft yang ingin diunduh dan digunakan.
* **Executable File / Jar:** Nama file executable game server.

Setelah mengubah konfigurasi, klik **Save Configuration** untuk menyimpan perubahan.

---

## 🛠️ Fitur Premium Dashboard
* **Glassmorphism Dark Mode:** Desain antarmuka modern yang futuristik, nyaman di mata.
* **Resource Monitoring:** Pantau konsumsi CPU dan RAM laptop Anda secara real-time melalui grafik radial yang glowing.
* **Interactive Terminal Console:** Kirimkan command admin (seperti `/op <username>`, `/gamemode creative`, `/weather clear`) langsung dari kolom input konsol di dashboard tanpa perlu membuka window server game.
* **Color-coded Logs:** Log konsol diwarnai berbeda berdasarkan sumbernya (System, Playit Tunnel, Game Server, Error) untuk memudahkan pembacaan.
