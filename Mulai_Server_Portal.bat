@echo off
title Game Server Tunnel Portal
echo =======================================================
echo 🎮 Game Server Tunnel Portal
echo =======================================================
echo.
echo Menyalakan server dashboard...
node server.js
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Gagal menjalankan portal. Pastikan Node.js terinstal.
)
pause
