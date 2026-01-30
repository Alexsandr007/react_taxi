 const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      // Получаем токен из заголовка
      token = req.headers.authorization.split(' ')[1];

      // Проверяем токен
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Получаем пользователя из БД (без пароля)
      req.user = await User.findById(decoded.id).select('-password');

      if (!req.user) {
        return res.status(401).json({
          status: 'error',
          message: 'Пользователь не найден'
        });
      }

      next();
    } catch (error) {
      console.error('Ошибка аутентификации:', error.message);
      return res.status(401).json({
        status: 'error',
        message: 'Неавторизован, токен недействителен'
      });
    }
  }

  if (!token) {
    return res.status(401).json({
      status: 'error',
      message: 'Неавторизован, токен отсутствует'
    });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        status: 'error',
        message: `Роль ${req.user.role} не имеет доступа к этому ресурсу`
      });
    }
    next();
  };
};

module.exports = { protect, authorize };