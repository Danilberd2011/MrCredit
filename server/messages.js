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
    console.error('Не удалось создать каталог данных сообщений:', DATA_DIR, e);
}

// Путь к файлу с сообщениями
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');

// Инициализация файла сообщений
function initMessagesFile() {
    if (!fs.existsSync(MESSAGES_FILE)) {
        fs.writeFileSync(MESSAGES_FILE, JSON.stringify([], null, 2));
    }
}

// Загрузка сообщений
function loadMessages() {
    try {
        const data = fs.readFileSync(MESSAGES_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Ошибка загрузки сообщений:', error);
        return [];
    }
}

// Сохранение сообщений
function saveMessages(messages) {
    try {
        fs.writeFileSync(MESSAGES_FILE, JSON.stringify(messages, null, 2));
        return true;
    } catch (error) {
        console.error('Ошибка сохранения сообщений:', error);
        return false;
    }
}

// Создание или получение ID переписки между двумя пользователями
function getConversationId(userId1, userId2) {
    const sortedIds = [userId1, userId2].sort();
    return `${sortedIds[0]}_${sortedIds[1]}`;
}

// Отправка сообщения
function sendMessage(fromUserId, toUserId, message, messageType = 'text') {
    const messages = loadMessages();
    const conversationId = getConversationId(fromUserId, toUserId);
    
    const newMessage = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        conversationId,
        fromUserId,
        toUserId,
        message,
        messageType,
        timestamp: new Date().toISOString(),
        isRead: false,
        isEdited: false,
        isDeleted: false
    };
    
    messages.push(newMessage);
    
    if (saveMessages(messages)) {
        return { success: true, message: newMessage };
    } else {
        return { success: false, error: 'Ошибка сохранения сообщения' };
    }
}

// Получение переписки между двумя пользователями
function getConversation(userId1, userId2, limit = 50, offset = 0) {
    const messages = loadMessages();
    const conversationId = getConversationId(userId1, userId2);
    
    const conversationMessages = messages
        .filter(msg => 
            msg.conversationId === conversationId && 
            !msg.isDeleted
        )
        .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
        .slice(offset, offset + limit);
    
    return conversationMessages;
}

// Получение списка переписок пользователя
function getUserConversations(userId) {
    const messages = loadMessages();
    const conversations = new Map();
    
    messages
        .filter(msg => 
            (msg.fromUserId === userId || msg.toUserId === userId) && 
            !msg.isDeleted
        )
        .forEach(msg => {
            const conversationId = msg.conversationId;
            const otherUserId = msg.fromUserId === userId ? msg.toUserId : msg.fromUserId;
            
            if (!conversations.has(conversationId)) {
                conversations.set(conversationId, {
                    conversationId,
                    otherUserId,
                    lastMessage: null,
                    unreadCount: 0,
                    lastActivity: null
                });
            }
            
            const conversation = conversations.get(conversationId);
            
            // Обновляем последнее сообщение
            if (!conversation.lastMessage || new Date(msg.timestamp) > new Date(conversation.lastMessage.timestamp)) {
                conversation.lastMessage = {
                    message: msg.message,
                    messageType: msg.messageType,
                    timestamp: msg.timestamp,
                    fromUserId: msg.fromUserId
                };
            }
            
            // Подсчитываем непрочитанные сообщения
            if (msg.toUserId === userId && !msg.isRead) {
                conversation.unreadCount++;
            }
            
            // Обновляем время последней активности
            if (!conversation.lastActivity || new Date(msg.timestamp) > new Date(conversation.lastActivity)) {
                conversation.lastActivity = msg.timestamp;
            }
        });
    
    // Сортируем по времени последней активности
    return Array.from(conversations.values())
        .sort((a, b) => new Date(b.lastActivity) - new Date(a.lastActivity));
}

// Отметка сообщений как прочитанные
function markMessagesAsRead(conversationId, userId) {
    const messages = loadMessages();
    let updated = false;
    
    messages.forEach(msg => {
        if (msg.conversationId === conversationId && 
            msg.toUserId === userId && 
            !msg.isRead) {
            msg.isRead = true;
            updated = true;
        }
    });
    
    if (updated) {
        return saveMessages(messages);
    }
    
    return true;
}

// Редактирование сообщения
function editMessage(messageId, fromUserId, newMessage) {
    const messages = loadMessages();
    const message = messages.find(msg => msg.id === messageId && msg.fromUserId === fromUserId);
    
    if (!message) {
        return { success: false, error: 'Сообщение не найдено или у вас нет прав на его редактирование' };
    }
    
    if (message.messageType !== 'text') {
        return { success: false, error: 'Можно редактировать только текстовые сообщения' };
    }
    
    message.message = newMessage;
    message.isEdited = true;
    message.editedAt = new Date().toISOString();
    
    if (saveMessages(messages)) {
        return { success: true, message };
    } else {
        return { success: false, error: 'Ошибка сохранения' };
    }
}

// Удаление сообщения
function deleteMessage(messageId, fromUserId) {
    const messages = loadMessages();
    const message = messages.find(msg => msg.id === messageId && msg.fromUserId === fromUserId);
    
    if (!message) {
        return { success: false, error: 'Сообщение не найдено или у вас нет прав на его удаление' };
    }
    
    message.isDeleted = true;
    message.deletedAt = new Date().toISOString();
    
    if (saveMessages(messages)) {
        return { success: true };
    } else {
        return { success: false, error: 'Ошибка сохранения' };
    }
}

// Поиск сообщений
function searchMessages(userId, query, limit = 20) {
    if (!query || query.trim().length < 2) {
        return [];
    }
    
    const messages = loadMessages();
    const searchTerm = query.toLowerCase().trim();
    
    return messages
        .filter(msg => 
            (msg.fromUserId === userId || msg.toUserId === userId) &&
            !msg.isDeleted &&
            msg.messageType === 'text' &&
            msg.message.toLowerCase().includes(searchTerm)
        )
        .map(msg => ({
            id: msg.id,
            conversationId: msg.conversationId,
            message: msg.message,
            timestamp: msg.timestamp,
            fromUserId: msg.fromUserId,
            toUserId: msg.toUserId,
            isRead: msg.isRead
        }))
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, limit);
}

// Получение статистики переписки
function getConversationStats(conversationId) {
    const messages = loadMessages();
    const conversationMessages = messages.filter(msg => 
        msg.conversationId === conversationId && !msg.isDeleted
    );
    
    const stats = {
        totalMessages: conversationMessages.length,
        textMessages: conversationMessages.filter(msg => msg.messageType === 'text').length,
        mediaMessages: conversationMessages.filter(msg => msg.messageType !== 'text').length,
        firstMessage: conversationMessages.length > 0 ? conversationMessages[0].timestamp : null,
        lastMessage: conversationMessages.length > 0 ? conversationMessages[conversationMessages.length - 1].timestamp : null
    };
    
    return stats;
}

// Инициализация при запуске
initMessagesFile();

module.exports = {
    sendMessage,
    getConversation,
    getUserConversations,
    markMessagesAsRead,
    editMessage,
    deleteMessage,
    searchMessages,
    getConversationStats
};
