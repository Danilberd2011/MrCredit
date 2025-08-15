const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const multer = require('multer');

// Импортируем модули для мессенджера
const auth = require('./server/auth');
const messages = require('./server/messages');

let mainWindow;
let serverProcess;
let server;
const appPackage = require('./package.json');

// Создание Express сервера
function createServer() {
  const app = express();
  app.use(cors({ origin: '*', credentials: true }));
  app.use(express.json());

  const uploadsDir = path.join(__dirname, 'server', 'uploads');
  app.use('/uploads', express.static(uploadsDir));

  // API для мессенджера
  // Регистрация пользователя
  app.post('/api/auth/register', (req, res) => {
    try {
      const result = auth.registerUser(req.body);
      res.json(result);
    } catch (error) {
      console.error('Ошибка регистрации:', error);
      res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
    }
  });

  // Вход пользователя
  app.post('/api/auth/login', (req, res) => {
    try {
      const result = auth.loginUser(req.body);
      res.json(result);
    } catch (error) {
      console.error('Ошибка входа:', error);
      res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
    }
  });

  // Поиск пользователей
  app.get('/api/users/search', (req, res) => {
    try {
      const { q, currentUserId } = req.query;
      const users = auth.searchUsers(q, currentUserId);
      res.json({ success: true, users });
    } catch (error) {
      console.error('Ошибка поиска пользователей:', error);
      res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
    }
  });

  // Получение пользователя по ID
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

  // Добавление контакта
  app.post('/api/contacts/add', (req, res) => {
    try {
      const { userId, contactId } = req.body;
      const result = auth.addContact(userId, contactId);
      res.json(result);
    } catch (error) {
      console.error('Ошибка добавления контакта:', error);
      res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
    }
  });

  // Получение контактов пользователя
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

  // Отправка сообщения
  app.post('/api/messages/send', (req, res) => {
    try {
      const { fromUserId, toUserId, message, messageType } = req.body;
      const result = messages.sendMessage(fromUserId, toUserId, message, messageType);
      res.json(result);
    } catch (error) {
      console.error('Ошибка отправки сообщения:', error);
      res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
    }
  });

  // Получение переписки
  app.get('/api/messages/conversation/:userId1/:userId2', (req, res) => {
    try {
      const { userId1, userId2 } = req.params;
      const conversation = messages.getConversation(userId1, userId2);
      res.json({ success: true, messages: conversation });
    } catch (error) {
      console.error('Ошибка получения переписки:', error);
      res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
    }
  });

  // Получение переписок пользователя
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

  // Отметка сообщений как прочитанные
  app.post('/api/messages/read', (req, res) => {
    try {
      const { conversationId, userId } = req.body;
      const result = messages.markMessagesAsRead(conversationId, userId);
      res.json(result);
    } catch (error) {
      console.error('Ошибка отметки сообщений:', error);
      res.status(500).json({ success: false, error: 'Внутренняя ошибка сервера' });
    }
  });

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

  server = http.createServer(app);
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
      
      socket.join(roomId);
      socket.roomId = roomId;
      socket.userId = userId;
      socket.displayName = displayName;
      socket.avatarUrl = avatarUrl;
      
      if (!rooms.has(roomId)) {
        rooms.set(roomId, new Map());
      }
      rooms.get(roomId).set(userId, {
        socketId: socket.id,
        displayName,
        avatarUrl
      });
      
      socket.to(roomId).emit('user-joined', { 
        userId, 
        displayName, 
        avatarUrl, 
        socketId: socket.id 
      });
      
      const usersInRoom = Array.from(rooms.get(roomId).values());
      socket.emit('room-users', usersInRoom);
      
      console.log(`Пользователь ${displayName} успешно присоединился к комнате ${roomId}`);
    });

    socket.on('chat-message', ({ message, roomId }) => {
      if (socket.roomId === roomId) {
        const messageData = {
          userId: socket.userId,
          displayName: socket.displayName,
          avatarUrl: socket.avatarUrl,
          message: message,
          timestamp: new Date().toISOString()
        };
        
        io.to(roomId).emit('chat-message', messageData);
        console.log(`Сообщение от ${socket.displayName} в комнате ${roomId}: ${message}`);
      }
    });

    socket.on('signal', ({ targetSocketId, data }) => {
      console.log(`Сигнал от ${socket.id} к ${targetSocketId}`);
      io.to(targetSocketId).emit('signal', { 
        from: socket.id, 
        data: data 
      });
    });

    socket.on('disconnect', () => {
      console.log('Пользователь отключился:', socket.id);
      
      if (socket.roomId && socket.userId) {
        const room = rooms.get(socket.roomId);
        if (room) {
          room.delete(socket.userId);
          
          if (room.size === 0) {
            rooms.delete(socket.roomId);
          } else {
            socket.to(socket.roomId).emit('user-left', { 
              socketId: socket.id, 
              userId: socket.userId,
              displayName: socket.displayName
            });
          }
        }
      }
    });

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
        
        socket.roomId = null;
        socket.userId = null;
        socket.displayName = null;
        socket.avatarUrl = null;
      }
    });

    // Обработка событий мессенджера
    socket.on('private-message', (messageData) => {
      try {
        const result = messages.sendMessage(
          messageData.fromUserId,
          messageData.toUserId,
          messageData.message,
          messageData.messageType || 'text'
        );

        if (result.success) {
          // Отправляем сообщение получателю
          socket.to(messageData.toUserId).emit('private-message-received', {
            fromUserId: messageData.fromUserId,
            toUserId: messageData.toUserId,
            message: messageData.message,
            timestamp: result.message.timestamp,
            messageId: result.message.id
          });
        }
      } catch (error) {
        console.error('Ошибка отправки приватного сообщения:', error);
      }
    });

    socket.on('typing-start', (data) => {
      socket.to(data.toUserId).emit('typing-start', {
        fromUserId: data.fromUserId,
        fromDisplayName: data.fromDisplayName
      });
    });

    socket.on('typing-stop', (data) => {
      socket.to(data.toUserId).emit('typing-stop', {
        fromUserId: data.fromUserId
      });
    });
  });

  const PORT = process.env.PORT || 3001;
  server.listen(PORT, () => {
    console.log(`Сервер запущен на порту ${PORT}`);
    console.log(`Загрузки доступны по адресу: http://localhost:${PORT}/uploads`);
  });
}

// Создание главного окна
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, 'assets', 'icon.png'),
    title: 'Lune',
    show: false
  });

  // Загружаем HTML файл
  mainWindow.loadFile('index.html');

  // Показываем окно когда оно готово
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Обработка внешних ссылок
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Создаем меню
  createMenu();

  // Обработка закрытия окна
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Создание меню приложения
function createMenu() {
  const template = [
    {
      label: 'Файл',
      submenu: [
        {
          label: 'Новая комната',
          accelerator: 'CmdOrCtrl+N',
          click: () => {
            mainWindow.webContents.send('new-room');
          }
        },
        {
          label: 'Присоединиться к комнате',
          accelerator: 'CmdOrCtrl+J',
          click: () => {
            mainWindow.webContents.send('join-room');
          }
        },
        { type: 'separator' },
        {
          label: 'Выход',
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Вид',
      submenu: [
        { role: 'reload', label: 'Перезагрузить' },
        { role: 'forceReload', label: 'Принудительная перезагрузка' },
        { role: 'toggleDevTools', label: 'Инструменты разработчика' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Сбросить масштаб' },
        { role: 'zoomIn', label: 'Увеличить' },
        { role: 'zoomOut', label: 'Уменьшить' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Полноэкранный режим' }
      ]
    },
    {
      label: 'Окно',
      submenu: [
        { role: 'minimize', label: 'Свернуть' },
        { role: 'close', label: 'Закрыть' }
      ]
    },
    {
      label: 'Помощь',
      submenu: [
        {
          label: 'О приложении',
          click: () => {
            mainWindow.webContents.send('show-about');
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// Обработчики IPC
ipcMain.handle('get-app-version', () => {
  return app.getVersion();
});

ipcMain.handle('get-app-name', () => {
  const productName = (appPackage.build && appPackage.build.productName) || appPackage.productName;
  return productName || 'Lune';
});

// События приложения
app.whenReady().then(() => {
  createServer();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (server) {
    server.close();
  }
});

// Обработка ошибок
process.on('uncaughtException', (error) => {
  console.error('Необработанная ошибка:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Необработанное отклонение промиса:', reason);
});
