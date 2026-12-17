/* Demo helper: logs in as a seeded worker, goes online, auto-accepts the first matching job
   and "drives" to the customer, sending live GPS over Socket.IO. Lets you test the full
   customer flow alone, in one browser.
   Usage: npm run simulate -- 9000010000 [--auto-complete] */
const { Client, sleep } = require('./lib');

const mobile = process.argv[2];
const autoComplete = process.argv.includes('--auto-complete');
if (!mobile) { console.error('Usage: npm run simulate -- <worker mobile> [--auto-complete]'); process.exit(1); }

(async () => {
  const w = new Client('sim');
  await w.login(mobile, 'worker');
  await w.connect();
  await w.waitFor('worker:ready');
  await w.http('PATCH', '/workers/availability', { isAvailable: true });
  console.log(`Online as ${mobile}. Waiting for jobs…`);

  w.socket.on('offer:new', async ({ offer }) => {
    console.log(`Offer: ${offer.category} ₹${offer.budget} (${offer.distanceKm.toFixed(1)} km). Accepting in 4s…`);
    await sleep(4000);
    const r = await w.http('POST', `/workers/offers/${offer._id}/accept`);
    if (!r.ok) return console.log('Could not accept:', r.data.message);
    console.log('Accepted. Driving to customer…');
    const desk = (await w.http('GET', '/workers/desk')).data;
    let { latitude: lat, longitude: lng } = desk.location;
    const target = offer.location;
    for (let i = 0; i < 25; i += 1) {
      lat += (target.latitude - lat) / (25 - i);
      lng += (target.longitude - lng) / (25 - i);
      await w.emit('worker:location', { latitude: lat, longitude: lng, heading: 0 });
      await sleep(2200);
    }
    await w.http('PATCH', `/workers/jobs/${offer._id}/advance`); // arrived
    console.log('Arrived. Ask the customer for the PIN shown in their app.');
    if (autoComplete) console.log('(--auto-complete needs the PIN; complete it from the worker app instead.)');
  });
  w.socket.on('job:update', ({ job }) => console.log(`Job ${job._id}: ${job.status}`));
})().catch((e) => { console.error(e.message); process.exit(1); });
