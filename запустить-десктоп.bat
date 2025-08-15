@echo off
chcp 65001 >nul
title Запуск десктопной версии

echo.
echo ========================================
echo    ЗАПУСК ДЕСКТОПНОЙ ВЕРСИИ
echo ========================================
echo.

echo Проверка Electron...
if not exist "node_modules\electron" (
    echo ОШИБКА: Electron не установлен!
    echo Сначала запустите: установить-electron.bat
    echo.
    pause
    exit /b 1
)

echo Electron найден!
echo.

echo Запуск десктопного приложения...
echo.
npm run dev

echo.
echo Приложение закрыто.
pause
