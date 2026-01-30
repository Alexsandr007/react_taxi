const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const pricingService = require('./pricingService');

class MatchingService {
  constructor() {
    this.maxDistance = 5000; // 5 км максимальное расстояние для поиска
    this.maxDriversToNotify = 10; // Максимум водителей для уведомления
  }

  // Поиск ближайших доступных водителей
  async findNearbyDrivers(pickupLocation, vehicleClass, limit = 5) {
    try {
      const [longitude, latitude] = pickupLocation.coordinates;

      // Базовый запрос: доступные водители нужного класса
      const drivers = await User.aggregate([
        {
          $match: {
            role: 'driver',
            isAvailable: true,
            isVerified: true
          }
        },
        {
          $lookup: {
            from: 'vehicles',
            localField: '_id',
            foreignField: 'driverId',
            as: 'vehicle'
          }
        },
        {
          $unwind: '$vehicle'
        },
        {
          $match: {
            'vehicle.vehicleClass': vehicleClass,
            'vehicle.isActive': true
          }
        },
        {
          $addFields: {
            distance: {
              $cond: {
                if: { $ne: ['$currentLocation', null] },
                then: {
                  $let: {
                    vars: {
                      rad: { $divide: ['$PI', 180] },
                      lat1: { $multiply: ['$currentLocation.coordinates.1', '$$rad'] },
                      lat2: { $multiply: [latitude, '$$rad'] },
                      deltaLat: { $subtract: ['$$lat2', '$$lat1'] },
                      deltaLon: {
                        $multiply: [
                          { $subtract: [longitude, '$currentLocation.coordinates.0'] },
                          '$$rad'
                        ]
                      }
                    },
                    in: {
                      $multiply: [
                        6371,
                        {
                          $atan2: {
                            $sqrt: {
                              $add: [
                                { $pow: [{ $sin: { $divide: ['$$deltaLat', 2] } }, 2] },
                                {
                                  $multiply: [
                                    { $cos: '$$lat1' },
                                    { $cos: '$$lat2' },
                                    { $pow: [{ $sin: { $divide: ['$$deltaLon', 2] } }, 2] }
                                  ]
                                }
                              ]
                            }
                          },
                          {
                            $sqrt: {
                              $subtract: [
                                1,
                                {
                                  $add: [
                                    { $pow: [{ $sin: { $divide: ['$$deltaLat', 2] } }, 2] },
                                    {
                                      $multiply: [
                                        { $cos: '$$lat1' },
                                        { $cos: '$$lat2' },
                                        { $pow: [{ $sin: { $divide: ['$$deltaLon', 2] } }, 2] }
                                      ]
                                    }
                                  ]
                                }
                              ]
                            }
                          }
                        ]
                      ]
                    }
                  }
                },
                else: this.maxDistance / 1000 // Если нет локации, считаем максимальным
              }
            }
          }
        },
        {
          $match: {
            distance: { $lte: this.maxDistance / 1000 } // Фильтруем по расстоянию
          }
        },
        {
          $sort: {
            distance: 1,
            driverRating: -1
          }
        },
        {
          $limit: limit
        },
        {
          $project: {
            _id: 1,
            name: 1,
            phone: 1,
            driverRating: 1,
            totalDriverTrips: 1,
            distance: { $round: ['$distance', 2] },
            currentLocation: 1,
            vehicle: {
              brand: '$vehicle.brand',
              model: '$vehicle.model',
              color: '$vehicle.color',
              licensePlate: '$vehicle.licensePlate',
              vehicleClass: '$vehicle.vehicleClass'
            },
            estimatedArrival: {
              $multiply: [
                { $divide: ['$distance', 0.5] }, // Средняя скорость 30 км/ч = 0.5 км/мин
                60 // В секунды
              ]
            }
          }
        }
      ]);

      // Форматируем результат
      return drivers.map(driver => ({
        ...driver,
        estimatedArrival: Math.round(driver.estimatedArrival / 60) // В минуты
      }));
    } catch (error) {
      console.error('Ошибка поиска водителей:', error);
      return [];
    }
  }

  // Подбор лучшего водителя для поездки
  async findBestDriver(tripId, pickupLocation, vehicleClass) {
    try {
      const drivers = await this.findNearbyDrivers(pickupLocation, vehicleClass, this.maxDriversToNotify);
      
      if (drivers.length === 0) {
        return null;
      }

      // Ранжируем водителей по нескольким критериям
      const rankedDrivers = drivers.map(driver => {
        let score = 100; // Начальный балл
        
        // Учитываем расстояние (чем ближе, тем лучше)
        const distanceScore = Math.max(0, 50 - (driver.distance * 10));
        score += distanceScore;
        
        // Учитываем рейтинг
        const ratingScore = driver.driverRating * 10;
        score += ratingScore;
        
        // Учитываем опыт (количество поездок)
        const experienceScore = Math.min(20, driver.totalDriverTrips / 10);
        score += experienceScore;
        
        // Штраф за большое расстояние
        if (driver.distance > 3) {
          score -= (driver.distance - 3) * 5;
        }

        return {
          ...driver,
          score: Math.round(score)
        };
      });

      // Сортируем по баллам
      rankedDrivers.sort((a, b) => b.score - a.score);
      
      // Возвращаем лучшего водителя
      const bestDriver = rankedDrivers[0];
      
      if (bestDriver) {
        // Рассчитываем время подачи
        const arrivalTime = this.calculateArrivalTime(
          bestDriver.distance,
          bestDriver.currentLocation
        );
        
        return {
          ...bestDriver,
          arrivalTime,
          tripId
        };
      }
      
      return null;
    } catch (error) {
      console.error('Ошибка подбора водителя:', error);
      return null;
    }
  }

  // Расчет времени подачи
  calculateArrivalTime(distance, driverLocation) {
    if (!driverLocation) {
      return 15; // Дефолтное время, если нет локации
    }

    // Средняя скорость в городе: 30 км/ч = 0.5 км/мин
    const travelTime = distance / 0.5;
    
    // Добавляем время на подготовку
    const preparationTime = 3; // минуты
    
    return Math.ceil(travelTime + preparationTime);
  }

  // Уведомление водителей о новой поездке
  async notifyDrivers(tripId, pickupLocation, vehicleClass, io) {
    try {
      const drivers = await this.findNearbyDrivers(pickupLocation, vehicleClass, this.maxDriversToNotify);
      
      drivers.forEach(driver => {
        if (io) {
          io.to(`driver-${driver._id}`).emit('new-trip-available', {
            tripId,
            pickupLocation,
            vehicleClass,
            distance: driver.distance,
            estimatedArrival: driver.estimatedArrival,
            timestamp: new Date()
          });
        }
      });

      return {
        notified: drivers.length,
        drivers: drivers.map(d => d._id)
      };
    } catch (error) {
      console.error('Ошибка уведомления водителей:', error);
      return { notified: 0, drivers: [] };
    }
  }

  // Проверка, находится ли водитель в зоне подачи
  isDriverInRange(driverLocation, pickupLocation, maxDistance = this.maxDistance) {
    if (!driverLocation || !driverLocation.coordinates) {
      return false;
    }

    const distance = pricingService.calculateDistance(
      driverLocation.coordinates,
      pickupLocation.coordinates
    );

    return distance <= (maxDistance / 1000); // Конвертируем в км
  }
}

module.exports = new MatchingService();