// Thin holder around the Socket.IO server so controllers/services can emit
// without importing index.js (avoids circular dependencies).
let io = null;

const rooms = {
  user: (id) => `user:${id}`,
  worker: (id) => `worker:${id}`,
};

module.exports = {
  rooms,
  init(instance) { io = instance; },
  getIo() { return io; },
  isWorkerOnline(userId) {
    return Boolean(io?.sockets.adapter.rooms.has(rooms.worker(String(userId))));
  },
  toCustomer(userId, event, payload) { io?.to(rooms.user(String(userId))).emit(event, payload); },
  toWorker(userId, event, payload) { io?.to(rooms.worker(String(userId))).emit(event, payload); },
};
