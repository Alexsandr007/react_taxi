const mongoose = require('mongoose');
const User = require('./models/User');
const Vehicle = require('./models/Vehicle');
require('dotenv').config();

const seedDatabase = async () => {
  try {
    // Подключаемся к MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27018/taxi_service');
    console.log('✅ Подключено к MongoDB');

    // Очищаем коллекции
    await User.deleteMany({});
    await Vehicle.deleteMany({});
    console.log('🗑️  Коллекции очищены');

    // Создаем тестового клиента
    const client = await User.create({
      email: 'client@test.com',
      password: 'password123',
      name: 'Иван Клиентов',
      phone: '+79123456789',
      role: 'client',
      balance: 1000
    });
    console.log('👤 Создан тестовый клиент:', client.email);

    // Создаем тестового водителя
    const driver = await User.create({
      email: 'driver@test.com',
      password: 'password123',
      name: 'Петр Водителев',
      phone: '+79123456780',
      role: 'driver',
      driverLicense: 'AA123456',
      isAvailable: true,
      currentLocation: {
        type: 'Point',
        coordinates: [37.6173, 55.7558] // Москва
      },
      driverRating: 4.8
    });
    console.log('🚖 Создан тестовый водитель:', driver.email);

    // Создаем транспортное средство для водителя
    const vehicle = await Vehicle.create({
      driverId: driver._id,
      brand: 'Toyota',
      model: 'Camry',
      year: 2022,
      color: 'Белый',
      licensePlate: 'А123АА777',
      vehicleClass: 'comfort',
      capacity: 4
    });
    console.log('🚗 Создано транспортное средство:', vehicle.licensePlate);

    console.log('✅ База данных успешно заполнена тестовыми данными');
    console.log('\n🔑 Данные для входа:');
    console.log('Клиент: client@test.com / password123');
    console.log('Водитель: driver@test.com / password123');

    process.exit(0);
  } catch (error) {
    console.error('❌ Ошибка при заполнении базы данных:', error);
    process.exit(1);
  }
};

seedDatabase();