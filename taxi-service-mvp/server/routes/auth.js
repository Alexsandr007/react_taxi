const express = require('express');
const router = express.Router();
const { register, login, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

// @route   POST /api/auth/register
// @desc    Регистрация пользователя
// @access  Public
router.post('/register', register);

// @route   POST /api/auth/login
// @desc    Вход в систему
// @access  Public
router.post('/login', login);

// @route   GET /api/auth/me
// @desc    Получение текущего пользователя
// @access  Private
router.get('/me', protect, getMe);

module.exports = router;