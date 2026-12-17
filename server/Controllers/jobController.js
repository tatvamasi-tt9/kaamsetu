const mongoose = require('mongoose');
const Job = require('../Models/job');
const Worker = require('../Models/Worker');
const realtime = require('../Services/realtime');
const dispatcher = require('../Services/dispatcher');
const { hydrate, pushJobUpdate, customerPayload } = require('../Services/jobEvents');
const { distanceKm, etaMinutes, validLat, validLng } = require('../Services/geo');
const { CATEGORIES, ACTIVE_STATUSES, MIN_BUDGET, MAX_BUDGET } = require('../constants');

const badId = (res) => res.status(400).json({ success: false, message: 'Invalid job ID' });
const fail = (res, code, message, extra = {}) => res.status(code).json({ success: false, message, ...extra });

// "Needs the customer's attention": in flight, or finished but not yet paid / rated.
const attentionFilter = (userId) => ({
  userId,
  $or: [
    { status: { $in: ACTIVE_STATUSES } },
    { status: 'no_workers' },
    { status: 'completed', $or: [{ paymentStatus: { $ne: 'paid' } }, { 'rating.score': null, 'rating.skipped': { $ne: true } }] },
  ],
});

const createJob = async (req, res) => {
  const { category, description, budget, latitude, longitude, address } = req.body || {};
  if (!CATEGORIES.includes(category)) return fail(res, 400, 'Choose a valid category');
  if (typeof description !== 'string' || description.trim().length < 5) return fail(res, 400, 'Describe the work in a few words');
  const amount = Number(budget);
  if (!Number.isFinite(amount) || amount < MIN_BUDGET || amount > MAX_BUDGET) {
    return fail(res, 400, `Budget must be between ₹${MIN_BUDGET} and ₹${MAX_BUDGET}`);
  }
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (latitude == null || longitude == null || !validLat(lat) || !validLng(lng)) return fail(res, 400, 'A valid job location is required');

  const existing = await Job.findOne({ userId: req.user.id, status: { $in: ACTIVE_STATUSES } }).select('_id');
  if (existing) return fail(res, 409, 'You already have an active request', { jobId: existing._id });

  const now = new Date();
  const job = await Job.create({
    userId: req.user.id,
    category,
    description: description.trim().slice(0, 600),
    budget: Math.round(amount),
    location: { latitude: lat, longitude: lng, address: typeof address === 'string' ? address.trim().slice(0, 240) : undefined },
    status: 'searching',
    requestedAt: now,
    timeline: [{ status: 'searching', at: now }],
  });
  dispatcher.startDispatch(job._id);
  const data = await hydrate(job);
  return res.status(201).json({ success: true, job: customerPayload(data) });
};

// Anonymous view of online workers close to a point, used for the map on the booking screen.
const nearbyWorkers = async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const { category } = req.query;
  if (!validLat(lat) || !validLng(lng)) return fail(res, 400, 'lat and lng are required');
  const query = { isAvailable: true };
  if (category && CATEGORIES.includes(category)) query.$or = [{ category }, { categories: category }];

  const rows = await Worker.aggregate([{
    $geoNear: { near: { type: 'Point', coordinates: [lng, lat] }, key: 'location', distanceField: 'm', maxDistance: 10000, spherical: true, query },
  }, { $limit: 30 }]);
  const online = rows.filter((w) => realtime.isWorkerOnline(w.userId));
  const busy = await Job.distinct('assignedWorker', { status: { $in: ['on_the_way', 'arrived', 'in_progress'] } });
  const busySet = new Set(busy.map(String));
  const free = online.filter((w) => !busySet.has(String(w._id)));
  return res.json({
    success: true,
    count: free.length,
    nearestEtaMinutes: free.length ? etaMinutes(free[0].m / 1000) : null,
    // Rounded to ~100 m so exact positions are never exposed before a job is assigned.
    workers: free.map((w) => ({
      lat: Math.round(w.location.coordinates[1] * 1000) / 1000,
      lng: Math.round(w.location.coordinates[0] * 1000) / 1000,
    })),
  });
};

const getActiveJob = async (req, res) => {
  const job = await Job.findOne(attentionFilter(req.user.id)).sort({ createdAt: -1 }).select('_id');
  if (!job) return res.json({ success: true, job: null });
  return res.json({ success: true, job: customerPayload(await hydrate(job)) });
};

const getMyJobs = async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 30, 100);
  const before = req.query.before ? new Date(req.query.before) : null;
  const filter = { userId: req.user.id };
  if (before && !Number.isNaN(before.getTime())) filter.createdAt = { $lt: before };
  const jobs = await Job.find(filter).sort({ createdAt: -1 }).limit(limit);
  const workers = await Worker.find({ _id: { $in: jobs.map((j) => j.assignedWorker).filter(Boolean) } });
  const byId = new Map(workers.map((w) => [String(w._id), w]));
  const { customerView } = require('../Services/serializers');
  return res.json({
    success: true,
    jobs: jobs.map((j) => customerView(j, { worker: byId.get(String(j.assignedWorker)) })),
    hasMore: jobs.length === limit,
  });
};

const getJob = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.jobId)) return badId(res);
  const job = await Job.findOne({ _id: req.params.jobId, userId: req.user.id }).select('_id');
  if (!job) return fail(res, 404, 'Job not found');
  return res.json({ success: true, job: customerPayload(await hydrate(job)) });
};

const cancelJob = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.jobId)) return badId(res);
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 120) : '';
  const now = new Date();
  const before = await Job.findOne({ _id: req.params.jobId, userId: req.user.id });
  if (!before) return fail(res, 404, 'Job not found');

  const cancelled = await Job.findOneAndUpdate(
    { _id: before._id, status: { $in: ['searching', 'no_workers', 'on_the_way', 'arrived'] } },
    { $set: { status: 'cancelled_by_customer', cancelReason: reason || undefined, 'dispatch.offeredTo': [], 'dispatch.expiresAt': null }, $push: { timeline: { status: 'cancelled_by_customer', at: now } } },
    { returnDocument: 'after' },
  );
  if (!cancelled) {
    return fail(res, 409, before.status === 'in_progress'
      ? 'Work has already started, so this request can no longer be cancelled'
      : 'This request can no longer be cancelled', { status: before.status });
  }
  await dispatcher.closeAllOffers(cancelled);
  await pushJobUpdate(cancelled);
  return res.json({ success: true, job: customerPayload(await hydrate(cancelled)) });
};

// "No workers found" → try again, optionally with a higher budget.
const retryJob = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.jobId)) return badId(res);
  const job = await Job.findOne({ _id: req.params.jobId, userId: req.user.id });
  if (!job) return fail(res, 404, 'Job not found');
  let budget;
  if (req.body?.budget != null) {
    budget = Math.round(Number(req.body.budget));
    if (!Number.isFinite(budget) || budget < MIN_BUDGET || budget > MAX_BUDGET) return fail(res, 400, 'Invalid budget');
  }
  const updated = await dispatcher.retry(job, budget);
  if (!updated) return fail(res, 409, 'This request is not waiting to be retried');
  return res.json({ success: true, job: customerPayload(await hydrate(updated)) });
};

const rateJob = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.jobId)) return badId(res);
  const { score, comment, skip } = req.body || {};
  const set = {};
  if (skip) {
    set['rating.skipped'] = true;
  } else {
    const value = Number(score);
    if (!Number.isInteger(value) || value < 1 || value > 5) return fail(res, 400, 'Rating must be 1 to 5 stars');
    set['rating.score'] = value;
    set['rating.comment'] = typeof comment === 'string' ? comment.trim().slice(0, 400) : '';
  }
  set['rating.at'] = new Date();
  const job = await Job.findOneAndUpdate(
    { _id: req.params.jobId, userId: req.user.id, status: 'completed', 'rating.score': null, 'rating.skipped': { $ne: true } },
    { $set: set },
    { returnDocument: 'after' },
  );
  if (!job) return fail(res, 409, 'This job cannot be rated (already rated, or not completed)');
  if (job.rating?.score && job.assignedWorker) {
    // Running average without re-reading every past job.
    await Worker.updateOne({ _id: job.assignedWorker }, [{
      $set: {
        rating: { $round: [{ $divide: [{ $add: [{ $multiply: ['$rating', '$ratingCount'] }, job.rating.score] }, { $add: ['$ratingCount', 1] }] }, 2] },
        ratingCount: { $add: ['$ratingCount', 1] },
      },
    }], { updatePipeline: true });
  }
  await pushJobUpdate(job);
  return res.json({ success: true, job: customerPayload(await hydrate(job)) });
};

module.exports = { createJob, nearbyWorkers, getActiveJob, getMyJobs, getJob, cancelJob, retryJob, rateJob, attentionFilter };
