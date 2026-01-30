const axios = require('axios');

class MapService {
  constructor() {
    this.providers = {
      google: {
        geocode: 'https://maps.googleapis.com/maps/api/geocode/json',
        directions: 'https://maps.googleapis.com/maps/api/directions/json',
        distanceMatrix: 'https://maps.googleapis.com/maps/api/distancematrix/json',
        apiKey: process.env.GOOGLE_MAPS_API_KEY
      },
      yandex: {
        geocode: 'https://geocode-maps.yandex.ru/1.x/',
        directions: 'https://api-maps.yandex.ru/2.1/',
        apiKey: process.env.YANDEX_MAPS_API_KEY
      }
    };

    this.defaultProvider = 'google';
  }

  // Геокодирование: адрес → координаты
  async geocode(address, provider = this.defaultProvider) {
    try {
      const config = this.providers[provider];
      if (!config || !config.apiKey) {
        throw new Error(`Провайдер ${provider} не настроен`);
      }

      let url, params;

      switch (provider) {
        case 'google':
          url = config.geocode;
          params = {
            address: address,
            key: config.apiKey,
            language: 'ru'
          };
          break;

        case 'yandex':
          url = config.geocode;
          params = {
            geocode: address,
            apikey: config.apiKey,
            format: 'json',
            lang: 'ru_RU'
          };
          break;

        default:
          throw new Error(`Неизвестный провайдер: ${provider}`);
      }

      const response = await axios.get(url, { params });
      
      if (provider === 'google') {
        if (response.data.status === 'OK' && response.data.results.length > 0) {
          const location = response.data.results[0].geometry.location;
          return {
            lat: location.lat,
            lng: location.lng,
            address: response.data.results[0].formatted_address,
            provider
          };
        }
      } else if (provider === 'yandex') {
        if (response.data.response.GeoObjectCollection.metaDataProperty.GeocoderResponseMetaData.found > 0) {
          const geoObject = response.data.response.GeoObjectCollection.featureMember[0].GeoObject;
          const [lng, lat] = geoObject.Point.pos.split(' ').map(Number);
          return {
            lat,
            lng,
            address: geoObject.name,
            provider
          };
        }
      }

      throw new Error('Адрес не найден');
    } catch (error) {
      console.error('Ошибка геокодирования:', error.message);
      throw error;
    }
  }

  // Обратное геокодирование: координаты → адрес
  async reverseGeocode(lat, lng, provider = this.defaultProvider) {
    try {
      const config = this.providers[provider];
      if (!config || !config.apiKey) {
        throw new Error(`Провайдер ${provider} не настроен`);
      }

      let url, params;

      switch (provider) {
        case 'google':
          url = config.geocode;
          params = {
            latlng: `${lat},${lng}`,
            key: config.apiKey,
            language: 'ru'
          };
          break;

        case 'yandex':
          url = config.geocode;
          params = {
            geocode: `${lng},${lat}`,
            apikey: config.apiKey,
            format: 'json',
            lang: 'ru_RU'
          };
          break;

        default:
          throw new Error(`Неизвестный провайдер: ${provider}`);
      }

      const response = await axios.get(url, { params });
      
      if (provider === 'google') {
        if (response.data.status === 'OK' && response.data.results.length > 0) {
          return {
            address: response.data.results[0].formatted_address,
            lat,
            lng,
            provider
          };
        }
      } else if (provider === 'yandex') {
        if (response.data.response.GeoObjectCollection.metaDataProperty.GeocoderResponseMetaData.found > 0) {
          const geoObject = response.data.response.GeoObjectCollection.featureMember[0].GeoObject;
          return {
            address: geoObject.name,
            lat,
            lng,
            provider
          };
        }
      }

      throw new Error('Местоположение не найдено');
    } catch (error) {
      console.error('Ошибка обратного геокодирования:', error.message);
      throw error;
    }
  }

  // Получение маршрута между точками
  async getRoute(origin, destination, provider = this.defaultProvider) {
    try {
      const config = this.providers[provider];
      if (!config || !config.apiKey) {
        throw new Error(`Провайдер ${provider} не настроен`);
      }

      let url, params;

      switch (provider) {
        case 'google':
          url = config.directions;
          params = {
            origin: `${origin.lat},${origin.lng}`,
            destination: `${destination.lat},${destination.lng}`,
            key: config.apiKey,
            language: 'ru',
            mode: 'driving'
          };
          break;

        default:
          throw new Error(`Маршруты не поддерживаются для провайдера: ${provider}`);
      }

      const response = await axios.get(url, { params });
      
      if (provider === 'google') {
        if (response.data.status === 'OK' && response.data.routes.length > 0) {
          const route = response.data.routes[0];
          const leg = route.legs[0];
          
          return {
            distance: leg.distance.value, // в метрах
            duration: leg.duration.value, // в секундах
            polyline: route.overview_polyline.points,
            steps: leg.steps.map(step => ({
              instruction: step.html_instructions.replace(/<[^>]*>/g, ''),
              distance: step.distance.text,
              duration: step.duration.text,
              polyline: step.polyline.points
            })),
            startAddress: leg.start_address,
            endAddress: leg.end_address,
            provider
          };
        }
      }

      throw new Error('Маршрут не найден');
    } catch (error) {
      console.error('Ошибка получения маршрута:', error.message);
      throw error;
    }
  }

  // Расчет расстояния и времени между точками
  async getDistanceMatrix(origins, destinations, provider = this.defaultProvider) {
    try {
      const config = this.providers[provider];
      if (!config || !config.apiKey) {
        throw new Error(`Провайдер ${provider} не настроен`);
      }

      if (provider !== 'google') {
        throw new Error('Матрица расстояний поддерживается только для Google Maps');
      }

      const url = config.distanceMatrix;
      const params = {
        origins: origins.map(coord => `${coord.lat},${coord.lng}`).join('|'),
        destinations: destinations.map(coord => `${coord.lat},${coord.lng}`).join('|'),
        key: config.apiKey,
        language: 'ru',
        mode: 'driving'
      };

      const response = await axios.get(url, { params });
      
      if (response.data.status === 'OK') {
        return response.data.rows.map(row => 
          row.elements.map(element => ({
            distance: element.distance?.value || 0,
            duration: element.duration?.value || 0,
            status: element.status
          }))
        );
      }

      throw new Error('Не удалось рассчитать матрицу расстояний');
    } catch (error) {
      console.error('Ошибка матрицы расстояний:', error.message);
      throw error;
    }
  }

  // Поиск мест по запросу (автодополнение)
  async autocomplete(query, provider = this.defaultProvider) {
    try {
      // Для Google Maps нужен Places API, упрощаем
      const results = await this.geocode(query, provider);
      return [results];
    } catch (error) {
      console.error('Ошибка автодополнения:', error.message);
      return [];
    }
  }

  // Статическая карта (изображение)
  getStaticMap(lat, lng, zoom = 14, size = '600x400', provider = this.defaultProvider) {
    const config = this.providers[provider];
    if (!config || !config.apiKey) {
      return null;
    }

    if (provider === 'google') {
      return `https://maps.googleapis.com/maps/api/staticmap?center=${lat},${lng}&zoom=${zoom}&size=${size}&markers=color:red%7C${lat},${lng}&key=${config.apiKey}`;
    }

    return null;
  }
}

module.exports = new MapService();