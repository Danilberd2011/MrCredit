// Глобальные переменные
let socket;
let localStream = null;
let peers = new Map();
let currentRoomId = null;
let currentUserId = null;
let currentDisplayName = null;
let currentAvatarUrl = '';
let isVideoEnabled = true;
let isAudioEnabled = true;

// Элементы DOM
const setupPanel = document.getElementById('setupPanel');
const status = document.getElementById('status');
const chatContainer = document.getElementById('chatContainer');
const videoContainer = document.getElementById('videoContainer');
const videoControls = document.getElementById('videoControls');
const roomAction = document.getElementById('roomAction');
const roomIdGroup = document.getElementById('roomIdGroup');
const displayNameInput = document.getElementById('displayName');
const avatarInput = document.getElementById('avatarInput');
const avatarPreview = document.getElementById('avatarPreview');
const connectBtn = document.getElementById('connectBtn');
const testConnectionBtn = document.getElementById('testConnectionBtn');
const localVideo = document.getElementById('localVideo');
const videoSelect = document.getElementById('videoSelect');
const audioSelect = document.getElementById('audioSelect');

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', async function() {
    try {
        console.log('Начинаем инициализацию приложения...');
        
        // Инициализация Electron API
        initElectronAPI();
        
        // Инициализация устройств
        await initDevices();
        
        // Обработчики событий
        setupEventListeners();
        
        // Сброс интерфейса
        resetSetup();
        
        console.log('Приложение инициализировано успешно');
        
    } catch (error) {
        console.error('Ошибка инициализации приложения:', error);
        alert(`Ошибка инициализации: ${error.message}`);
    }
});

// Инициализация Electron API
function initElectronAPI() {
    if (window.electronAPI) {
        // Получаем информацию о приложении
        window.electronAPI.getAppName().then(name => {
            document.getElementById('appName').textContent = name;
            document.getElementById('modalAppName').textContent = name;
        });
        
        window.electronAPI.getAppVersion().then(version => {
            document.getElementById('appVersion').textContent = `Версия ${version}`;
            document.getElementById('modalAppVersion').textContent = version;
        });

        // Обработка событий меню
        window.electronAPI.onNewRoom(() => {
            resetSetup();
            roomAction.value = 'create';
            roomIdGroup.classList.remove('show');
            setupPanel.style.display = 'block';
            chatContainer.style.display = 'none';
            videoControls.style.display = 'none';
        });

        window.electronAPI.onJoinRoom(() => {
            resetSetup();
            roomAction.value = 'join';
            roomIdGroup.classList.add('show');
            setupPanel.style.display = 'block';
            chatContainer.style.display = 'none';
            videoControls.style.display = 'none';
        });

        window.electronAPI.onShowAbout(() => {
            showAboutModal();
        });
    }
}

// Показать модальное окно "О приложении"
function showAboutModal() {
    document.getElementById('aboutModal').style.display = 'block';
}

// Закрыть модальное окно "О приложении"
function closeAboutModal() {
    document.getElementById('aboutModal').style.display = 'none';
}

// Инициализация Socket.IO
function initSocket() {
    try {
        socket = io('http://localhost:3001', {
            timeout: 5000,
            reconnection: true,
            reconnectionAttempts: 3
        });
        
        socket.on('connect', () => {
            console.log('Подключен к серверу Socket.IO');
            updateStatus('Подключен к серверу', 'connected');
        });

        socket.on('connect_error', (error) => {
            console.error('Ошибка подключения к серверу:', error);
            updateStatus('Ошибка подключения к серверу', 'disconnected');
            throw new Error('Не удалось подключиться к серверу');
        });

        socket.on('disconnect', () => {
            console.log('Отключен от сервера');
            updateStatus('Отключен от сервера', 'disconnected');
            resetUI();
        });

        socket.on('user-joined', handleUserJoined);
        socket.on('user-left', handleUserLeft);
        socket.on('signal', handleSignal);
        socket.on('chat-message', handleChatMessage);
        socket.on('room-users', handleRoomUsers);
        
        console.log('Socket.IO инициализирован');
    } catch (error) {
        console.error('Ошибка инициализации Socket.IO:', error);
        throw error;
    }
}

// Инициализация устройств
async function initDevices() {
    try {
        // Получаем список устройств
        const devices = await navigator.mediaDevices.enumerateDevices();
        
        // Фильтруем камеры и микрофоны
        const videoDevices = devices.filter(device => device.kind === 'videoinput');
        const audioDevices = devices.filter(device => device.kind === 'audioinput');
        
        // Заполняем селекторы
        populateDeviceSelect(videoSelect, videoDevices, 'Камера не найдена');
        populateDeviceSelect(audioSelect, audioDevices, 'Микрофон не найден');
        
        // Запрашиваем доступ к медиа устройствам
        await requestMediaAccess();
        
        console.log('Устройства инициализированы успешно');
        
    } catch (error) {
        console.error('Ошибка инициализации устройств:', error);
        alert('Ошибка доступа к камере/микрофону. Проверьте разрешения браузера.');
        throw error;
    }
}

// Заполнение селекторов устройств
function populateDeviceSelect(select, devices, defaultText) {
    select.innerHTML = '';
    
    if (devices.length === 0) {
        const option = document.createElement('option');
        option.text = defaultText;
        option.disabled = true;
        select.appendChild(option);
        return;
    }
    
    devices.forEach(device => {
        const option = document.createElement('option');
        option.value = device.deviceId;
        option.text = device.label || `${device.kind} ${select.children.length + 1}`;
        select.appendChild(option);
    });
}

// Запрос доступа к медиа устройствам
async function requestMediaAccess() {
    try {
        console.log('Запрашиваем доступ к медиа устройствам...');
        
        const stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true
        });
        
        console.log('Доступ к медиа устройствам получен');
        
        // Показываем локальное видео
        localVideo.srcObject = stream;
        localStream = stream;
        
        // Слушаем изменения устройств
        navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
        
        console.log('Локальный поток установлен');
        
    } catch (error) {
        console.error('Ошибка доступа к медиа устройствам:', error);
        alert('Не удалось получить доступ к камере/микрофону. Проверьте разрешения.');
        throw error;
    }
}

// Обработка изменения устройств
async function handleDeviceChange() {
    console.log('Устройства изменились, обновляем списки...');
    await initDevices();
}

// Смена устройства
async function switchDevice() {
    if (localStream) {
        // Останавливаем старый поток
        localStream.getTracks().forEach(track => track.stop());
    }
    
    try {
        const constraints = {
            video: {
                deviceId: videoSelect.value ? { exact: videoSelect.value } : undefined
            },
            audio: {
                deviceId: audioSelect.value ? { exact: audioSelect.value } : undefined
            }
        };
        
        const newStream = await navigator.mediaDevices.getUserMedia(constraints);
        localVideo.srcObject = newStream;
        localStream = newStream;
        
        // Если мы уже в комнате, обновляем поток для всех пиров
        if (currentRoomId && peers.size > 0) {
            peers.forEach(peer => {
                if (peer.peer) {
                    const videoTrack = newStream.getVideoTracks()[0];
                    const audioTrack = newStream.getAudioTracks()[0];
                    
                    if (videoTrack) {
                        const videoSender = peer.peer.getSenders().find(sender => sender.track?.kind === 'video');
                        if (videoSender) videoSender.replaceTrack(videoTrack);
                    }
                    
                    if (audioTrack) {
                        const audioSender = peer.peer.getSenders().find(sender => sender.track?.kind === 'audio');
                        if (audioSender) audioSender.replaceTrack(audioTrack);
                    }
                }
            });
        }
        
    } catch (error) {
        console.error('Ошибка смены устройства:', error);
        alert('Ошибка при смене устройства. Попробуйте другое устройство.');
    }
}

// Настройка подключения к комнате
async function setupConnection() {
    try {
        const displayName = displayNameInput.value.trim();
        const avatarFile = avatarInput.files[0];
        const action = roomAction.value;
        
        if (!displayName) {
            alert('Пожалуйста, введите ваше имя');
            return;
        }
        
        if (action === 'join') {
            const roomId = document.getElementById('roomId').value.trim();
            if (!roomId) {
                alert('Пожалуйста, введите ID комнаты');
                return;
            }
        }
        
        // Проверяем, что у нас есть локальный поток
        if (!localStream) {
            alert('Ошибка: не удалось получить доступ к камере/микрофону. Проверьте разрешения браузера.');
            return;
        }
        
        // Инициализация Socket.IO
        initSocket();
        
        // Ждем подключения к серверу
        await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('Таймаут подключения к серверу'));
            }, 5000);
            
            socket.on('connect', () => {
                clearTimeout(timeout);
                resolve();
            });
            
            socket.on('connect_error', (error) => {
                clearTimeout(timeout);
                reject(error);
            });
        });
        
        // Создание или присоединение к комнате
        const roomId = action === 'create' ? generateRoomId() : document.getElementById('roomId').value.trim();
        const userId = 'user_' + Math.random().toString(36).substring(2, 11);
        
        // Сохраняем текущие данные
        currentRoomId = roomId;
        currentUserId = userId;
        currentDisplayName = displayName;
        
        // Загружаем аватар, если выбран
        if (avatarFile) {
            try {
                const formData = new FormData();
                formData.append('avatar', avatarFile);
                
                const response = await fetch('http://localhost:3001/api/avatar', {
                    method: 'POST',
                    body: formData
                });
                
                if (response.ok) {
                    const result = await response.json();
                    currentAvatarUrl = `http://localhost:3001${result.url}`;
                }
            } catch (error) {
                console.error('Ошибка загрузки аватара:', error);
                // Продолжаем без аватара
            }
        }
        
        // Присоединяемся к комнате
        socket.emit('join-room', {
            roomId: roomId,
            userId: userId,
            displayName: displayName,
            avatarUrl: currentAvatarUrl
        });
        
        // Скрываем панель настройки и показываем чат/видео
        setupPanel.style.display = 'none';
        chatContainer.style.display = 'block';
        videoControls.style.display = 'block';
        
        // Показываем информацию о комнате
        document.getElementById('roomIdDisplay').textContent = roomId;
        document.getElementById('userInfo').textContent = `Пользователь: ${displayName}`;
        
        // Обновляем статус
        updateStatus(`Подключен к комнате: ${roomId}`, 'connected');
        
        console.log('Успешно подключились к комнате:', roomId);
        
    } catch (error) {
        console.error('Ошибка подключения:', error);
        alert(`Ошибка подключения: ${error.message}`);
        
        // Возвращаемся к панели настройки
        setupPanel.style.display = 'block';
        chatContainer.style.display = 'none';
        videoControls.style.display = 'none';
    }
}

// Присоединение к комнате
function joinRoom(roomId) {
    socket.emit('join-room', {
        roomId: roomId,
        userId: currentUserId,
        displayName: currentDisplayName,
        avatarUrl: currentAvatarUrl
    });

    // Обновление UI
    document.getElementById('roomIdDisplay').textContent = roomId;
    document.getElementById('userInfo').textContent = `Пользователь: ${currentDisplayName}`;
    
    setupPanel.style.display = 'none';
    chatContainer.style.display = 'block';
    videoControls.style.display = 'block';
    
    updateStatus(`Подключен к комнате: ${roomId}`, 'connected');
    
    // Добавить сообщение о входе в комнату
    addMessage('Система', `Вы присоединились к комнате ${roomId}`, false);
}

// Обработка присоединения нового пользователя
function handleUserJoined(data) {
    const { userId, displayName, avatarUrl, socketId } = data;
    
    if (userId !== currentUserId) {
        addMessage('Система', `${displayName} присоединился к комнате`, false);
        
        // Создание WebRTC соединения
        createPeerConnection(socketId, displayName);
    }
}

// Обработка выхода пользователя
function handleUserLeft(data) {
    const { userId, socketId, displayName } = data;
    
    // Найти peer по socketId
    let targetPeer = null;
    for (const [peerId, peer] of Object.entries(peers)) {
        if (peer.socketId === socketId) {
            targetPeer = peer;
            break;
        }
    }
    
    if (targetPeer) {
        targetPeer.destroy();
        delete peers[peerId];
        removeVideoStream(socketId);
        addMessage('Система', `${displayName || 'Пользователь'} покинул комнату`, false);
    }
}

// Обработка WebRTC сигналов
function handleSignal(data) {
    const { from, data: signal } = data;
    
    // Найти peer по socketId
    let targetUserId = null;
    for (const [userId, peer] of Object.entries(peers)) {
        if (peer.socketId === from) {
            targetUserId = userId;
            break;
        }
    }
    
    if (targetUserId && peers[targetUserId]) {
        peers[targetUserId].signal(signal);
    } else {
        // Создать новый peer для входящего соединения
        const peer = new SimplePeer({
            initiator: false,
            trickle: false,
            stream: localStream
        });

        peer.on('signal', (signal) => {
            socket.emit('signal', {
                targetSocketId: from,
                data: signal
            });
        });

        peer.on('stream', (stream) => {
            // Получить информацию о пользователе
            addVideoStream('unknown', 'Неизвестный пользователь', stream);
        });

        peer.signal(signal);
        peers['unknown'] = peer;
    }
}

// Обработка сообщений чата
function handleChatMessage(messageData) {
    const { userId, displayName, message, avatarUrl } = messageData;
    const isOwn = userId === currentUserId;
    addMessage(displayName, message, isOwn, avatarUrl);
}

// Обработка списка пользователей в комнате
function handleRoomUsers(users) {
    console.log('Пользователи в комнате:', users);
    
    // Создаем WebRTC соединения с существующими пользователями
    users.forEach(user => {
        if (user.userId !== currentUserId && user.socketId !== socket.id) {
            createPeerConnection(user.socketId, user.displayName);
        }
    });
}

// Создание WebRTC соединения
function createPeerConnection(targetSocketId, displayName) {
    const peer = new SimplePeer({
        initiator: true,
        trickle: false,
        stream: localStream
    });

    peer.socketId = targetSocketId;
    peer.displayName = displayName;

    peer.on('signal', (signal) => {
        socket.emit('signal', {
            targetSocketId: targetSocketId,
            data: signal
        });
    });

    peer.on('stream', (stream) => {
        addVideoStream(targetSocketId, displayName, stream);
    });

    peer.on('error', (err) => {
        console.error('WebRTC ошибка:', err);
    });

    peers[targetSocketId] = peer;
}

// Добавление видео потока
function addVideoStream(userId, displayName, stream) {
    const videoContainer = document.getElementById('videoContainer');
    
    const videoItem = document.createElement('div');
    videoItem.className = 'video-item';
    videoItem.id = `video-${userId}`;
    
    const video = document.createElement('video');
    video.autoplay = true;
    video.playsinline = true;
    video.srcObject = stream;
    
    const label = document.createElement('div');
    label.className = 'video-label';
    label.textContent = displayName;
    
    videoItem.appendChild(video);
    videoItem.appendChild(label);
    videoContainer.appendChild(videoItem);
}

// Удаление видео потока
function removeVideoStream(userId) {
    const videoElement = document.getElementById(`video-${userId}`);
    if (videoElement) {
        videoElement.remove();
    }
}

// Отправка сообщения
function sendMessage() {
    const messageInput = document.getElementById('messageInput');
    const message = messageInput.value.trim();
    
    if (message) {
        // Отправляем сообщение через Socket.IO
        socket.emit('chat-message', { 
            roomId: currentRoomId, 
            message: message 
        });
        
        // Очищаем поле ввода
        messageInput.value = '';
    }
}

// Обработка нажатия Enter в поле сообщения
function handleKeyPress(event) {
    if (event.key === 'Enter') {
        sendMessage();
    }
}

// Добавление сообщения в чат
function addMessage(sender, text, isOwn = false, avatarUrl = '') {
    const chatMessages = document.getElementById('chatMessages');
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isOwn ? 'own' : ''}`;
    
    const avatar = document.createElement('img');
    avatar.className = 'message-avatar';
    // Используем переданный аватар или дефолтный
    if (avatarUrl) {
        avatar.src = avatarUrl;
    } else if (isOwn) {
        avatar.src = currentAvatarUrl || 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMjAiIGZpbGw9IiM2NjdlZWEiLz4KPHN2ZyB4PSIxMCIgeT0iMTIiIHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCIgdmlld0JveD0iMCAwIDIwIDIwIiBmaWxsPSJub25lIj4KPHBhdGggZD0iTTEwIDEwQzEyLjc2MSAxMCAxNSA3Ljc2MSAxNSA1QzE1IDIuMjM5IDEyLjc2MSAwIDEwIDBDNy4yMzkgMCA1IDIuMjM5IDUgNUM1IDcuNzYxIDcuMjM5IDEwIDEwIDEwWiIgZmlsbD0id2hpdGUiLz4KPHBhdGggZD0iTTEwIDIwQzEzLjMxMyAyMCAxNiAxNy4zMTMgMTYgMTRIMFYxNEMwIDE3LjMxMyAyLjY4NyAyMCA2IDIwSDEwWiIgZmlsbD0id2hpdGUiLz4KPC9zdmc+Cjwvc3ZnPgo=';
    } else {
        avatar.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMjAiIGZpbGw9IiM5OTkiLz4KPHN2ZyB4PSIxMCIgeT0iMTIiIHdpZHRoPSIyMCIgaGVpZ2h0PSIyMCIgdmlld0JveD0iMCAwIDIwIDIwIiBmaWxsPSJub25lIj4KPHBhdGggZD0iTTEwIDEwQzEyLjc2MSAxMCAxNSA3Ljc2MSAxNSA1QzE1IDIuMjM5IDEyLjc2MSAwIDEwIDBDNy4yMzkgMCA1IDIuMjM5IDUgNUM1IDcuNzYxIDcuMjM5IDEwIDEwIDEwWiIgZmlsbD0id2hpdGUiLz4KPHBhdGggZD0iTTEwIDIwQzEzLjMxMyAyMCAxNiAxNy4zMTMgMTYgMTRIMFYxNEMwIDE3LjMxMyAyLjY4NyAyMCA2IDIwSDEwWiIgZmlsbD0id2hpdGUiLz4KPC9zdmc+Cjwvc3ZnPgo=';
    }
    
    const content = document.createElement('div');
    content.className = 'message-content';
    content.textContent = text;
    
    messageDiv.appendChild(avatar);
    messageDiv.appendChild(content);
    chatMessages.appendChild(messageDiv);
    
    // Прокрутка к последнему сообщению
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Загрузка аватара
async function uploadAvatar(file) {
    const formData = new FormData();
    formData.append('avatar', file);
    
    try {
        const response = await fetch('http://localhost:3001/api/avatar', {
            method: 'POST',
            body: formData
        });
        
        if (response.ok) {
            const data = await response.json();
            return `http://localhost:3001${data.url}`;
        } else {
            throw new Error('Ошибка загрузки аватара');
        }
    } catch (error) {
        console.error('Ошибка загрузки аватара:', error);
        return '';
    }
}

// Переключение видео
function toggleVideo() {
    if (localStream) {
        const videoTrack = localStream.getVideoTracks()[0];
        if (videoTrack) {
            videoTrack.enabled = !videoTrack.enabled;
            isVideoEnabled = videoTrack.enabled;
            
            const btn = event.target;
            btn.textContent = isVideoEnabled ? '📹 Выключить видео' : '📹 Включить видео';
        }
    }
}

// Переключение аудио
function toggleAudio() {
    if (localStream) {
        const audioTrack = localStream.getAudioTracks()[0];
        if (audioTrack) {
            audioTrack.enabled = !audioTrack.enabled;
            isAudioEnabled = audioTrack.enabled;
            
            const btn = event.target;
            btn.textContent = isAudioEnabled ? '🔊 Выключить звук' : '🔇 Включить звук';
        }
    }
}

// Покинуть комнату
function leaveRoom() {
    // Отключить все peer соединения
    Object.values(peers).forEach(peer => peer.destroy());
    peers = {};
    
    // Остановить локальный поток
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }
    
    // Покинуть комнату через Socket.IO
    if (socket) {
        socket.emit('leave-room', { roomId: currentRoomId, userId: currentUserId });
    }
    
    // Сброс UI
    resetUI();
    
    // Очистка видео контейнера
    const videoContainer = document.getElementById('videoContainer');
    videoContainer.innerHTML = `
        <div class="video-item">
            <video id="localVideo" autoplay muted playsinline></video>
            <div class="video-label">Вы</div>
        </div>
    `;
}

// Сброс UI
function resetUI() {
    setupPanel.style.display = 'block';
    chatContainer.style.display = 'none';
    videoControls.style.display = 'none';
    updateStatus('Не подключен', 'disconnected');
    
    // Очистка сообщений
    const chatMessages = document.getElementById('chatMessages');
    chatMessages.innerHTML = `
        <div class="message">
            <div class="message-content">
                Добро пожаловать в комнату! 👋
            </div>
        </div>
    `;
}

// Сброс настроек
function resetSetup() {
    displayNameInput.value = 'Пользователь';
    avatarInput.value = '';
    avatarPreview.src = '';
    avatarPreview.style.display = 'none';
    roomAction.value = 'create';
    document.getElementById('roomId').value = '';
    roomIdGroup.classList.remove('show');
    
    // Показываем панель настройки
    setupPanel.style.display = 'block';
    chatContainer.style.display = 'none';
    videoControls.style.display = 'none';
    
    // Очищаем чат
    document.getElementById('chatMessages').innerHTML = '';
    
    // Останавливаем все медиа потоки
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }
    
    // Очищаем видео
    if (localVideo) {
        localVideo.srcObject = null;
    }
    
    // Отключаемся от всех пиров
    peers.forEach(peer => {
        if (peer.peer) {
            peer.peer.destroy();
        }
    });
    peers.clear();
    
    // Сбрасываем текущие данные
    currentRoomId = null;
    currentUserId = null;
    currentDisplayName = null;
    currentAvatarUrl = '';
    
    // Отключаемся от сокета
    if (socket) {
        socket.disconnect();
        socket = null;
    }
}

// Обновление статуса
function updateStatus(message, type) {
    status.textContent = message;
    status.className = `status ${type}`;
}

// Генерация ID пользователя
function generateUserId() {
    return 'user_' + Math.random().toString(36).substr(2, 9);
}

// Генерация ID комнаты
function generateRoomId() {
    return 'room_' + Math.random().toString(36).substring(2, 11);
}

// Функция тестирования подключения
async function testConnection() {
    try {
        console.log('Тестируем подключение...');
        
        // Проверяем доступ к медиа устройствам
        if (!localStream) {
            alert('Ошибка: нет доступа к камере/микрофону');
            return;
        }
        
        // Тестируем подключение к серверу
        const testSocket = io('http://localhost:3001', { timeout: 3000 });
        
        await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('Таймаут подключения к серверу'));
            }, 3000);
            
            testSocket.on('connect', () => {
                clearTimeout(timeout);
                resolve();
            });
            
            testSocket.on('connect_error', (error) => {
                clearTimeout(timeout);
                reject(error);
            });
        });
        
        alert('✅ Подключение успешно! Сервер доступен, медиа устройства работают.');
        testSocket.disconnect();
        
    } catch (error) {
        console.error('Ошибка тестирования:', error);
        alert(`❌ Ошибка подключения: ${error.message}`);
    }
}

// Настройка обработчиков событий
function setupEventListeners() {
    // Смена устройств
    videoSelect.addEventListener('change', switchDevice);
    audioSelect.addEventListener('change', switchDevice);
    
    // Изменение действия с комнатой
    roomAction.addEventListener('change', function() {
        if (this.value === 'join') {
            roomIdGroup.classList.add('show');
        } else {
            roomIdGroup.classList.remove('show');
        }
    });
    
    // Загрузка аватара
    avatarInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = function(e) {
                avatarPreview.src = e.target.result;
                avatarPreview.style.display = 'block';
                currentAvatarUrl = e.target.result;
            };
            reader.readAsDataURL(file);
        }
    });
    
    // Кнопка подключения
    connectBtn.addEventListener('click', setupConnection);
    
    // Кнопка тестирования подключения
    testConnectionBtn.addEventListener('click', testConnection);
}
