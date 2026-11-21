// Palmera Heat - vehicles: traffic AI, the parked azure car, drawing.
// Cars follow the road grid, pick a new heading at intersections, and
// brake for the car ahead. Collisions are billed once per pair per
// frame by the caller through the utils dedupe set.
(function (global) {
  'use strict';
  const U = global.PalmeraUtils;
  const C = global.PalmeraConfig;
  let nextId = 1;

  function makeCar(type, x, y, angle, color) {
    const spec = C.vehicleTypes[type];
    return {
      id: nextId++, type: type, x: x, y: y, angle: angle || 0,
      speed: 0, w: spec.w, h: spec.h, color: color || U.choice(C.vehicleColors),
      topSpeed: spec.topSpeed, accel: spec.accel, grip: spec.grip,
      health: 100, driver: 'traffic', steer: 0, brakeLight: 0,
      turnCooldown: 0, skid: [], hornTimer: U.rand(4, 14)
    };
  }

  function nearestRoadAxis(car) {
    // Snap logic: if closer to an avenue, travel vertically, else horizontally.
    let bestA = C.avenues[0], bestAD = Infinity;
    for (const a of C.avenues) { const d = Math.abs(car.x - a); if (d < bestAD) { bestAD = d; bestA = a; } }
    let bestS = C.streets[0], bestSD = Infinity;
    for (const s of C.streets) { const d = Math.abs(car.y - s); if (d < bestSD) { bestSD = d; bestS = s; } }
    return { avenue: bestA, street: bestS, avenueDist: bestAD, streetDist: bestSD };
  }

  function spawnTraffic(city) {
    const cars = [];
    const types = ['sedan', 'taxi', 'sedan', 'pickup', 'convertible', 'sports', 'taxi'];
    for (let i = 0; i < C.traffic.count; i++) {
      const vertical = Math.random() > 0.5;
      let x, y, angle;
      if (vertical) {
        const a = U.choice(C.avenues); const dir = Math.random() > 0.5 ? 1 : -1;
        x = a + dir * 26; y = U.rand(200, 2100); angle = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        const s = U.choice(C.streets); const dir = Math.random() > 0.5 ? 1 : -1;
        y = s + (dir > 0 ? -26 : 26); x = U.rand(200, 3400); angle = dir > 0 ? 0 : Math.PI;
      }
      const car = makeCar(types[i % types.length], x, y, angle);
      car.speed = U.rand(70, 130);
      cars.push(car);
    }
    // The one distinctive azure sports car, parked by the showroom door.
    const door = city.landmarks.showroom.door;
    const azure = makeCar('sports', door.x + 130, door.y + 33, 0, C.azureColor);
    azure.parked = true; azure.isAzure = true; azure.speed = 0;
    cars.push(azure);
    return { cars: cars, azure: azure };
  }

  function updateTraffic(cars, dt, playerCar) {
    for (const car of cars) {
      if (car.parked || car.driver === 'player' || car.driver === 'police') continue;
      car.turnCooldown -= dt;
      const axis = nearestRoadAxis(car);
      const atCrossing = axis.avenueDist < 60 && axis.streetDist < 60;
      if (atCrossing && car.turnCooldown <= 0 && Math.random() < 0.012) {
        const turns = [0, Math.PI / 2, -Math.PI / 2];
        car.angle += U.choice(turns);
        car.turnCooldown = 2.2;
      }
      // Lane keeping: ease toward the correct side of the road.
      const movingVertical = Math.abs(Math.sin(car.angle)) > 0.7;
      if (movingVertical) {
        const dir = Math.sin(car.angle) > 0 ? 1 : -1;
        const targetX = axis.avenue + dir * 26;
        car.angle += U.clamp((targetX - car.x) * 0.002, -0.02, 0.02);
      } else {
        const dir = Math.cos(car.angle) > 0 ? 1 : -1;
        const targetY = axis.street - dir * 26;
        car.angle += U.clamp((targetY - car.y) * 0.002, -0.02, 0.02);
      }
      // Brake for a car ahead, accelerate otherwise.
      let want = C.traffic.cruiseSpeed;
      for (const other of cars) {
        if (other === car) continue;
        const aheadX = car.x + Math.cos(car.angle) * 58;
        const aheadY = car.y + Math.sin(car.angle) * 58;
        if (U.distance(aheadX, aheadY, other.x, other.y) < 34) want = Math.min(want, other.speed * 0.7);
      }
      if (playerCar && U.distance(car.x, car.y, playerCar.x, playerCar.y) < 70) want = Math.min(want, 60);
      car.brakeLight = want < car.speed ? 1 : Math.max(0, car.brakeLight - dt * 4);
      car.speed += U.clamp(want - car.speed, -260 * dt, car.accel * 0.55 * dt);
      car.x += Math.cos(car.angle) * car.speed * dt;
      car.y += Math.sin(car.angle) * car.speed * dt;
      car.x = U.clamp(car.x, 60, C.world.width - 60);
      car.y = U.clamp(car.y, 60, C.beachY - 30);
      car.hornTimer -= dt;
      if (car.hornTimer < 0) car.hornTimer = U.rand(6, 18);
      if (Math.abs(car.speed) > 190) {
        car.skid.push({ x: car.x, y: car.y, life: 2.4 });
        if (car.skid.length > 22) car.skid.shift();
      }
      for (const s of car.skid) s.life -= dt;
      car.skid = car.skid.filter(function (s) { return s.life > 0; });
    }
  }

  function drawCar(ctx, car, hour) {
    const night = hour < 6 || hour > 18.2;
    // Skid marks first, under the body.
    ctx.fillStyle = 'rgba(12,12,14,0.4)';
    for (const s of car.skid) ctx.fillRect(s.x - 3, s.y - 2, 6, 4);
    ctx.save();
    ctx.translate(car.x, car.y); ctx.rotate(car.angle);
    // Headlight glow at night / dusk.
    if (night || hour > 17) {
      const grad = ctx.createRadialGradient(car.w / 2, 0, 4, car.w / 2 + 60, 0, 95);
      grad.addColorStop(0, 'rgba(255,240,180,0.34)'); grad.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.moveTo(car.w / 2, -13); ctx.lineTo(car.w / 2 + 95, -30); ctx.lineTo(car.w / 2 + 95, 30); ctx.lineTo(car.w / 2, 13); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-car.w / 2 + 3, -car.h / 2 + 5, car.w, car.h);
    ctx.fillStyle = car.color;
    ctx.beginPath(); ctx.roundRect(-car.w / 2, -car.h / 2, car.w, car.h, 7); ctx.fill();
    // Cabin / open top.
    if (car.type === 'convertible') { ctx.fillStyle = '#1c1e24'; ctx.fillRect(-8, -car.h / 2 + 4, 22, car.h - 8); }
    else { ctx.fillStyle = 'rgba(170,220,245,0.85)'; ctx.fillRect(-10, -car.h / 2 + 3, 24, car.h - 6); }
    if (car.type === 'taxi') {
      ctx.fillStyle = '#ffd76a'; ctx.fillRect(-car.w / 2, -car.h / 2, car.w, car.h);
      ctx.fillStyle = '#1c1e24'; ctx.fillRect(-4, -6, 14, 12);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center'; ctx.fillText('TAXI', 3, 3);
    }
    if (car.type === 'pickup') { ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(-car.w / 2 + 3, -car.h / 2 + 3, 18, car.h - 6); }
    if (car.isAzure) {
      ctx.strokeStyle = '#bff1ff'; ctx.lineWidth = 2; ctx.strokeRect(-car.w / 2 + 2, -car.h / 2 + 2, car.w - 4, car.h - 4);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center'; ctx.fillText('AZURE GT', 0, 3);
    }
    if (car.isPolice) {
      ctx.fillStyle = '#f4f6f8'; ctx.fillRect(-car.w / 2, -car.h / 2, car.w, car.h);
      ctx.fillStyle = '#16233d'; ctx.fillRect(-6, -car.h / 2, 20, car.h);
      ctx.fillStyle = (Math.floor(performance.now() / 280) % 2 === 0) ? '#ff3b30' : '#2e6fd8';
      ctx.beginPath(); ctx.arc(2, 0, 5, 0, Math.PI * 2); ctx.fill();
    }
    // Lights.
    ctx.fillStyle = '#fff6c9'; ctx.fillRect(car.w / 2 - 3, -car.h / 2 + 3, 3, 5); ctx.fillRect(car.w / 2 - 3, car.h / 2 - 8, 3, 5);
    ctx.fillStyle = car.brakeLight > 0.3 ? '#ff5040' : '#a02020';
    ctx.fillRect(-car.w / 2, -car.h / 2 + 3, 3, 5); ctx.fillRect(-car.w / 2, car.h / 2 - 8, 3, 5);
    // Damage smoke tint.
    if (car.health < 45) { ctx.fillStyle = 'rgba(30,30,30,0.35)'; ctx.beginPath(); ctx.arc(car.w / 4, 0, 9, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  global.PalmeraVehicles = { makeCar: makeCar, spawnTraffic: spawnTraffic, updateTraffic: updateTraffic, drawCar: drawCar };
})(typeof window !== 'undefined' ? window : globalThis);
