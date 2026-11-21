// Palmera Heat - the player: on foot and behind the wheel.
// Dodge roll carries i-frames; combat is fists or a mouse-aimed pistol.
(function (global) {
  'use strict';
  const U = global.PalmeraUtils;
  const C = global.PalmeraConfig;
  const AudioSys = global.PalmeraAudio;

  function createPlayer(x, y) {
    return {
      x: x, y: y, angle: 0, aimAngle: 0, radius: C.player.radius,
      health: C.player.maxHealth, stamina: C.player.maxStamina,
      cash: 0, car: null, weapon: 'fists', speed: 0,
      dodgeTimer: 0, dodgeCooldown: 0, dodgeDir: 0, invulnerable: 0,
      punchTimer: 0, fireTimer: 0, muzzle: 0, hurtFlash: 0,
      shells: [], dead: false
    };
  }

  function nearestCar(player, cars, maxDist) {
    let best = null, bestD = maxDist;
    for (const car of cars) {
      const d = U.distance(player.x, player.y, car.x, car.y);
      if (d < bestD) { bestD = d; best = car; }
    }
    return best;
  }

  function enterCar(player, car, game) {
    car.driver = 'player'; car.parked = false;
    player.car = car; player.x = car.x; player.y = car.y;
    AudioSys.door(); AudioSys.startEngine();
    if (car.wasStolen === false || car.owner === 'npc') { /* handled by caller for wanted */ }
    game.onCrime('stealCar', car.x, car.y);
    if (car.isAzure) game.toast('You slid into the Azure GT. Marisol will love this.');
  }

  function exitCar(player) {
    if (!player.car) return;
    const car = player.car;
    car.driver = 'traffic'; car.speed = 0; car.parked = true;
    player.x = car.x + Math.cos(car.angle + Math.PI / 2) * 34;
    player.y = car.y + Math.sin(car.angle + Math.PI / 2) * 34;
    player.car = null;
    AudioSys.door(); AudioSys.stopEngine();
  }

  function updatePlayer(player, dt, input, game) {
    player.dodgeCooldown = Math.max(0, player.dodgeCooldown - dt);
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.punchTimer = Math.max(0, player.punchTimer - dt);
    player.fireTimer = Math.max(0, player.fireTimer - dt);
    player.muzzle = Math.max(0, player.muzzle - dt * 14);
    player.hurtFlash = Math.max(0, player.hurtFlash - dt * 4);
    for (const s of player.shells) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 300 * dt; s.life -= dt; }
    player.shells = player.shells.filter(function (s) { return s.life > 0; });

    if (player.car) {
      const car = player.car;
      const spec = car;
      let throttle = 0;
      if (input.up) throttle = 1;
      if (input.down) throttle = -0.55;
      const boost = input.shift ? 1.28 : 1;
      car.speed += throttle * spec.accel * boost * dt;
      car.speed -= car.speed * 0.55 * dt; // drag
      if (!throttle) car.speed -= car.speed * 1.4 * dt;
      car.speed = U.clamp(car.speed, -130, spec.topSpeed * boost);
      const steerInput = (input.left ? -1 : 0) + (input.right ? 1 : 0);
      if (Math.abs(car.speed) > 4) {
        car.angle += steerInput * (car.grip * 0.42) * dt * Math.sign(car.speed) * U.clamp(Math.abs(car.speed) / 120, 0.35, 1);
      }
      car.x += Math.cos(car.angle) * car.speed * dt;
      car.y += Math.sin(car.angle) * car.speed * dt;
      car.x = U.clamp(car.x, 40, C.world.width - 40);
      car.y = U.clamp(car.y, 40, C.world.height - 70);
      const hit = game.city.collideBuildings(car.x, car.y, 24);
      if (hit && Math.abs(car.speed) > 60) {
        game.onCarCrash(car, Math.abs(car.speed));
        car.speed *= -0.28;
      } else if (hit) { car.x -= Math.cos(car.angle) * 30 * dt * 4; car.y -= Math.sin(car.angle) * 30 * dt * 4; }
      if (Math.abs(car.speed) > 215) {
        car.skid.push({ x: car.x, y: car.y, life: 2.6 });
        if (car.skid.length > 30) car.skid.shift();
      }
      for (const s of car.skid) s.life -= dt;
      car.skid = car.skid.filter(function (s) { return s.life > 0; });
      player.x = car.x; player.y = car.y; player.angle = car.angle;
      AudioSys.setEngine(car.speed / spec.topSpeed);
      return;
    }

    // On foot.
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const moving = mx !== 0 || my !== 0;
    if (moving) { const len = Math.sqrt(mx * mx + my * my); mx /= len; my /= len; player.angle = Math.atan2(my, mx); }
    player.aimAngle = Math.atan2(input.mouseWorldY - player.y, input.mouseWorldX - player.x);

    if (input.dodgePressed && player.dodgeCooldown <= 0 && moving) {
      player.dodgeTimer = C.player.dodgeDuration;
      player.dodgeDir = player.angle;
      player.dodgeCooldown = C.player.dodgeCooldown;
      player.invulnerable = C.player.dodgeDuration + 0.06;
    }
    const sprinting = input.shift && player.stamina > 2 && moving;
    if (sprinting) player.stamina = Math.max(0, player.stamina - C.player.staminaDrainPerSecond * dt);
    else player.stamina = Math.min(C.player.maxStamina, player.stamina + C.player.staminaRegenPerSecond * dt);

    let speed = sprinting ? C.player.sprintSpeed : C.player.walkSpeed;
    if (player.dodgeTimer > 0) {
      player.dodgeTimer -= dt;
      player.x += Math.cos(player.dodgeDir) * 430 * dt;
      player.y += Math.sin(player.dodgeDir) * 430 * dt;
    } else if (moving) {
      player.x += mx * speed * dt;
      player.y += my * speed * dt;
    }
    player.speed = moving ? speed : 0;
    player.x = U.clamp(player.x, 30, C.world.width - 30);
    player.y = U.clamp(player.y, 30, C.world.height - 60);
    const hitB = game.city.collideBuildings(player.x, player.y, player.radius);
    if (hitB) { player.x -= mx * speed * dt * 1.4; player.y -= my * speed * dt * 1.4; }

    // Attacks.
    if (input.attackPressed && player.weapon === 'fists' && player.punchTimer <= 0) {
      player.punchTimer = 0.32;
      AudioSys.punch();
      game.onPunch(player);
    }
    if (input.attackHeld && player.weapon === 'pistol' && player.fireTimer <= 0) {
      player.fireTimer = 0.21; player.muzzle = 1;
      AudioSys.gunshot();
      player.shells.push({ x: player.x, y: player.y, vx: U.rand(-40, 40), vy: U.rand(-90, -50), life: 0.8 });
      game.onShoot(player);
    }
  }

  function hurtPlayer(player, amount, game) {
    if (player.invulnerable > 0 || player.dead) return false;
    player.health -= amount; player.hurtFlash = 1;
    AudioSys.hurt();
    if (player.health <= 0) { player.health = 0; player.dead = true; game.onPlayerDown(); }
    return true;
  }

  function drawPlayer(ctx, player, time) {
    // Shell casings underfoot.
    ctx.fillStyle = '#d8a928';
    for (const s of player.shells) ctx.fillRect(s.x - 2, s.y - 1, 4, 2);
    if (player.car) return; // the car itself is drawn by the vehicles pass
    ctx.save(); ctx.translate(player.x, player.y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(2, 4, 11, 0, Math.PI * 2); ctx.fill();
    const rolling = player.dodgeTimer > 0;
    ctx.rotate(rolling ? time * 18 : 0);
    ctx.fillStyle = player.hurtFlash > 0.4 ? '#ffffff' : '#ff5f8f';
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20304a'; ctx.fillRect(-12, 4, 24, 7); // jacket hem
    ctx.fillStyle = '#e8b08a';
    ctx.beginPath(); ctx.arc(Math.cos(player.aimAngle) * 3, Math.sin(player.aimAngle) * 3, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Aim arm / weapon.
    ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(player.aimAngle);
    if (player.weapon === 'pistol') {
      ctx.fillStyle = '#191c21'; ctx.fillRect(10, -2, 15, 4);
      if (player.muzzle > 0.3) {
        ctx.fillStyle = 'rgba(255,190,60,0.95)';
        ctx.beginPath(); ctx.moveTo(25, 0); ctx.lineTo(40, -5); ctx.lineTo(40, 5); ctx.fill();
      }
    } else if (player.punchTimer > 0.16) {
      ctx.fillStyle = '#e8b08a'; ctx.beginPath(); ctx.arc(20, 0, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (player.invulnerable > 0 && player.dodgeTimer <= 0) {
      ctx.strokeStyle = 'rgba(120,220,255,0.6)'; ctx.beginPath(); ctx.arc(player.x, player.y, 17, 0, Math.PI * 2); ctx.stroke();
    }
  }

  global.PalmeraPlayer = { create: createPlayer, update: updatePlayer, draw: drawPlayer, nearestCar: nearestCar, enterCar: enterCar, exitCar: exitCar, hurt: hurtPlayer };
})(typeof window !== 'undefined' ? window : globalThis);
