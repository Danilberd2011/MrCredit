@echo off
chcp 65001 >nul
title Обновление зависимостей

echo.
echo ========================================
echo    ОБНОВЛЕНИЕ ЗАВИСИМОСТЕЙ
echo ========================================
echo.

echo Удаление старых зависимостей...
if exist "node_modules" (
    rmdir /s /q "node_modules"
    echo Старые зависимости удалены
) else (
    echo Папка node_modules не найдена
)
echo.

echo Удаление package-lock.json...
if exist "package-lock.json" (
    del "package-lock.json"
    echo package-lock.json удален
) else (
    echo package-lock.json не найден
)
echo.

echo Установка новых зависимостей...
npm install
if %errorlevel% neq 0 (
    echo.
    echo ОШИБКА установки зависимостей!
    echo.
    pause
    exit /b 1
)

echo.
echo ========================================
echo    ЗАВИСИМОСТИ ОБНОВЛЕНЫ!
echo ========================================
echo.
echo Теперь можно запускать сервер:
echo npm start
echo.
pause
