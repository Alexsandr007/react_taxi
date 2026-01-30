const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const {
  registerDriver,
  updateAvailability,
  getAvailableTrips,
  getDriverStats,
  updateDriverProfile,
  updateVehicleInfo
} = require('../controllers/driverController');
const {
  getUserReviews
} = require('../controllers/reviewController');

// Регистрация водителя
router.post('/register', protect, registerDriver);

// Обновление статуса доступности
router.put('/availability', protect, roleCheck('driver'), updateAvailability);

// Получение доступных заказов
router.get('/trips/available', protect, roleCheck('driver'), getAvailableTrips);

// Получение статистики водителя
router.get('/stats', protect, roleCheck('driver'), getDriverStats);

// Обновление профиля водителя
router.put('/profile', protect, roleCheck('driver'), updateDriverProfile);

// Обновление информации о ТС
router.put('/vehicle', protect, roleCheck('driver'), updateVehicleInfo);

// Поиск ближайших водителей (для клиентов)
router.get('/nearby', protect, roleCheck('client'), async (req, res) => {
  // Этот функционал будет в сервисе подбора водителей
  res.json({
    status: 'success',
    message: 'Маршрут поиска водителей работает'
  });
});

// Получение отзывов о водителе
router.get('/:driverId/reviews', protect, getUserReviews);

module.exports = router;