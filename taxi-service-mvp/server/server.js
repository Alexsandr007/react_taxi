const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const http = require('http');
const socketIo = require('socket.io');
const fs = require('fs');
require('dotenv').config();

// Импорт маршрутов
const authRoutes = require('./routes/auth');
const tripRoutes = require('./routes/trips');
const driverRoutes = require('./routes/drivers');
const pricingRoutes = require('./routes/pricing');
const reviewRoutes = require('./routes/reviews');

// Импорт middleware
const errorHandler = require('./middleware/errorHandler');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST']
  }
});

// Middleware безопасности
app.use(helmet());

// Настройка CORS
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));

// Лимит запросов
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 минут
  max: 100, // максимум 100 запросов с одного IP
  message: 'Слишком много запросов с этого IP, попробуйте позже'
});
app.use('/api/', limiter);

// Парсинг JSON
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('Новое подключение:', socket.id);
  
  // Водитель подключается
  socket.on('driver-online', (driverId) => {
    socket.join(`driver-${driverId}`);
    console.log(`Водитель ${driverId} онлайн`);
  });
  
  // Клиент подключается
  socket.on('client-online', (clientId) => {
    socket.join(`client-${clientId}`);
    console.log(`Клиент ${clientId} онлайн`);
  });
  
  socket.on('disconnect', () => {
    console.log('Пользователь отключился:', socket.id);
  });
});

// Добавляем io в запросы
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Статические файлы
app.use('/uploads', express.static('uploads'));

// Маршруты API
app.use('/api/auth', authRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/drivers', driverRoutes);
app.use('/api/pricing', pricingRoutes);
app.use('/api/reviews', reviewRoutes); // Новый маршрут

// Тестовый маршрут
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Сервер такси-сервиса работает',
    mongoConnected: mongoose.connection.readyState === 1,
    timestamp: new Date().toISOString()
  });
});

// 404 обработка
app.use('*', (req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'Маршрут не найден'
  });
});

// Глобальный обработчик ошибок
app.use(errorHandler);

// ==============================================
// ИСПРАВЛЕННАЯ ЛОГИКА ПОДКЛЮЧЕНИЯ К MONGODB
// ==============================================

// ВАЖНО: В Docker Compose всегда используем MONGODB_URI
// Внутри Docker сети 'mongodb' разрешается в IP адрес контейнера MongoDB
const MONGODB_URI = process.env.MONGODB_URI;

console.log('=== КОНФИГУРАЦИЯ ПОДКЛЮЧЕНИЯ ===');
console.log('🔧 NODE_ENV:', process.env.NODE_ENV);
console.log('📡 MONGODB_URI:', MONGODB_URI);
console.log('🎯 Используемый URI:', MONGODB_URI);

// Принудительно используем IPv4
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  family: 4 // Принудительно IPv4
})
.then(() => {
  console.log('✅ ПОДКЛЮЧЕНИЕ К MONGODB УСТАНОВЛЕНО');
  console.log(`📊 База данных: ${mongoose.connection.name}`);
  console.log(`📍 Хост: ${mongoose.connection.host}`);
  console.log(`🎯 Порт: ${mongoose.connection.port}`);
  console.log(`🚦 Состояние: ${mongoose.connection.readyState === 1 ? 'Подключено' : 'Не подключено'}`);
  
  // Запуск сервера
  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    console.log('\n🚖 СЕРВЕР ЗАПУЩЕН УСПЕШНО');
    console.log(`🌐 API: http://localhost:${PORT}/api`);
    console.log(`📡 Health check: http://localhost:${PORT}/api/health`);
    console.log(`🔌 WebSocket: ws://localhost:${PORT}`);
    console.log(`⏰ ${new Date().toLocaleString()}`);
  });
})
.catch((err) => {
  console.error('\n❌ ОШИБКА ПОДКЛЮЧЕНИЯ К MONGODB');
  console.error('🔧 Сообщение:', err.message);
  console.error('📡 URI:', MONGODB_URI);
  
  console.log('\n🔍 ДИАГНОСТИКА:');
  console.log('1. Проверка контейнера MongoDB...');
  console.log('2. Попробуйте выполнить команды диагностики:');
  console.log('   docker exec taxi_backend ping mongodb');
  console.log('   docker exec taxi_backend nc -zv mongodb 27017');
  console.log('   docker network inspect taxi-service-mvp_taxi_network');
  
  // Запускаем сервер даже без MongoDB для отладки
  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    console.log(`\n⚠️  Сервер запущен БЕЗ MongoDB на порту ${PORT}`);
    console.log(`📡 API доступен: http://localhost:${PORT}/api/health`);
    console.log('🔄 Перезапустите MongoDB и проверьте подключение');
  });
});

// Обработка непредвиденных ошибок
process.on('unhandledRejection', (err) => {
  console.error('❌ Необработанное исключение:', err);
});

module.exports = { app, server, io };