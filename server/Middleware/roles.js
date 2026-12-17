const User = require('../Models/User');
const Worker = require('../Models/Worker');

const requireCustomer = async (req, res, next) => {
  const user = await User.findById(req.user.id).select('role name mobileNo');
  if (!user || user.role !== 'customer') {
    return res.status(403).json({ success: false, message: 'A customer account is required' });
  }
  req.account = user;
  return next();
};

const requireWorker = async (req, res, next) => {
  const user = await User.findById(req.user.id).select('role');
  if (!user || user.role !== 'worker') {
    return res.status(403).json({ success: false, message: 'A worker account is required' });
  }
  const worker = await Worker.findOne({ userId: req.user.id });
  if (!worker) return res.status(403).json({ success: false, message: 'Complete your worker profile first' });
  req.worker = worker;
  return next();
};

module.exports = { requireCustomer, requireWorker };
