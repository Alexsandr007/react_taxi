// Утилиты для работы с расстояниями и геолокацией

class DistanceCalculator {
  // Расчет расстояния между двумя точками (формула гаверсинусов)
  static calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Радиус Земли в км
    const dLat = this.toRad(lat2 - lat1);
    const dLon = this.toRad(lon2 - lon1);
    
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    
    return distance;
  }

  // Конвертация градусов в радианы
  static toRad(degrees) {
    return degrees * (Math.PI / 180);
  }

  // Конвертация радианов в градусы
  static toDeg(radians) {
    return radians * (180 / Math.PI);
  }

  // Расчет начального азимута
  static calculateBearing(lat1, lon1, lat2, lon2) {
    const φ1 = this.toRad(lat1);
    const φ2 = this.toRad(lat2);
    const Δλ = this.toRad(lon2 - lon1);

    const y = Math.sin(Δλ) * Math.cos(φ2);
    const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
    const θ = Math.atan2(y, x);

    return (this.toDeg(θ) + 360) % 360;
  }

  // Расчет промежуточной точки на расстоянии fraction от start к end
  static intermediatePoint(lat1, lon1, lat2, lon2, fraction) {
    const φ1 = this.toRad(lat1);
    const λ1 = this.toRad(lon1);
    const φ2 = this.toRad(lat2);
    const λ2 = this.toRad(lon2);

    const δ = this.calculateDistance(lat1, lon1, lat2, lon2) / 6371; // угловое расстояние в радианах

    const a = Math.sin((1 - fraction) * δ) / Math.sin(δ);
    const b = Math.sin(fraction * δ) / Math.sin(δ);

    const x = a * Math.cos(φ1) * Math.cos(λ1) + b * Math.cos(φ2) * Math.cos(λ2);
    const y = a * Math.cos(φ1) * Math.sin(λ1) + b * Math.cos(φ2) * Math.sin(λ2);
    const z = a * Math.sin(φ1) + b * Math.sin(φ2);

    const φ3 = Math.atan2(z, Math.sqrt(x * x + y * y));
    const λ3 = Math.atan2(y, x);

    return {
      lat: this.toDeg(φ3),
      lng: this.toDeg(λ3)
    };
  }

  // Проверка, находится ли точка в пределах полигона
  static isPointInPolygon(point, polygon) {
    const x = point.lng;
    const y = point.lat;
    
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].lng, yi = polygon[i].lat;
      const xj = polygon[j].lng, yj = polygon[j].lat;
      
      const intersect = ((yi > y) !== (yj > y)) &&
        (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
      
      if (intersect) inside = !inside;
    }
    
    return inside;
  }

  // Расчет площади полигона (в кв. км)
  static calculatePolygonArea(polygon) {
    if (polygon.length < 3) return 0;

    let area = 0;
    const R = 6371; // Радиус Земли в км

    for (let i = 0; i < polygon.length; i++) {
      const j = (i + 1) % polygon.length;
      
      const φ1 = this.toRad(polygon[i].lat);
      const φ2 = this.toRad(polygon[j].lat);
      const Δλ = this.toRad(polygon[j].lng - polygon[i].lng);
      
      area += Δλ * (2 + Math.sin(φ1) + Math.sin(φ2));
    }

    area = Math.abs(area * R * R / 2);
    return area;
  }

  // Форматирование расстояния
  static formatDistance(distanceKm, unit = 'km') {
    if (unit === 'km') {
      if (distanceKm < 1) {
        return `${Math.round(distanceKm * 1000)} м`;
      }
      return `${distanceKm.toFixed(1)} км`;
    } else if (unit === 'miles') {
      const miles = distanceKm * 0.621371;
      if (miles < 1) {
        return `${Math.round(miles * 1760)} ярдов`;
      }
      return `${miles.toFixed(1)} миль`;
    }
    
    return `${distanceKm.toFixed(1)} км`;
  }

  // Форматирование времени
  static formatDuration(minutes) {
    if (minutes < 60) {
      return `${Math.round(minutes)} мин`;
    }
    
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = Math.round(minutes % 60);
    
    if (remainingMinutes === 0) {
      return `${hours} ч`;
    }
    
    return `${hours} ч ${remainingMinutes} мин`;
  }
}

module.exports = DistanceCalculator;