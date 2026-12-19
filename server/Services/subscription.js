const crypto = require('crypto');
const Worker = require('../Models/Worker');
const SubscriptionHistory = require('../Models/SubscriptionHistory');
const { FREE_MONTHLY_LEAD_LIMIT, SUBSCRIPTION_PLANS } = require('../constants');

function currentMonthKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).format(date).slice(0, 7);
}

function isProActive(worker, now = new Date()) {
  const sub = worker?.subscription;
  return Boolean(sub?.plan === 'pro' && sub?.status === 'active' && sub?.expiresAt && new Date(sub.expiresAt) > now);
}

function leadsUsedForMonth(worker, month = currentMonthKey()) {
  if (!worker?.leadUsage || worker.leadUsage.month !== month) return 0;
  return worker.leadUsage.count || 0;
}

function canDeliverLead(worker, now = new Date()) {
  if (isProActive(worker, now)) return true;
  return leadsUsedForMonth(worker, currentMonthKey(now)) < FREE_MONTHLY_LEAD_LIMIT;
}

// Reverts expired Pro subscriptions to Free and resets lead counters on a new month.
async function syncSubscriptionState(worker) {
  if (!worker) return worker;
  const now = new Date();
  const month = currentMonthKey(now);
  let dirty = false;

  if (!worker.subscription) {
    worker.subscription = { plan: 'free', status: 'active', startedAt: null, expiresAt: null };
    dirty = true;
  }

  if (worker.subscription.plan === 'pro' && (!worker.subscription.expiresAt || new Date(worker.subscription.expiresAt) <= now)) {
    await SubscriptionHistory.updateMany(
      { workerId: worker._id, plan: 'pro', status: 'active' },
      { $set: { status: 'expired' } },
    );
    worker.subscription.plan = 'free';
    worker.subscription.status = 'active';
    worker.subscription.expiresAt = null;
    dirty = true;
  }

  if (!worker.leadUsage || worker.leadUsage.month !== month) {
    worker.leadUsage = { month, count: 0 };
    dirty = true;
  }

  if (dirty) await worker.save();
  return worker;
}

function formatSummary(worker) {
  const now = new Date();
  const month = currentMonthKey(now);
  const pro = isProActive(worker, now);
  const plan = pro ? 'pro' : 'free';
  const leadsUsed = leadsUsedForMonth(worker, month);
  return {
    plan,
    isPro: pro,
    status: worker.subscription?.status || 'active',
    startedAt: worker.subscription?.startedAt || null,
    expiresAt: pro ? worker.subscription?.expiresAt || null : null,
    month,
    leadsUsed,
    monthlyLeadLimit: pro ? null : FREE_MONTHLY_LEAD_LIMIT,
    leadsRemaining: pro ? null : Math.max(0, FREE_MONTHLY_LEAD_LIMIT - leadsUsed),
  };
}

async function getSubscriptionDetails(worker) {
  await syncSubscriptionState(worker);
  const history = await SubscriptionHistory.find({ workerId: worker._id }).sort({ createdAt: -1 }).limit(20).lean();
  return {
    subscription: formatSummary(worker),
    plans: Object.values(SUBSCRIPTION_PLANS),
    history: history.map((h) => ({
      _id: String(h._id),
      plan: h.plan,
      amount: h.amount,
      currency: h.currency,
      status: h.status,
      paymentMethod: h.paymentMethod,
      paymentRef: h.paymentRef,
      startedAt: h.startedAt,
      expiresAt: h.expiresAt,
      createdAt: h.createdAt,
    })),
  };
}

// Modular activation entry point — can be called by simulated checkout or a Razorpay webhook/verify handler later.
async function activateProSubscription(worker, { paymentMethod = 'simulated', paymentRef } = {}) {
  await syncSubscriptionState(worker);
  const now = new Date();
  const base = isProActive(worker, now) ? new Date(worker.subscription.expiresAt) : now;
  const expiresAt = new Date(base.getTime() + SUBSCRIPTION_PLANS.pro.durationDays * 24 * 60 * 60 * 1000);
  const ref = paymentRef || `SIM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  await SubscriptionHistory.updateMany(
    { workerId: worker._id, status: 'active' },
    { $set: { status: 'expired' } },
  );

  const historyItem = await SubscriptionHistory.create({
    workerId: worker._id,
    userId: worker.userId,
    plan: 'pro',
    amount: SUBSCRIPTION_PLANS.pro.price,
    currency: 'INR',
    status: 'active',
    paymentMethod,
    paymentRef: ref,
    startedAt: now,
    expiresAt,
  });

  worker.subscription = {
    plan: 'pro',
    status: 'active',
    startedAt: now,
    expiresAt,
  };
  await worker.save();

  return {
    subscription: formatSummary(worker),
    historyItem: {
      _id: String(historyItem._id),
      plan: historyItem.plan,
      amount: historyItem.amount,
      currency: historyItem.currency,
      status: historyItem.status,
      paymentMethod: historyItem.paymentMethod,
      paymentRef: historyItem.paymentRef,
      startedAt: historyItem.startedAt,
      expiresAt: historyItem.expiresAt,
      createdAt: historyItem.createdAt,
    },
  };
}

async function recordLeadDeliveries(workerIds, now = new Date()) {
  if (!workerIds?.length) return;
  const month = currentMonthKey(now);
  await Promise.all(workerIds.map(async (id) => {
    const res = await Worker.updateOne(
      { _id: id, 'leadUsage.month': month },
      { $inc: { 'leadUsage.count': 1 } },
    );
    if (res.matchedCount === 0) {
      await Worker.updateOne(
        { _id: id },
        { $set: { leadUsage: { month, count: 1 } } },
      );
    }
  }));
}

module.exports = {
  currentMonthKey,
  isProActive,
  leadsUsedForMonth,
  canDeliverLead,
  syncSubscriptionState,
  formatSummary,
  getSubscriptionDetails,
  activateProSubscription,
  recordLeadDeliveries,
};
