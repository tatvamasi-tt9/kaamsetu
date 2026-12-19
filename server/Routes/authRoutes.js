const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { login, logout, authenticate, serializeUser, COOKIE_OPTIONS } = require('../Controllers/authController');
const { validLat, validLng } = require('../Services/geo');
const { ACTIVE_STATUSES } = require('../constants');
const Job = require('../Models/job');
const User = require('../Models/User');
const Worker = require('../Models/Worker');

const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in a few minutes.' },
});

router.post('/login', loginLimiter, login);
router.post('/logout', logout);

router.get('/me', authenticate, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(401).json({ success: false, authenticated: false, message: 'User not found' });
  return res.status(200).json({ success: true, authenticated: true, user: await serializeUser(user) });
});

function parseAddress(body = {}, requireCoords = false) {
  const raw = body.address && typeof body.address === 'object' ? body.address : body;
  const line = typeof raw.line === 'string' ? raw.line.trim().slice(0, 240) : '';
  const pincode = typeof raw.pincode === 'string' ? raw.pincode.trim() : '';
  const city = typeof raw.city === 'string' ? raw.city.trim().slice(0, 80) : '';
  const lat = raw.latitude != null && raw.latitude !== '' ? Number(raw.latitude) : null;
  const lng = raw.longitude != null && raw.longitude !== '' ? Number(raw.longitude) : null;
  if (line.length < 3) return { error: 'Enter your full address (at least 3 characters)' };
  if (!/^\d{6}$/.test(pincode)) return { error: 'Enter a valid 6-digit PIN code' };
  if (requireCoords && (lat == null || lng == null)) {
    return { error: 'Pinpoint your address location on the map' };
  }
  if ((lat != null || lng != null) && (!validLat(lat) || !validLng(lng))) {
    return { error: 'Invalid location coordinates' };
  }
  return { address: { line, pincode, city, latitude: lat, longitude: lng } };
}

router.post('/onboarding', authenticate, async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  if (name.length < 2 || name.length > 80) {
    return res.status(400).json({ success: false, message: 'Enter your full name (2 to 80 characters)' });
  }
  const parsed = parseAddress(req.body, true);
  if (parsed.error) return res.status(400).json({ success: false, message: parsed.error });

  const user = await User.findByIdAndUpdate(
    req.user.id,
    { $set: { name, address: parsed.address, profileCompleted: true } },
    { new: true },
  );
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  return res.status(200).json({ success: true, user: await serializeUser(user) });
});

router.patch('/profile', authenticate, async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  if (name.length < 2 || name.length > 80) {
    return res.status(400).json({ success: false, message: 'Enter a name between 2 and 80 characters' });
  }
  const update = { name };
  if (req.body?.address !== undefined) {
    const parsed = parseAddress(req.body);
    if (parsed.error) return res.status(400).json({ success: false, message: parsed.error });
    update.address = parsed.address;
  }
  const user = await User.findByIdAndUpdate(req.user.id, { $set: update }, { new: true });
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  if (user.role === 'worker') await Worker.updateOne({ userId: user._id }, { $set: { name } });
  return res.status(200).json({ success: true, user: await serializeUser(user) });
});

router.delete('/account', authenticate, async (req, res) => {
  const activeJob = await Job.exists({ userId: req.user.id, status: { $in: ACTIVE_STATUSES } });
  if (activeJob) {
    return res.status(409).json({ success: false, message: 'Finish or cancel your active request before deleting your account' });
  }
  await Worker.deleteOne({ userId: req.user.id });
  await User.findByIdAndDelete(req.user.id);
  res.clearCookie('token', { httpOnly: true, secure: COOKIE_OPTIONS.secure, sameSite: COOKIE_OPTIONS.sameSite });
  return res.status(200).json({ success: true, message: 'Account deleted' });
});

module.exports = router;
