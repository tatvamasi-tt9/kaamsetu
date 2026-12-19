const mongoose = require('mongoose');

const WorkerSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'users',
    unique: true,
    sparse: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  categories: [{
    type: String,
    trim: true
  }],
  profilePhoto: {
    type: String,
    default: ''
  },
  isAvailable: {
    type: Boolean,
    default: false,
    index: true
  },
  rating: {
    type: Number,
    min: 0,
    max: 5,
    default: 0
  },
  ratingCount: {
    type: Number,
    min: 0,
    default: 0
  },
  completedJobs: {
    type: Number,
    min: 0,
    default: 0
  },
  lastSeenAt: {
    type: Date
  },
  experience: {
    type: String,
    default: ''
  },
  experienceYears: {
    type: Number,
    min: 0,
    default: 0
  },
  startingPrice: {
    type: Number,
    min: 0,
    required: true,
    default: 0
  },
  bio: {
    type: String,
    default: '',
    maxlength: 400
  },
  subscription: {
    plan: {
      type: String,
      enum: ['free', 'pro'],
      default: 'free',
      index: true
    },
    status: {
      type: String,
      enum: ['active', 'expired'],
      default: 'active'
    },
    startedAt: {
      type: Date,
      default: null
    },
    expiresAt: {
      type: Date,
      default: null
    }
  },
  leadUsage: {
    month: {
      type: String,
      default: ''
    },
    count: {
      type: Number,
      min: 0,
      default: 0
    }
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      required: true
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (coordinates) => Array.isArray(coordinates)
          && coordinates.length === 2
          && coordinates[0] >= -180 && coordinates[0] <= 180
          && coordinates[1] >= -90 && coordinates[1] <= 90,
        message: 'Location coordinates must be [longitude, latitude]'
      }
    }
  }
}, { timestamps: true });

WorkerSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('workers', WorkerSchema);
