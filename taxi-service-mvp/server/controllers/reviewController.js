const Review = require('../models/Review');
const Trip = require('../models/Trip');
const User = require('../models/User');

// Создание отзыва
const createReview = async (req, res) => {
  try {
    const reviewerId = req.user.id;
    const { tripId } = req.params;
    const { rating, comment, categories } = req.body;

    // Проверяем, существует ли поездка
    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({
        status: 'error',
        message: 'Поездка не найдена'
      });
    }

    // Проверяем, что поездка завершена
    if (trip.status !== 'completed') {
      return res.status(400).json({
        status: 'error',
        message: 'Можно оставить отзыв только о завершенной поездке'
      });
    }

    // Определяем, кто оценивает и кого оценивают
    let reviewedId;
    let role;
    
    if (req.user.role === 'client' && trip.clientId.toString() === reviewerId) {
      // Клиент оценивает водителя
      reviewedId = trip.driverId;
      role = 'client';
    } else if (req.user.role === 'driver' && trip.driverId && trip.driverId.toString() === reviewerId) {
      // Водитель оценивает клиента
      reviewedId = trip.clientId;
      role = 'driver';
    } else {
      return res.status(403).json({
        status: 'error',
        message: 'Вы не можете оставить отзыв об этой поездке'
      });
    }

    // Проверяем, не оставлял ли уже пользователь отзыв
    const existingReview = await Review.findOne({
      tripId,
      reviewerId
    });

    if (existingReview) {
      return res.status(400).json({
        status: 'error',
        message: 'Вы уже оставили отзыв об этой поездке'
      });
    }

    // Создаем отзыв
    const review = await Review.create({
      tripId,
      reviewerId,
      reviewedId,
      rating,
      comment,
      categories,
      role
    });

    // Обновляем рейтинг оцениваемого пользователя
    const reviewedUser = await User.findById(reviewedId);
    if (reviewedUser) {
      if (role === 'client') {
        // Клиент оценил водителя
        reviewedUser.updateDriverRating(rating);
      } else {
        // Водитель оценил клиента
        reviewedUser.updateClientRating(rating);
      }
      await reviewedUser.save();
    }

    res.status(201).json({
      status: 'success',
      data: {
        review,
        message: 'Отзыв успешно оставлен'
      }
    });
  } catch (error) {
    console.error('Ошибка создания отзыва:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка создания отзыва'
    });
  }
};

// Получение отзывов о пользователе
const getUserReviews = async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 10, role } = req.query;

    const skip = (page - 1) * limit;

    const query = { reviewedId: userId };
    if (role) {
      query.role = role; // 'client' или 'driver'
    }

    const reviews = await Review.find(query)
      .populate('reviewerId', 'name avatar')
      .populate('tripId', 'pickupAddress destinationAddress createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Review.countDocuments(query);

    // Рассчитываем средний рейтинг
    const averageRating = await Review.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          average: { $avg: '$rating' },
          count: { $sum: 1 }
        }
      }
    ]);

    const stats = averageRating.length > 0 ? averageRating[0] : { average: 0, count: 0 };

    // Распределение по звездам
    const ratingDistribution = await Review.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$rating',
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id': -1 } }
    ]);

    res.json({
      status: 'success',
      data: {
        reviews,
        stats: {
          averageRating: stats.average ? parseFloat(stats.average.toFixed(1)) : 0,
          totalReviews: stats.count,
          ratingDistribution
        },
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Ошибка получения отзывов:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка получения отзывов'
    });
  }
};

// Обновление отзыва
const updateReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const userId = req.user.id;
    const { rating, comment, categories } = req.body;

    const review = await Review.findById(reviewId);
    if (!review) {
      return res.status(404).json({
        status: 'error',
        message: 'Отзыв не найден'
      });
    }

    // Проверяем права
    if (review.reviewerId.toString() !== userId) {
      return res.status(403).json({
        status: 'error',
        message: 'Вы не можете редактировать этот отзыв'
      });
    }

    // Проверяем, можно ли редактировать (например, в течение 24 часов)
    const hoursSinceCreation = (Date.now() - review.createdAt) / (1000 * 60 * 60);
    if (hoursSinceCreation > 24) {
      return res.status(400).json({
        status: 'error',
        message: 'Отзыв можно редактировать только в течение 24 часов'
      });
    }

    // Сохраняем старый рейтинг для обновления пользователя
    const oldRating = review.rating;

    // Обновляем отзыв
    if (rating) review.rating = rating;
    if (comment !== undefined) review.comment = comment;
    if (categories) review.categories = categories;
    
    await review.save();

    // Если изменился рейтинг, обновляем рейтинг пользователя
    if (rating && rating !== oldRating) {
      const reviewedUser = await User.findById(review.reviewedId);
      if (reviewedUser) {
        // Нужно пересчитать средний рейтинг
        // В реальном приложении здесь была бы более сложная логика
        const reviews = await Review.find({ reviewedId: review.reviewedId });
        const average = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
        
        if (review.role === 'client') {
          reviewedUser.driverRating = parseFloat(average.toFixed(1));
        } else {
          reviewedUser.clientRating = parseFloat(average.toFixed(1));
        }
        
        await reviewedUser.save();
      }
    }

    res.json({
      status: 'success',
      data: {
        review,
        message: 'Отзыв обновлен'
      }
    });
  } catch (error) {
    console.error('Ошибка обновления отзыва:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка обновления отзыва'
    });
  }
};

// Удаление отзыва
const deleteReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const userId = req.user.id;

    const review = await Review.findById(reviewId);
    if (!review) {
      return res.status(404).json({
        status: 'error',
        message: 'Отзыв не найден'
      });
    }

    // Проверяем права
    if (review.reviewerId.toString() !== userId) {
      return res.status(403).json({
        status: 'error',
        message: 'Вы не можете удалить этот отзыв'
      });
    }

    // Удаляем отзыв
    await review.deleteOne();

    // Пересчитываем рейтинг пользователя
    const reviewedUser = await User.findById(review.reviewedId);
    if (reviewedUser) {
      const reviews = await Review.find({ reviewedId: review.reviewedId });
      
      if (reviews.length > 0) {
        const average = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
        
        if (review.role === 'client') {
          reviewedUser.driverRating = parseFloat(average.toFixed(1));
        } else {
          reviewedUser.clientRating = parseFloat(average.toFixed(1));
        }
      } else {
        // Если отзывов больше нет, сбрасываем рейтинг
        if (review.role === 'client') {
          reviewedUser.driverRating = 0;
        } else {
          reviewedUser.clientRating = 0;
        }
      }
      
      await reviewedUser.save();
    }

    res.json({
      status: 'success',
      data: {
        message: 'Отзыв удален'
      }
    });
  } catch (error) {
    console.error('Ошибка удаления отзыва:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка удаления отзыва'
    });
  }
};

// Жалоба на отзыв
const reportReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { reason } = req.body;

    const review = await Review.findByIdAndUpdate(
      reviewId,
      {
        isReported: true,
        reportReason: reason,
        isVisible: false // Скрываем до проверки модератором
      },
      { new: true }
    );

    if (!review) {
      return res.status(404).json({
        status: 'error',
        message: 'Отзыв не найден'
      });
    }

    // Здесь можно добавить отправку уведомления модератору

    res.json({
      status: 'success',
      data: {
        message: 'Жалоба отправлена. Отзыв скрыт до проверки.'
      }
    });
  } catch (error) {
    console.error('Ошибка отправки жалобы:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка отправки жалобы'
    });
  }
};

module.exports = {
  createReview,
  getUserReviews,
  updateReview,
  deleteReview,
  reportReview
};