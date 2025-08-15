@echo off
title Lune - Запуск
color 0A

echo.
echo  ========================================
echo     LUNE
echo  ========================================
echo.
echo  Запуск приложения...
echo.

cd /d "%~dp0"

REM Пробуем запустить
npm start

echo.
echo  Если произошла ошибка, попробуйте:
echo  1. Открыть командную строку в этой папке
echo  2. Выполнить: npm install
echo  3. Затем: npm start
echo.
pause
