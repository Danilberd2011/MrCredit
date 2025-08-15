@echo off
chcp 65001 >nul
title Lune Messenger - Сервер
color 0B

echo.
echo  ========================================
echo     LUNE MESSENGER - ЗАПУСК СЕРВЕРА
echo  ========================================
echo.
echo  Запуск сервера мессенджера на порту 3001...
echo.

cd /d "%~dp0"

REM Проверяем зависимости
if not exist "node_modules" (
    echo 📦 Устанавливаем зависимости...
    call npm install
    if %errorlevel% neq 0 (
        echo ❌ Ошибка установки зависимостей!
        pause
        exit /b 1
    )
)

echo ✅ Зависимости установлены
echo.
echo 🚀 Запуск сервера мессенджера...
echo.
echo  После запуска откройте в браузере:
echo  http://localhost:3001/messenger.html
echo.
echo  Для остановки нажмите Ctrl+C
echo.

REM Запускаем сервер через node_modules
if exist "node_modules\.bin\node.cmd" (
    echo Используем локальный Node.js...
    node_modules\.bin\node.cmd server\index.js
) else (
    echo Используем системный Node.js...
    node server\index.js
)

echo.
echo  Сервер остановлен.
pause
