const Trip = require('../models/Trip');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Review = require('../models/Review');
const pricingService = require('../services/pricingService');

// Создание оценки стоимости поездки
const estimateTrip = async (req, res) => {
  try {
    const { pickupLocation, destinationLocation, vehicleClass } = req.body;
    
    if (!pickupLocation || !pickupLocation.coordinates) {
      return res.status(400).json({
        status: 'error',
        message: 'Необходимо указать координаты отправления'
      });
    }

    // Расчет расстояния и стоимости
    const distance = await pricingService.calculateDistance(
      pickupLocation.coordinates,
      destinationLocation?.coordinates
    );

    const duration = await pricingService.calculateDuration(distance);
    
    const estimatedPrice = pricingService.calculatePrice(
      distance,
      vehicleClass || 'economy',
      duration
    );

    res.json({
      status: 'success',
      data: {
        distance: distance.toFixed(2),
        duration: Math.round(duration),
        estimatedPrice: Math.round(estimatedPrice),
        vehicleClass: vehicleClass || 'economy',
        breakdown: {
          pricePerKm: pricingService.getPricePerKm(vehicleClass || 'economy'),
          baseFare: pricingService.getBaseFare(),
          minimumFare: pricingService.getMinimumFare()
        }
      }
    });
  } catch (error) {
    console.error('Ошибка расчета стоимости:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка расчета стоимости поездки'
    });
  }
};

// Создание новой поездки
const createTrip = async (req, res) => {
  try {
    const clientId = req.user.id;
    const {
      pickupAddress,
      destinationAddress,
      pickupLocation,
      destinationLocation,
      vehicleClass,
      notes,
      paymentMethod
    } = req.body;

    // Проверяем баланс клиента
    const client = await User.findById(clientId);
    if (!client) {
      return res.status(404).json({
        status: 'error',
        message: 'Клиент не найден'
      });
    }

    // Расчет стоимости
    const distance = await pricingService.calculateDistance(
      pickupLocation.coordinates,
      destinationLocation?.coordinates
    );
    const duration = await pricingService.calculateDuration(distance);
    const estimatedPrice = pricingService.calculatePrice(
      distance,
      vehicleClass || 'economy',
      duration
    );

    // Проверяем, достаточно ли средств у клиента
    if (paymentMethod === 'balance' && client.balance < estimatedPrice) {
      return res.status(400).json({
        status: 'error',
        message: 'Недостаточно средств на балансе',
        required: estimatedPrice,
        current: client.balance
      });
    }

    // Создаем поездку
    const trip = await Trip.create({
      clientId,
      pickupAddress,
      destinationAddress,
      pickupLocation: {
        type: 'Point',
        coordinates: pickupLocation.coordinates
      },
      destinationLocation: destinationLocation ? {
        type: 'Point',
        coordinates: destinationLocation.coordinates
      } : null,
      distance,
      duration,
      estimatedPrice,
      vehicleClass: vehicleClass || 'economy',
      notes,
      paymentMethod: paymentMethod || 'balance',
      status: 'pending'
    });

    // Отправляем уведомление ближайшим водителям
    if (req.io) {
      req.io.emit('new-trip', {
        tripId: trip._id,
        pickupLocation: trip.pickupLocation,
        vehicleClass: trip.vehicleClass,
        estimatedPrice: trip.estimatedPrice
      });
    }

    res.status(201).json({
      status: 'success',
      data: {
        trip,
        message: 'Поездка создана. Ищем водителя...'
      }
    });
  } catch (error) {
    console.error('Ошибка создания поездки:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка создания поездки'
    });
  }
};

// Получение активной поездки пользователя
const getActiveTrip = async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    let trip;
    if (userRole === 'client') {
      trip = await Trip.findOne({
        clientId: userId,
        status: { $in: ['pending', 'driver_assigned', 'arrived', 'in_progress'] }
      })
      .populate('driverId', 'name phone driverRating')
      .populate('vehicleId', 'brand model color licensePlate');
    } else if (userRole === 'driver') {
      trip = await Trip.findOne({
        driverId: userId,
        status: { $in: ['driver_assigned', 'arrived', 'in_progress'] }
      })
      .populate('clientId', 'name phone clientRating')
      .populate('vehicleId', 'brand model color licensePlate');
    }

    if (!trip) {
      return res.status(404).json({
        status: 'error',
        message: 'Активная поездка не найдена'
      });
    }

    res.json({
      status: 'success',
      data: { trip }
    });
  } catch (error) {
    console.error('Ошибка получения активной поездки:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка получения активной поездки'
    });
  }
};

// Получение истории поездок
const getTripHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;
    const { page = 1, limit = 10 } = req.query;

    const skip = (page - 1) * limit;
    
    let query;
    if (userRole === 'client') {
      query = { clientId: userId };
    } else if (userRole === 'driver') {
      query = { driverId: userId };
    }

    const trips = await Trip.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate(userRole === 'client' ? 'driverId' : 'clientId', 'name phone')
      .populate('vehicleId', 'brand model');

    const total = await Trip.countDocuments(query);

    res.json({
      status: 'success',
      data: {
        trips,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Ошибка получения истории поездок:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка получения истории поездок'
    });
  }
};

// Принятие поездки водителем
const acceptTrip = async (req, res) => {
  try {
    const driverId = req.user.id;
    const { tripId } = req.params;

    // Проверяем, что пользователь - водитель
    if (req.user.role !== 'driver') {
      return res.status(403).json({
        status: 'error',
        message: 'Только водители могут принимать поездки'
      });
    }

    // Проверяем, доступен ли водитель
    const driver = await User.findById(driverId);
    if (!driver.isAvailable) {
      return res.status(400).json({
        status: 'error',
        message: 'Сначала перейдите в статус "Доступен"'
      });
    }

    // Находим поездку
    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({
        status: 'error',
        message: 'Поездка не найдена'
      });
    }

    if (trip.status !== 'pending') {
      return res.status(400).json({
        status: 'error',
        message: 'Поездка уже принята другим водителем'
      });
    }

    // Находим транспортное средство водителя
    const vehicle = await Vehicle.findOne({ driverId });
    if (!vehicle) {
      return res.status(400).json({
        status: 'error',
        message: 'Сначала зарегистрируйте транспортное средство'
      });
    }

    // Обновляем поездку
    trip.driverId = driverId;
    trip.vehicleId = vehicle._id;
    trip.status = 'driver_assigned';
    trip.acceptedAt = new Date();
    await trip.save();

    // Обновляем статус водителя
    driver.isAvailable = false;
    await driver.save();

    // Отправляем уведомление клиенту
    if (req.io) {
      req.io.to(`client-${trip.clientId}`).emit('driver-accepted', {
        tripId: trip._id,
        driver: {
          id: driver._id,
          name: driver.name,
          phone: driver.phone,
          rating: driver.driverRating
        },
        vehicle: {
          brand: vehicle.brand,
          model: vehicle.model,
          color: vehicle.color,
          licensePlate: vehicle.licensePlate
        }
      });
    }

    res.json({
      status: 'success',
      data: {
        trip,
        message: 'Поездка принята'
      }
    });
  } catch (error) {
    console.error('Ошибка принятия поездки:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка принятия поездки'
    });
  }
};

// Обновление статуса поездки
const updateTripStatus = async (req, res) => {
  try {
    const { tripId } = req.params;
    const { status, location } = req.body;
    const userId = req.user.id;

    const trip = await Trip.findById(tripId);
    if (!trip) {
      return res.status(404).json({
        status: 'error',
        message: 'Поездка не найдена'
      });
    }

    // Проверяем права
    const isDriver = req.user.role === 'driver' && trip.driverId.toString() === userId;
    const isClient = req.user.role === 'client' && trip.clientId.toString() === userId;

    if (!isDriver && !isClient) {
      return res.status(403).json({
        status: 'error',
        message: 'Нет прав для изменения этой поездки'
      });
    }

    // Обновляем статус
    const oldStatus = trip.status;
    trip.status = status;

    // Добавляем временные метки в зависимости от статуса
    switch (status) {
      case 'arrived':
        if (!isDriver) {
          return res.status(403).json({
            status: 'error',
            message: 'Только водитель может отметить прибытие'
          });
        }
        trip.arrivedAt = new Date();
        break;
      
      case 'in_progress':
        if (!isDriver) {
          return res.status(403).json({
            status: 'error',
            message: 'Только водитель может начать поездку'
          });
        }
        trip.startedAt = new Date();
        break;
      
      case 'completed':
        if (!isDriver) {
          return res.status(403).json({
            status: 'error',
            message: 'Только водитель может завершить поездку'
          });
        }
        trip.completedAt = new Date();
        trip.finalPrice = trip.estimatedPrice; // Можно добавить логику расчета финальной цены
        
        // Обработка оплаты
        if (trip.paymentMethod === 'balance') {
          const client = await User.findById(trip.clientId);
          if (client.balance >= trip.finalPrice) {
            client.balance -= trip.finalPrice;
            await client.save();
            trip.paymentStatus = 'paid';
          } else {
            trip.paymentStatus = 'failed';
          }
        }
        
        // Освобождаем водителя
        const driver = await User.findById(trip.driverId);
        if (driver) {
          driver.isAvailable = true;
          await driver.save();
        }
        break;
      
      case 'cancelled':
        trip.cancelledAt = new Date();
        trip.cancelledBy = req.user.role;
        trip.cancellationReason = req.body.reason || 'Отменено пользователем';
        
        // Освобождаем водителя, если он был назначен
        if (trip.driverId) {
          const driver = await User.findById(trip.driverId);
          if (driver) {
            driver.isAvailable = true;
            await driver.save();
          }
        }
        break;
    }

    await trip.save();

    // Отправляем уведомление о изменении статуса
    if (req.io) {
      const eventData = {
        tripId: trip._id,
        status: trip.status,
        oldStatus,
        timestamp: new Date()
      };

      // Отправляем клиенту
      req.io.to(`client-${trip.clientId}`).emit('trip-status-updated', eventData);
      
      // Отправляем водителю, если есть
      if (trip.driverId) {
        req.io.to(`driver-${trip.driverId}`).emit('trip-status-updated', eventData);
      }
    }

    // Если водитель обновляет локацию, отправляем клиенту
    if (location && isDriver && req.io) {
      req.io.to(`client-${trip.clientId}`).emit('driver-location-updated', {
        tripId: trip._id,
        location,
        timestamp: new Date()
      });
    }

    res.json({
      status: 'success',
      data: {
        trip,
        message: `Статус поездки изменен на: ${status}`
      }
    });
  } catch (error) {
    console.error('Ошибка обновления статуса поездки:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка обновления статуса поездки'
    });
  }
};

// Получение деталей поездки
const getTripDetails = async (req, res) => {
  try {
    const { tripId } = req.params;
    const userId = req.user.id;

    const trip = await Trip.findById(tripId)
      .populate('clientId', 'name phone clientRating')
      .populate('driverId', 'name phone driverRating')
      .populate('vehicleId', 'brand model color licensePlate vehicleClass');

    if (!trip) {
      return res.status(404).json({
        status: 'error',
        message: 'Поездка не найдена'
      });
    }

    // Проверяем права доступа
    const hasAccess = 
      trip.clientId._id.toString() === userId || 
      (trip.driverId && trip.driverId._id.toString() === userId);

    if (!hasAccess) {
      return res.status(403).json({
        status: 'error',
        message: 'Нет доступа к этой поездке'
      });
    }

    // Проверяем, есть ли отзыв от пользователя
    let userReview = null;
    if (req.user.role === 'client') {
      userReview = await Review.findOne({
        tripId: trip._id,
        reviewerId: userId
      });
    } else if (req.user.role === 'driver' && trip.driverId) {
      userReview = await Review.findOne({
        tripId: trip._id,
        reviewerId: userId
      });
    }

    res.json({
      status: 'success',
      data: {
        trip,
        userReview
      }
    });
  } catch (error) {
    console.error('Ошибка получения деталей поездки:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка получения деталей поездки'
    });
  }
};

module.exports = {
  estimateTrip,
  createTrip,
  getActiveTrip,
  getTripHistory,
  acceptTrip,
  updateTripStatus,
  getTripDetails
};