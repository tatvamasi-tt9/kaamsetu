/* End-to-end smoke test of the whole booking flow against a running API + MongoDB.
   Usage: npm run test:flow   (server must be running; uses throwaway phone numbers) */
const assert = require('assert');
const { Client, sleep } = require('./lib');

const LAT = 28.6139; // New Delhi
const LNG = 77.2090;
const rand = () => String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
const step = (m) => console.log(`✓ ${m}`);

(async () => {
  const customer = new Client('customer');
  const worker = new Client('worker');
  const worker2 = new Client('worker2');

  await customer.login(`98${rand()}`, 'customer');
  for (const [w, name] of [[worker, 'Ramesh Kumar'], [worker2, 'Suresh Yadav']]) {
    await w.login(`97${rand()}`, 'worker');
    const r = await w.http('POST', '/workers/onboarding', {
      name, categories: ['Plumber'], experienceYears: 6, latitude: LAT + (w === worker ? 0.01 : 0.02), longitude: LNG, startingPrice: 300, bio: 'Test worker',
    });
    assert(r.ok, `onboarding failed: ${r.data.message}`);
    await w.connect();
    await w.waitFor('worker:ready');
    assert((await w.http('PATCH', '/workers/availability', { isAvailable: true })).ok);
  }
  step('two workers onboarded and online');
  await customer.connect();

  const nearby = await customer.http('GET', `/jobs/nearby?lat=${LAT}&lng=${LNG}&category=Plumber`);
  assert(nearby.data.count >= 2, 'nearby count');
  step(`nearby workers visible (${nearby.data.count}, nearest ETA ${nearby.data.nearestEtaMinutes} min)`);

  const offer1 = worker.waitFor('offer:new');
  const offer2 = worker2.waitFor('offer:new');
  const created = await customer.http('POST', '/jobs', { category: 'Plumber', description: 'Kitchen tap is leaking badly', budget: 600, latitude: LAT, longitude: LNG, address: 'Connaught Place, New Delhi' });
  assert.equal(created.status, 201, created.data.message);
  const jobId = created.data.job._id;
  const [o1] = await Promise.all([offer1, offer2]);
  assert.equal(o1.offer._id, jobId);
  step('job created and offered to both nearby workers');

  const dup = await customer.http('POST', '/jobs', { category: 'Plumber', description: 'Second request', budget: 600, latitude: LAT, longitude: LNG });
  assert.equal(dup.status, 409);
  step('second active request is rejected');

  // worker2 declines, worker accepts; first accept wins.
  assert((await worker2.http('POST', `/workers/offers/${jobId}/decline`)).ok);
  const customerSawAccept = customer.waitFor('job:update', (p) => p.job.status === 'on_the_way');
  const accept = await worker.http('POST', `/workers/offers/${jobId}/accept`);
  assert(accept.ok, accept.data.message);
  assert(accept.data.job.customer && !('otp' in accept.data.job), 'worker must not see the PIN');
  const { job: acceptedJob } = await customerSawAccept;
  assert.equal(acceptedJob.assignedWorker.name, 'Ramesh Kumar');
  assert(/^\d{4}$/.test(acceptedJob.otp), 'customer gets a 4-digit PIN');
  const late = await worker2.http('POST', `/workers/offers/${jobId}/accept`);
  assert.equal(late.status, 409);
  step(`worker accepted (PIN ${acceptedJob.otp}); late accept rejected`);

  // live location
  const loc = customer.waitFor('job:location');
  await worker.emit('worker:location', { latitude: LAT + 0.005, longitude: LNG, heading: 180 });
  const pos = await loc;
  assert(pos.etaMinutes >= 1 && pos.distanceKm > 0);
  step(`live location relayed (${pos.distanceKm.toFixed(2)} km, ETA ${pos.etaMinutes} min)`);

  // chat
  const chatAtWorker = worker.waitFor('chat:message');
  const sent = await customer.emit('chat:send', { jobId, text: 'Please call when you reach the gate' });
  assert(sent.ok);
  assert.equal((await chatAtWorker).message.from, 'customer');
  const outsider = await worker2.emit('chat:send', { jobId, text: 'hi' });
  assert(!outsider.ok);
  step('chat delivered; outsider blocked');

  // lifecycle
  const arrived = await worker.http('PATCH', `/workers/jobs/${jobId}/advance`);
  assert.equal(arrived.data.job.status, 'arrived');
  const wrong = await worker.http('PATCH', `/workers/jobs/${jobId}/advance`, { otp: acceptedJob.otp === '0000' ? '1111' : '0000' });
  assert.equal(wrong.status, 400);
  const started = await worker.http('PATCH', `/workers/jobs/${jobId}/advance`, { otp: acceptedJob.otp });
  assert.equal(started.data.job.status, 'in_progress');
  step('arrived → wrong PIN rejected → started with correct PIN');
  const done = await worker.http('PATCH', `/workers/jobs/${jobId}/advance`);
  assert.equal(done.data.job.status, 'completed');
  const paidEvt = customer.waitFor('job:update', (p) => p.job.paymentStatus === 'paid');
  assert((await worker.http('PATCH', `/workers/jobs/${jobId}/collect-cash`)).ok);
  await paidEvt;
  step('completed and cash collected (customer notified live)');

  const rated = await customer.http('POST', `/jobs/${jobId}/rating`, { score: 5, comment: 'Quick and neat' });
  assert(rated.ok, rated.data.message);
  assert.equal((await customer.http('POST', `/jobs/${jobId}/rating`, { score: 1 })).status, 409);
  const earnings = await worker.http('GET', '/workers/earnings');
  assert.equal(earnings.data.today.amount, 600);
  assert.equal(earnings.data.rating, 5);
  step('rating saved; worker earnings updated (₹600 today)');
  assert.equal((await customer.http('GET', '/jobs/active')).data.job, null);

  // second job: cancel, no-workers, reassignment
  const j2 = await customer.http('POST', '/jobs', { category: 'Plumber', description: 'Pipe burst in bathroom', budget: 800, latitude: LAT, longitude: LNG });
  const id2 = j2.data.job._id;
  await worker.waitFor('offer:new', (p) => p.offer._id === id2);
  await worker.http('POST', `/workers/offers/${id2}/accept`);
  const back = customer.waitFor('job:update', (p) => p.notice === 'worker_cancelled');
  assert((await worker.http('PATCH', `/workers/jobs/${id2}/cancel`, { reason: 'Emergency' })).ok);
  assert.equal((await back).job.status, 'searching');
  step('worker cancel sends the job back to searching (customer notified)');
  const c2 = await customer.http('PATCH', `/jobs/${id2}/cancel`, { reason: 'Fixed it myself' });
  assert.equal(c2.data.job.status, 'cancelled_by_customer');
  step('customer cancellation works');

  [customer, worker, worker2].forEach((c) => c.socket?.disconnect());
  console.log('\nALL CHECKS PASSED');
  process.exit(0);
})().catch((error) => { console.error('\nFAILED:', error.message); process.exit(1); });
