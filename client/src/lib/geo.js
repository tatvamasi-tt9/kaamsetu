export function haversineKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function getPosition(options = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude, heading: coords.heading }),
      (error) => reject(error),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000, ...options },
    );
  });
}

export function geoErrorKey(error) {
  if (error?.message === 'unsupported') return 'This browser cannot share your location.';
  if (error?.code === 1) return 'Location is blocked. Allow it in your browser settings to continue.';
  if (error?.code === 3) return 'Finding your location timed out. Please try again.';
  return 'Could not find your location. Please try again.';
}

// Free OpenStreetMap reverse geocoder. Fine for light usage; swap for a paid provider at scale.
const cache = new Map();
export async function reverseGeocode(lat, lng, lang = 'en') {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)},${lang}`;
  if (cache.has(key)) return cache.get(key);
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=${lat}&lon=${lng}&accept-language=${lang === 'hi' ? 'hi,en' : 'en'}`);
    if (!res.ok) throw new Error('geocode');
    const data = await res.json();
    const a = data.address || {};
    const short = [a.road || a.pedestrian || a.neighbourhood, a.suburb || a.neighbourhood || a.village, a.city || a.town || a.state_district]
      .filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 3).join(', ');
    const out = short || data.display_name?.split(',').slice(0, 3).join(',') || '';
    cache.set(key, out);
    return out;
  } catch {
    return '';
  }
}

export const mapsDirectionsUrl = (lat, lng) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
