// Palmera Heat - tuning constants for the whole game.
// One table, so balancing a system never means hunting through files.
(function (global) {
  'use strict';
  const CONFIG = {
    world: { width: 3600, height: 2600 },
    roadWidth: 110,
    avenues: [300, 900, 1500, 2100, 2700, 3300],
    streets: [300, 800, 1300, 1800, 2250],
    beachY: 2380,
    boardwalkY: 2310,
    dayLengthSeconds: 240,
    startHour: 17.4,
    player: {
      walkSpeed: 165, sprintSpeed: 265, radius: 13, maxHealth: 100,
      maxStamina: 100, staminaDrainPerSecond: 26, staminaRegenPerSecond: 18,
      punchRange: 34, punchDamage: 14, pistolDamage: 34, pistolRange: 430,
      dodgeDistance: 120, dodgeDuration: 0.28, dodgeCooldown: 0.9
    },
    wanted: {
      maxStars: 5, decaySecondsPerStar: 26,
      crimePoints: { punch: 12, shoot: 22, stealCar: 18, hitPed: 30, hitCar: 8, hitPolice: 26, missionCrime: 15 },
      starThresholds: [1, 28, 62, 105, 160, 230]
    },
    police: { carSpeed: 335, footSpeed: 178, spawnInterval: 2.6, ramDamage: 9 },
    traffic: { count: 26, cruiseSpeed: 150 },
    pedestrians: { count: 34 },
    vehicleTypes: {
      sedan: { w: 52, h: 24, topSpeed: 300, accel: 210, grip: 3.4, label: 'Sedan' },
      taxi: { w: 52, h: 24, topSpeed: 290, accel: 200, grip: 3.4, label: 'Taxi' },
      sports: { w: 54, h: 23, topSpeed: 430, accel: 340, grip: 4.4, label: 'Sports' },
      pickup: { w: 58, h: 27, topSpeed: 265, accel: 175, grip: 2.9, label: 'Pickup' },
      convertible: { w: 53, h: 24, topSpeed: 340, accel: 260, grip: 3.9, label: 'Convertible' }
    },
    vehicleColors: ['#e8e3d8', '#c22f3d', '#2e6fd8', '#f2b21b', '#31b06a', '#7a4fd0', '#e86aa8', '#22262b', '#9aa3ad', '#ff7a29', '#19b8c9', '#8a5a2b'],
    azureColor: '#19b8e8',
    rewards: { taxiBase: 45, taxiPerMeter: 0.09, cleanRunBonus: 120 }
  };
  global.PalmeraConfig = CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
