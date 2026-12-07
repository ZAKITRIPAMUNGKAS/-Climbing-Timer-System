# Audit Broadcast Studio & Overlay — POV Live Broadcast Operator

Tanggal: 2026-12-05 · Lingkup: read-only (screenshot 01–10 + screenshot user Transisi & Audio + kode). Tidak ada file kode yang diubah.

## Ringkasan Eksekutif

Secara visual studio ini sudah rapi dan grafis overlay-nya (Opening, Lower Third, bug pojok, timer) sudah layak tayang. Namun dari kursi operator, ada **masalah kepercayaan sinyal** yang serius: label `LIVE`, timer siaran, `SETUP MODE`, dan telemetri (FPS/Bitrate/CPU) **tidak mencerminkan kondisi sebenarnya**, PREVIEW bukan render asli, dan tombol yang tampak seperti "pilih gaya" ternyata **langsung menayangkan transisi**. Untuk siaran berjam-jam, hal ini lebih berbahaya daripada sekadar soal estetika. Layout Advance juga memaksa operator scroll terus antara monitor (atas) dan Grafis/Rundown (bawah).

---

## Bukti dari Kode (terverifikasi)

| # | Temuan | Bukti |
|---|---|---|
| E1 | Badge `SETUP MODE` selalu tampil, termasuk saat Live/Advance | `StudioHeaderBar.jsx:90` → `lightTheme ? 'SETUP MODE' : 'LIVE CONTROL'`; `BroadcastControlPage.jsx:1942` & `:3767` mengirim `lightTheme` = true secara hardcode |
| E2 | Tombol preset `Cut / Fade / Stinger / Slide` di panel Transisi **langsung men-take ke Program** (bukan memilih gaya) | `StudioSwitcherDeck.jsx:325-328` → `onTriggerTransition(id)`; `BroadcastControlPage.jsx:1670-1687` → `handleCut()` / `applySceneLive(...)` / `triggerStinger()` |
| E3 | Dropdown `Gaya` dan tombol preset saling bertabrakan: dropdown "Diagonal Wipe", tombol "Stinger" tersorot (screenshot user). "Stinger" sebenarnya = `diagonal-wipe`, "Slide" = `vertical-shutter` | `BroadcastControlPage.jsx:1675-1680`; `activePreset` lokal di `StudioSwitcherDeck.jsx:193-197` tidak sinkron dengan `transitionStyle` |
| E4 | Monitor PREVIEW hanya **mockup statis** (`StagedGraphic`), bukan render overlay asli → tidak WYSIWYG. Di screenshot 06, Preview "Opening" (banner biru miring) ≠ Program "Opening" (foto atlet) | `StudioMonitorsPanel.jsx:35-47` vs iframe Program `:155` |
| E5 | Timer `PROGRAM · LIVE 00:00:07` / footer `LIVE 00:00:07` berjalan sejak halaman dibuka, bukan sejak stream dimulai; label `LIVE` berkedip walau OBS **Belum Terhubung** | `BroadcastControlPage.jsx:342-347` (setInterval tanpa syarat); `StudioMonitorsPanel.jsx:124-126` label statis |
| E6 | Telemetri palsu: FPS 60, Bitrate 6.000 kbps, Dropped 0, CPU 8% di-hardcode, tampil meski OBS offline | `BroadcastControlPage.jsx:3762-3764`; `StudioStatusFooter.jsx:25-37,60`; `StudioRightSidebar.jsx:62,151` |
| E7 | Satu-satunya hotkey: `Escape` untuk keluar full studio. Tidak ada hotkey Take/Cut/Clear/Scene | `BroadcastControlPage.jsx:368-371` |
| E8 | Tidak ada konfirmasi/guard pada aksi destruktif (Cut, Bersihkan, Reset Timer, Tutup) | grep `confirm(` → kosong |

---

## Temuan Visual & Alur (dari screenshot)

### Pre-Flight (01–04)
- Wizard 4 langkah jelas, stepper rapi, CTA biru konsisten. Bagus untuk operator non-teknis.
- Step 3: tombol **Putar Musik** dan **Monitor ON** di tahap setup berisiko langsung terdengar di PGM sebelum siaran siap — tidak ada label "hanya monitor/cue".
- Step 4: pill gelap **Kamera OFF** ambigu (status atau tombol?). Gunakan toggle berlabel "Kamera: OFF | ON".
- Data uji `asdadsadasdas - Final · active` muncul di selector kompetisi — pastikan data demo dibersihkan sebelum hari H.
- Step 1 menampilkan "Tema Visual Cobalt Rush" tanpa thumbnail — operator memilih tema tanpa melihatnya.

### Simple Live (05)
- Layout 2 kolom (monitor + kontrol bernomor 1–4) sudah paling ergonomis di antara dua mode. Penomoran langkah membantu.
- Badge `TAYANG LIVE` kecil, merah pucat — kalah menonjol dibanding tombol hijau "Mulai". Tally ON AIR seharusnya elemen paling keras di layar.
- Label tidak konsisten: chip "Sedang Tayang: **Intro Video**" sementara kartu template aktif bernama **Opening**.
- Toggle "Nama Atlet / Jam Timer / Sponsor Pojok" tampak **aktif (hijau)** saat Opening tayang, padahal tidak terlihat di Program → operator ragu apakah layer itu on-air.
- Kartu template baris kedua terpotong di 900px; tetap harus scroll. "Info Lagu" disabled tanpa penjelasan.
- Bahasa: Simple pakai "Gelap/Dinding/Hijau", Advance pakai "Dark/Wall/Chroma".

### Advance — atas (06)
- Preview/Program berdampingan: benar secara konsep (M/E switcher). Tetapi Preview mockup (E4) merusak fungsi utamanya.
- Tombol **Take** (biru) & **Cut Langsung** (merah) bagus, tetapi letaknya di baris Aksi Cepat bercampur dengan "Rekam", "Stream", "Theater", "Snapshot" — tombol on-air harus terpisah fisik dari utilitas.
- Dua tombol **Bersihkan** (Aksi Cepat & Elemen Layar) dengan cakupan berbeda tanpa penjelasan.
- Kolom kanan OBS: status "Belum Terhubung" tetapi metrik FPS/Bitrate tetap tampil normal (E6).
- Scene list: badge PVW + PGM sekaligus pada "Opening" benar, tapi tidak ada tally warna di border kartu (merah = PGM, hijau = PVW) seperti switcher standar.

### Advance — bawah (07)
- **Masalah ergonomi terbesar**: Grafis & Overlay dan Playlist/Rundown berada ±900px di bawah monitor. Saat memilih lower third, operator tidak melihat Program; saat melihat Program, rundown tidak terlihat. Ini memaksa scroll naik-turun setiap cue.
- Ada area kosong besar di kiri atas (di atas Grafis) karena kolom Transisi & Audio memanjang — grid tidak seimbang.
- Rundown: item aktif biru penuh, tapi tidak ada "NEXT" cue, durasi berjalan (`--:--`), atau tombol GO/next.
- Thumbnail template lower third bagus dan mudah dibaca.

### Transisi & Audio (screenshot user)
- Konflik dropdown vs tombol (E2, E3). Operator mengira klik "Stinger" = memilih gaya, ternyata langsung tayang.
- Bagian **MEDIA** berisi "Kamera OFF" — kamera bukan audio, salah kategori.
- "Putar BGM" hijau penuh tanpa status play/stop & level yang jelas di tombol.
- Kecepatan dalam ms ("250 ms") vs di Simple "Cepat/Normal/Lambat" — inkonsisten.

### Overlay Output (08–10)
- **Opening (08)**: kualitas sinematik baik (foto, garis aksen merah-kuning, chip lokasi & status). Tetapi teks di overlay ("KEJURKAB FPTI KARANGANYAR / OFFICIAL BROADCAST") **berbeda** dengan isi Pre-Flight ("SOLO RAYA 2026 / SIRKUIT PANJAT TEBING") yang tampil di monitor Program → kemungkinan overlay standalone tidak membaca konfigurasi branding yang sama / belum tersinkron. Wajib diverifikasi; ini risiko salah judul on-air. Separuh kiri terlalu kosong; headline bisa diperbesar ±20%.
- **Leaderboard (09)**: tema terang (putih/biru muda) sementara Lower Third & bug pojok bertema navy gelap → bahasa visual tidak konsisten. Skor "0.0" untuk atlet yang belum memanjat sebaiknya "—"/"Belum". Kotak putus-putus "–" di B1–B4 berisik secara visual. Teks klub ~9px pada 720p → terlalu kecil untuk penonton mobile.
- **Lower Third (10)**: desain broadcast kuat (blok bib, stat TOP/ZONE/ATT/SCORE). Kekurangan: penulisan nama "Mikhael **BUDI**" campur kapitalisasi; kolom "B1 0 ATT" duplikat dengan ATT; chip "BOULDER / FINAL / SEDANG MEMANJAT" terlalu kecil; badge "LIVE" di bug pojok kiri atas redundan (penonton sudah tahu live) dan bisa salah saat tayang ulang.
- Timer "READY 4:00" pojok kanan atas jelas dan bagus.

---

## Rekomendasi Terprioritas

### P0 — Keamanan siaran (harus sebelum event)
1. **Pisahkan "pilih gaya transisi" dari "eksekusi"**: tombol Cut/Fade/Stinger/Slide hanya memilih (pre-select), eksekusi hanya lewat **Take / Cut**. Hapus duplikasi dropdown `Gaya` atau jadikan satu kontrol tunggal yang sinkron dengan state (E2, E3).
2. **Tally ON AIR jujur**: `LIVE`/timer hanya aktif bila stream/record benar-benar berjalan (`streamActive`/OBS output). Bila belum, tampilkan `STANDBY` abu-abu. Timer dimulai dari start stream, bukan mount halaman (E5).
3. **Hapus telemetri hardcode**: tampilkan "—" atau "N/A" saat OBS offline; hanya tampilkan FPS/Bitrate/Dropped/CPU dari OBS WebSocket (E6).
4. **Ganti badge `SETUP MODE`** menjadi state nyata: `SETUP` (wizard) → `REHEARSAL` (belum streaming) → `ON AIR` (merah solid) (E1).
5. **PREVIEW harus render asli** (iframe stage dengan parameter `?preview=1`/scene staged), bukan mockup — tanpa ini Take adalah tebakan (E4).
6. **Verifikasi sinkron branding Opening** antara konfigurasi Pre-Flight dan `/overlay/stage` (08 vs 05/06 menampilkan judul berbeda).

### P1 — Ergonomi & kejelasan kontrol
7. **Sticky monitor strip di Advance**: Preview/Program + Take/Cut sticky di atas (atau kolom kiri tetap) dan Grafis/Rundown/Mixer dalam tab atau kolom yang di-scroll terpisah. Target: semua kontrol cue + Program terlihat dalam 1 layar 1080p tanpa scroll.
8. **Hotkey standar switcher**: `Space`/`Enter` = Take, `Ctrl+Enter` = Cut, `1–9` = pilih scene ke Preview, `F1–F8` = toggle layer grafis, `Esc` = Clear overlay (dengan konfirmasi), `N` = rundown next. Tampilkan legenda hotkey di footer dan di tooltip tombol.
9. **Safety untuk aksi destruktif**: hold-to-confirm (tahan 600 ms) atau konfirmasi inline untuk Cut Langsung, Bersihkan Semua, Reset Timer. Tambah "Undo Clear" 5 detik.
10. **Tally warna pada kartu**: border merah = PGM, hijau = PVW di Scenes, template Simple, Elemen Layar, dan Rundown. Toggle layer yang aktif tapi tak terlihat (mis. saat Opening fullscreen) beri status "ARMED" bukan hijau.
11. **Kelompokkan ulang tombol**: area on-air (Take/Cut/Clear) terpisah dari utilitas (Snapshot, Theater, Rekam, Stream). Satukan dua "Bersihkan" dan beri label cakupan ("Bersihkan Grafis" vs "Bersihkan Semua").
12. **Pindahkan "Kamera OFF"** keluar dari bagian Media/Audio ke grup Sumber/Kamera.
13. **Konsistensi bahasa & istilah**: pilih satu (Indonesia dengan istilah broadcast baku: Take, Cut, Preview, Program boleh tetap). Samakan "Gelap/Dinding/Hijau" ↔ "Dark/Wall/Chroma", "Intro Video" ↔ "Opening", kecepatan "Cepat/Normal/Lambat (ms)".
14. **Rundown operasional**: tampilkan NOW / NEXT, countdown durasi item aktif, tombol GO NEXT besar, auto-advance opsional.

### P2 — Style, polish, dan kenyamanan jangka panjang
15. **Tema gelap untuk mode Live** (light untuk Setup saja): UI putih terang melelahkan mata dalam sesi 4–8 jam dan menyilaukan di ruang kontrol gelap; tema gelap juga membuat tally merah/hijau lebih menonjol.
16. **Satukan bahasa visual overlay**: Leaderboard ikut palet navy + aksen merah seperti Lower Third/bug, atau buat varian gelap sebagai default.
17. **Leaderboard**: "—" untuk belum memanjat, kurangi kotak putus-putus, highlight atlet yang sedang memanjat, perbesar teks sekunder ≥ 18px @1080p.
18. **Lower Third**: normalisasi kapitalisasi nama (Title Case atau UPPERCASE konsisten), hapus duplikasi "B1 0 ATT", perbesar chip status, pertimbangkan menghapus badge "LIVE" di bug pojok.
19. **Opening**: perbesar headline, manfaatkan ruang kosong kiri (logo event / jadwal), tampilkan thumbnail tema di Pre-Flight Step 1.
20. **Preset cepat ("Macro")**: tombol satu-klik seperti "Mulai Atlet Berikut" (lower third + timer reset + scene Utama), "Jeda Iklan" (bumper + BGM + sponsor), "Pengumuman Juara" (podium + musik). Bisa dikonfigurasi dan diberi hotkey.
21. **Mode dua monitor**: tombol "Pop-out Multiview" (Preview/Program/Kamera) ke jendela terpisah sehingga monitor kedua jadi multiview dan monitor utama jadi panel kontrol.
22. **Audio**: VU meter selalu terlihat di strip sticky, indikator "BGM ON AIR" pada header, tombol mute master besar.
23. Pre-Flight Step 3: beri label jelas "Dengar di headphone (cue)" vs "Putar ke siaran".

---

## Penilaian Singkat

| Aspek | Nilai | Catatan |
|---|---|---|
| Kualitas grafis overlay | 7.5/10 | Lower Third & Opening kuat; Leaderboard tidak konsisten |
| Visual hierarchy panel | 6/10 | Rapi, tetapi ON AIR tidak dominan, tombol on-air bercampur utilitas |
| Usability Simple | 7/10 | Alur bernomor bagus; label & status layer membingungkan |
| Usability/Ergonomi Advance | 4.5/10 | Scroll konstan, Preview palsu, nol hotkey |
| Kejelasan & keamanan kontrol | 3.5/10 | Preset transisi langsung on-air, LIVE/telemetri palsu, SETUP MODE salah |
