const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  createReview,
  updateReview,
  deleteReview,
  reportReview
} = require('../controllers/reviewController');

// Создание отзыва
router.post('/:tripId', protect, createReview);

// Обновление отзыва
router.put('/:reviewId', protect, updateReview);

// Удаление отзыва
router.delete('/:reviewId', protect, deleteReview);

// Жалоба на отзыв
router.post('/:reviewId/report', protect, reportReview);

module.exports = router;