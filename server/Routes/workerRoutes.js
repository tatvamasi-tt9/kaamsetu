const express = require('express');
const router = express.Router();
const { authenticate } = require('../Controllers/authController');
const { requireWorker } = require('../Middleware/roles');
const c = require('../Controllers/workerController');

router.post('/onboarding', authenticate, c.completeOnboarding);

router.get('/desk', authenticate, requireWorker, c.getDesk);
router.patch('/availability', authenticate, requireWorker, c.setAvailability);
router.patch('/profile', authenticate, requireWorker, c.updateProfile);
router.get('/earnings', authenticate, requireWorker, c.getEarnings);
router.get('/jobs', authenticate, requireWorker, c.getJobs);
router.get('/subscription', authenticate, requireWorker, c.getSubscription);
router.post('/subscription/subscribe', authenticate, requireWorker, c.subscribeToPlan);
router.post('/offers/:jobId/accept', authenticate, requireWorker, c.respondToOffer('accept'));
router.post('/offers/:jobId/decline', authenticate, requireWorker, c.respondToOffer('decline'));
router.patch('/jobs/:jobId/advance', authenticate, requireWorker, c.advanceJob);
router.patch('/jobs/:jobId/collect-cash', authenticate, requireWorker, c.collectCash);
router.patch('/jobs/:jobId/cancel', authenticate, requireWorker, c.cancelAssigned);

router.get('/:workerId', authenticate, c.getWorker);

module.exports = router;
