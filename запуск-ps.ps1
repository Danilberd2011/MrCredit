# Запуск Lune через PowerShell
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "    LUNE" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Проверка Node.js
Write-Host "Проверка Node.js..." -ForegroundColor Yellow
try {
    $nodeVersion = node --version
    Write-Host "Node.js найден: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "ОШИБКА: Node.js не найден!" -ForegroundColor Red
    Write-Host "Установите Node.js с https://nodejs.org/" -ForegroundColor Red
    Read-Host "Нажмите Enter для выхода"
    exit 1
}

# Проверка npm
Write-Host "Проверка npm..." -ForegroundColor Yellow
try {
    $npmVersion = npm --version
    Write-Host "npm найден: $npmVersion" -ForegroundColor Green
} catch {
    Write-Host "ОШИБКА: npm не найден!" -ForegroundColor Red
    Read-Host "Нажмите Enter для выхода"
    exit 1
}

# Проверка файлов
Write-Host "Проверка файлов..." -ForegroundColor Yellow
if (-not (Test-Path "package.json")) {
    Write-Host "ОШИБКА: package.json не найден!" -ForegroundColor Red
    Read-Host "Нажмите Enter для выхода"
    exit 1
} else {
    Write-Host "package.json найден" -ForegroundColor Green
}

if (-not (Test-Path "server\index.js")) {
    Write-Host "ОШИБКА: server\index.js не найден!" -ForegroundColor Red
    Read-Host "Нажмите Enter для выхода"
    exit 1
} else {
    Write-Host "server\index.js найден" -ForegroundColor Green
}

# Проверка зависимостей
Write-Host "Проверка зависимостей..." -ForegroundColor Yellow
if (-not (Test-Path "node_modules")) {
    Write-Host "Установка зависимостей..." -ForegroundColor Yellow
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "ОШИБКА установки зависимостей!" -ForegroundColor Red
        Read-Host "Нажмите Enter для выхода"
        exit 1
    }
    Write-Host "Зависимости установлены" -ForegroundColor Green
} else {
    Write-Host "Зависимости уже установлены" -ForegroundColor Green
}

Write-Host ""
Write-Host "Запуск сервера..." -ForegroundColor Green
Write-Host "Для остановки нажмите Ctrl+C" -ForegroundColor Gray
Write-Host ""

# Запуск сервера
npm start
