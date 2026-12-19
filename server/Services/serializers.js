const { distanceKm, etaMinutes } = require('./geo');
const { isProActive } = require('./subscription');

const PHONE_VISIBLE = ['on_the_way', 'arrived', 'in_progress', 'completed'];

const workerCard = (worker, phone) => worker && ({
  _id: String(worker._id),
  name: worker.name,
  category: worker.category,
  categories: worker.categories,
  profilePhoto: worker.profilePhoto,
  rating: worker.rating,
  ratingCount: worker.ratingCount,
  completedJobs: worker.completedJobs,
  experienceYears: worker.experienceYears,
  startingPrice: worker.startingPrice,
  bio: worker.bio,
  isPro: isProActive(worker),
  ...(phone ? { phone } : {}),
});

const base = (job) => ({
  _id: String(job._id),
  category: job.category,
  description: job.description,
  budget: job.budget,
  status: job.status,
  location: job.location,
  paymentStatus: job.paymentStatus,
  paymentMethod: job.paymentMethod,
  finalAmount: job.finalAmount,
  cancelReason: job.cancelReason,
  messages: job.messages || [],
  timeline: job.timeline || [],
  requestedAt: job.requestedAt,
  acceptedAt: job.acceptedAt,
  arrivedAt: job.arrivedAt,
  startedAt: job.startedAt,
  completedAt: job.completedAt,
  createdAt: job.createdAt,
});

function liveTracking(job) {
  const wl = job.workerLocation;
  if (!wl || wl.latitude == null || job.status !== 'on_the_way') return {};
  const km = distanceKm(wl.latitude, wl.longitude, job.location.latitude, job.location.longitude);
  return { distanceKm: km, etaMinutes: etaMinutes(km) };
}

// What the customer is allowed to see.
function customerView(job, { worker, workerPhone } = {}) {
  const visible = PHONE_VISIBLE.includes(job.status);
  return {
    ...base(job),
    assignedWorker: workerCard(worker, visible ? workerPhone : undefined) || null,
    workerLocation: job.workerLocation?.latitude != null ? job.workerLocation : null,
    ...liveTracking(job),
    otp: ['on_the_way', 'arrived'].includes(job.status) ? job.startOtp : undefined,
    rating: job.rating?.score || job.rating?.skipped ? job.rating : null,
    searching: job.status === 'searching'
      ? { round: job.dispatch?.round || 0, notified: job.notifiedWorkers?.length || 0, expiresAt: job.dispatch?.expiresAt || null }
      : null,
  };
}

// What the worker is allowed to see (never the start PIN).
function workerView(job, { customer } = {}) {
  const visible = ['on_the_way', 'arrived', 'in_progress'].includes(job.status);
  return {
    ...base(job),
    customer: customer ? { name: customer.name || 'Customer', ...(visible ? { phone: customer.mobileNo } : {}) } : null,
    rating: job.rating?.score ? job.rating : null,
  };
}

function offerView(job, km, expiresAt) {
  return {
    _id: String(job._id),
    category: job.category,
    description: job.description,
    budget: job.budget,
    address: job.location.address || '',
    location: { latitude: job.location.latitude, longitude: job.location.longitude },
    distanceKm: km,
    etaMinutes: etaMinutes(km),
    expiresAt,
    offeredAt: new Date(),
  };
}

module.exports = { workerCard, customerView, workerView, offerView };
