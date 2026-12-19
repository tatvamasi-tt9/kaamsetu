const mongoose = require('mongoose');
const Worker = require('../Models/Worker');
const Job = require('../Models/job');
const User = require('../Models/User');
const realtime = require('../Services/realtime');
const dispatcher = require('../Services/dispatcher');
const { hydrate, pushJobUpdate, workerPayload } = require('../Services/jobEvents');
const { offerView, workerView } = require('../Services/serializers');
const { distanceKm, validLat, validLng } = require('../Services/geo');
const { syncSubscriptionState, formatSummary, getSubscriptionDetails, activateProSubscription } = require('../Services/subscription');
const { serializeUser } = require('./authController');
const { CATEGORIES, ASSIGNED_STATUSES } = require('../constants');

const fail = (res, code, message, extra = {}) => res.status(code).json({ success: false, message, ...extra });
const validId = (id) => mongoose.isValidObjectId(id);
const PHOTO_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const IST_TZ = 'Asia/Kolkata';

// ---------- state / offers ----------

// Everything the worker app needs to restore its screen after a reload.
const getDesk = async (req, res) => {
  const w = await syncSubscriptionState(req.worker);
  const activeJob = await Job.findOne({ assignedWorker: w._id, $or: [{ status: { $in: ASSIGNED_STATUSES } }, { status: 'completed', paymentStatus: { $ne: 'paid' } }] }).sort({ createdAt: -1 });
  const pending = await Job.find({ status: 'searching', 'dispatch.offeredTo': w._id, 'dispatch.expiresAt': { $gt: new Date() } });
  return res.json({
    success: true,
    isAvailable: w.isAvailable,
    location: { latitude: w.location.coordinates[1], longitude: w.location.coordinates[0] },
    subscription: formatSummary(w),
    activeJob: activeJob ? workerPayload(await hydrate(activeJob)) : null,
    offers: pending.map((job) => offerView(job, distanceKm(w.location.coordinates[1], w.location.coordinates[0], job.location.latitude, job.location.longitude), job.dispatch.expiresAt)),
  });
};

const setAvailability = async (req, res) => {
  const { isAvailable } = req.body || {};
  if (typeof isAvailable !== 'boolean') return fail(res, 400, 'isAvailable must be a boolean');
  if (isAvailable && !realtime.isWorkerOnline(req.user.id)) return fail(res, 409, 'Live connection not ready. Check your internet and try again.');
  req.worker.isAvailable = isAvailable;
  await req.worker.save();
  realtime.toWorker(req.user.id, 'worker:state', { isAvailable });
  return res.json({ success: true, isAvailable });
};

const respondToOffer = (decision) => async (req, res) => {
  if (!validId(req.params.jobId)) return fail(res, 400, 'Invalid job ID');
  if (decision === 'accept') {
    const busy = await Job.exists({ assignedWorker: req.worker._id, status: { $in: ASSIGNED_STATUSES } });
    if (busy) return fail(res, 409, 'Finish your current job first');
    const job = await dispatcher.acceptOffer(req.worker, req.params.jobId);
    if (!job) return fail(res, 409, 'Too late — this job was taken or cancelled');
    return res.json({ success: true, job: workerPayload(await hydrate(job)) });
  }
  await dispatcher.declineOffer(req.worker, req.params.jobId);
  return res.json({ success: true });
};

// ---------- active job lifecycle ----------

const NEXT = { on_the_way: 'arrived', arrived: 'in_progress', in_progress: 'completed' };
const STAMP = { arrived: 'arrivedAt', in_progress: 'startedAt', completed: 'completedAt' };
const MAX_OTP_ATTEMPTS = 5;

const advanceJob = async (req, res) => {
  if (!validId(req.params.jobId)) return fail(res, 400, 'Invalid job ID');
  const job = await Job.findOne({ _id: req.params.jobId, assignedWorker: req.worker._id }).select('+startOtp');
  if (!job) return fail(res, 404, 'Job not found');
  const next = NEXT[job.status];
  if (!next) return fail(res, 409, 'This job has no further steps', { status: job.status });

  if (next === 'in_progress') {
    if (job.otpAttempts >= MAX_OTP_ATTEMPTS) return fail(res, 429, 'Too many wrong PINs. Ask the customer to call support or cancel.');
    if (String(req.body?.otp || '') !== job.startOtp) {
      await Job.updateOne({ _id: job._id }, { $inc: { otpAttempts: 1 } });
      return fail(res, 400, `Wrong PIN. ${Math.max(0, MAX_OTP_ATTEMPTS - job.otpAttempts - 1)} attempt(s) left.`);
    }
  }

  const now = new Date();
  const set = { status: next, [STAMP[next]]: now };
  if (next === 'completed') Object.assign(set, { finalAmount: job.budget, paymentStatus: 'pending', paymentMethod: 'cash' });
  const updated = await Job.findOneAndUpdate(
    { _id: job._id, assignedWorker: req.worker._id, status: job.status },
    { $set: set, $push: { timeline: { status: next, at: now } } },
    { returnDocument: 'after' },
  );
  if (!updated) return fail(res, 409, 'Job changed. Refresh and try again.');
  if (next === 'completed') await Worker.updateOne({ _id: req.worker._id }, { $inc: { completedJobs: 1 } });
  await pushJobUpdate(updated);
  return res.json({ success: true, job: workerPayload(await hydrate(updated)) });
};

// Cash is the only payment method for now: the worker confirms they received it.
const collectCash = async (req, res) => {
  if (!validId(req.params.jobId)) return fail(res, 400, 'Invalid job ID');
  const job = await Job.findOneAndUpdate(
    { _id: req.params.jobId, assignedWorker: req.worker._id, status: 'completed', paymentStatus: 'pending' },
    { $set: { paymentStatus: 'paid', paymentMethod: 'cash' } },
    { returnDocument: 'after' },
  );
  if (!job) return fail(res, 409, 'Nothing to collect for this job');
  await pushJobUpdate(job);
  return res.json({ success: true, job: workerPayload(await hydrate(job)) });
};

const cancelAssigned = async (req, res) => {
  if (!validId(req.params.jobId)) return fail(res, 400, 'Invalid job ID');
  const job = await Job.findOne({ _id: req.params.jobId, assignedWorker: req.worker._id });
  if (!job) return fail(res, 404, 'Job not found');
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 120) : '';
  const updated = await dispatcher.reassign(job, req.worker, reason);
  if (!updated) return fail(res, 409, 'This job can no longer be cancelled', { status: job.status });
  // The job goes back to the pool; the worker simply sees it disappear from their desk.
  realtime.toWorker(req.user.id, 'job:update', { job: { ...workerView(job), status: 'cancelled_by_worker' } });
  return res.json({ success: true });
};

// ---------- history & earnings ----------

const getJobs = async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 30, 100);
  const filter = { assignedWorker: req.worker._id };
  if (req.query.before && !Number.isNaN(new Date(req.query.before).getTime())) filter.createdAt = { $lt: new Date(req.query.before) };
  const jobs = await Job.find(filter).sort({ createdAt: -1 }).limit(limit);
  return res.json({ success: true, jobs: jobs.map((j) => workerView(j)), hasMore: jobs.length === limit });
};

const istStartOfDay = (offsetDays = 0) => {
  const IST_OFFSET_MS = 5.5 * 3600 * 1000;
  const shifted = new Date(Date.now() + IST_OFFSET_MS);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - IST_OFFSET_MS + offsetDays * 86400000);
};

const getEarnings = async (req, res) => {
  const match = { assignedWorker: req.worker._id, status: 'completed', paymentStatus: 'paid' };
  const weekStart = istStartOfDay(-6);
  const [totals, daily, recent] = await Promise.all([
    Job.aggregate([{ $match: match }, { $group: { _id: null, amount: { $sum: '$finalAmount' }, jobs: { $sum: 1 } } }]),
    Job.aggregate([
      { $match: { ...match, completedAt: { $gte: weekStart } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$completedAt', timezone: IST_TZ } }, amount: { $sum: '$finalAmount' }, jobs: { $sum: 1 } } },
    ]),
    Job.find(match).sort({ completedAt: -1 }).limit(10).select('category finalAmount completedAt location.address'),
  ]);
  const byDay = new Map(daily.map((d) => [d._id, d]));
  const series = Array.from({ length: 7 }, (_, i) => {
    const start = istStartOfDay(-6 + i);
    const key = new Date(start.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
    const row = byDay.get(key);
    return { date: key, amount: row?.amount || 0, jobs: row?.jobs || 0 };
  });
  const today = series[6];
  return res.json({
    success: true,
    today: { amount: today.amount, jobs: today.jobs },
    week: { amount: series.reduce((s, d) => s + d.amount, 0), jobs: series.reduce((s, d) => s + d.jobs, 0) },
    total: { amount: totals[0]?.amount || 0, jobs: totals[0]?.jobs || 0 },
    daily: series,
    recent,
    rating: req.worker.rating,
    ratingCount: req.worker.ratingCount,
  });
};

// ---------- profile ----------

function validateProfile(body, { partial } = {}) {
  const out = {};
  const { name, categories, experienceYears, latitude, longitude, profilePhoto, startingPrice, bio } = body || {};
  if (!partial || name !== undefined) {
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) return { error: 'Enter your name (2–80 characters)' };
    out.name = name.trim();
  }
  if (!partial || categories !== undefined) {
    if (!Array.isArray(categories) || categories.length === 0 || categories.length > 4 || categories.some((c) => !CATEGORIES.includes(c))) {
      return { error: 'Choose 1 to 4 valid work categories' };
    }
    out.categories = [...new Set(categories)];
  }
  if (!partial || experienceYears !== undefined) {
    const years = Number(experienceYears);
    if (experienceYears === '' || experienceYears == null || !Number.isInteger(years) || years < 0 || years > 60) return { error: 'Experience must be a whole number from 0 to 60' };
    out.experienceYears = years;
  }
  if (startingPrice !== undefined && startingPrice !== '') {
    const price = Number(startingPrice);
    if (!Number.isFinite(price) || price < 0 || price > 100000) return { error: 'Minimum charge must be between ₹0 and ₹100000' };
    out.startingPrice = Math.round(price);
  }
  if (bio !== undefined) {
    if (typeof bio !== 'string' || bio.length > 400) return { error: 'About text can be up to 400 characters' };
    out.bio = bio.trim();
  }
  if (latitude !== undefined || longitude !== undefined || !partial) {
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (latitude == null || longitude == null || latitude === '' || longitude === '' || !validLat(lat) || !validLng(lng)) return { error: 'Your current location is required' };
    out.location = { type: 'Point', coordinates: [lng, lat] };
  }
  if (profilePhoto) {
    if (typeof profilePhoto !== 'string' || profilePhoto.length > 1_500_000 || !PHOTO_RE.test(profilePhoto)) return { error: 'Photo must be a PNG, JPEG or WebP under 1 MB' };
    out.profilePhoto = profilePhoto;
  }
  return { value: out };
}

const completeOnboarding = async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return fail(res, 404, 'User account not found');
  if (user.role !== 'worker') return fail(res, 403, 'Only worker accounts can complete worker onboarding');
  const { value, error } = validateProfile(req.body);
  if (error) return fail(res, 400, error);

  const worker = (await Worker.findOne({ userId: user._id })) || new Worker({ userId: user._id });
  Object.assign(worker, value, { category: value.categories[0], experience: `${value.experienceYears} years` });
  await worker.save();
  user.name = value.name;
  user.workerProfile.categories = value.categories;
  user.workerProfile.experience = value.experienceYears;
  user.profileCompleted = true;
  await user.save();
  return res.json({ success: true, user: await serializeUser(user) });
};

const updateProfile = async (req, res) => {
  const { value, error } = validateProfile(req.body, { partial: true });
  if (error) return fail(res, 400, error);
  const w = req.worker;
  Object.assign(w, value);
  if (value.categories) w.category = value.categories[0];
  if (value.experienceYears != null) w.experience = `${value.experienceYears} years`;
  await w.save();
  const user = await User.findById(req.user.id);
  if (value.name) user.name = value.name;
  if (value.categories) user.workerProfile.categories = value.categories;
  if (value.experienceYears != null) user.workerProfile.experience = value.experienceYears;
  await user.save();
  return res.json({ success: true, user: await serializeUser(user) });
};

const getWorker = async (req, res) => {
  if (!validId(req.params.workerId)) return fail(res, 400, 'Invalid worker ID');
  const worker = await Worker.findById(req.params.workerId)
    .select('name category categories profilePhoto rating ratingCount completedJobs experience experienceYears startingPrice bio');
  if (!worker) return fail(res, 404, 'Worker not found');
  return res.json({ success: true, worker });
};

const getSubscription = async (req, res) => {
  const details = await getSubscriptionDetails(req.worker);
  return res.json({ success: true, ...details });
};

const subscribeToPlan = async (req, res) => {
  const planId = String(req.body?.plan || 'pro').toLowerCase();
  if (planId !== 'pro') return fail(res, 400, 'Select the Pro plan to upgrade');
  const result = await activateProSubscription(req.worker, { paymentMethod: 'simulated' });
  return res.status(200).json({ success: true, message: 'Pro subscription activated', ...result });
};

module.exports = {
  getDesk, setAvailability, respondToOffer, advanceJob, collectCash, cancelAssigned,
  getJobs, getEarnings, completeOnboarding, updateProfile, getWorker,
  getSubscription, subscribeToPlan,
};
