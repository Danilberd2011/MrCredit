@echo off
echo Базовый тест системы...
echo.

echo 1. Проверка командной строки:
echo Hello World
echo.

echo 2. Проверка переменных:
echo %PATH%
echo.

echo 3. Проверка Node.js (если установлен):
where node
echo.

echo 4. Попытка запуска Node.js:
node --version 2>&1
echo.

echo 5. Проверка npm (если установлен):
where npm
echo.

echo 6. Попытка запуска npm:
npm --version 2>&1
echo.

echo Базовый тест завершен.
pause
