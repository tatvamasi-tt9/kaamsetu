const mongoose = require('mongoose');
const { Server } = require('socket.io');
const config = require('../config');
const realtime = require('../Services/realtime');
const Job = require('../Models/job');
const User = require('../Models/User');
const Worker = require('../Models/Worker');
const { authenticateSocket } = require('../Controllers/authController');
const { distanceKm, etaMinutes, validLat, validLng } = require('../Services/geo');
const { ASSIGNED_STATUSES } = require('../constants');

const MIN_LOCATION_GAP_MS = 2000;

function createSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: config.clientOrigins, credentials: true },
    pingInterval: 10_000,
    pingTimeout: 8_000,
  });
  realtime.init(io);
  io.use(authenticateSocket);

  const offlineTimers = new Map(); // userId -> timeout (grace period before a dropped worker goes offline)

  io.on('connection', (socket) => {
    const userId = socket.userId;
    socket.join(realtime.rooms.user(userId));

    // Role lookup is async, but event handlers must be registered synchronously or early
    // events from the client would be dropped. Handlers wait on `ready` instead.
    const ready = (async () => {
      try {
        const user = await User.findById(userId).select('role');
        if (!user) return;
        socket.data.role = user.role;
        if (user.role === 'worker') {
          const worker = await Worker.findOne({ userId }).select('_id isAvailable');
          if (!worker) return;
          socket.data.workerId = String(worker._id);
          socket.join(realtime.rooms.worker(userId));
          clearTimeout(offlineTimers.get(userId));
          offlineTimers.delete(userId);
          socket.emit('worker:ready', { isAvailable: worker.isAvailable });
        }
      } catch (error) {
        console.error('Socket setup error:', error);
      }
    })();

    socket.on('disconnect', () => {
      if (!socket.data.workerId) return;
      // A short network blip or page refresh should not take a worker offline.
      if (realtime.isWorkerOnline(userId)) return;
      const timer = setTimeout(async () => {
        offlineTimers.delete(userId);
        if (realtime.isWorkerOnline(userId)) return;
        try {
          await Worker.updateOne({ userId }, { $set: { isAvailable: false } });
        } catch (error) {
          console.error('Offline update failed:', error);
        }
      }, config.workerOfflineGraceMs);
      timer.unref?.();
      offlineTimers.set(userId, timer);
    });

    // Worker -> server: GPS pings. While travelling to a job they are relayed to the customer.
    let lastLocationAt = 0;
    socket.on('worker:location', async (payload = {}, ack) => {
      const done = typeof ack === 'function' ? ack : () => {};
      await ready;
      if (!socket.data.workerId) return done({ ok: false });
      const lat = Number(payload.latitude);
      const lng = Number(payload.longitude);
      if (!validLat(lat) || !validLng(lng)) return done({ ok: false });
      const now = Date.now();
      if (now - lastLocationAt < MIN_LOCATION_GAP_MS) return done({ ok: true, throttled: true });
      lastLocationAt = now;
      const heading = Number.isFinite(Number(payload.heading)) ? Number(payload.heading) : undefined;

      try {
        await Worker.updateOne({ _id: socket.data.workerId }, { $set: { location: { type: 'Point', coordinates: [lng, lat] }, lastSeenAt: new Date() } });
        const job = await Job.findOneAndUpdate(
          { assignedWorker: socket.data.workerId, status: { $in: ASSIGNED_STATUSES } },
          { $set: { workerLocation: { latitude: lat, longitude: lng, heading, updatedAt: new Date() } } },
          { returnDocument: 'after' },
        ).select('userId status location workerLocation');
        if (job && job.status !== 'in_progress') {
          const km = distanceKm(lat, lng, job.location.latitude, job.location.longitude);
          realtime.toCustomer(job.userId, 'job:location', {
            jobId: String(job._id), latitude: lat, longitude: lng, heading,
            distanceKm: km, etaMinutes: job.status === 'on_the_way' ? etaMinutes(km) : 0, updatedAt: job.workerLocation.updatedAt,
          });
        }
        return done({ ok: true });
      } catch (error) {
        console.error('Location update error:', error);
        return done({ ok: false });
      }
    });

    // Both directions: customer <-> assigned worker chat, only while the job is live.
    socket.on('chat:send', async (payload = {}, ack) => {
      const done = typeof ack === 'function' ? ack : () => {};
      await ready;
      const text = typeof payload.text === 'string' ? payload.text.trim().slice(0, 500) : '';
      if (!text || !mongoose.isValidObjectId(payload.jobId)) return done({ ok: false, message: 'Message is empty' });

      try {
        const job = await Job.findById(payload.jobId).select('userId assignedWorker status');
        if (!job || !job.assignedWorker || ![...ASSIGNED_STATUSES, 'completed'].includes(job.status)) {
          return done({ ok: false, message: 'Chat is not available for this job' });
        }
        const isCustomer = String(job.userId) === userId;
        const isWorker = socket.data.workerId && String(job.assignedWorker) === socket.data.workerId;
        if (!isCustomer && !isWorker) return done({ ok: false, message: 'Not allowed' });

        const message = { _id: new mongoose.Types.ObjectId(), from: isCustomer ? 'customer' : 'worker', text, at: new Date() };
        await Job.updateOne({ _id: job._id }, { $push: { messages: { $each: [message], $slice: -200 } } });
        const event = { jobId: String(job._id), message: { ...message, _id: String(message._id) } };
        realtime.toCustomer(job.userId, 'chat:message', event);
        const worker = await Worker.findById(job.assignedWorker).select('userId');
        if (worker) realtime.toWorker(worker.userId, 'chat:message', event);
        return done({ ok: true, message: event.message });
      } catch (error) {
        console.error('Chat error:', error);
        return done({ ok: false, message: 'Could not send message' });
      }
    });
  });

  return io;
}

module.exports = { createSocketServer };
