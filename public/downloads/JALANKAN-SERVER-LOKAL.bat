@echo off
chcp 65001 >nul
title FPTI Karanganyar - Server Lokal Anti-Lag
cd /d "%~dp0"

echo ============================================================
echo   FPTI KARANGANYAR - SERVER LOKAL (ANTI-LAG / OFFLINE LAN)
echo ============================================================
echo.

if not exist "server.js" (
  echo [!] File server.js tidak ditemukan di folder ini:
  echo     %cd%
  echo.
  echo     Pindahkan file JALANKAN-SERVER-LOKAL.bat ini ke dalam folder
  echo     utama project Timer-Panjat-Tebing ^(yang berisi server.js^),
  echo     lalu klik ganda lagi.
  echo.
  set /p OPEN_GH="Buka halaman GitHub project untuk download? (Y/N): "
  if /i "%OPEN_GH%"=="Y" start "" "https://github.com/ZAKITRIPAMUNGKAS/-Climbing-Timer-System"
  pause
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [!] Node.js belum terpasang di laptop ini.
  echo     Server lokal membutuhkan Node.js ^(versi LTS^).
  echo.
  where winget >nul 2>nul
  if not errorlevel 1 (
    set /p INSTALL_NODE="Install Node.js LTS otomatis sekarang via winget? (Y/N): "
    if /i "%INSTALL_NODE%"=="Y" (
      echo Mengunduh dan memasang Node.js LTS...
      winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
      echo.
      echo [OK] Selesai! Tutup jendela ini lalu klik ganda JALANKAN-SERVER-LOKAL.bat lagi.
      pause
      exit /b 0
    )
  )
  echo Membuka halaman download resmi Node.js LTS...
  start "" "https://nodejs.org/en/download/prebuilt-installer"
  echo Setelah install Node.js selesai, tutup jendela ini dan jalankan ulang file ini.
  pause
  exit /b 1
)

for /f "delims=" %%v in ('node -v') do set NODE_VER=%%v
echo [OK] Node.js terdeteksi: %NODE_VER%

if not exist "node_modules" (
  echo [*] Memasang dependensi server ^(pertama kali saja^)...
  call npm install
  if errorlevel 1 (
    echo [!] Gagal menjalankan npm install. Pastikan koneksi internet aktif saat setup pertama.
    pause
    exit /b 1
  )
)

if not exist "public\react-build\index.html" (
  echo [*] Membangun tampilan frontend ^(pertama kali saja^)...
  pushd client
  call npm install
  call npm run build
  popd
)

for /f "delims=" %%i in ('powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notmatch 'Loopback|vEthernet' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1 -ExpandProperty IPAddress)"') do set LAN_IP=%%i

echo.
echo ------------------------------------------------------------
echo   Studio Operator : http://localhost:3000/dashboard/broadcast-control
echo   OBS Browser Src : http://localhost:3000/overlay/stage
if not "%LAN_IP%"=="" (
  echo   HP Juri ^(WiFi^)  : http://%LAN_IP%:3000/judge
)
echo ------------------------------------------------------------
echo   Jangan tutup jendela ini selama siaran/lomba berlangsung!
echo   Tekan Ctrl+C untuk mematikan server.
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000/dashboard/broadcast-control"
node server.js
pause
