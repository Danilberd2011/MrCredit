@echo off
title Диагностика Lune
color 0E

echo.
echo  ========================================
echo     ДИАГНОСТИКА LUNE
echo  ========================================
echo.

cd /d "%~dp0"

echo 📍 Текущая папка: %CD%
echo.

echo 🔍 Проверка Node.js...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js НЕ НАЙДЕН!
    echo    Установите Node.js с https://nodejs.org/
    echo.
    pause
    exit /b 1
) else (
    echo ✅ Node.js найден
    for /f "tokens=*" %%i in ('node --version') do echo    Версия: %%i
)

echo.
echo 🔍 Проверка npm...
npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ npm НЕ НАЙДЕН!
    echo    Переустановите Node.js
    echo.
    pause
    exit /b 1
) else (
    echo ✅ npm найден
    for /f "tokens=*" %%i in ('npm --version') do echo    Версия: %%i
)

echo.
echo 🔍 Проверка файлов...
if not exist "package.json" (
    echo ❌ package.json НЕ НАЙДЕН!
    pause
    exit /b 1
) else (
    echo ✅ package.json найден
)

if not exist "server\index.js" (
    echo ❌ server\index.js НЕ НАЙДЕН!
    pause
    exit /b 1
) else (
    echo ✅ server\index.js найден
)

echo.
echo 🔍 Проверка зависимостей...
if not exist "node_modules" (
    echo ⚠️ Папка node_modules НЕ НАЙДЕНА
    echo    Устанавливаем зависимости...
    echo.
    npm install
    if %errorlevel% neq 0 (
        echo ❌ ОШИБКА установки зависимостей!
        echo.
        pause
        exit /b 1
    )
    echo ✅ Зависимости установлены
) else (
    echo ✅ Папка node_modules найдена
)

echo.
echo 🔍 Проверка порта 3001...
netstat -an | findstr :3001 >nul 2>&1
if %errorlevel% equ 0 (
    echo ⚠️ Порт 3001 уже занят!
    echo    Возможно, сервер уже запущен
    echo.
    echo Список процессов на порту 3001:
    netstat -ano | findstr :3001
    echo.
    echo Для остановки процесса используйте:
    echo taskkill /PID [номер_процесса] /F
    echo.
) else (
    echo ✅ Порт 3001 свободен
)

echo.
echo 🚀 Попытка запуска сервера...
echo.
echo Команда: npm start
echo.

npm start

echo.
echo ========================================
echo Диагностика завершена.
echo.
pause
