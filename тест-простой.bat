@echo off
echo Тест Node.js...
echo.

echo Текущая папка:
cd
echo.

echo Проверка Node.js:
node --version
echo.

echo Проверка npm:
npm --version
echo.

echo Попытка запуска простого сервера:
node -e "console.log('Node.js работает!')"
echo.

echo Тест завершен.
pause
