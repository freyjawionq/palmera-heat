// Palmera Heat - wanted system and police response.
// Crimes add heat when a witness (ped, driver or camera corner) is near;
// heat converts to stars, stars decide how hard Palmera PD pushes.
(function (global) {
  'use strict';
  const U = global.PalmeraUtils;
  const C = global.PalmeraConfig;
  const Vehicles = global.PalmeraVehicles;

  function createPolice() {
    return {
      heat: 0, stars: 0, cars: [], officers: [], spawnTimer: 0,
      roadblockDone: false, quietTimer: 0,
      addHeat: function (points) { this.heat = Math.min(260, this.heat + points); this.quietTimer = 0; },
      computeStars: function () {
        const t = C.wanted.starThresholds;
        let s = 0;
        for (let i = 1; i < t.length; i++) if (this.heat >= t[i]) s = i;
        this.stars = Math.min(C.wanted.maxStars, s);
        return this.stars;
      }
    };
  }

  function wantedTargetCount(stars) { return stars === 0 ? 0 : Math.min(2 + stars, 6); }

  function spawnCopCar(police, player) {
    const angle = U.rand(0, Math.PI * 2);
    const car = Vehicles.makeCar('sedan', player.x + Math.cos(angle) * 620, player.y + Math.sin(angle) * 620, angle + Math.PI, '#f4f6f8');
    car.isPolice = true; car.driver = 'police'; car.topSpeed = C.police.carSpeed; car.speed = 120;
    car.x = U.clamp(car.x, 80, C.world.width - 80); car.y = U.clamp(car.y, 80, C.world.height - 120);
    police.cars.push(car);
    return car;
  }

  function maybeRoadblock(police, player, game) {
    if (police.stars < 4 || police.roadblockDone) return;
    police.roadblockDone = true;
    const aheadX = player.x + Math.cos(player.angle) * 330;
    const aheadY = player.y + Math.sin(player.angle) * 330;
    for (let i = -1; i <= 1; i++) {
      const car = Vehicles.makeCar('sedan', aheadX, aheadY + i * 56, Math.PI / 2, '#f4f6f8');
      car.isPolice = true; car.driver = 'police'; car.parked = true; car.speed = 0;
      police.cars.push(car);
    }
    game.toast('Roadblock ahead! Palmera PD is not playing around.');
  }

  function updatePolice(police, dt, player, game) {
    police.computeStars();
    police.quietTimer += dt;
    if (police.stars > 0 && police.quietTimer > 6) {
      police.heat = Math.max(0, police.heat - dt * (260 / (C.wanted.decaySecondsPerStar * 5)) * 5);
    }
    if (police.stars === 0) {
      police.roadblockDone = false;
      // Officers give up and wander off; cars despawn far away.
      police.cars = police.cars.filter(function (c) { return U.distance(c.x, c.y, player.x, player.y) < 900; });
      for (const c of police.cars) c.parked = true;
    }
    police.spawnTimer -= dt;
    const want = wantedTargetCount(police.stars);
    const activeChasers = police.cars.filter(function (c) { return !c.parked; }).length;
    if (police.stars > 0 && activeChasers < want && police.spawnTimer <= 0) {
      spawnCopCar(police, player);
      police.spawnTimer = C.police.spawnInterval;
    }
    maybeRoadblock(police, player, game);

    for (const car of police.cars) {
      if (car.parked) continue;
      const targetAngle = U.angleTo(car.x, car.y, player.x, player.y);
      car.angle = U.angleLerp(car.angle, targetAngle, dt * 2.4);
      const d = U.distance(car.x, car.y, player.x, player.y);
      const wantSpeed = d > 90 ? C.police.carSpeed : C.police.carSpeed * 0.55;
      car.speed += U.clamp(wantSpeed - car.speed, -300 * dt, 240 * dt);
      car.x += Math.cos(car.angle) * car.speed * dt;
      car.y += Math.sin(car.angle) * car.speed * dt;
      car.x = U.clamp(car.x, 40, C.world.width - 40);
      car.y = U.clamp(car.y, 40, C.world.height - 70);
      if (d < 46 && Math.abs(car.speed) > 90) {
        if (player.car) { game.onPoliceRam(car); car.speed *= 0.45; }
        else if (global.PalmeraPlayer.hurt(player, C.police.ramDamage * 0.4, game)) { car.speed *= 0.4; }
      }
      // Spawn a foot officer when very close and the player is on foot.
      if (!player.car && d < 130 && police.officers.length < police.stars && Math.random() < dt * 0.4) {
        police.officers.push({ x: car.x + 24, y: car.y + 18, angle: 0, speed: C.police.footSpeed, health: 40, hitFlash: 0 });
      }
    }
    for (const cop of police.officers) {
      if (cop.health <= 0) continue;
      cop.hitFlash = Math.max(0, cop.hitFlash - dt * 5);
      const d = U.distance(cop.x, cop.y, player.x, player.y);
      cop.angle = U.angleTo(cop.x, cop.y, player.x, player.y);
      if (d > 30) { cop.x += Math.cos(cop.angle) * cop.speed * dt; cop.y += Math.sin(cop.angle) * cop.speed * dt; }
      else if (Math.random() < dt * 1.4) { global.PalmeraPlayer.hurt(player, 6, game); }
    }
    police.officers = police.officers.filter(function (c) { return c.health > 0 && U.distance(c.x, c.y, player.x, player.y) < 1100; });
    if (police.stars === 0) police.officers = [];
    global.PalmeraAudio.setSiren(police.stars > 0 && police.cars.length > 0);
  }

  function drawOfficer(ctx, cop) {
    ctx.save(); ctx.translate(cop.x, cop.y);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(2, 3, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = cop.hitFlash > 0 ? '#fff' : '#24406e';
    ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8b08a'; ctx.beginPath(); ctx.arc(Math.cos(cop.angle) * 3, Math.sin(cop.angle) * 3, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd76a'; ctx.fillRect(-6, -13, 12, 3);
    ctx.restore();
  }

  global.PalmeraPolice = { create: createPolice, update: updatePolice, drawOfficer: drawOfficer, spawnCopCar: spawnCopCar };
})(typeof window !== 'undefined' ? window : globalThis);
