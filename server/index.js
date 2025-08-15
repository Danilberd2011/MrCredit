// Обработка ошибок для Render
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const auth = require('./auth');
const messages = require('./messages');

const app = express();
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json());

// Статические файлы
app.use(express.static(path.join(__dirname, '..')));

// Главная страница: сразу открываем мессенджер
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'messenger.html'));
});

// Поддержка старого пути
app.get('/index.html', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'messenger.html'));
});

// Маршрут для app.js
app.get('/app.js', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'app.js'));
});

// API для аутентификации
app.post('/api/auth/register', (req, res) => {
  try {
    const result = auth.registerUser(req.body);
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Ошибка регистрации:', error);
    res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const result = auth.loginUser(req.body);
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    console.error('Ошибка входа:', error);
    res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
  }
});

// API для поиска пользователей
app.get('/api/users/search', (req, res) => {
  try {
    const { q: query, currentUserId } = req.query;
    if (!query || !currentUserId) {
      return res.status(400).json({ error: 'Необходимы параметры q и currentUserId' });
    }
    
    const results = auth.searchUsers(query, currentUserId);
    res.json({ success: true, users: results });
  } catch (error) {
    console.error('Ошибка поиска пользователей:', error);
    res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
  }
});

// API для получения информации о пользователе по ID
app.get('/api/users/:userId', (req, res) => {
  try {
    const { userId } = req.params;
    const user = auth.getUserById(userId);
    
    if (!user) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }
    
    res.json({ success: true, user });
  } catch (error) {
    console.error('Ошибка получения пользователя:', error);
    res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
  }
});

// API для контактов
app.post('/api/contacts/add', (req, res) => {
  try {
    const { userId, contactId } = req.body;
    if (!userId || !contactId) {
      return res.status(400).json({ error: 'Необходимы userId и contactId' });
    }
    
    const result = auth.addContact(userId, contactId);
    res.json(result);
  } catch (error) {
    console.error('Ошибка добавления контакта:', error);
    res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
  }
});

app.get('/api/contacts/:userId', (req, res) => {
  try {
    const { userId } = req.params;
    const contacts = auth.getUserContacts(userId);
    res.json({ success: true, contacts });
  } catch (error) {
    console.error('Ошибка получения контактов:', error);
    res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
  }
});

// API для сообщений
app.post('/api/messages/send', (req, res) => {
  try {
    const { fromUserId, toUserId, message, messageType } = req.body;
    if (!fromUserId || !toUserId || !message) {
      return res.status(400).json({ error: 'Необходимы fromUserId, toUserId и message' });
    }
    
    const result = messages.sendMessage(fromUserId, toUserId, message, messageType);
    res.json(result);
  } catch (error) {
    console.error('Ошибка отправки сообщения:', error);
    res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
  }
});

app.get('/api/messages/conversation/:userId1/:userId2', (req, res) => {
  try {
    const { userId1, userId2 } = req.params;
    const { limit = 50, offset = 0 } = req.query;
    
    const conversation = messages.getConversation(userId1, userId2, parseInt(limit), parseInt(offset));
    res.json({ success: true, messages: conversation });
  } catch (error) {
    console.error('Ошибка получения переписки:', error);
    res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
  }
});

app.get('/api/messages/conversations/:userId', (req, res) => {
  try {
    const { userId } = req.params;
    const conversations = messages.getUserConversations(userId);
    res.json({ success: true, conversations });
  } catch (error) {
    console.error('Ошибка получения переписок:', error);
    res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
  }
});

app.post('/api/messages/read', (req, res) => {
  try {
    const { conversationId, userId } = req.body;
    if (!conversationId || !userId) {
      return res.status(400).json({ error: 'Необходимы conversationId и userId' });
    }
    
    const result = messages.markMessagesAsRead(conversationId, userId);
    res.json({ success: result });
  } catch (error) {
    console.error('Ошибка отметки сообщений как прочитанные:', error);
    res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
  }
});

app.put('/api/messages/:messageId', (req, res) => {
  try {
    const { messageId } = req.params;
    const { fromUserId, message } = req.body;
    if (!fromUserId || !message) {
      return res.status(400).json({ error: 'Необходимы fromUserId и message' });
    }
    
    const result = messages.editMessage(messageId, fromUserId, message);
    res.json(result);
  } catch (error) {
    console.error('Ошибка редактирования сообщения:', error);
    res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
  }
});

app.delete('/api/messages/:messageId', (req, res) => {
  try {
    const { messageId } = req.params;
    const { fromUserId } = req.body;
    if (!fromUserId) {
      return res.status(400).json({ error: 'Необходим fromUserId' });
    }
    
    const result = messages.deleteMessage(messageId, fromUserId);
    res.json(result);
  } catch (error) {
    console.error('Ошибка удаления сообщения:', error);
    res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
  }
});

app.get('/api/messages/search/:userId', (req, res) => {
  try {
    const { userId } = req.params;
    const { q: query, limit = 20 } = req.query;
    
    if (!query) {
      return res.status(400).json({ error: 'Необходим параметр q' });
    }
    
    const results = messages.searchMessages(userId, query, parseInt(limit));
    res.json({ success: true, messages: results });
  } catch (error) {
    console.error('Ошибка поиска сообщений:', error);
    res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
  }
});

const uploadsDir = path.join(__dirname, 'uploads');
app.use('/uploads', express.static(uploadsDir));

const storage = multer.diskStorage({
  destination: function (req, file, cb) { 
    cb(null, uploadsDir); 
  },
  filename: function (req, file, cb) { 
    cb(null, Date.now() + '-' + file.originalname); 
  }
});

const upload = multer({ storage });

app.post('/api/avatar', upload.single('avatar'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file' });
  res.json({ url: '/uploads/' + req.file.filename });
});

// Fallback: для любых прочих путей отдаём messenger.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'messenger.html'));
});

const server = http.createServer(app);
const io = new Server(server, { 
  cors: { 
    origin: '*', 
    methods: ['GET','POST'] 
  } 
});

// Хранилище комнат и пользователей
const rooms = new Map();

io.on('connection', socket => {
  console.log('Пользователь подключился:', socket.id);

  socket.on('join-room', ({ roomId, userId, displayName, avatarUrl }) => {
    console.log(`Пользователь ${displayName} присоединяется к комнате ${roomId}`);
    
    // Присоединяем сокет к комнате
    socket.join(roomId);
    
    // Сохраняем информацию о пользователе
    socket.roomId = roomId;
    socket.userId = userId;
    socket.displayName = displayName;
    socket.avatarUrl = avatarUrl;
    
    // Добавляем пользователя в комнату
    if (!rooms.has(roomId)) {
      rooms.set(roomId, new Map());
    }
    rooms.get(roomId).set(userId, {
      socketId: socket.id,
      displayName,
      avatarUrl
    });
    
    // Уведомляем всех в комнате о новом пользователе
    socket.to(roomId).emit('user-joined', { 
      userId, 
      displayName, 
      avatarUrl, 
      socketId: socket.id 
    });
    
    // Отправляем список пользователей в комнате новому участнику
    const usersInRoom = Array.from(rooms.get(roomId).values());
    socket.emit('room-users', usersInRoom);
    
    console.log(`Пользователь ${displayName} успешно присоединился к комнате ${roomId}`);
  });

  // Обработка сообщений чата в комнатах
  socket.on('chat-message', ({ message, roomId }) => {
    if (socket.roomId === roomId) {
      const messageData = {
        userId: socket.userId,
        displayName: socket.displayName,
        avatarUrl: socket.avatarUrl,
        message: message,
        timestamp: new Date().toISOString()
      };
      
      // Отправляем сообщение всем в комнате
      io.to(roomId).emit('chat-message', messageData);
      console.log(`Сообщение от ${socket.displayName} в комнате ${roomId}: ${message}`);
    }
  });

  // Обработка приватных сообщений
  socket.on('private-message', ({ toUserId, message, messageType = 'text' }) => {
    try {
      const result = messages.sendMessage(socket.userId, toUserId, message, messageType);
      
      if (result.success) {
        // Отправляем сообщение отправителю для подтверждения
        socket.emit('private-message-sent', result.message);
        
        // Находим сокет получателя и отправляем ему сообщение
        const recipientSocket = Array.from(io.sockets.sockets.values())
          .find(s => s.userId === toUserId);
        
        if (recipientSocket) {
          recipientSocket.emit('private-message-received', {
            ...result.message,
            fromUser: {
              id: socket.userId,
              displayName: socket.displayName,
              avatarUrl: socket.avatarUrl
            }
          });
        }
        
        console.log(`Приватное сообщение от ${socket.displayName} к ${toUserId}: ${message}`);
      } else {
        socket.emit('private-message-error', { error: result.error });
      }
    } catch (error) {
      console.error('Ошибка отправки приватного сообщения:', error);
      socket.emit('private-message-error', { error: 'Внутренняя ошибка сервера' });
    }
  });

  // Обработка статуса "печатает"
  socket.on('typing-start', ({ toUserId }) => {
    const recipientSocket = Array.from(io.sockets.sockets.values())
      .find(s => s.userId === toUserId);
    
    if (recipientSocket) {
      recipientSocket.emit('typing-start', {
        fromUserId: socket.userId,
        fromDisplayName: socket.displayName
      });
    }
  });

  socket.on('typing-stop', ({ toUserId }) => {
    const recipientSocket = Array.from(io.sockets.sockets.values())
      .find(s => s.userId === toUserId);
    
    if (recipientSocket) {
      recipientSocket.emit('typing-stop', {
        fromUserId: socket.userId
      });
    }
  });

  // Обработка WebRTC сигналов
  socket.on('signal', ({ targetSocketId, data }) => {
    console.log(`Сигнал от ${socket.id} к ${targetSocketId}`);
    io.to(targetSocketId).emit('signal', { 
      from: socket.id, 
      data: data 
    });
  });

  // Обработка отключения
  socket.on('disconnect', () => {
    console.log('Пользователь отключился:', socket.id);
    
    if (socket.roomId && socket.userId) {
      const room = rooms.get(socket.roomId);
      if (room) {
        room.delete(socket.userId);
        
        // Если комната пуста, удаляем её
        if (room.size === 0) {
          rooms.delete(socket.roomId);
        } else {
          // Уведомляем остальных о выходе пользователя
          socket.to(socket.roomId).emit('user-left', { 
            socketId: socket.id, 
            userId: socket.userId,
            displayName: socket.displayName
          });
        }
      }
    }
  });

  // Обработка выхода из комнаты
  socket.on('leave-room', ({ roomId, userId }) => {
    console.log(`Пользователь ${userId} покидает комнату ${roomId}`);
    
    if (socket.roomId === roomId) {
      socket.leave(roomId);
      
      const room = rooms.get(roomId);
      if (room) {
        room.delete(userId);
        
        if (room.size === 0) {
          rooms.delete(roomId);
        } else {
          socket.to(roomId).emit('user-left', { 
            socketId: socket.id, 
            userId: userId,
            displayName: socket.displayName
          });
        }
      }
      
      // Сбрасываем информацию о комнате
      socket.roomId = null;
      socket.userId = null;
      socket.displayName = null;
      socket.avatarUrl = null;
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  console.log(`Загрузки доступны по адресу: http://localhost:${PORT}/uploads`);
});
