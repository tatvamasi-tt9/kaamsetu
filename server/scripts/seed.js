/* Creates demo workers around a point so the app can be tried with a single browser.
   Usage: npm run seed -- [lat] [lng]     (defaults to New Delhi, Connaught Place) */
require('../config');
const mongoose = require('mongoose');
const { connectDb } = require('../Models/db');
const User = require('../Models/User');
const Worker = require('../Models/Worker');
const { CATEGORIES } = require('../constants');

const lat = Number(process.argv[2]) || 28.6315;
const lng = Number(process.argv[3]) || 77.2167;
const NAMES = ['Ramesh Kumar', 'Suresh Yadav', 'Mohd. Irfan', 'Anil Verma', 'Deepak Sharma', 'Raju Singh', 'Pappu Lal', 'Sanjay Gupta', 'Imran Ali', 'Vikas Meena', 'Manoj Das', 'Kishan Rao'];
const PRICES = { Plumber: 300, Electrician: 350, Carpenter: 400, Painter: 500, Mason: 600, Welder: 450, Cleaner: 250, Helper: 200 };

(async () => {
  await connectDb();
  let i = 0;
  for (const category of CATEGORIES) {
    for (let n = 0; n < 2; n += 1, i += 1) {
      const mobileNo = `90000${String(10000 + i).slice(-5)}`;
      const name = NAMES[i % NAMES.length];
      const user = (await User.findOne({ mobileNo })) || new User({ mobileNo, role: 'worker' });
      user.name = name; user.role = 'worker'; user.profileCompleted = true;
      await user.save();
      const worker = (await Worker.findOne({ userId: user._id })) || new Worker({ userId: user._id });
      Object.assign(worker, {
        name, category, categories: [category], experienceYears: 3 + (i % 9), experience: `${3 + (i % 9)} years`,
        startingPrice: PRICES[category], rating: 4 + ((i * 7) % 10) / 10, ratingCount: 10 + i * 3, completedJobs: 20 + i * 5,
        bio: `Experienced ${category.toLowerCase()} serving the neighbourhood. Neat work, fair price.`,
        location: { type: 'Point', coordinates: [lng + (Math.random() - 0.5) * 0.04, lat + (Math.random() - 0.5) * 0.04] },
      });
      await worker.save();
    }
  }
  console.log(`Seeded ${i} demo workers (mobile 90000100xx, role worker) around ${lat}, ${lng}.`);
  console.log('Run "npm run simulate -- <mobile>" to bring one online and auto-accept jobs.');
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
