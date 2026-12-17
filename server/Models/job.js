const mongoose = require('mongoose');
const { CATEGORIES } = require('../constants');

const { Schema } = mongoose;

const MessageSchema = new Schema({
  from: { type: String, enum: ['customer', 'worker'], required: true },
  text: { type: String, required: true, maxlength: 500 },
  at: { type: Date, default: Date.now },
});

const JobSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'users', required: true, index: true },
  category: { type: String, required: true, enum: CATEGORIES },
  description: { type: String, required: true, trim: true, maxlength: 600 },
  budget: { type: Number, required: true, min: 1 },
  location: {
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    address: { type: String, trim: true, maxlength: 240 },
  },
  // The assigned worker's live position for this job (not their profile location).
  workerLocation: {
    latitude: Number,
    longitude: Number,
    heading: Number,
    updatedAt: Date,
  },
  status: {
    type: String,
    enum: [
      'searching', 'no_workers', 'on_the_way', 'arrived', 'in_progress', 'completed',
      'cancelled_by_customer', 'cancelled_by_worker',
      // legacy values kept so old documents still validate
      'request_sent', 'accepted',
    ],
    default: 'searching',
    index: true,
  },
  assignedWorker: { type: Schema.Types.ObjectId, ref: 'workers', index: true },
  notifiedWorkers: [{ type: Schema.Types.ObjectId, ref: 'workers' }],
  declinedWorkers: [{ type: Schema.Types.ObjectId, ref: 'workers' }],
  dispatch: {
    round: { type: Number, default: 0 },
    offeredTo: [{ type: Schema.Types.ObjectId, ref: 'workers' }],
    expiresAt: Date,
  },
  // 4-digit PIN the customer reads out so the worker can start the job.
  startOtp: { type: String, select: false },
  otpAttempts: { type: Number, default: 0 },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'failed'], default: 'pending' },
  paymentMethod: { type: String, enum: ['cash', 'online'], default: 'cash' },
  finalAmount: { type: Number, min: 0 },
  rating: {
    score: { type: Number, min: 1, max: 5 },
    comment: { type: String, maxlength: 400 },
    skipped: Boolean,
    at: Date,
  },
  cancelReason: { type: String, maxlength: 120 },
  messages: { type: [MessageSchema], default: [] },
  timeline: [{ status: String, at: { type: Date, default: Date.now }, _id: false }],
  requestedAt: Date,
  acceptedAt: Date,
  arrivedAt: Date,
  startedAt: Date,
  completedAt: Date,
}, { timestamps: true });

JobSchema.index({ userId: 1, createdAt: -1 });
JobSchema.index({ assignedWorker: 1, status: 1, createdAt: -1 });
JobSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('jobs', JobSchema);
