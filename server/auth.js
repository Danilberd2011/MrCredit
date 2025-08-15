const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Директория для данных (может быть переопределена переменной окружения DATA_DIR)
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : __dirname;

// Гарантируем существование каталога для данных
try {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
} catch (e) {
    console.error('Не удалось создать каталог данных:', DATA_DIR, e);
}

// Путь к файлу с пользователями
const USERS_FILE = path.join(DATA_DIR, 'users.json');

// Инициализация файла пользователей
function initUsersFile() {
    if (!fs.existsSync(USERS_FILE)) {
        fs.writeFileSync(USERS_FILE, JSON.stringify([], null, 2));
    }
}

// Загрузка пользователей
function loadUsers() {
    try {
        const data = fs.readFileSync(USERS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Ошибка загрузки пользователей:', error);
        return [];
    }
}

// Сохранение пользователей
function saveUsers(users) {
    try {
        fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
        return true;
    } catch (error) {
        console.error('Ошибка сохранения пользователей:', error);
        return false;
    }
}

// Генерация хеша пароля
function hashPassword(password) {
    return crypto.createHash('sha256').update(password).digest('hex');
}

// Генерация уникального ID пользователя
function generateUserId() {
    return crypto.randomBytes(16).toString('hex');
}

// Проверка валидности email
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// Проверка валидности телефона
function isValidPhone(phone) {
    const phoneRegex = /^\+?[1-9]\d{1,14}$/;
    return phoneRegex.test(phone.replace(/\s/g, ''));
}

// Проверка валидности юзернейма
function isValidUsername(username) {
    const usernameRegex = /^[a-zA-Z0-9_]{5,20}$/;
    return usernameRegex.test(username);
}

// Регистрация нового пользователя
function registerUser(userData) {
    const { email, phone, password, displayName, username, avatarUrl } = userData;
    
    // Валидация данных
    if (!password || password.length < 6) {
        return { success: false, error: 'Пароль должен содержать минимум 6 символов' };
    }
    
    if (!displayName || displayName.trim().length < 2) {
        return { success: false, error: 'Имя должно содержать минимум 2 символа' };
    }
    
    if (!username || !isValidUsername(username)) {
        return { success: false, error: 'Юзернейм должен содержать 5-20 символов (буквы, цифры, подчеркивания)' };
    }
    
    // Проверяем, что указан либо email, либо телефон
    if (!email && !phone) {
        return { success: false, error: 'Необходимо указать email или номер телефона' };
    }
    
    if (email && !isValidEmail(email)) {
        return { success: false, error: 'Неверный формат email' };
    }
    
    if (phone && !isValidPhone(phone)) {
        return { success: false, error: 'Неверный формат номера телефона' };
    }
    
    const users = loadUsers();
    
    // Проверяем, что пользователь с таким email или телефоном не существует
    const existingUser = users.find(user => 
        (email && user.email === email) || 
        (phone && user.phone === phone)
    );
    
    if (existingUser) {
        return { 
            success: false, 
            error: email ? 'Пользователь с таким email уже существует' : 'Пользователь с таким номером телефона уже существует' 
        };
    }
    
    // Проверяем, что юзернейм уникален
    const existingUsername = users.find(user => user.username === username);
    if (existingUsername) {
        return { success: false, error: 'Такой юзернейм уже занят, выберите другой' };
    }
    
    // Создаем нового пользователя
    const newUser = {
        id: generateUserId(),
        email: email || null,
        phone: phone || null,
        username: username.toLowerCase(),
        password: hashPassword(password),
        displayName: displayName.trim(),
        avatarUrl: avatarUrl || null,
        createdAt: new Date().toISOString(),
        lastSeen: new Date().toISOString(),
        contacts: [],
        conversations: []
    };
    
    users.push(newUser);
    
    if (saveUsers(users)) {
        return { 
            success: true, 
            user: {
                id: newUser.id,
                email: newUser.email,
                phone: newUser.phone,
                username: newUser.username,
                displayName: newUser.displayName,
                avatarUrl: newUser.avatarUrl,
                createdAt: newUser.createdAt
            }
        };
    } else {
        return { success: false, error: 'Ошибка сохранения пользователя' };
    }
}

// Авторизация пользователя
function loginUser(credentials) {
    const { email, phone, username, password } = credentials;
    
    if (!password) {
        return { success: false, error: 'Введите пароль' };
    }
    
    if (!email && !phone && !username) {
        return { success: false, error: 'Введите email, номер телефона или юзернейм' };
    }
    
    const users = loadUsers();
    const hashedPassword = hashPassword(password);
    
    // Ищем пользователя по email, телефону или юзернейму
    const normalizedUsername = username ? username.toLowerCase() : null;
    const user = users.find(u => 
        (email && u.email === email) || 
        (phone && u.phone === phone) ||
        (normalizedUsername && u.username === normalizedUsername)
    );
    
    if (!user || user.password !== hashedPassword) {
        return { success: false, error: 'Неверные данные для входа' };
    }
    
    // Обновляем время последнего входа
    user.lastSeen = new Date().toISOString();
    saveUsers(users);
    
    return {
        success: true,
        user: {
            id: user.id,
            email: user.email,
            phone: user.phone,
            username: user.username,
            displayName: user.displayName,
            avatarUrl: user.avatarUrl,
            createdAt: user.createdAt,
            lastSeen: user.lastSeen
        }
    };
}

// Получение пользователя по ID
function getUserById(userId) {
    const users = loadUsers();
    const user = users.find(u => u.id === userId);
    
    if (!user) {
        return null;
    }
    
    return {
        id: user.id,
        email: user.email,
        phone: user.phone,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
        lastSeen: user.lastSeen
    };
}

// Поиск пользователей по имени или юзернейму
function searchUsers(query, currentUserId) {
    if (!query || query.trim().length < 2) {
        return [];
    }
    
    const users = loadUsers();
    const searchTerm = query.toLowerCase().trim();
    
    return users
        .filter(user => 
            user.id !== currentUserId && 
            (user.displayName.toLowerCase().includes(searchTerm) ||
             user.username.toLowerCase().includes(searchTerm))
        )
        .map(user => ({
            id: user.id,
            username: user.username,
            displayName: user.displayName,
            avatarUrl: user.avatarUrl,
            lastSeen: user.lastSeen
        }))
        .slice(0, 20); // Ограничиваем результаты
}

// Добавление контакта
function addContact(userId, contactId) {
    const users = loadUsers();
    const user = users.find(u => u.id === userId);
    const contact = users.find(u => u.id === contactId);
    
    if (!user || !contact) {
        return { success: false, error: 'Пользователь не найден' };
    }
    
    if (user.contacts.includes(contactId)) {
        return { success: false, error: 'Контакт уже добавлен' };
    }
    
    user.contacts.push(contactId);
    
    if (saveUsers(users)) {
        return { success: true };
    } else {
        return { success: false, error: 'Ошибка сохранения' };
    }
}

// Получение контактов пользователя
function getUserContacts(userId) {
    const users = loadUsers();
    const user = users.find(u => u.id === userId);
    
    if (!user) {
        return [];
    }
    
    return user.contacts
        .map(contactId => {
            const contact = users.find(u => u.id === contactId);
            return contact ? {
                id: contact.id,
                username: contact.username,
                displayName: contact.displayName,
                avatarUrl: contact.avatarUrl,
                lastSeen: contact.lastSeen
            } : null;
        })
        .filter(Boolean);
}

// Инициализация при запуске
initUsersFile();

module.exports = {
    registerUser,
    loginUser,
    getUserById,
    searchUsers,
    addContact,
    getUserContacts
};
