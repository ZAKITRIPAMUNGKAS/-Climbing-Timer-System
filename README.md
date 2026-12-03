# FPTI Karanganyar - Website Profile & Timer System

Website profile komunitas panjat tebing FPTI Karanganyar dengan sistem timer profesional terintegrasi dan sistem manajemen kompetisi lengkap.

📚 **Untuk dokumentasi lengkap, lihat [DOCUMENTATION.md](./DOCUMENTATION.md)**

## 🌐 Struktur Website

- **Landing Page** (`/`) - Website profile komunitas (React)
- **Timer Sistem** (`/timersistem`) - Sistem timer untuk lomba panjat tebing

## ⏱️ Timer System

Sistem timer real-time untuk lomba panjat tebing dengan 2 mode:
1. **Speed Climbing** - Dual lane dengan sensor detection
2. **Boulder** - Countdown timer dengan auto-restart cycle

## 🚀 Fitur Utama

### Speed Climbing (Dual Lane):
- **Dual Lane System**: Timer untuk 2 jalur simultan (Lane A & Lane B)
- **Simulation Mode**: Testing tanpa hardware Arduino (via keyboard/tombol)
- **False Start Detection**: Deteksi false start otomatis
- **Real-time Display**: Split screen untuk proyektor dengan visual feedback
- **Admin Control Panel**: Kontrol lengkap dari HP/laptop

### Boulder Timer:
- **Countdown Timer**: Timer countdown dengan fase CLIMBING dan REST
- **Auto-restart**: Otomatis restart setelah fase REST
- **Audio Feedback**: Warning, countdown, finish, start sounds
- **Visual Feedback**: Background berubah warna sesuai fase

## 📋 Tech Stack

- **Backend**: Node.js, Express, Socket.io
- **Frontend Landing Page**: React 18, React Router, Vite
- **Frontend Timer System**: HTML5, CSS3, Vue.js (CDN)
- **Hardware Interface**: SerialPort (untuk Arduino - opsional)

## 🛠️ Instalasi

```bash
# Install semua dependencies (backend + frontend React)
npm run install:all

# Build React app untuk production
npm run build

# Start server
npm start
```

Server akan berjalan di `http://localhost:3000`

### Development Mode

Untuk development dengan hot-reload React:

```bash
# Terminal 1: Start backend server
npm start

# Terminal 2: Start React dev server
npm run dev:client
```

## 📱 Halaman

### Landing Page:
- **Homepage**: `http://localhost:3000/` - Website profile komunitas

### Timer System (di `/timersistem`):

#### Speed Climbing:
- **Display (Proyektor)**: `http://localhost:3000/timersistem/display.html`
- **Admin Control**: `http://localhost:3000/timersistem/admin.html`

#### Boulder Timer:
- **Display (Proyektor)**: `http://localhost:3000/timersistem/boulder-display.html`
- **Admin Control**: `http://localhost:3000/timersistem/boulder-admin.html`

## 🎮 Mode Simulation (Testing)

Sistem default menggunakan **Simulation Mode** untuk testing tanpa hardware.

### Keyboard Shortcuts (di Admin Panel):
- **A** - Toggle Lane A Bottom Sensor (Injak/Lepas)
- **Q** - Hit Lane A Top Sensor (Finish)
- **L** - Toggle Lane B Bottom Sensor (Injak/Lepas)
- **P** - Hit Lane B Top Sensor (Finish)

### Tombol Simulasi:
Admin panel memiliki tombol untuk simulasi sensor jika tidak menggunakan keyboard.

## 🔧 Setup Hardware (Ketika Arduino Ready)

1. Ubah `IS_SIMULATION = false` di `server.js` (line 16)
2. Uncomment kode SerialPort (line 54-121)
3. Sesuaikan port Arduino:
   - Windows: `'COM3'` (ganti dengan port Arduino Anda)
   - Linux/Mac: `'/dev/ttyUSB0'` atau `/dev/ttyACM0`
4. Sesuaikan baudRate jika perlu (default: 9600)

### Format Data Arduino:

Arduino harus mengirim string dengan format:
```
A_BOT_ON     // Lane A bottom sensor ON
A_BOT_OFF    // Lane A bottom sensor OFF
A_TOP_HIT    // Lane A top sensor hit (finish)
B_BOT_ON     // Lane B bottom sensor ON
B_BOT_OFF    // Lane B bottom sensor OFF
B_TOP_HIT    // Lane B top sensor hit (finish)
```

## 📖 Cara Menggunakan

### 1. Persiapan
- Buka **Display.html** di proyektor/tab terpisah
- Buka **Admin.html** di HP/laptop untuk kontrol

### 2. Jalankan Lomba

1. **ARM MATCH**: Aktifkan sistem, siap menerima sensor
2. **Injak Sensor**: Atlet menginjak bottom sensor (atau tekan tombol simulasi)
   - Status akan berubah ke **READY** setelah 2 detik
3. **START MATCH**: Mulai countdown (3 beep)
4. **GO**: Setelah beep ke-3, timer mulai otomatis saat atlet melepas kaki
5. **FINISH**: Atlet tekan top sensor (tombol finish) untuk stop timer
6. **RESET**: Reset semua untuk lomba berikutnya

### 3. False Start Detection

Sistem otomatis mendeteksi false start jika:
- Atlet melepas kaki (bottom sensor OFF) **sebelum** beep ke-3 selesai
- Status lane akan berubah ke **FALSE_START** (background merah)

## 🎨 Visual Feedback

### Display (Proyektor):
- **Lane A**: Background Merah (Kiri)
- **Lane B**: Background Biru (Kanan)
- **Status Indicator**:
  - ⚪ Abu-abu: IDLE
  - 🟢 Hijau (berkedip): READY
  - 🟡 Kuning: RUNNING
  - 🔵 Biru: FINISHED
  - 🔴 Merah (shake): FALSE_START
- **Winner**: Timer berkedip untuk pemenang

## ⚙️ Konfigurasi

Di `server.js`, Anda bisa mengubah:

```javascript
config: {
    readyDuration: 2000,    // Waktu injak sensor untuk READY (ms)
    countdownTime: 3000,    // Durasi countdown beep (ms)
}
```

## 📝 Log & Debugging

Semua event dicatat di console server:
- `[SENSOR]` - Sensor state changes
- `[READY]` - Lane ready status
- `[FALSE START]` - False start detection
- `[VALID START]` - Valid start
- `[FINISH]` - Finish dengan waktu
- `[BEEP]` - Countdown beep

## 🔍 Troubleshooting

**Audio tidak bunyi?**
- Pastikan file `/public/sounds/countdown.mp3` ada
- Check browser console untuk error

**Sensor tidak responsive?**
- Di simulation mode, pastikan fokus di halaman admin
- Check console browser untuk error socket.io

**Timer tidak update?**
- Check koneksi socket.io (indikator di halaman)
- Refresh halaman display

## 🚀 Publish / Update ke cPanel (Production)

Panduan update aplikasi di server cPanel (`~/public_html/nodeapp`) tanpa menimpa `.env`, foto di `public/uploads/`, maupun data produksi di `data/`.

> **Catatan:** Folder `public/react-build/` ada di `.gitignore`, sehingga `git pull` / `git reset` hanya memperbarui backend (`server.js`, `server/`, dll.) dan source `client/src/`. Hasil build React tetap harus di-upload atau di-build terpisah.

### 1. Di Lokal (Windows)
Push kode terbaru ke GitHub dan bungkus `public/react-build/` menjadi zip yang kompatibel dengan Linux (pakai forward slash `/`, jangan pakai `Compress-Archive` PowerShell karena memakai backslash `\`):

```powershell
# 1. Push perubahan kode ke GitHub
git add .
git commit -m "chore: update production"
git push origin main

# 2. Build React terbaru
npm run build

# 3. Buat react-build-cpanel.zip (kompatibel Linux unzip)
python -c "
import os, zipfile
src = r'public\react-build'
dst = r'react-build-cpanel.zip'
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as zf:
    for root, dirs, files in os.walk(src):
        dirs[:] = [d for d in dirs if d != 'uploads']
        for f in files:
            if f == 'react-build.zip': continue
            full = os.path.join(root, f)
            rel = os.path.relpath(full, os.path.dirname(src)).replace(os.sep, '/')
            zf.write(full, 'public/' + rel)
print('Siap:', dst)
"
```

### 2. Update Backend di Server cPanel (SSH)
```bash
cd ~/public_html/nodeapp

# 1. Backup data produksi & pastikan .env ada
cp -r data ~/backup-data-$(date +%F)
ls -la .env

# 2. Abaikan perbedaan permission file di Linux & samakan kode dengan origin/main
git config core.fileMode false
git fetch origin
git reset --hard origin/main

# 3. Kembalikan data produksi dari backup
cp -r ~/backup-data-$(date +%F)/* data/

# 4. Aktifkan Node.js environment cPanel & install dependency backend
source ~/nodevenv/public_html/nodeapp/*/bin/activate
npm install --omit=dev
```

> **Catatan:** Abaikan warning `EBADENGINE` dari `@supabase/supabase-js` jika server memakai Node.js 20. Selama `DATABASE_URL` dan `SUPABASE_URL` tidak diisi di `.env` cPanel, backend otomatis memakai **MySQL** dan **Socket.IO** lokal cPanel.

### 3. Update Frontend (`public/react-build/`)
1. Upload `react-build-cpanel.zip` ke `~/public_html/nodeapp` melalui **cPanel → File Manager**.
2. Ekstrak via SSH:
```bash
cd ~/public_html/nodeapp
rm -rf public/react-build
unzip -o react-build-cpanel.zip
rm -f react-build-cpanel.zip
ls -la public/react-build/index.html
```

### 4. Restart & Verifikasi
```bash
cd ~/public_html/nodeapp
mkdir -p tmp && touch tmp/restart.txt
tail -n 30 stderr.log
```
1. Klik **Restart** di **cPanel → Setup Node.js App**.
2. Buka website (`https://fptikaranganyar.my.id`) dengan **Hard Refresh (`Ctrl + Shift + R`)** atau tab **Incognito**.

## 📄 License

ISC

