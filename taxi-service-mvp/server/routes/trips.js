const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const {
  estimateTrip,
  createTrip,
  getActiveTrip,
  getTripHistory,
  acceptTrip,
  updateTripStatus,
  getTripDetails
} = require('../controllers/tripController');

// Расчет стоимости поездки
router.post('/estimate', protect, roleCheck('client'), estimateTrip);

// Создание поездки
router.post('/', protect, roleCheck('client'), createTrip);

// Получение активной поездки
router.get('/active', protect, getActiveTrip);

// Получение истории поездок
router.get('/history', protect, getTripHistory);

// Принятие поездки водителем
router.put('/:tripId/accept', protect, roleCheck('driver'), acceptTrip);

// Обновление статуса поездки
router.put('/:tripId/status', protect, updateTripStatus);

// Получение деталей поездки
router.get('/:tripId', protect, getTripDetails);

// Доступные поездки для водителей
router.get('/available', protect, roleCheck('driver'), (req, res) => {
  // Этот маршрут теперь в driverController
  res.redirect('/api/drivers/trips/available');
});

module.exports = router;