// Category ids match the server. `min`/`hint` drive the budget suggestions on the booking screen.
export const CATEGORIES = [
  { id: 'Plumber', icon: 'wrench', min: 200, hint: 400, max: 2500, examples: ['Tap is leaking', 'Blocked drain', 'Install a water tank', 'Toilet flush not working'] },
  { id: 'Electrician', icon: 'bolt', min: 200, hint: 450, max: 3000, examples: ['Fan not working', 'Switchboard sparking', 'Install tube lights', 'Power cut in one room'] },
  { id: 'Carpenter', icon: 'hammer', min: 300, hint: 600, max: 5000, examples: ['Door will not close', 'Fix a bed frame', 'Make a small shelf', 'Repair a window'] },
  { id: 'Painter', icon: 'roller', min: 500, hint: 1200, max: 10000, examples: ['Paint one room', 'Touch up the walls', 'Fix damp patches', 'Paint a gate'] },
  { id: 'Mason', icon: 'brick', min: 500, hint: 1000, max: 8000, examples: ['Repair broken tiles', 'Fix a wall crack', 'Build a small wall', 'Floor levelling'] },
  { id: 'Welder', icon: 'flame', min: 400, hint: 800, max: 6000, examples: ['Repair a gate', 'Make a grill', 'Weld a broken frame', 'Fix a shed roof'] },
  { id: 'Cleaner', icon: 'sparkle', min: 300, hint: 600, max: 4000, examples: ['Deep clean kitchen', 'Clean bathroom', 'Full house cleaning', 'Water tank cleaning'] },
  { id: 'Helper', icon: 'users', min: 300, hint: 500, max: 3000, examples: ['Shift furniture', 'Load and unload goods', 'Help with construction', 'Daily labour for the day'] },
];
export const categoryById = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];

export const ACTIVE_STATUSES = ['searching', 'on_the_way', 'arrived', 'in_progress'];
export const isTerminal = (status) => ['completed', 'cancelled_by_customer', 'cancelled_by_worker', 'no_workers'].includes(status);

export const CUSTOMER_CANCEL_REASONS = ['Changed my mind', 'Booked by mistake', 'Found someone else', 'Taking too long', 'Wrong location', 'Other'];
export const WORKER_CANCEL_REASONS = ['Customer asked me to cancel', 'Cannot find the address', 'Emergency', 'Vehicle problem', 'Other'];

// Default map centre (New Delhi) used only until the device location is known.
export const DEFAULT_CENTER = [28.6139, 77.209];
export const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION = '© OpenStreetMap contributors';
