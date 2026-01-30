// Валидаторы для данных приложения

const validators = {
  // Валидация email
  isValidEmail: (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  },

  // Валидация телефона (международный формат)
  isValidPhone: (phone) => {
    const phoneRegex = /^\+?[1-9]\d{1,14}$/;
    return phoneRegex.test(phone);
  },

  // Валидация пароля
  isValidPassword: (password) => {
    // Минимум 6 символов, хотя бы одна цифра и одна буква
    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*#?&]{6,}$/;
    return passwordRegex.test(password);
  },

  // Валидация координат
  isValidCoordinates: (lat, lng) => {
    return (
      typeof lat === 'number' &&
      typeof lng === 'number' &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    );
  },

  // Валидация российского госномера
  isValidLicensePlate: (plate) => {
    const plateRegex = /^[АВЕКМНОРСТУХ]\d{3}[АВЕКМНОРСТУХ]{2}\d{2,3}$/;
    return plateRegex.test(plate.toUpperCase());
  },

  // Валидация водительских прав
  isValidDriverLicense: (license) => {
    // Простая проверка формата
    return typeof license === 'string' && license.length >= 5 && license.length <= 20;
  },

  // Валидация цены
  isValidPrice: (price) => {
    return typeof price === 'number' && price >= 0 && price <= 1000000;
  },

  // Валидация расстояния
  isValidDistance: (distance) => {
    return typeof distance === 'number' && distance >= 0 && distance <= 1000;
  },

  // Валидация времени
  isValidTime: (time) => {
    return typeof time === 'number' && time >= 0 && time <= 1440; // до 24 часов в минутах
  },

  // Валидация рейтинга
  isValidRating: (rating) => {
    return typeof rating === 'number' && rating >= 1 && rating <= 5;
  },

  // Валидация года выпуска автомобиля
  isValidCarYear: (year) => {
    const currentYear = new Date().getFullYear();
    return typeof year === 'number' && year >= 1990 && year <= currentYear + 1;
  },

  // Валидация класса автомобиля
  isValidVehicleClass: (vehicleClass) => {
    const validClasses = ['economy', 'comfort', 'business', 'minivan'];
    return validClasses.includes(vehicleClass);
  },

  // Валидация статуса поездки
  isValidTripStatus: (status) => {
    const validStatuses = [
      'pending',
      'driver_assigned',
      'arrived',
      'in_progress',
      'completed',
      'cancelled',
      'no_drivers'
    ];
    return validStatuses.includes(status);
  },

  // Валидация метода оплаты
  isValidPaymentMethod: (method) => {
    const validMethods = ['balance', 'cash', 'card'];
    return validMethods.includes(method);
  },

  // Валидация статуса оплаты
  isValidPaymentStatus: (status) => {
    const validStatuses = ['pending', 'paid', 'refunded', 'failed'];
    return validStatuses.includes(status);
  },

  // Валидация адреса
  isValidAddress: (address) => {
    return typeof address === 'string' && address.length >= 5 && address.length <= 200;
  },

  // Валидация имени
  isValidName: (name) => {
    return typeof name === 'string' && name.length >= 2 && name.length <= 50;
  },

  // Валидация комментария/отзыва
  isValidComment: (comment) => {
    return typeof comment === 'string' && comment.length <= 500;
  },

  // Валидация массива аменейтов
  isValidAmenities: (amenities) => {
    if (!Array.isArray(amenities)) return false;
    
    const validAmenities = ['wifi', 'water', 'phone_charger', 'child_seat', 'conditioner'];
    return amenities.every(amenity => validAmenities.includes(amenity));
  },

  // Генерация случайного кода подтверждения
  generateVerificationCode: (length = 6) => {
    const digits = '0123456789';
    let code = '';
    for (let i = 0; i < length; i++) {
      code += digits[Math.floor(Math.random() * digits.length)];
    }
    return code;
  },

  // Генерация номера заказа
  generateTripNumber: () => {
    const prefix = 'TAXI';
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `${prefix}-${timestamp}-${random}`;
  }
};

module.exports = validators;