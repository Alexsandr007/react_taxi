const express = require('express');
const router = express.Router();

// @route   GET /api/pricing/tariffs
// @desc    Получение тарифов
// @access  Public
router.get('/tariffs', (req, res) => {
  const tariffs = {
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

  res.json({
    status: 'success',
    data: tariffs
  });
});

// @route   POST /api/pricing/calculate
// @desc    Расчет стоимости поездки
// @access  Public
router.post('/calculate', (req, res) => {
  const { distance, vehicleClass, duration } = req.body;
  
  const tariffs = {
    economy: parseInt(process.env.PRICE_PER_KM_ECONOMY) || 30,
    comfort: parseInt(process.env.PRICE_PER_KM_COMFORT) || 50,
    business: parseInt(process.env.PRICE_PER_KM_BUSINESS) || 80,
    minivan: parseInt(process.env.PRICE_PER_KM_MINIVAN) || 60
  };
  
  const pricePerKm = tariffs[vehicleClass] || tariffs.economy;
  const basePrice = distance * pricePerKm;
  const minimumFare = parseInt(process.env.MINIMUM_FARE) || 100;
  const baseFare = parseInt(process.env.BASE_FARE) || 50;
  
  let finalPrice = basePrice + baseFare;
  if (finalPrice < minimumFare) {
    finalPrice = minimumFare;
  }
  
  res.json({
    status: 'success',
    data: {
      distance,
      vehicleClass,
      pricePerKm,
      baseFare,
      basePrice,
      finalPrice,
      minimumFare
    }
  });
});

module.exports = router;