const axios = require('axios');

class PricingService {
  constructor() {
    this.tariffs = {
      economy: {
        pricePerKm: parseInt(process.env.PRICE_PER_KM_ECONOMY) || 30,
        minimumFare: parseInt(process.env.MINIMUM_FARE) || 100,
        baseFare: parseInt(process.env.BASE_FARE) || 50
      },
      comfort: {
        pricePerKm: parseInt(process.env.PRICE_PER_KM_COMFORT) || 50,
        minimumFare: parseInt(process.env.MINIMUM_FARE) || 150,
        baseFare: parseInt(process.env.BASE_FARE) || 70
      },
      business: {
        pricePerKm: parseInt(process.env.PRICE_PER_KM_BUSINESS) || 80,
        minimumFare: parseInt(process.env.MINIMUM_FARE) || 200,
        baseFare: parseInt(process.env.BASE_FARE) || 100
      },
      minivan: {
        pricePerKm: parseInt(process.env.PRICE_PER_KM_MINIVAN) || 60,
        minimumFare: parseInt(process.env.MINIMUM_FARE) || 180,
        baseFare: parseInt(process.env.BASE_FARE) || 90
      }
    };

    this.waitTimeRate = 5; // руб/мин ожидания
    this.nightRateMultiplier = 1.2; // +20% ночью
    this.peakHourMultiplier = 1.3; // +30% в часы пик
  }

  getPricePerKm(vehicleClass) {
    return this.tariffs[vehicleClass]?.pricePerKm || this.tariffs.economy.pricePerKm;
  }

  getBaseFare() {
    return this.tariffs.economy.baseFare;
  }

  getMinimumFare() {
    return this.tariffs.economy.minimumFare;
  }

  // Расчет расстояния между двумя точками (Haversine формула)
  calculateDistance(coord1, coord2) {
    if (!coord1 || !coord2) {
      // Если нет точки назначения, возвращаем минимальное расстояние
      return 3.0; // 3 км по умолчанию
    }

    const [lon1, lat1] = coord1;
    const [lon2, lat2] = coord2;

    const R = 6371; // Радиус Земли в км
    const dLat = this.toRad(lat2 - lat1);
    const dLon = this.toRad(lon2 - lon1);
    
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;

    return Math.max(distance, 0.5); // Минимальное расстояние 500 метров
  }

  toRad(degrees) {
    return degrees * (Math.PI / 180);
  }

  // Расчет времени поездки (упрощенный)
  calculateDuration(distance) {
    // Средняя скорость в городе: 40 км/ч
    const averageSpeed = 40; // км/ч
    const travelTime = (distance / averageSpeed) * 60; // в минутах
    
    // Добавляем время на подачу (5-15 минут)
    const pickupTime = 10;
    
    return Math.round(travelTime + pickupTime);
  }

  // Расчет стоимости поездки
  calculatePrice(distance, vehicleClass, duration, options = {}) {
    const tariff = this.tariffs[vehicleClass] || this.tariffs.economy;
    
    // Базовая стоимость
    let price = tariff.baseFare + (distance * tariff.pricePerKm);
    
    // Учитываем время ожидания
    if (options.waitTime) {
      price += options.waitTime * this.waitTimeRate;
    }
    
    // Учитываем время суток
    const now = new Date();
    const hour = now.getHours();
    
    // Ночной тариф (23:00 - 6:00)
    if (hour >= 23 || hour < 6) {
      price *= this.nightRateMultiplier;
    }
    
    // Час пик (8:00-10:00, 17:00-19:00)
    if ((hour >= 8 && hour < 10) || (hour >= 17 && hour < 19)) {
      price *= this.peakHourMultiplier;
    }
    
    // Проверяем минимальную стоимость
    price = Math.max(price, tariff.minimumFare);
    
    // Округляем до десятков
    price = Math.ceil(price / 10) * 10;
    
    return price;
  }

  // Расчет стоимости через API карт (если есть ключ)
  async calculateWithMapsAPI(pickup, destination, vehicleClass) {
    try {
      const apiKey = process.env.GOOGLE_MAPS_API_KEY;
      if (!apiKey) {
        throw new Error('API ключ не настроен');
      }

      const [pickupLng, pickupLat] = pickup;
      const [destLng, destLat] = destination;

      const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${pickupLat},${pickupLng}&destinations=${destLat},${destLng}&key=${apiKey}`;
      
      const response = await axios.get(url);
      
      if (response.data.status === 'OK') {
        const element = response.data.rows[0].elements[0];
        
        if (element.status === 'OK') {
          const distance = element.distance.value / 1000; // метры в км
          const duration = element.duration.value / 60; // секунды в минуты
          
          const price = this.calculatePrice(distance, vehicleClass, duration);
          
          return {
            distance: parseFloat(distance.toFixed(2)),
            duration: Math.round(duration),
            price: Math.round(price),
            details: element
          };
        }
      }
      
      throw new Error('Не удалось рассчитать маршрут');
    } catch (error) {
      console.warn('Ошибка API карт, используем расчетную формулу:', error.message);
      
      // Используем расчетную формулу как запасной вариант
      const distance = this.calculateDistance(pickup, destination);
      const duration = this.calculateDuration(distance);
      const price = this.calculatePrice(distance, vehicleClass, duration);
      
      return {
        distance: parseFloat(distance.toFixed(2)),
        duration,
        price: Math.round(price),
        note: 'Расчет приблизительный (API недоступен)'
      };
    }
  }

  // Получение всех тарифов
  getAllTariffs() {
    return this.tariffs;
  }
}

module.exports = new PricingService();