const crypto = require('crypto');
const Job = require('../Models/job');
const Worker = require('../Models/Worker');
const config = require('../config');
const realtime = require('./realtime');
const { offerView } = require('./serializers');
const { pushJobUpdate } = require('./jobEvents');
const { canDeliverLead, isProActive, recordLeadDeliveries } = require('./subscription');
const { ASSIGNED_STATUSES } = require('../constants');

const { offerTtlMs, searchWindowMs, waveSize, radiusKm, retryDelayMs } = config.dispatch;
const timers = new Map();

const clearTimer = (jobId) => {
  const t = timers.get(String(jobId));
  if (t) clearTimeout(t);
  timers.delete(String(jobId));
};
const schedule = (jobId, ms) => {
  clearTimer(jobId);
  const t = setTimeout(() => tick(jobId).catch((e) => console.error('Dispatch tick failed', e)), ms);
  t.unref?.();
  timers.set(String(jobId), t);
};

async function findCandidates(job) {
  const busy = await Job.distinct('assignedWorker', { status: { $in: ASSIGNED_STATUSES } });
  const rows = await Worker.aggregate([{
    $geoNear: {
      near: { type: 'Point', coordinates: [job.location.longitude, job.location.latitude] },
      key: 'location',
      distanceField: 'distanceMeters',
      maxDistance: radiusKm * 1000,
      spherical: true,
      query: {
        isAvailable: true,
        _id: { $nin: [...busy, ...(job.declinedWorkers || [])] },
        $or: [{ category: job.category }, { categories: job.category }],
      },
    },
  }, { $limit: 40 }]);
  const now = new Date();
  return rows
    .filter((w) => realtime.isWorkerOnline(w.userId) && canDeliverLead(w, now))
    .map((w) => ({ worker: w, km: w.distanceMeters / 1000, pro: isProActive(w, now) }))
    .sort((a, b) => (Number(b.pro) - Number(a.pro)) || (a.km - b.km));
}

function closeOffers(workers, jobId, reason) {
  workers.forEach((w) => realtime.toWorker(w.userId, 'offer:closed', { jobId: String(jobId), reason }));
}

async function workersByIds(ids) {
  return ids?.length ? Worker.find({ _id: { $in: ids } }).select('userId') : [];
}

async function tick(jobId) {
  clearTimer(jobId);
  const job = await Job.findOne({ _id: jobId, status: 'searching' });
  if (!job) return;

  // Offers from the previous wave that nobody answered have timed out.
  if (job.dispatch?.offeredTo?.length) {
    closeOffers(await workersByIds(job.dispatch.offeredTo), job._id, 'timeout');
  }

  if (Date.now() - new Date(job.requestedAt).getTime() > searchWindowMs) {
    job.status = 'no_workers';
    job.dispatch.offeredTo = [];
    job.dispatch.expiresAt = null;
    job.timeline.push({ status: 'no_workers' });
    await job.save();
    await pushJobUpdate(job);
    return;
  }

  const candidates = await findCandidates(job);
  const notified = new Set((job.notifiedWorkers || []).map(String));
  const fresh = candidates.filter((c) => !notified.has(String(c.worker._id)));
  const pool = fresh.length ? fresh : candidates; // second pass: re-offer to those who timed out
  const picked = pool.slice(0, waveSize);

  if (picked.length === 0) {
    job.dispatch.offeredTo = [];
    job.dispatch.expiresAt = null;
    await job.save();
    await pushJobUpdate(job);
    schedule(job._id, retryDelayMs);
    return;
  }

  const expiresAt = new Date(Date.now() + offerTtlMs);
  job.dispatch.round = (job.dispatch.round || 0) + 1;
  job.dispatch.offeredTo = picked.map((p) => p.worker._id);
  job.dispatch.expiresAt = expiresAt;
  const known = new Set(notified);
  const newFreeIds = picked
    .filter((p) => !known.has(String(p.worker._id)) && !p.pro)
    .map((p) => p.worker._id);
  picked.forEach((p) => { if (!known.has(String(p.worker._id))) job.notifiedWorkers.push(p.worker._id); });
  await job.save();
  if (newFreeIds.length) await recordLeadDeliveries(newFreeIds);

  picked.forEach(({ worker, km }) => realtime.toWorker(worker.userId, 'offer:new', { offer: offerView(job, km, expiresAt) }));
  await pushJobUpdate(job);
  schedule(job._id, offerTtlMs + 500);
}

function startDispatch(jobId) {
  schedule(jobId, 0);
}

async function acceptOffer(worker, jobId) {
  const otp = String(crypto.randomInt(0, 10000)).padStart(4, '0');
  const now = new Date();
  const job = await Job.findOneAndUpdate(
    { _id: jobId, status: 'searching', 'dispatch.offeredTo': worker._id },
    {
      $set: {
        status: 'on_the_way',
        assignedWorker: worker._id,
        startOtp: otp,
        otpAttempts: 0,
        acceptedAt: now,
        'dispatch.offeredTo': [],
        'dispatch.expiresAt': null,
        workerLocation: {
          latitude: worker.location.coordinates[1],
          longitude: worker.location.coordinates[0],
          updatedAt: now,
        },
      },
      $push: { timeline: { status: 'on_the_way', at: now } },
    },
    { returnDocument: 'after' },
  );
  if (!job) return null;
  clearTimer(jobId);
  const others = await workersByIds((job.notifiedWorkers || []).filter((id) => String(id) !== String(worker._id)));
  closeOffers(others, jobId, 'taken');
  await pushJobUpdate(job);
  return job;
}

async function declineOffer(worker, jobId) {
  const job = await Job.findOneAndUpdate(
    { _id: jobId, status: 'searching', 'dispatch.offeredTo': worker._id },
    { $pull: { 'dispatch.offeredTo': worker._id }, $addToSet: { declinedWorkers: worker._id } },
    { returnDocument: 'after' },
  );
  if (!job) return null;
  // Everyone in this wave said no — move on straight away instead of waiting for the timeout.
  if (!job.dispatch.offeredTo.length) schedule(jobId, 300);
  return job;
}

// The customer cancelled while workers were still being offered the job.
async function closeAllOffers(job, reason = 'cancelled') {
  clearTimer(job._id);
  closeOffers(await workersByIds(job.notifiedWorkers), job._id, reason);
}

// Worker pulled out after accepting: put the job back in the pool for others.
async function reassign(job, worker, reason) {
  const now = new Date();
  const updated = await Job.findOneAndUpdate(
    { _id: job._id, assignedWorker: worker._id, status: { $in: ['on_the_way', 'arrived'] } },
    {
      $set: { status: 'searching', requestedAt: now, 'dispatch.offeredTo': [], 'dispatch.expiresAt': null, 'dispatch.round': 0 },
      $unset: { assignedWorker: 1, startOtp: 1, workerLocation: 1, acceptedAt: 1, arrivedAt: 1 },
      $addToSet: { declinedWorkers: worker._id },
      $push: { timeline: { status: 'searching', at: now } },
    },
    { returnDocument: 'after' },
  );
  if (!updated) return null;
  await pushJobUpdate(updated, { notice: 'worker_cancelled', reason });
  startDispatch(updated._id);
  return updated;
}

async function retry(job, newBudget) {
  const now = new Date();
  const set = { status: 'searching', requestedAt: now, 'dispatch.round': 0, 'dispatch.offeredTo': [], 'dispatch.expiresAt': null, notifiedWorkers: [], declinedWorkers: [] };
  if (newBudget) set.budget = newBudget;
  const updated = await Job.findOneAndUpdate(
    { _id: job._id, status: 'no_workers' },
    { $set: set, $push: { timeline: { status: 'searching', at: now } } },
    { returnDocument: 'after' },
  );
  if (!updated) return null;
  await pushJobUpdate(updated);
  startDispatch(updated._id);
  return updated;
}

// After a restart, resume matching for jobs that were mid-search.
async function recover() {
  const jobs = await Job.find({ status: 'searching' }).select('_id');
  jobs.forEach((j) => schedule(j._id, 1500));
  if (jobs.length) console.log(`Resumed dispatch for ${jobs.length} job(s)`);
}

module.exports = { startDispatch, acceptOffer, declineOffer, closeAllOffers, reassign, retry, recover, clearTimer };
