# Audit UX Juri Lapangan — Boulder & Speed (2026-12-04)

Task Orca: `task_e626e8c17e29`. Analisis read-only, tidak ada file kode yang diubah.
Sudut pandang: juri berdiri di pinggir wall, satu tangan memegang HP, mata ke pemanjat, rotasi 4–5 menit, lingkungan bising/terang.

File yang diaudit:
- `client/src/pages/JudgeInterfacePage.jsx` (1128 baris)
- `client/src/pages/BoulderRouteJudgingPage.jsx` (632 baris, ada perubahan belum di-commit di working tree; yang diaudit versi working tree)
- `client/src/components/ScoreInputModal.jsx` (942)
- `client/src/components/QualificationCard.jsx` (124)
- `client/src/components/FinalsMatchInputModal.jsx` (476)
- `client/src/components/SpeedBracketView.jsx` (513)

---

## 0. Ringkasan eksekutif

| # | Temuan | Severity |
|---|--------|----------|
| B1 | `SpeedBracketView` memanggil `useLayoutEffect` **setelah** `return` awal → saat pencarian di tab Finals menghasilkan 0 match, React melempar error hook-order (halaman crash / layar putih) | **Kritis (bug)** |
| B2 | Tombol Zone/Top **menghilang** setelah dipakai → grid 2 kolom bergeser; Top pindah ke posisi Zone → risiko salah tap tinggi | **Kritis (UX safety)** |
| B3 | Tidak ada undo granular untuk Zone/Top: satu-satunya koreksi adalah **Reset Score** (kembali ke 0, checkbox + konfirmasi + dialog sukses) | **Tinggi** |
| B4 | Halaman per-jalur selalu mulai dari peserta #1, "Next" tidak melompati yang sudah final, auto-advance setelah final ke index+1 (bisa peserta yang sudah dinilai); tidak ada daftar/lompat via bib | **Tinggi** |
| B5 | Tidak ada indikator status simpan/koneksi (online/offline/pending). Gagal simpan = Swal modal yang memblokir; tidak ada antrean offline | **Tinggi** |
| B6 | Input waktu Speed berupa teks bebas `MM:SS.mmm` (`type="text"`) → keyboard QWERTY di HP, harus ketik `00:06.500` (9 karakter dengan `:` dan `.`) | **Tinggi** |
| B7 | `{match.is_finalized && …}` di `SpeedBracketView.jsx:75` & `FinalsMatchInputModal.jsx:203` → jika API mengirim `0` (MySQL tinyint), React merender angka **"0"** nyasar | Sedang (bug visual) |
| B8 | Highlight pemenang di bracket hanya muncul jika **keempat** run `VALID` → match dengan FALL/FALSE_START tidak pernah menampilkan pemenang walau `winner_id` terisi | Sedang (bug logika tampilan) |
| B9 | Dua jalur kerja Boulder yang bersaing (halaman per-jalur vs modal "semua jalur" dari daftar peserta) dengan aturan berbeda (undo attempt hanya di halaman; teks konfirmasi EN vs ID) | Sedang |
| B10 | Target sentuh kecil: Unlock/Edit di `QualificationCard` (~24px, ikon 10px), Unlock di bracket (~18px, ikon 8px), tombol X modal (24px tanpa padding), tombol modal all-routes `min-h-[38px] text-xs` | Sedang |

Rata-rata biaya tap saat ini (Boulder, per pemanjat, skenario umum "2 attempt, zone di attempt 1, top di attempt 2"): **≈7 tap + 2 dialog** (+Att, Zone, +Att, Top, konfirmasi Top, [dialog sukses di modal], Next jika auto-advance salah sasaran). Target overhaul: **4 tap, 0 dialog**.

---

## 1. Walkthrough alur juri (as-is)

### 1.1 Masuk & pilih kompetisi
- Juri login → `/dashboard/judge-interface` (di dalam layout admin dengan sidebar) atau `/judge-interface-fullscreen`. "Mode Layar Penuh" hanyalah **rute tanpa sidebar**, bukan Fullscreen API; address bar browser tetap memakan layar.
- Kompetisi dipilih lewat `<select>` campuran Boulder+Speed (`JudgeInterfacePage.jsx:586`). Pilihan **tidak diingat** (tidak ada localStorage / query param) → setiap refresh, ganti HP, atau token habis, juri memilih ulang.
- Empty state dalam bahasa Inggris ("Select a competition to start"), header dalam bahasa Indonesia → campur bahasa di seluruh alur (Qualification/Finals/Input Score/Recalculate Winners vs Pilih Jalur/Finalisasi).
- `isAdmin` diambil tapi tak dipakai: juri melihat tombol admin-level seperti **Recalculate Winners** (`:725`) tepat di atas bracket.

### 1.2 Boulder — pilih mode
Setelah memilih kompetisi Boulder, layar menampilkan **tiga hal sekaligus**:
1. Kotak pencarian (tidak memengaruhi grid jalur — tak berguna di langkah ini).
2. Grid "Jalur 1..N" → navigasi ke halaman penuh per jalur (`:700`).
3. Di bawahnya **daftar semua peserta** dengan tombol "Input Score" → membuka modal "semua jalur" (`ScoreInputModal` mode tanpa `boulderRoute`).

Juri harus menebak mana yang benar. Tombol jalur tidak menampilkan progres (mis. "12/30 selesai") dan tidak menandai jalur yang sedang dipegang juri lain.

Catatan kode mati: `selectedBoulderRoute` di `JudgeInterfacePage` tidak pernah di-set selain `null`, sehingga cabang modal per-jalur, `onNavigateClimber`, `getNextUnjudgedClimber`, `findNextUnjudgedClimber`, dan logika auto-advance di `onSuccess` (`:1011-1095`) tidak pernah tereksekusi. Ini beban pemeliharaan dan sumber kebingungan.

### 1.3 Boulder — halaman per jalur (`BoulderRouteJudgingPage`)
Ini jalur terbaik yang ada (tombol besar `py-4`, nav bawah fixed). Friction:

- **Mulai dari index 0** (`:17`) — juri yang reload di tengah rotasi harus menekan Next berkali-kali mencari pemanjat aktif. Tidak ada daftar peserta, tidak ada input bib, tidak ada swipe.
- **Progress bar menyesatkan** (`:418-429`): menampilkan *posisi kursor* ("Peserta 5 dari 30, 17%"), bukan jumlah yang sudah final.
- **Next/Prev linear** (`:370`) tidak melompati yang sudah final atau DSQ. Auto-advance setelah final (`:242`) ke `index+1` walau peserta itu sudah final.
- **Layout bergeser**: `{!reached_zone && <Zone/>}` dan `{!reached_top && <Top/>}` (`:537-554`). Setelah Zone ditekan, tombol Top berpindah ke kolom kiri — tepat di posisi jempol yang baru menekan Zone. Tap ganda refleks = Top tak disengaja (meski ada konfirmasi, juri yang tertekan cenderung langsung menekan "Ya").
- **Zone tidak bisa di-undo** kecuali Reset total. `undo_attempt` ada, tapi diblokir `minimumAttempts` bila zone sudah tercatat.
- **Konfirmasi Top/Finalisasi/DSQ** menggunakan SweetAlert di tengah layar (`:180`) — tombol "Ya" berada di tengah, bukan zona jempol; `reverseButtons: true` membuat urutan berbeda dari dialog Reset/Unlock (yang tidak dibalik) → posisi tombol konfirmasi tidak konsisten antar dialog.
- **Tombol DSQ tetap tampil setelah final** (`:570`) tetapi menekannya hanya memunculkan peringatan "Score Sudah Dfinalisasi" (typo) → tombol jebakan.
- **"Hapus Diskualifikasi"** memanggil action `disqualify` yang sama → dialog berjudul "Diskualifikasi Peserta?" muncul saat juri ingin *menghapus* DSQ. Copy kontradiktif.
- **Status `is_locked`** menyembunyikan seluruh blok tombol (`:508`) termasuk Reset (yang ada di dalam blok `!isLocked`) → juri melihat skor tanpa tombol apa pun dan tanpa penjelasan "dikunci admin".
- **Tidak ada konsep DNS** terpisah dari DSQ: "N/A (Diskualifikasi)" dipakai untuk "tidak hadir" dan "didiskualifikasi". Secara regulasi dan pelaporan, keduanya berbeda.
- **Tombol Kembali** = `navigate(-1)` — jika halaman dibuka dari link langsung/bookmark, juri keluar aplikasi.
- **Ikon status ✓/✗** pada Zone/Top memakai warna yang sama untuk keduanya (biru/hijau) — ✗ tidak terbaca sebagai "belum" dari jarak lengan di bawah terik matahari.
- Tidak ada: wake lock (layar mati di tengah rotasi), haptic `navigator.vibrate` pada tap, timer rotasi, indikator offline.

### 1.4 Boulder — modal "semua jalur" (`ScoreInputModal`, tanpa `boulderRoute`)
- Di HP, grid 1 kolom → 4 kartu × 4 tombol `min-h-[38px] text-xs` → scroll panjang di dalam modal `max-h-[95vh]`.
- **Tidak ada −Attempt** (hanya di halaman per-jalur).
- Debounce 150ms di +Attempt (`:268-283`) menelan tap kedua bila juri menekan cepat dua kali untuk dua attempt nyata — tanpa feedback.
- Konfirmasi berbahasa Inggris ("Mark as Top?", "Finalize Score?"), lalu dialog sukses 1,5 detik yang menutupi layar setiap Top/Finalize.
- Tombol "Unlock untuk Revisi" sebenarnya memanggil reset → copy berbeda untuk aksi yang sama dengan "Reset Score" di halaman per-jalur.

### 1.5 Speed — Kualifikasi
- Daftar dipecah dua: "Climbers - Input Score" (belum ada skor) di atas dan `QualificationCard` (sudah ada skor, urut **ranking**) di bawah. Setelah menyimpan, peserta **pindah dari daftar atas ke tengah daftar bawah** → juri kehilangan konteks urutan start.
- `QualificationCard` bertema gelap (`bg-rich-black`, goldenrod) di dalam halaman putih — tampak seperti komponen overlay broadcast, bukan UI kerja; kontras status "Finalized" merah pudar pada hitam.
- Modal input: 2 field teks `MM:SS.mmm` + 2 `<select>` status (VALID/FALL/FALSE_START/DNS sebagai enum mentah). Field waktu tetap aktif walau status DNS/FALL.
- Setelah simpan: dialog sukses 1,5 detik, modal **tidak tertutup** dan tidak maju ke peserta berikutnya → juri harus menutup modal, scroll, cari peserta berikutnya, tekan Input Score (≥4 tap + scroll per pemanjat).
- Unlock: tap Unlock (24px) → dialog → centang checkbox → Unlock → dialog sukses → tap Edit → modal. ≈6 tap untuk memperbaiki satu angka.

### 1.6 Speed — Final (bracket)
- Bracket horizontal dengan `min-width` kolom 240–340px → di HP juri scroll horizontal untuk menemukan match aktif; tidak ada fokus otomatis ke "match berikutnya yang belum selesai".
- Seluruh kartu bisa di-tap, dan tombol Unlock (ikon 8px) ada *di dalam* kartu → salah tap membuka modal input, bukan unlock.
- Modal: 4 input teks + 4 select. Label "Run 1 - Lane A" / "Run 2 - Lane B" untuk A, kebalikannya untuk B — benar menurut format, tetapi juri harus memetakan mental lane↔run di bawah tekanan.
- Total di modal memakai nilai DB lama (`match.climber_a_total_time`) jika ada, bukan nilai yang sedang diketik → total yang ditampilkan bisa tidak sinkron dengan input baru.
- Bug B1, B7, B8 (lihat ringkasan).

---

## 2. Matriks friction (per kategori)

| Kategori | Kondisi sekarang | Dampak di lapangan |
|---|---|---|
| Jumlah tap | Boulder ≈7 tap + 2 dialog/pemanjat; Speed kualifikasi ≈8 tap + ketik 18 karakter | Juri tertinggal dari rotasi, mencatat di kertas lalu input belakangan |
| Thumb zone | Aksi utama (Attempt/Zone/Top) di tengah layar; Finalisasi & DSQ (destruktif) juga di zona jempol; konfirmasi di tengah | DSQ berdekatan dengan Finalisasi — dua tombol lebar penuh bertumpuk |
| Modal vs halaman | Boulder per-jalur = halaman (baik); semua mode lain = modal di atas list | Modal + Swal di atas modal = 3 lapis; konteks hilang |
| Status peserta | Hanya badge "Final"; tidak ada "belum", "sedang", DNS, DSQ di list | Juri tidak tahu siapa berikutnya / siapa terlewat |
| Feedback simpan | Tombol disabled sesaat; error = Swal; tidak ada online/offline/pending | Di Wi-Fi venue yang buruk, juri tidak tahu tap tercatat atau tidak → tap ulang → attempt ganda |
| Koreksi | Hanya −Attempt; Zone/Top/Final = Reset total + checkbox | Koreksi kecil menjadi operasi berat; rawan juri memilih tidak mengoreksi |
| Navigasi | Prev/Next linear; tidak ada lompat bib; mulai dari #1 | Waktu terbuang setiap reload/rotasi |
| Visual | Campur bahasa, campur tema terang/gelap, teks 10–12px di bracket/kartu | Sulit dibaca di bawah sinar matahari |

---

## 3. Rekomendasi overhaul

### 3.1 Prinsip
1. **Satu layar = satu pemanjat = satu jalur.** Semua penjurian (Boulder per jalur, Speed kualifikasi per lane/peserta, Speed final per match) menjadi halaman penuh dengan struktur yang sama.
2. **Tombol tidak pernah berpindah.** Tombol yang tidak berlaku menjadi disabled/"tercatat", bukan hilang.
3. **Undo, bukan konfirmasi.** Aksi direkam langsung (optimistic) dengan toast "Undo" 5 detik; konfirmasi modal hanya untuk Finalisasi massal/DSQ.
4. **Status selalu terlihat**: koneksi, antrean, status peserta.
5. **Ingat konteks**: kompetisi, mode, jalur, dan peserta terakhir disimpan di URL + localStorage.

### 3.2 Alur masuk baru (3 tap ke layar kerja)
```
Login ─► "Penugasan Saya" (kartu besar, diingat dari sesi lalu)
         ┌───────────────────────────────┐
         │ ▶ Lanjutkan: Kualifikasi Putra │  ← 1 tap jika sama dengan sesi lalu
         │   Boulder · Jalur 3 · 12/30 ✓  │
         └───────────────────────────────┘
         [ Kompetisi lain ▾ ]
   ─► Pilih mode: [Jalur 1 8/30] [Jalur 2 30/30✓] [Jalur 3 12/30] [Jalur 4 0/30]
                  [Speed: Kualifikasi] [Speed: Final]
   ─► Layar kerja (dibuka pada peserta pertama yang BELUM final)
```
URL kanonik: `/judge/:compId/boulder/:route?bib=17` → reload/HP mati tetap kembali ke pemanjat yang sama.

### 3.3 Layar kerja Boulder — HP (portrait, satu tangan)
```
┌──────────────────────────────────┐
│ ← J3 · Kualifikasi Putra  ●Online │  status bar: ●hijau/●kuning "2 antre"/●merah offline
│ ▓▓▓▓▓▓▓░░░░░░  12/30 final        │  progres = jumlah FINAL, bukan posisi
├──────────────────────────────────┤
│  #17  BUDI SANTOSO          [≡]   │  [≡] = daftar/lompat bib (bottom sheet)
│  FPTI Karanganyar                 │
│  Status: ● SEDANG DINILAI         │
├──────────────────────────────────┤
│   ATTEMPT        ZONE       TOP   │
│     3            Z@2         —    │  angka 48–64px, tabular
│                                   │
│  timeline: ① ② Z ③               │  tiap tap jadi chip; tap chip = hapus (undo granular)
├──────────────────────────────────┤  ── zona jempol mulai di sini ──
│ ┌──────────────┐ ┌──────────────┐ │
│ │  − ATTEMPT   │ │  + ATTEMPT   │ │  64px tinggi
│ └──────────────┘ └──────────────┘ │
│ ┌──────────────┐ ┌──────────────┐ │
│ │    ZONE      │ │     TOP      │ │  posisi TETAP; setelah dipakai → "✓ Z@2" (disabled, tap lama = batalkan)
│ └──────────────┘ └──────────────┘ │
│ ┌────────────────────────────────┐│
│ │  SELESAI & LANJUT ▶  (#18)     ││  primer, 72px, menampilkan siapa berikutnya
│ └────────────────────────────────┘│
│  [DNS]  [DSQ]            [◀ #16] │  kecil, di bawah, terpisah dari primer
└──────────────────────────────────┘
```
Aturan interaksi:
- **+Attempt / Zone / Top = 1 tap, tanpa dialog.** Zone/Top otomatis memakai nomor attempt saat ini (perilaku sekarang dipertahankan).
- **Top tidak lagi auto-finalize secara diam-diam**; Top menyalakan tombol "SELESAI & LANJUT" berdenyut. (Alternatif bila regulasi menghendaki auto-final: auto-final + toast Undo 5 detik.)
- **SELESAI & LANJUT**: 1 tap → finalize optimistic, langsung pindah ke peserta berikutnya yang belum final; toast bawah "#17 final · Z2 T— · **URUNGKAN**" selama 5 detik.
- **Undo granular**: tap chip di timeline (mis. "Z") → hapus event tersebut. Butuh endpoint `undo_zone`/`undo_top` atau model event-log di server.
- **DNS & DSQ dipisah**, tombol kecil di baris bawah, memakai *press-and-hold 800ms* (progress ring) alih-alih dialog checkbox.
- **Koreksi setelah final**: buka dari daftar → tombol "Buka Kunci" press-and-hold 800ms (bukan checkbox + 3 dialog). Audit trail tetap tercatat server-side.
- **Haptic**: `navigator.vibrate(15)` saat tap tercatat; `vibrate([30,40,30])` saat error.
- **Wake Lock API** aktif selama layar kerja terbuka.
- Swipe kiri/kanan pada kartu peserta = Prev/Next.

### 3.4 Daftar peserta (bottom sheet `[≡]`)
```
┌ Cari bib: [ 1 7 ]  (numeric keypad) ┐
│ ● #15 Andi        T2 Z1   FINAL     │  hijau
│ ◐ #17 Budi        A3 Z2   SEDANG    │  biru, disorot
│ ○ #18 Candra      —       BELUM     │  abu
│ ⊘ #19 Dedi        DNS               │  abu coret
│ ✕ #20 Eko         DSQ               │  merah
│ ⟳ #21 Fajar       A1      ANTRE     │  kuning: belum tersinkron
└─────────────────────────────────────┘
```
Status canonical (dipakai konsisten di semua mode): `BELUM` · `SEDANG` · `FINAL` · `DNS` · `DSQ` · `ANTRE` (pending sync) · `DIKUNCI ADMIN`. Selalu warna **+ ikon + teks** (tidak mengandalkan warna saja).

### 3.5 Tablet (landscape) — split view
```
┌────────────────────┬──────────────────────────────────────┐
│ Daftar peserta     │  Layar kerja (sama dengan HP)         │
│ (3.4, selalu       │  tombol 2×2 + primer di kanan bawah   │
│  terlihat)         │  untuk jempol kanan                   │
│                    │                                       │
│ Ringkasan jalur:   │                                       │
│ 12 final · 1 DNS   │                                       │
└────────────────────┴──────────────────────────────────────┘
```
Mode "Semua Jalur" (modal 4 kartu sekarang) dipindahkan menjadi tampilan tablet/desktop untuk **chief judge / koreksi**, bukan alur juri lapangan.

### 3.6 Speed Kualifikasi — layar kerja
```
┌──────────────────────────────────┐
│ ← Speed Kual · Lane A   ●Online   │
│ Berikutnya: #08 SITI  (urut start)│
├──────────────────────────────────┤
│        06.512                     │  display besar, auto-format
│  [VALID] [FALL] [FS] [DNS]        │  segmented, 1 tap; non-VALID mengosongkan & mengunci waktu
├──────────────────────────────────┤
│  7   8   9                        │
│  4   5   6                        │  keypad numerik custom: ketik "6512" → 06.512
│  1   2   3                        │  (atau inputMode="decimal" sebagai minimum)
│  ⌫   0   ✓ SIMPAN & LANJUT        │
└──────────────────────────────────┘
```
- Daftar tetap **urut start**, bukan urut ranking; ranking pindah ke tab terpisah.
- Satu layar per lane (Lane A juri/Lane B juri) bila praktik di venue memisahkan juri per lane; atau dua display A/B berdampingan di tablet.
- Ideal jangka panjang: waktu ditarik otomatis dari timer (sistem ini sudah punya modul timer/serialport) dan juri hanya **mengonfirmasi** + memilih status.

### 3.7 Speed Final — layar match
- Default membuka **"Match aktif"** (match pertama yang belum lengkap, urut stage → match_order), bukan bracket. Bracket menjadi tab "Lihat Bracket" (read-only, dengan target sentuh ≥44px bila diperlukan).
- Layar match: dua kolom berwarna (Lane A biru | Lane B ungu), per run satu display besar + segmented status, keypad yang sama seperti 3.6. Label berbasis **run**: "Run 1 — A di Lane A, B di Lane B"; "Run 2 — tukar lane" dengan ilustrasi panah.
- Total dihitung live dari input yang sedang diketik.
- Pemenang ditentukan oleh `winner_id` server, bukan syarat "semua VALID" (fix B8).
- **Recalculate Winners** dipindahkan ke menu admin/chief judge.

### 3.8 Feedback simpan & sinkronisasi
- Optimistic update + **antrean persisten** (IndexedDB/localStorage) di atas `requestQueue` yang ada; retry otomatis dengan backoff saat online kembali.
- Status bar global: `● Online` / `● 2 aksi antre` / `● Offline — data aman di perangkat`.
- Error tidak memakai Swal modal; gunakan banner non-blocking di atas zona jempol dengan aksi "Coba lagi".
- Sertakan `client_event_id` per aksi agar retry idempotent (mencegah attempt ganda).

### 3.9 Pengurangan beban kognitif
- Satu bahasa (Indonesia) dengan istilah IFSC yang sudah lazim (Zone, Top, DNS, DSQ, Lane).
- Satu tema terang kontras tinggi untuk UI kerja (teks utama ≥18px, angka skor ≥48px, kontras ≥7:1 untuk outdoor); tema gelap `QualificationCard` hanya untuk overlay/broadcast.
- Tampilkan "siapa berikutnya" di tombol primer agar juri bisa memanggil pemanjat.
- Opsional: timer rotasi 4:00/5:00 tersinkron dari server di status bar.

---

## 4. Perbaikan cepat (quick wins, tanpa redesign)

| # | Perubahan | File:baris |
|---|-----------|-----------|
| Q1 | Pindahkan `useState/useRef/useLayoutEffect` di atas early return | `SpeedBracketView.jsx:234-263` |
| Q2 | `{Boolean(match.is_finalized) && …}` / `!!` | `SpeedBracketView.jsx:75`, `FinalsMatchInputModal.jsx:203` |
| Q3 | Tombol Zone/Top tetap dirender, berubah menjadi state "✓ Z@n" disabled | `BoulderRouteJudgingPage.jsx:537-554`, `ScoreInputModal.jsx:623-640, 793-812` |
| Q4 | Mulai di peserta pertama yang belum final; Next/auto-advance lompati yang final/DSQ; progres = jumlah final | `BoulderRouteJudgingPage.jsx:17, 242, 370, 418-429` |
| Q5 | Sembunyikan tombol DSQ saat final; perbaiki typo "Dfinalisasi"; copy "Hapus Diskualifikasi?" terpisah | `BoulderRouteJudgingPage.jsx:169, 181, 465, 570` |
| Q6 | Tampilkan pesan + Reset saat `is_locked` (sekarang semua tombol hilang tanpa penjelasan) | `BoulderRouteJudgingPage.jsx:508, 579` |
| Q7 | `inputMode="decimal"` + auto-format di input waktu Speed | `ScoreInputModal.jsx:868, 894`, `FinalsMatchInputModal.jsx:276-393` |
| Q8 | Speed kual: setelah simpan → tutup modal & buka peserta berikutnya (urut start) | `ScoreInputModal.jsx:492-503`, `JudgeInterfacePage.jsx:790-915` |
| Q9 | Target sentuh ≥44px untuk Unlock/Edit/X | `QualificationCard.jsx:97-116`, `SpeedBracketView.jsx:82-92`, `ScoreInputModal.jsx:536`, `FinalsMatchInputModal.jsx:194` |
| Q10 | Highlight pemenang berdasar `winner_id` saja | `SpeedBracketView.jsx:46-57` |
| Q11 | Simpan kompetisi terpilih di localStorage/URL | `JudgeInterfacePage.jsx:586-602` |
| Q12 | Tombol Kembali → rute eksplisit `/dashboard/judge-interface` | `BoulderRouteJudgingPage.jsx:398` |
| Q13 | Hapus kode mati route-mode di `JudgeInterfacePage` (`findNextUnjudgedClimber`, `getNextUnjudgedClimber`, cabang `selectedBoulderRoute`) | `JudgeInterfacePage.jsx:40-57, 461-507, 988-1095` |
| Q14 | Sembunyikan "Recalculate Winners" untuk non-admin (`isAdmin` sudah tersedia) | `JudgeInterfacePage.jsx:725` |
| Q15 | Hilangkan debounce +Attempt atau ganti dengan lock-per-request (tap cepat sah tidak boleh hilang) | `ScoreInputModal.jsx:268-283` |

## 5. Ketergantungan server (untuk overhaul penuh)
- Aksi `undo_zone`, `undo_top`, `unfinalize` (atau model event-log per boulder score) — saat ini koreksi hanya lewat `/api/scores/unlock` yang me-reset ke 0.
- Status `DNS` terpisah dari `is_disqualified`.
- `client_event_id` idempoten pada `PUT .../boulders/:n`.
- (Opsional) penugasan juri→jalur dan presence agar kartu jalur menampilkan siapa yang sedang memegangnya.

## 6. Usulan urutan eksekusi
1. **Fase 1 (1–2 hari)**: Q1–Q15 — memperbaiki bug & friction terbesar tanpa mengubah arsitektur.
2. **Fase 2**: Layar kerja Boulder baru (3.3/3.4) + status bar sinkronisasi + antrean persisten + wake lock/haptic.
3. **Fase 3**: Speed kual & final layar kerja dengan keypad (3.6/3.7); endpoint undo granular & DNS di server.
4. **Fase 4**: Tablet split view, mode chief judge "semua jalur", integrasi waktu otomatis dari timer.

Verifikasi yang disarankan per fase: uji Playwright pada viewport 390×844 (HP) dan 1180×820 (tablet), skenario throttling "Slow 3G" + offline toggle, dan hitung tap per pemanjat (target Boulder ≤4, Speed kual ≤3 + ketik digit).
