const mongoose = require('mongoose');

const Schema = mongoose.Schema;
const UserSchema = new Schema({
  name: {
    type: String,
    required: false,
    default: null
  },
  mobileNo: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  role: {
    type: String,
    enum: ['customer', 'worker'],
    default: 'customer'
  },
  profileCompleted: {
    type: Boolean,
    default: false
  },
  address: {
    line: { type: String, trim: true, default: '' },
    pincode: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null }
  },
  workerProfile: {
    categories: {
      type: [String],
      default: []
    },
    experience: {
      type: Number,
      min: 0,
      default: 0
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0
    },
    completedJobs: {
      type: Number,
      min: 0,
      default: 0
    }
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// No need for manual index - unique: true already creates it

const UserModel = mongoose.model('users', UserSchema);
module.exports = UserModel;
