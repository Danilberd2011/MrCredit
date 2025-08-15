@echo off
chcp 65001 >nul
title Создание папок

echo.
echo ========================================
echo    СОЗДАНИЕ НЕОБХОДИМЫХ ПАПОК
echo ========================================
echo.

echo Создание папки uploads...
if not exist "server\uploads" (
    mkdir "server\uploads"
    echo Папка server\uploads создана
) else (
    echo Папка server\uploads уже существует
)

echo.
echo Создание папки assets (если не существует)...
if not exist "assets" (
    mkdir "assets"
    echo Папка assets создана
) else (
    echo Папка assets уже существует
)

echo.
echo ========================================
echo    ПАПКИ СОЗДАНЫ!
echo ========================================
echo.
echo Теперь можно запускать сервер:
echo npm start
echo.
pause
