const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { authenticate } = require('../Controllers/authController');
const { requireCustomer } = require('../Middleware/roles');
const c = require('../Controllers/jobController');

const createLimiter = rateLimit({
  windowMs: 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please wait a minute.' },
});

router.use(authenticate, requireCustomer);
router.post('/', createLimiter, c.createJob);
router.get('/nearby', c.nearbyWorkers);
router.get('/active', c.getActiveJob);
router.get('/mine', c.getMyJobs);
router.get('/:jobId', c.getJob);
router.patch('/:jobId/cancel', c.cancelJob);
router.post('/:jobId/retry', c.retryJob);
router.post('/:jobId/rating', c.rateJob);

module.exports = router;
