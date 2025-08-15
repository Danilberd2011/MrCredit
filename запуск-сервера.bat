@echo off
title Lune - Сервер
color 0B

echo.
echo  ========================================
echo     LUNE - ЗАПУСК СЕРВЕРА
echo  ========================================
echo.
echo  Запуск сервера на порту 3001...
echo.

cd /d "%~dp0"

REM Проверяем зависимости
if not exist "node_modules" (
    echo 📦 Устанавливаем зависимости...
    npm install
    if %errorlevel% neq 0 (
        echo ❌ Ошибка установки зависимостей!
        pause
        exit /b 1
    )
)

echo ✅ Зависимости установлены
echo.
echo 🚀 Запуск сервера...
echo.
echo  После запуска откройте в браузере:
echo  http://localhost:3001
echo.
echo  Для остановки нажмите Ctrl+C
echo.

npm start

echo.
echo  Сервер остановлен.
pause
