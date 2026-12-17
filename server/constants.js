const CATEGORIES = ['Plumber', 'Electrician', 'Carpenter', 'Painter', 'Mason', 'Welder', 'Cleaner', 'Helper'];
const ACTIVE_STATUSES = ['searching', 'on_the_way', 'arrived', 'in_progress'];
const ASSIGNED_STATUSES = ['on_the_way', 'arrived', 'in_progress'];
const MIN_BUDGET = 100;
const MAX_BUDGET = 100000;
const AVG_SPEED_KMPH = 22; // urban two-wheeler/walking mix, used only for ETA text

module.exports = { CATEGORIES, ACTIVE_STATUSES, ASSIGNED_STATUSES, MIN_BUDGET, MAX_BUDGET, AVG_SPEED_KMPH };
