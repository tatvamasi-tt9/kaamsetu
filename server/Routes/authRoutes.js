const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { login, logout, authenticate, serializeUser } = require('../Controllers/authController');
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

router.patch('/profile', authenticate, async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  if (name.length < 2 || name.length > 80) {
    return res.status(400).json({ success: false, message: 'Enter a name between 2 and 80 characters' });
  }
  const user = await User.findByIdAndUpdate(req.user.id, { $set: { name } }, { new: true });
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  if (user.role === 'worker') await Worker.updateOne({ userId: user._id }, { $set: { name } });
  return res.status(200).json({ success: true, user: await serializeUser(user) });
});

module.exports = router;
