// Palmera Heat - tuning constants.
// One place for the numbers every system shares: world size, the road
// grid, wanted thresholds, vehicle archetypes and the colour palette.
// Designers tweak the feel of the whole game from this file alone.
(function () {
  'use strict';

  var WORLD = {
    width: 3200,
    height: 2400,
    // Horizontal avenues and vertical streets. The avenue at y=680 is
    // Palmera Boulevard, the neon strip the showroom fronts onto.
    avenues: [240, 680, 1120, 1560, 2000],
    streets: [260, 760, 1260, 1760, 2260, 2760],
    roadHalf: 46,
    beachY: 2140, // sand and boardwalk run along the south edge
    boardwalkY: 2080
  };

  var PLAYER = {
    radius: 13,
    walkSpeed: 148,
    sprintSpeed: 228,
    rollSpeed: 430,
    rollSeconds: 0.34,
    rollInvulnSeconds: 0.42,
    maxHealth: 100,
    maxStamina: 100,
    staminaDrainPerSecond: 26,
    staminaRegenPerSecond: 19,
    punchRange: 34,
    punchDamage: 16,
    pistolDamage: 34,
    pistolRange: 460,
    fireCooldown: 0.24
  };

  var WANTED = {
    // Witnessed-crime heat values and the star thresholds they feed.
    assault: 22,
    carTheft: 30,
    gunshot: 26,
    policeHit: 42,
    thresholds: [1, 28, 62, 105, 155, 215],
    decayPerSecond: 1.15,
    decayWhenHiddenPerSecond: 3.4
  };

  // Five stealable archetypes. `grip` softens steering, `muscle` scales
  // acceleration, and `bulk` scales how much crash damage the car shrugs
  // off. The azure showroom sports car is a one-off instance of `sports`.
  var VEHICLE_TYPES = {
    sedan:       { label: 'Sedan',       topSpeed: 252, accel: 210, grip: 3.4, bulk: 1.0,  w: 46, h: 22 },
    taxi:        { label: 'Taxi',        topSpeed: 246, accel: 205, grip: 3.4, bulk: 1.0,  w: 46, h: 22 },
    sports:      { label: 'Sports',      topSpeed: 372, accel: 330, grip: 4.4, bulk: 0.8,  w: 48, h: 21 },
    pickup:      { label: 'Pickup',      topSpeed: 228, accel: 185, grip: 2.9, bulk: 1.45, w: 52, h: 25 },
    convertible: { label: 'Convertible', topSpeed: 292, accel: 262, grip: 3.9, bulk: 0.85, w: 47, h: 21 }
  };

  var CAR_COLORS = [
    '#e8e3d8', '#c33b4e', '#3f7fbf', '#57a773', '#e0a526',
    '#7a4fa3', '#d96c2c', '#2f3542', '#e77fb1', '#8d99ae',
    '#f2e14c', '#4ecdc4', '#955251', '#5b8e7d', '#bc4b51'
  ];

  // The one car every screenshot and every thief remembers.
  var AZURE = '#19b6e6';

  var DISTRICTS = [
    { name: 'Neon Strip', x: 0, y: 430, w: 3200, h: 500 },
    { name: 'Old Palmera', x: 0, y: 0, w: 1500, h: 430 },
    { name: 'Dockside', x: 1500, y: 0, w: 1700, h: 430 },
    { name: 'Marina Quarter', x: 0, y: 930, w: 1600, h: 630 },
    { name: 'Warehouse Row', x: 1600, y: 930, w: 1600, h: 630 },
    { name: 'Coral Heights', x: 0, y: 1560, w: 3200, h: 520 },
    { name: 'Azure Boardwalk', x: 0, y: 2080, w: 3200, h: 320 }
  ];

  var DAY = {
    startMinutes: 17 * 60 + 40, // late golden afternoon at boot
    minutesPerSecond: 1.6,
    duskStart: 18 * 60 + 30,
    nightStart: 20 * 60,
    dawnStart: 5 * 60 + 30,
    dayStart: 7 * 60
  };

  globalThis.PalmeraConfig = {
    WORLD: WORLD,
    PLAYER: PLAYER,
    WANTED: WANTED,
    VEHICLE_TYPES: VEHICLE_TYPES,
    CAR_COLORS: CAR_COLORS,
    AZURE: AZURE,
    DISTRICTS: DISTRICTS,
    DAY: DAY
  };
  globalThis.CFG = globalThis.PalmeraConfig;
})();
