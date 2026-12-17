const http = require('http');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const mongoose = require('mongoose');

const config = require('./config');
const { connectDb } = require('./Models/db');
const Worker = require('./Models/Worker');
const authRoutes = require('./Routes/authRoutes');
const jobRoutes = require('./Routes/jobRoutes');
const workerRoutes = require('./Routes/workerRoutes');
const { createSocketServer } = require('./Sockets');
const dispatcher = require('./Services/dispatcher');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
app.use(compression());
app.use(cors({ origin: config.clientOrigins, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

app.get('/health', (req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1, uptime: process.uptime() }));
app.use('/auth', authRoutes);
app.use('/jobs', jobRoutes);
app.use('/workers', workerRoutes);

app.use((req, res) => res.status(404).json({ success: false, message: 'Not found' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(`${req.method} ${req.originalUrl} failed:`, err);
  if (res.headersSent) return;
  res.status(err.status || 500).json({ success: false, message: err.status && err.status < 500 ? err.message : 'Something went wrong. Please try again.' });
});

const httpServer = http.createServer(app);
const io = createSocketServer(httpServer);
app.set('io', io);

async function start() {
  await connectDb();
  await Worker.init();
  // Nobody is connected right after a boot, so nobody can be "available".
  await Worker.updateMany({ isAvailable: true }, { $set: { isAvailable: false } });
  await dispatcher.recover();
  httpServer.listen(config.port, () => console.log(`KaamSetu API listening on :${config.port}`));
}

start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});

const shutdown = (signal) => {
  console.log(`${signal} received, shutting down`);
  io.close(() => httpServer.close(() => mongoose.connection.close().then(() => process.exit(0))));
  setTimeout(() => process.exit(1), 8000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));
