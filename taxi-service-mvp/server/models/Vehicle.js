const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema({
  driverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true // Один водитель - одно ТС
  },
  brand: {
    type: String,
    required: [true, 'Марка автомобиля обязательна'],
    trim: true
  },
  model: {
    type: String,
    required: [true, 'Модель автомобиля обязательна'],
    trim: true
  },
  year: {
    type: Number,
    required: [true, 'Год выпуска обязателен'],
    min: [1990, 'Год должен быть не раньше 1990'],
    max: [new Date().getFullYear(), 'Год не может быть больше текущего']
  },
  color: {
    type: String,
    required: [true, 'Цвет автомобиля обязателен']
  },
  licensePlate: {
    type: String,
    required: [true, 'Госномер обязателен'],
    unique: true,
    uppercase: true,
    trim: true,
    validate: {
      validator: function(v) {
        // Простая валидация российского госномера
        return /^[АВЕКМНОРСТУХ]\d{3}[АВЕКМНОРСТУХ]{2}\d{2,3}$/.test(v);
      },
      message: 'Введите корректный госномер РФ'
    }
  },
  vehicleClass: {
    type: String,
    enum: ['economy', 'comfort', 'business', 'minivan'],
    required: [true, 'Класс автомобиля обязателен'],
    default: 'economy'
  },
  capacity: {
    type: Number,
    min: [1, 'Вместимость должна быть минимум 1 пассажир'],
    max: [8, 'Вместимость должна быть максимум 8 пассажиров'],
    default: 4
  },
  amenities: [{
    type: String,
    enum: ['wifi', 'water', 'phone_charger', 'child_seat', 'conditioner']
  }],
  photos: [String],
  isActive: {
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

// Индекс для быстрого поиска ТС по классу
vehicleSchema.index({ vehicleClass: 1 });

// Предварительная обработка госномера
vehicleSchema.pre('save', function(next) {
  if (this.licensePlate) {
    this.licensePlate = this.licensePlate.toUpperCase().replace(/\s/g, '');
  }
  next();
});

// Виртуальное поле для отображения ТС
vehicleSchema.virtual('displayName').get(function() {
  return `${this.brand} ${this.model} (${this.color})`;
});

const Vehicle = mongoose.model('Vehicle', vehicleSchema);

module.exports = Vehicle;