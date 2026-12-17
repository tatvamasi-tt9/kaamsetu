const mongoose = require('mongoose');
const config = require('../config');

async function connectDb() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10_000 });
  console.log('MongoDB connected');
}

module.exports = { connectDb };
