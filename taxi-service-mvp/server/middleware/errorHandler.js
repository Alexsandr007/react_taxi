const errorHandler = (err, req, res, next) => {
  console.error('Ошибка:', err.stack);

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Внутренняя ошибка сервера';

  // Ошибки Mongoose
  if (err.name === 'ValidationError') {
    statusCode = 400;
    const errors = Object.values(err.errors).map(val => val.message);
    message = `Ошибка валидации: ${errors.join(', ')}`;
  }

  // Дубликат уникального поля
  if (err.code === 11000) {
    statusCode = 400;
    const field = Object.keys(err.keyValue)[0];
    message = `Поле ${field} уже существует: ${err.keyValue[field]}`;
  }

  // Неверный ObjectId
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Неверный ID: ${err.value}`;
  }

  // JWT ошибки
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Неверный токен';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Токен истек';
  }

  res.status(statusCode).json({
    status: 'error',
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

module.exports = errorHandler;