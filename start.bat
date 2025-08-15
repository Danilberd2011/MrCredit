@echo off
echo ========================================
echo    LUNE
echo ========================================
echo.
echo Проверка зависимостей...
echo.

REM Проверяем наличие Node.js
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ ОШИБКА: Node.js не найден!
    echo Установите Node.js с https://nodejs.org/
    echo.
    pause
    exit /b 1
)

echo ✅ Node.js найден
node --version

echo.
echo Проверяем наличие npm...
npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ ОШИБКА: npm не найден!
    echo Переустановите Node.js
    echo.
    pause
    exit /b 1
)

echo ✅ npm найден
npm --version

echo.
echo Проверяем зависимости...
if not exist "node_modules" (
    echo 📦 Установка зависимостей...
    npm install
    if %errorlevel% neq 0 (
        echo ❌ ОШИБКА установки зависимостей!
        echo.
        pause
        exit /b 1
    )
    echo ✅ Зависимости установлены
) else (
    echo ✅ Зависимости уже установлены
)

echo.
echo 🚀 Запуск приложения...
echo.
npm start

echo.
echo Приложение завершено.
pause
