const { AVG_SPEED_KMPH } = require('../constants');

const toRad = (d) => (d * Math.PI) / 180;

function distanceKm(aLat, aLng, bLat, bLng) {
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

const etaMinutes = (km) => Math.max(1, Math.round((km / AVG_SPEED_KMPH) * 60));

const validLat = (v) => Number.isFinite(v) && v >= -90 && v <= 90;
const validLng = (v) => Number.isFinite(v) && v >= -180 && v <= 180;

module.exports = { distanceKm, etaMinutes, validLat, validLng };
