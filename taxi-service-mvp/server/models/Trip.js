const mongoose = require('mongoose');

const tripSchema = new mongoose.Schema({
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'ID клиента обязателен']
  },
  driverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  vehicleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vehicle'
  },
  
  // Адреса
  pickupAddress: {
    type: String,
    required: [true, 'Адрес отправления обязателен'],
    trim: true
  },
  destinationAddress: {
    type: String,
    trim: true
  },
  
  // Координаты
  pickupLocation: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    }
  },
  destinationLocation: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number]
    }
  },
  
  // Данные поездки
  distance: {
    type: Number, // в километрах
    min: [0, 'Дистанция не может быть отрицательной']
  },
  duration: {
    type: Number, // в минутах
    min: [0, 'Длительность не может быть отрицательной']
  },
  
  // Цены
  estimatedPrice: {
    type: Number,
    required: true,
    min: [0, 'Цена не может быть отрицательной']
  },
  finalPrice: {
    type: Number,
    min: [0, 'Цена не может быть отрицательной']
  },
  
  // Детали поездки
  vehicleClass: {
    type: String,
    enum: ['economy', 'comfort', 'business', 'minivan'],
    required: true,
    default: 'economy'
  },
  
  status: {
    type: String,
    enum: [
      'pending',      // Ожидает водителя
      'driver_assigned', // Водитель назначен
      'arrived',      // Водитель на месте
      'in_progress',  // Поездка началась
      'completed',    // Поездка завершена
      'cancelled',    // Отменена
      'no_drivers'    // Нет доступных водителей
    ],
    default: 'pending'
  },
  
  // Время
  scheduledTime: Date, // Для предзаказа
  requestedAt: {
    type: Date,
    default: Date.now
  },
  acceptedAt: Date,
  arrivedAt: Date,
  startedAt: Date,
  completedAt: Date,
  cancelledAt: Date,
  
  // Оплата
  paymentMethod: {
    type: String,
    enum: ['balance', 'cash', 'card'],
    default: 'balance'
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'refunded', 'failed'],
    default: 'pending'
  },
  paymentId: String,
  
  // Дополнительная информация
  notes: String,
  waitTime: {
    type: Number, // время ожидания в минутах
    default: 0
  },
  routePolyline: String, // для отображения маршрута на карте
  
  // Отмена
  cancelledBy: {
    type: String,
    enum: ['client', 'driver', 'system']
  },
  cancellationReason: String,
  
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

// Индексы для оптимизации запросов
tripSchema.index({ clientId: 1, createdAt: -1 });
tripSchema.index({ driverId: 1, createdAt: -1 });
tripSchema.index({ status: 1 });
tripSchema.index({ 'pickupLocation': '2dsphere' });
tripSchema.index({ createdAt: -1 });

// Предварительная обработка перед сохранением
tripSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  
  // Автоматически устанавливаем finalPrice при завершении поездки
  if (this.status === 'completed' && !this.finalPrice) {
    this.finalPrice = this.estimatedPrice;
  }
  
  next();
});

// Метод для отмены поездки
tripSchema.methods.cancelTrip = function(cancelledBy, reason) {
  this.status = 'cancelled';
  this.cancelledBy = cancelledBy;
  this.cancellationReason = reason;
  this.cancelledAt = new Date();
  return this;
};

// Метод для расчета фактического времени поездки
tripSchema.methods.getTripDuration = function() {
  if (!this.startedAt || !this.completedAt) return 0;
  return (this.completedAt - this.startedAt) / (1000 * 60); // в минутах
};

const Trip = mongoose.model('Trip', tripSchema);

module.exports = Trip;