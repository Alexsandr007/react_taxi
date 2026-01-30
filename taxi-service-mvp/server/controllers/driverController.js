const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Trip = require('../models/Trip');

// Регистрация водителя и транспортного средства
const registerDriver = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Проверяем, что пользователь не является водителем
    if (req.user.role === 'driver') {
      return res.status(400).json({
        status: 'error',
        message: 'Вы уже зарегистрированы как водитель'
      });
    }

    const {
      driverLicense,
      brand,
      model,
      year,
      color,
      licensePlate,
      vehicleClass
    } = req.body;

    // Проверяем уникальность водительских прав
    const existingDriver = await User.findOne({ driverLicense });
    if (existingDriver) {
      return res.status(400).json({
        status: 'error',
        message: 'Водительские права уже зарегистрированы'
      });
    }

    // Проверяем уникальность госномера
    const existingVehicle = await Vehicle.findOne({ licensePlate });
    if (existingVehicle) {
      return res.status(400).json({
        status: 'error',
        message: 'Транспортное средство с таким госномером уже зарегистрировано'
      });
    }

    // Обновляем пользователя на роль водителя
    const user = await User.findByIdAndUpdate(
      userId,
      {
        role: 'driver',
        driverLicense,
        isVerified: false // Требуется верификация администратором
      },
      { new: true }
    );

    // Создаем транспортное средство
    const vehicle = await Vehicle.create({
      driverId: userId,
      brand,
      model,
      year,
      color,
      licensePlate,
      vehicleClass: vehicleClass || 'economy'
    });

    res.status(201).json({
      status: 'success',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          driverLicense: user.driverLicense
        },
        vehicle,
        message: 'Регистрация водителя успешна. Ожидайте верификации.'
      }
    });
  } catch (error) {
    console.error('Ошибка регистрации водителя:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка регистрации водителя'
    });
  }
};

// Обновление статуса доступности водителя
const updateAvailability = async (req, res) => {
  try {
    const driverId = req.user.id;
    const { isAvailable, currentLocation } = req.body;

    const updates = {};
    
    if (typeof isAvailable !== 'undefined') {
      updates.isAvailable = isAvailable;
    }
    
    if (currentLocation) {
      updates.currentLocation = {
        type: 'Point',
        coordinates: currentLocation.coordinates
      };
    }

    const driver = await User.findByIdAndUpdate(
      driverId,
      updates,
      { new: true }
    ).select('-password');

    // Если водитель становится доступным, отправляем уведомление
    if (isAvailable && req.io) {
      req.io.emit('driver-available', {
        driverId: driver._id,
        location: driver.currentLocation
      });
    }

    res.json({
      status: 'success',
      data: {
        driver,
        message: `Водитель теперь ${driver.isAvailable ? 'доступен' : 'недоступен'}`
      }
    });
  } catch (error) {
    console.error('Ошибка обновления статуса водителя:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка обновления статуса водителя'
    });
  }
};

// Получение доступных заказов для водителя
const getAvailableTrips = async (req, res) => {
  try {
    const driverId = req.user.id;
    const { latitude, longitude, maxDistance = 5000 } = req.query; // maxDistance в метрах

    // Проверяем, что водитель доступен
    const driver = await User.findById(driverId);
    if (!driver.isAvailable) {
      return res.status(400).json({
        status: 'error',
        message: 'Сначала перейдите в статус "Доступен"'
      });
    }

    // Находим транспортное средство водителя
    const vehicle = await Vehicle.findOne({ driverId });
    if (!vehicle) {
      return res.status(400).json({
        status: 'error',
        message: 'Транспортное средство не найдено'
      });
    }

    // Запрос для поиска поездок поблизости
    const query = {
      status: 'pending',
      vehicleClass: vehicle.vehicleClass // Показываем только подходящие по классу
    };

    // Если указаны координаты, ищем в радиусе
    if (latitude && longitude) {
      query.pickupLocation = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(longitude), parseFloat(latitude)]
          },
          $maxDistance: parseInt(maxDistance)
        }
      };
    }

    const trips = await Trip.find(query)
      .populate('clientId', 'name clientRating')
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({
      status: 'success',
      data: {
        trips,
        count: trips.length,
        vehicleClass: vehicle.vehicleClass
      }
    });
  } catch (error) {
    console.error('Ошибка получения доступных заказов:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка получения доступных заказов'
    });
  }
};

// Получение статистики водителя
const getDriverStats = async (req, res) => {
  try {
    const driverId = req.user.id;

    // Основная статистика
    const [
      totalTrips,
      completedTrips,
      cancelledTrips,
      totalEarnings,
      averageRating,
      todayTrips
    ] = await Promise.all([
      // Всего поездок
      Trip.countDocuments({ driverId }),
      
      // Завершенных поездок
      Trip.countDocuments({ 
        driverId, 
        status: 'completed' 
      }),
      
      // Отмененных поездок
      Trip.countDocuments({ 
        driverId, 
        status: 'cancelled',
        cancelledBy: { $ne: 'driver' } // Не отмененные самим водителем
      }),
      
      // Общий заработок
      Trip.aggregate([
        {
          $match: { 
            driverId: driverId,
            status: 'completed',
            paymentStatus: 'paid'
          }
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$finalPrice' }
          }
        }
      ]),
      
      // Средний рейтинг
      User.findById(driverId).select('driverRating'),
      
      // Поездки за сегодня
      Trip.countDocuments({
        driverId,
        createdAt: {
          $gte: new Date(new Date().setHours(0, 0, 0, 0)),
          $lt: new Date(new Date().setHours(23, 59, 59, 999))
        }
      })
    ]);

    const earnings = totalEarnings.length > 0 ? totalEarnings[0].total : 0;

    // Статистика по дням недели (последние 30 дней)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const weeklyStats = await Trip.aggregate([
      {
        $match: {
          driverId: driverId,
          status: 'completed',
          createdAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: { $dayOfWeek: '$createdAt' },
          count: { $sum: 1 },
          earnings: { $sum: '$finalPrice' }
        }
      },
      {
        $sort: { '_id': 1 }
      }
    ]);

    res.json({
      status: 'success',
      data: {
        totalTrips,
        completedTrips,
        cancelledTrips,
        totalEarnings: earnings,
        averageRating: averageRating ? averageRating.driverRating : 0,
        todayTrips,
        weeklyStats,
        availability: {
          isAvailable: req.user.isAvailable,
          currentLocation: req.user.currentLocation
        }
      }
    });
  } catch (error) {
    console.error('Ошибка получения статистики водителя:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка получения статистики водителя'
    });
  }
};

// Обновление информации о водителе
const updateDriverProfile = async (req, res) => {
  try {
    const driverId = req.user.id;
    const { name, phone, avatar } = req.body;

    const updates = {};
    if (name) updates.name = name;
    if (phone) updates.phone = phone;
    if (avatar) updates.avatar = avatar;

    const driver = await User.findByIdAndUpdate(
      driverId,
      updates,
      { new: true }
    ).select('-password');

    res.json({
      status: 'success',
      data: {
        driver,
        message: 'Профиль обновлен'
      }
    });
  } catch (error) {
    console.error('Ошибка обновления профиля водителя:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка обновления профиля водителя'
    });
  }
};

// Обновление информации о транспортном средстве
const updateVehicleInfo = async (req, res) => {
  try {
    const driverId = req.user.id;
    const { brand, model, year, color, vehicleClass, amenities } = req.body;

    const updates = {};
    if (brand) updates.brand = brand;
    if (model) updates.model = model;
    if (year) updates.year = year;
    if (color) updates.color = color;
    if (vehicleClass) updates.vehicleClass = vehicleClass;
    if (amenities) updates.amenities = amenities;

    const vehicle = await Vehicle.findOneAndUpdate(
      { driverId },
      updates,
      { new: true }
    );

    if (!vehicle) {
      return res.status(404).json({
        status: 'error',
        message: 'Транспортное средство не найдено'
      });
    }

    res.json({
      status: 'success',
      data: {
        vehicle,
        message: 'Информация о транспортном средстве обновлена'
      }
    });
  } catch (error) {
    console.error('Ошибка обновления информации о ТС:', error);
    res.status(500).json({
      status: 'error',
      message: 'Ошибка обновления информации о ТС'
    });
  }
};

module.exports = {
  registerDriver,
  updateAvailability,
  getAvailableTrips,
  getDriverStats,
  updateDriverProfile,
  updateVehicleInfo
};