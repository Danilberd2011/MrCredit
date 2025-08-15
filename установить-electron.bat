@echo off
chcp 65001 >nul
title Установка Electron

echo.
echo ========================================
echo    УСТАНОВКА ELECTRON
echo ========================================
echo.

echo Установка Electron зависимостей...
npm install --save-dev electron electron-builder

if %errorlevel% neq 0 (
    echo.
    echo ОШИБКА установки Electron!
    echo.
    pause
    exit /b 1
)

echo.
echo ========================================
echo    ELECTRON УСТАНОВЛЕН!
echo ========================================
echo.
echo Теперь можно запускать десктопную версию:
echo npm run dev
echo.
echo Или веб-версию:
echo npm start
echo.
pause
