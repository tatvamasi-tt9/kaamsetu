const Job = require('../Models/job');
const Worker = require('../Models/Worker');
const User = require('../Models/User');
const realtime = require('./realtime');
const { customerView, workerView } = require('./serializers');

// Loads a job with everything both parties need.
async function hydrate(jobOrId) {
  const job = typeof jobOrId === 'object' && jobOrId._id
    ? (jobOrId.startOtp === undefined ? await Job.findById(jobOrId._id).select('+startOtp') : jobOrId)
    : await Job.findById(jobOrId).select('+startOtp');
  if (!job) return null;
  const [worker, customer] = await Promise.all([
    job.assignedWorker ? Worker.findById(job.assignedWorker) : null,
    User.findById(job.userId).select('name mobileNo'),
  ]);
  const workerUser = worker ? await User.findById(worker.userId).select('mobileNo') : null;
  return { job, worker, customer, workerUser };
}

const customerPayload = ({ job, worker, workerUser }) =>
  customerView(job, { worker, workerPhone: workerUser?.mobileNo });

const workerPayload = ({ job, customer }) => workerView(job, { customer });

// Pushes the latest job snapshot to the customer and the assigned worker.
async function pushJobUpdate(jobOrId, extra = {}) {
  const data = await hydrate(jobOrId);
  if (!data) return null;
  realtime.toCustomer(data.job.userId, 'job:update', { job: customerPayload(data), ...extra });
  if (data.worker) realtime.toWorker(data.worker.userId, 'job:update', { job: workerPayload(data), ...extra });
  return data;
}

module.exports = { hydrate, pushJobUpdate, customerPayload, workerPayload };
