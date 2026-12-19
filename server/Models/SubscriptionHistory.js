const mongoose = require('mongoose');

const SubscriptionHistorySchema = new mongoose.Schema({
  workerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'workers',
    required: true,
    index: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'users',
    required: true,
    index: true,
  },
  plan: {
    type: String,
    enum: ['free', 'pro'],
    required: true,
  },
  amount: {
    type: Number,
    min: 0,
    required: true,
  },
  currency: {
    type: String,
    default: 'INR',
  },
  status: {
    type: String,
    enum: ['active', 'expired'],
    default: 'active',
  },
  paymentMethod: {
    type: String,
    default: 'simulated',
  },
  paymentRef: {
    type: String,
    default: '',
  },
  startedAt: {
    type: Date,
    required: true,
  },
  expiresAt: {
    type: Date,
    default: null,
  },
}, { timestamps: true });

SubscriptionHistorySchema.index({ workerId: 1, createdAt: -1 });

module.exports = mongoose.model('subscription_histories', SubscriptionHistorySchema);
