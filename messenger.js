// Глобальные переменные
let currentUser = null;
let socket = null;
let currentConversation = null;
let currentTab = 'conversations';
let conversations = [];
let contacts = [];
let searchResults = [];
let typingTimeout = null;
let apiBaseUrl = null;

function getServerUrl() {
    // 1) Явно заданный в localStorage
    const saved = localStorage.getItem('luneServerUrl');
    if (saved && /^https?:\/\//i.test(saved)) return saved.replace(/\/$/, '');
    // 2) Если страница открыта через http(s)
    if (location.origin && /^https?:/.test(location.origin)) return location.origin;
    // 3) По умолчанию локальный сервер
    return 'http://localhost:3001';
}

function setServerUrl(url) {
    if (!/^https?:\/\//i.test(url)) {
        showError('loginError', 'Некорректный адрес сервера. Пример: http://192.168.0.10:3001');
        return;
    }
    localStorage.setItem('luneServerUrl', url.replace(/\/$/, ''));
    apiBaseUrl = getServerUrl();
    showSuccess('loginSuccess', `Сервер сохранён: ${apiBaseUrl}`);
}

async function ensureSocketIoLoaded() {
    if (typeof io !== 'undefined') return;
    await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `${apiBaseUrl}/socket.io/socket.io.js`;
        script.onload = resolve;
        script.onerror = () => reject(new Error('Не удалось загрузить socket.io клиент'));
        document.head.appendChild(script);
    });
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    apiBaseUrl = getServerUrl();

    // Проверяем, есть ли сохраненный пользователь
    const savedUser = localStorage.getItem('luneUser');
    if (savedUser) {
        try {
            currentUser = JSON.parse(savedUser);
            showMessenger();
            initializeSocket();
            loadConversations();
        } catch (error) {
            console.error('Ошибка загрузки сохраненного пользователя:', error);
            localStorage.removeItem('luneUser');
        }
    }
    
    // Настройка поиска
    setupSearch();
    // Отобразим сохранённый адрес сервера в поле (если есть)
    const serverInput = document.getElementById('serverUrl');
    if (serverInput) serverInput.value = apiBaseUrl;
});

// Настройка поиска
function setupSearch() {
    const searchInput = document.getElementById('searchInput');
    let searchTimeout;
    
    searchInput.addEventListener('input', function() {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            const query = this.value.trim();
            if (query.length >= 2) {
                searchUsers(query);
            } else {
                loadCurrentTabContent();
            }
        }, 500);
    });
}

// Показать форму входа
function showLoginForm() {
    document.getElementById('loginForm').style.display = 'block';
    document.getElementById('registerForm').style.display = 'none';
    clearMessages();
}

// Показать форму регистрации
function showRegisterForm() {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('registerForm').style.display = 'block';
    clearMessages();
}

// Очистить сообщения об ошибках и успехе
function clearMessages() {
    document.querySelectorAll('.error-message, .success-message').forEach(el => {
        el.style.display = 'none';
        el.textContent = '';
    });
}

// Регистрация пользователя
async function register() {
    const displayName = document.getElementById('registerDisplayName').value.trim();
    const username = document.getElementById('registerUsername').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const phone = document.getElementById('registerPhone').value.trim();
    const password = document.getElementById('registerPassword').value;
    const passwordConfirm = document.getElementById('registerPasswordConfirm').value;
    
    // Валидация
    if (!displayName || displayName.length < 2) {
        showError('registerError', 'Имя должно содержать минимум 2 символа');
        return;
    }
    
    if (!username || username.length < 5) {
        showError('registerError', 'Юзернейм должен содержать минимум 5 символов');
        return;
    }
    
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        showError('registerError', 'Юзернейм может содержать только буквы, цифры и подчеркивания');
        return;
    }
    
    if (!email && !phone) {
        showError('registerError', 'Необходимо указать email или номер телефона');
        return;
    }
    
    if (password.length < 6) {
        showError('registerError', 'Пароль должен содержать минимум 6 символов');
        return;
    }
    
    if (password !== passwordConfirm) {
        showError('registerError', 'Пароли не совпадают');
        return;
    }
    
    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                displayName,
                username,
                email: email || null,
                phone: phone || null,
                password
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showSuccess('registerSuccess', 'Регистрация успешна! Теперь вы можете войти.');
            setTimeout(() => {
                showLoginForm();
            }, 2000);
        } else {
            showError('registerError', result.error);
        }
    } catch (error) {
        console.error('Ошибка регистрации:', error);
        showError('registerError', 'Ошибка соединения с сервером');
    }
}

// Вход пользователя
async function login() {
    const identifier = document.getElementById('loginIdentifier').value.trim();
    const password = document.getElementById('loginPassword').value;
    
    if (!identifier || !password) {
        showError('loginError', 'Заполните все поля');
        return;
    }
    
    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify((() => {
                const isEmail = /@/.test(identifier);
                const isPhone = /^\+?[0-9\s()\-]{5,}$/.test(identifier);
                return {
                    email: isEmail ? identifier : null,
                    phone: (!isEmail && isPhone) ? identifier.replace(/[\s()\-]/g, '') : null,
                    username: (!isEmail && !isPhone) ? identifier : null,
                    password
                };
            })())
        });
        
        const result = await response.json();
        
        if (result.success) {
            currentUser = result.user;
            localStorage.setItem('luneUser', JSON.stringify(currentUser));
            showMessenger();
            initializeSocket();
            loadConversations();
        } else {
            showError('loginError', result.error);
        }
    } catch (error) {
        console.error('Ошибка входа:', error);
        showError('loginError', 'Ошибка соединения с сервером');
    }
}

// Показать ошибку
function showError(elementId, message) {
    const element = document.getElementById(elementId);
    element.textContent = message;
    element.style.display = 'block';
}

// Показать успех
function showSuccess(elementId, message) {
    const element = document.getElementById(elementId);
    element.textContent = message;
    element.style.display = 'block';
}

// Показать мессенджер
function showMessenger() {
    document.getElementById('authContainer').style.display = 'none';
    document.getElementById('messengerContainer').style.display = 'block';
    
    // Обновляем информацию о пользователе
    document.getElementById('currentUserName').textContent = currentUser.displayName;
    document.getElementById('currentUserAvatar').textContent = currentUser.displayName.charAt(0).toUpperCase();
}

// Выход из системы
function logout() {
    if (socket) {
        socket.disconnect();
    }
    
    currentUser = null;
    currentConversation = null;
    conversations = [];
    contacts = [];
    searchResults = [];
    
    localStorage.removeItem('luneUser');
    
    document.getElementById('messengerContainer').style.display = 'none';
    document.getElementById('authContainer').style.display = 'flex';
    showLoginForm();
}

// Инициализация Socket.IO
function initializeSocket() {
    // Гарантируем загрузку клиента socket.io с нужного сервера
    // и подключаемся к указанному адресу
    const connect = async () => {
        try {
            await ensureSocketIoLoaded();
            socket = io(apiBaseUrl, { transports: ['websocket'], withCredentials: true });
        } catch (e) {
            console.error('Socket.io init error:', e);
            return;
        }
    };
    // Немедленно запускаем подключение
    // (без await, чтобы не блокировать UI)
    connect();
    
    socket.on('connect', () => {
        console.log('Подключен к серверу');
    });
    
    socket.on('private-message-received', (messageData) => {
        // Обрабатываем входящее сообщение
        if (currentConversation && 
            (messageData.fromUserId === currentConversation.otherUserId || 
             messageData.toUserId === currentConversation.otherUserId)) {
            // Перезагружаем сообщения в текущей переписке
            loadConversationMessages();
        }
        // Обновляем список переписок
        loadConversations();
    });
    
    socket.on('typing-start', (data) => {
        if (currentConversation && data.fromUserId === currentConversation.otherUserId) {
            showTypingIndicator(data.fromDisplayName);
        }
    });
    
    socket.on('typing-stop', (data) => {
        if (currentConversation && data.fromUserId === currentConversation.otherUserId) {
            hideTypingIndicator();
        }
    });
    
    socket.on('disconnect', () => {
        console.log('Отключен от сервера');
    });
}

// Переключение вкладок
function switchTab(tabName) {
    currentTab = tabName;
    
    // Обновляем активную вкладку
    document.querySelectorAll('.sidebar-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    event.target.classList.add('active');
    
    // Загружаем содержимое вкладки
    loadCurrentTabContent();
}

// Загрузка содержимого текущей вкладки
async function loadCurrentTabContent() {
    switch (currentTab) {
        case 'conversations':
            await loadConversations();
            break;
        case 'contacts':
            await loadContacts();
            break;
        case 'search':
            // Поиск уже обрабатывается в setupSearch
            break;
    }
}

// Загрузка переписок
async function loadConversations() {
    try {
        const response = await fetch(`${apiBaseUrl}/api/messages/conversations/${currentUser.id}`);
        const result = await response.json();
        
        if (result.success) {
            conversations = result.conversations;
            renderConversations();
        }
    } catch (error) {
        console.error('Ошибка загрузки переписок:', error);
    }
}

// Загрузка контактов
async function loadContacts() {
    try {
        const response = await fetch(`${apiBaseUrl}/api/contacts/${currentUser.id}`);
        const result = await response.json();
        
        if (result.success) {
            contacts = result.contacts;
            renderContacts();
        }
    } catch (error) {
        console.error('Ошибка загрузки контактов:', error);
    }
}

// Поиск пользователей
async function searchUsers(query) {
    try {
        const response = await fetch(`${apiBaseUrl}/api/users/search?q=${encodeURIComponent(query)}&currentUserId=${currentUser.id}`);
        const result = await response.json();
        
        if (result.success) {
            searchResults = result.users;
            renderSearchResults();
        }
    } catch (error) {
        console.error('Ошибка поиска пользователей:', error);
    }
}

// Отображение переписок
async function renderConversations() {
    const sidebarContent = document.getElementById('sidebarContent');
    
    if (conversations.length === 0) {
        sidebarContent.innerHTML = '<div class="loading">Нет переписок</div>';
        return;
    }
    
    // Создаем HTML для каждой переписки
    const conversationHTMLs = await Promise.all(conversations.map(async (conv) => {
        const userInfo = await getUserInfoById(conv.otherUserId);
        
        return `
            <div class="conversation-item" onclick="selectConversation('${conv.conversationId}', '${conv.otherUserId}')">
                <div class="conversation-avatar">${getInitials(userInfo.displayName)}</div>
                <div class="conversation-info">
                    <div class="conversation-name">${userInfo.displayName}</div>
                    <div class="conversation-username">@${userInfo.username}</div>
                    <div class="conversation-last-message">
                        ${conv.lastMessage ? conv.lastMessage.message : 'Нет сообщений'}
                    </div>
                </div>
                ${conv.unreadCount > 0 ? `<div class="unread-badge">${conv.unreadCount}</div>` : ''}
            </div>
        `;
    }));
    
    sidebarContent.innerHTML = conversationHTMLs.join('');
}

// Отображение контактов
function renderContacts() {
    const sidebarContent = document.getElementById('sidebarContent');
    
    if (contacts.length === 0) {
        sidebarContent.innerHTML = '<div class="loading">Нет контактов</div>';
        return;
    }
    
    sidebarContent.innerHTML = contacts.map(contact => `
        <div class="contact-item" onclick="selectContact('${contact.id}')">
            <div class="contact-avatar">${getInitials(contact.displayName)}</div>
            <div class="contact-info">
                <div class="contact-name">${contact.displayName}</div>
                <div class="contact-username">@${contact.username}</div>
            </div>
        </div>
    `).join('');
}

// Отображение результатов поиска
function renderSearchResults() {
    const sidebarContent = document.getElementById('sidebarContent');
    
    if (searchResults.length === 0) {
        sidebarContent.innerHTML = '<div class="loading">Пользователи не найдены</div>';
        return;
    }
    
    sidebarContent.innerHTML = searchResults.map(user => `
        <div class="contact-item" onclick="selectContact('${user.id}')">
            <div class="contact-avatar">${getInitials(user.displayName)}</div>
            <div class="contact-info">
                <div class="contact-name">${user.displayName}</div>
                <div class="contact-username">@${user.username}</div>
            </div>
            <button onclick="addContact('${user.id}')" style="background: #667eea; color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer;">+</button>
        </div>
    `).join('');
}

// Добавление контакта
async function addContact(contactId) {
    try {
        const response = await fetch(`${apiBaseUrl}/api/contacts/add`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                userId: currentUser.id,
                contactId
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            // Обновляем контакты
            await loadContacts();
            // Показываем уведомление
            alert('Контакт добавлен!');
        } else {
            alert('Ошибка добавления контакта: ' + result.error);
        }
    } catch (error) {
        console.error('Ошибка добавления контакта:', error);
        alert('Ошибка соединения с сервером');
    }
}

// Выбор переписки
async function selectConversation(conversationId, otherUserId) {
    currentConversation = {
        conversationId,
        otherUserId
    };
    
    // Обновляем активную переписку в списке
    document.querySelectorAll('.conversation-item').forEach(item => {
        item.classList.remove('active');
    });
    event.currentTarget.classList.add('active');
    
    // Загружаем сообщения
    await loadConversationMessages();
    
    // Показываем интерфейс чата
    showChatInterface();
}

// Выбор контакта
async function selectContact(contactId) {
    // Создаем или находим переписку с этим контактом
    const conversationId = getConversationId(currentUser.id, contactId);
    
    currentConversation = {
        conversationId,
        otherUserId: contactId
    };
    
    // Загружаем сообщения
    await loadConversationMessages();
    
    // Показываем интерфейс чата
    showChatInterface();
}

// Получение ID переписки
function getConversationId(userId1, userId2) {
    const sortedIds = [userId1, userId2].sort();
    return `${sortedIds[0]}_${sortedIds[1]}`;
}

// Загрузка сообщений переписки
async function loadConversationMessages() {
    try {
        const response = await fetch(`${apiBaseUrl}/api/messages/conversation/${currentUser.id}/${currentConversation.otherUserId}`);
        const result = await response.json();
        
        if (result.success) {
            renderMessages(result.messages);
            
            // Отмечаем сообщения как прочитанные
            await markMessagesAsRead();
        }
    } catch (error) {
        console.error('Ошибка загрузки сообщений:', error);
    }
}

// Отображение сообщений
async function renderMessages(messages) {
    const chatMessages = document.getElementById('chatMessages');
    
    if (messages.length === 0) {
        chatMessages.innerHTML = '<div class="loading">Начните переписку!</div>';
        return;
    }
    
    // Создаем HTML для каждого сообщения
    const messageHTMLs = await Promise.all(messages.map(async (message) => {
        let userName, userUsername;
        
        if (message.fromUserId === currentUser.id) {
            userName = currentUser.displayName;
            userUsername = currentUser.username;
        } else {
            const userInfo = await getUserInfoById(message.fromUserId);
            userName = userInfo.displayName;
            userUsername = userInfo.username;
        }
            
        return `
            <div class="message ${message.fromUserId === currentUser.id ? 'own' : ''}">
                <div class="message-avatar">
                    ${getInitials(userName)}
                </div>
                <div class="message-content">
                    <div class="message-bubble">
                        <div class="message-header">
                            <span class="message-sender">${userName}</span>
                            <span class="message-username">@${userUsername}</span>
                        </div>
                        <div class="message-text">${message.message}</div>
                        <div class="message-time">${formatTime(message.timestamp)}</div>
                        ${message.fromUserId === currentUser.id ? 
                            `<div class="message-status">${message.isRead ? '✓✓' : '✓'}</div>` : ''}
                    </div>
                </div>
            </div>
        `;
    }));
    
    chatMessages.innerHTML = messageHTMLs.join('');
    
    // Прокручиваем к последнему сообщению
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Показать интерфейс чата
async function showChatInterface() {
    // Показываем заголовок чата
    const chatHeader = document.getElementById('chatHeader');
    const chatContactName = document.getElementById('chatContactName');
    const chatContactAvatar = document.getElementById('chatContactAvatar');
    
    const userInfo = await getUserInfoById(currentConversation.otherUserId);
    chatContactName.textContent = userInfo.displayName;
    chatContactAvatar.textContent = getInitials(userInfo.displayName);
    
    // Добавляем юзернейм в заголовок чата
    const chatContactStatus = document.getElementById('chatContactStatus');
    chatContactStatus.textContent = `@${userInfo.username}`;
    
    chatHeader.style.display = 'flex';
    
    // Показываем область ввода
    document.getElementById('chatInputArea').style.display = 'block';
    
    // Очищаем поле ввода
    document.getElementById('messageInput').value = '';
    document.getElementById('sendBtn').disabled = true;
}

// Отправка сообщения
async function sendMessage() {
    const messageInput = document.getElementById('messageInput');
    const message = messageInput.value.trim();
    
    if (!message || !currentConversation) return;
    
    try {
        const response = await fetch(`${apiBaseUrl}/api/messages/send`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                fromUserId: currentUser.id,
                toUserId: currentConversation.otherUserId,
                message,
                messageType: 'text'
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            // Очищаем поле ввода
            messageInput.value = '';
            document.getElementById('sendBtn').disabled = true;
            
            // Перезагружаем сообщения
            await loadConversationMessages();
            
            // Обновляем список переписок
            await loadConversations();
        } else {
            alert('Ошибка отправки сообщения: ' + result.error);
        }
    } catch (error) {
        console.error('Ошибка отправки сообщения:', error);
        alert('Ошибка соединения с сервером');
    }
}

// Отметка сообщений как прочитанные
async function markMessagesAsRead() {
    try {
        await fetch(`${apiBaseUrl}/api/messages/read`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                conversationId: currentConversation.conversationId,
                userId: currentUser.id
            })
        });
    } catch (error) {
        console.error('Ошибка отметки сообщений как прочитанные:', error);
    }
}

// Обработка нажатия клавиш
function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
}

// Автоматическое изменение размера поля ввода
function autoResize(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 100) + 'px';
    
    // Включаем/выключаем кнопку отправки
    const sendBtn = document.getElementById('sendBtn');
    sendBtn.disabled = !textarea.value.trim();
}

// Показать индикатор печатания
function showTypingIndicator(userName) {
    const typingIndicator = document.getElementById('typingIndicator');
    const typingText = document.getElementById('typingText');
    
    typingText.textContent = `${userName} печатает...`;
    typingIndicator.style.display = 'block';
}

// Скрыть индикатор печатания
function hideTypingIndicator() {
    document.getElementById('typingIndicator').style.display = 'none';
}

// Вспомогательные функции
function getInitials(name) {
    if (!name) return '?';
    return name.split(' ').map(word => word.charAt(0)).join('').toUpperCase().substring(0, 2);
}

async function getUserInfoById(userId) {
    // Ищем в переписках
    const conversation = conversations.find(conv => conv.otherUserId === userId);
    if (conversation) {
        // Здесь нужно получить имя пользователя из переписки
        return {
            displayName: `Пользователь ${userId.substring(0, 8)}`,
            username: `user_${userId.substring(0, 8)}`
        };
    }
    
    // Ищем в контактах
    const contact = contacts.find(cont => cont.id === userId);
    if (contact) {
        return {
            displayName: contact.displayName,
            username: contact.username
        };
    }
    
    // Ищем в результатах поиска
    const searchUser = searchResults.find(user => user.id === userId);
    if (searchUser) {
        return {
            displayName: searchUser.displayName,
            username: searchUser.username
        };
    }
    
    // Если не нашли, пытаемся получить информацию о пользователе с сервера
    try {
        const response = await fetch(`${apiBaseUrl}/api/users/${userId}`);
        if (response.ok) {
            const userData = await response.json();
            return {
                displayName: userData.user.displayName || `Пользователь ${userId.substring(0, 8)}`,
                username: userData.user.username || `user_${userId.substring(0, 8)}`
            };
        }
    } catch (error) {
        console.error('Ошибка получения информации о пользователе:', error);
    }
    
    return {
        displayName: `Пользователь ${userId.substring(0, 8)}`,
        username: `user_${userId.substring(0, 8)}`
    };
}

// Обратная совместимость
async function getUserNameById(userId) {
    const userInfo = await getUserInfoById(userId);
    return userInfo.displayName;
}

function formatTime(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60000) { // меньше минуты
        return 'сейчас';
    } else if (diff < 3600000) { // меньше часа
        const minutes = Math.floor(diff / 60000);
        return `${minutes} мин назад`;
    } else if (diff < 86400000) { // меньше дня
        return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    } else {
        return date.toLocaleDateString('ru-RU');
    }
}
