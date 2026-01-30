 const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const validator = require('validator');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email обязателен'],
    unique: true,
    lowercase: true,
    validate: [validator.isEmail, 'Введите корректный email']
  },
  password: {
    type: String,
    required: [true, 'Пароль обязателен'],
    minlength: [6, 'Пароль должен быть минимум 6 символов'],
    select: false
  },
  role: {
    type: String,
    enum: ['client', 'driver'],
    required: [true, 'Роль обязательна']
  },
  name: {
    type: String,
    required: [true, 'Имя обязательно'],
    trim: true
  },
  phone: {
    type: String,
    validate: {
      validator: function(v) {
        return /^\+?[1-9]\d{1,14}$/.test(v);
      },
      message: 'Введите корректный номер телефона'
    }
  },
  
  // Поля для клиентов
  balance: {
    type: Number,
    default: 0,
    min: [0, 'Баланс не может быть отрицательным']
  },
  clientRating: {
    type: Number,
    default: 0,
    min: [0, 'Рейтинг не может быть меньше 0'],
    max: [5, 'Рейтинг не может быть больше 5']
  },
  totalClientTrips: {
    type: Number,
    default: 0
  },
  
  // Поля для водителей
  driverLicense: {
    type: String,
    required: function() {
      return this.role === 'driver';
    }
  },
  isAvailable: {
    type: Boolean,
    default: false
  },
  currentLocation: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      default: [0, 0]
    }
  },
  driverRating: {
    type: Number,
    default: 0,
    min: [0, 'Рейтинг не может быть меньше 0'],
    max: [5, 'Рейтинг не может быть больше 5']
  },
  totalDriverTrips: {
    type: Number,
    default: 0
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  
  // Общие поля
  avatar: String,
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

// Индекс для геопоиска водителей
userSchema.index({ 'currentLocation': '2dsphere' });

// Хеширование пароля перед сохранением
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Метод для проверки пароля
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Метод для обновления рейтинга клиента
userSchema.methods.updateClientRating = function(newRating) {
  const totalRatings = this.totalClientTrips || 0;
  this.clientRating = ((this.clientRating * totalRatings) + newRating) / (totalRatings + 1);
  this.totalClientTrips = totalRatings + 1;
  return this.clientRating;
};

// Метод для обновления рейтинга водителя
userSchema.methods.updateDriverRating = function(newRating) {
  const totalRatings = this.totalDriverTrips || 0;
  this.driverRating = ((this.driverRating * totalRatings) + newRating) / (totalRatings + 1);
  this.totalDriverTrips = totalRatings + 1;
  return this.driverRating;
};

// Виртуальное поле для полного имени
userSchema.virtual('fullName').get(function() {
  return this.name;
});

const User = mongoose.model('User', userSchema);

module.exports = User;