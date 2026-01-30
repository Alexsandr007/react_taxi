const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  tripId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Trip',
    required: [true, 'ID поездки обязателен'],
    unique: true // Один отзыв на поездку
  },
  reviewerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'ID оценивающего обязателен']
  },
  reviewedId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'ID оцениваемого обязателен']
  },
  rating: {
    type: Number,
    required: [true, 'Рейтинг обязателен'],
    min: [1, 'Рейтинг должен быть минимум 1'],
    max: [5, 'Рейтинг должен быть максимум 5']
  },
  comment: {
    type: String,
    trim: true,
    maxlength: [500, 'Комментарий не должен превышать 500 символов']
  },
  role: {
    type: String,
    enum: ['client', 'driver'],
    required: [true, 'Роль оценивающего обязательна']
  },
  // Типы оценок (если нужна детализация)
  categories: {
    punctuality: {
      type: Number,
      min: 1,
      max: 5
    },
    cleanliness: {
      type: Number,
      min: 1,
      max: 5
    },
    driving: {
      type: Number,
      min: 1,
      max: 5
    },
    communication: {
      type: Number,
      min: 1,
      max: 5
    }
  },
  isReported: {
    type: Boolean,
    default: false
  },
  reportReason: String,
  isVisible: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Индексы для быстрого поиска
reviewSchema.index({ reviewerId: 1 });
reviewSchema.index({ reviewedId: 1, createdAt: -1 });
reviewSchema.index({ rating: 1 });
reviewSchema.index({ tripId: 1 }, { unique: true });

// Предварительная обработка перед сохранением
reviewSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Валидация: клиент может оценить только водителя, водитель - только клиента
reviewSchema.pre('save', async function(next) {
  try {
    const User = mongoose.model('User');
    const Trip = mongoose.model('Trip');
    
    // Проверяем поездку
    const trip = await Trip.findById(this.tripId);
    if (!trip) {
      throw new Error('Поездка не найдена');
    }
    
    // Проверяем, что отзыв оставляется для участников этой поездки
    if (![trip.clientId.toString(), trip.driverId.toString()].includes(this.reviewedId.toString())) {
      throw new Error('Оцениваемый не является участником поездки');
    }
    
    // Проверяем, что отзыв оставляется другим участником
    if (this.reviewerId.toString() === this.reviewedId.toString()) {
      throw new Error('Нельзя оставить отзыв самому себе');
    }
    
    // Получаем роль оценивающего
    const reviewer = await User.findById(this.reviewerId).select('role');
    if (!reviewer) {
      throw new Error('Оценивающий не найден');
    }
    
    // Проверяем соответствие роли
    if (reviewer.role !== this.role) {
      throw new Error('Роль в отзыве не соответствует роли пользователя');
    }
    
    // Проверяем, что клиент оценивает водителя, а водитель - клиента
    if (this.role === 'client') {
      if (trip.clientId.toString() !== this.reviewerId.toString()) {
        throw new Error('Только клиент может оценить водителя');
      }
    } else if (this.role === 'driver') {
      if (trip.driverId.toString() !== this.reviewerId.toString()) {
        throw new Error('Только водитель может оценить клиента');
      }
    }
    
    next();
  } catch (error) {
    next(error);
  }
});

const Review = mongoose.model('Review', reviewSchema);

module.exports = Review;