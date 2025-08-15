@echo off
chcp 65001 >nul
title Тест Lune

echo.
echo ========================================
echo    ТЕСТ LUNE
echo ========================================
echo.

echo Текущая папка:
cd
echo.

echo Проверка Node.js:
node --version
if %errorlevel% neq 0 (
    echo ОШИБКА: Node.js не найден!
    echo Установите Node.js с https://nodejs.org/
    echo.
    pause
    exit /b 1
)
echo.

echo Проверка npm:
npm --version
if %errorlevel% neq 0 (
    echo ОШИБКА: npm не найден!
    echo Переустановите Node.js
    echo.
    pause
    exit /b 1
)
echo.

echo Проверка файлов:
if not exist "package.json" (
    echo ОШИБКА: package.json не найден!
    pause
    exit /b 1
) else (
    echo package.json найден
)

if not exist "server\index.js" (
    echo ОШИБКА: server\index.js не найден!
    pause
    exit /b 1
) else (
    echo server\index.js найден
)

echo.
echo Все проверки пройдены успешно!
echo.
echo Нажмите любую клавишу для запуска сервера...
pause >nul

echo.
echo Запуск сервера...
echo.
npm start

echo.
echo Сервер остановлен.
pause
