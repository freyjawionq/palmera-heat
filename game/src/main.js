// Palmera Heat - bootstrap, game loop, combat resolution, camera,
// collision billing and the staged ?shot= scenes used for screenshots.
(function (global) {
  'use strict';
  const U = global.PalmeraUtils;
  const C = global.PalmeraConfig;
  const AudioSys = global.PalmeraAudio;
  const Save = global.PalmeraSave;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  function resize() { canvas.width = global.innerWidth; canvas.height = global.innerHeight; }
  global.addEventListener('resize', resize); resize();

  Save.load();
  const city = global.PalmeraCity.build();
  const trafficSpawn = global.PalmeraVehicles.spawnTraffic(city);
  const traffic = trafficSpawn.cars;
  const peds = global.PalmeraPeds.spawn();
  const police = global.PalmeraPolice.create();
  const player = global.PalmeraPlayer.create(city.landmarks.hotel.door.x, city.landmarks.hotel.door.y + 30);
  player.cash = Save.data.cash;
  const runner = global.PalmeraMissions.create(city);

  const input = {
    up: false, down: false, left: false, right: false, shift: false,
    attackHeld: false, attackPressed: false, dodgePressed: false, interactPressed: false,
    mouseX: 0, mouseY: 0, mouseWorldX: 0, mouseWorldY: 0
  };
  const cam = { x: player.x - global.innerWidth / 2, y: player.y - global.innerHeight / 2 };
  const dedupe = U.createPairDedupe();
  const sparks = [];

  const game = {
    state: 'title', time: 0, hour: C.startHour, player: player, police: police,
    runner: runner, city: city, traffic: traffic, peds: peds, input: input,
    toasts: [], districtToast: 0, lastDistrict: '', nearCar: null,
    flagMissionCrimeSoon: false,
    toast: function (text) {
      this.toasts.push({ text: text, life: 3.4 });
      if (this.toasts.length > 3) this.toasts.shift();
    },
    onCrime: function (kind, x, y) {
      // Crimes only heat up when someone could plausibly witness them.
      let witnessed = false;
      for (const ped of peds) if (U.distance(ped.x, ped.y, x, y) < 240) { witnessed = true; break; }
      if (!witnessed) for (const car of traffic) if (U.distance(car.x, car.y, x, y) < 260) { witnessed = true; break; }
      if (!witnessed && police.cars.length) witnessed = true;
      if (witnessed || kind === 'hitPolice') police.addHeat(C.wanted.crimePoints[kind] || 10);
    },
    onPunch: function (pl) {
      const tx = pl.x + Math.cos(pl.aimAngle) * C.player.punchRange;
      const ty = pl.y + Math.sin(pl.aimAngle) * C.player.punchRange;
      let hitAny = false;
      for (const ped of peds) {
        if (ped.health > 0 && U.distance(tx, ty, ped.x, ped.y) < 26) {
          ped.health -= C.player.punchDamage; ped.hitFlash = 1; hitAny = true;
          if (ped.health <= 0 && runner.stageIndex >= 0) {
            // Boardwalk rivals count toward the showdown job.
            if (pl.y > C.boardwalkY - 40) runner.registerFightWin();
          }
        }
      }
      for (const cop of police.officers) {
        if (U.distance(tx, ty, cop.x, cop.y) < 26) { cop.health -= C.player.punchDamage; cop.hitFlash = 1; hitAny = true; this.onCrime('hitPolice', pl.x, pl.y); }
      }
      if (hitAny) this.onCrime('punch', pl.x, pl.y);
    },
    onShoot: function (pl) {
      const tx = pl.x + Math.cos(pl.aimAngle) * C.player.pistolRange;
      const ty = pl.y + Math.sin(pl.aimAngle) * C.player.pistolRange;
      let best = null, bestD = 30;
      const all = peds.concat(police.officers);
      for (const target of all) {
        // Distance from the target to the shot line.
        const d = Math.abs((target.y - pl.y) * Math.cos(pl.aimAngle) - (target.x - pl.x) * Math.sin(pl.aimAngle));
        const along = (target.x - pl.x) * Math.cos(pl.aimAngle) + (target.y - pl.y) * Math.sin(pl.aimAngle);
        if (along > 0 && along < C.player.pistolRange && d < bestD) { best = target; bestD = d; }
      }
      if (best) {
        best.health -= C.player.pistolDamage; best.hitFlash = 1;
        if (best.health <= 0 && pl.y > C.boardwalkY - 40 && peds.indexOf(best) >= 0) runner.registerFightWin();
        spawnSparks(best.x, best.y, 5, '#ffd76a');
      }
      this.onCrime('shoot', pl.x, pl.y);
      void tx; void ty;
    },
    shake: 0,
    onCarCrash: function (car, impact) {
      AudioSys.crash();
      this.shake = Math.min(14, impact * 0.05);
      car.health -= impact * 0.06;
      spawnSparks(car.x, car.y, 10, '#ffb347');
      this.onCrime('hitCar', car.x, car.y);
    },
    onPoliceRam: function (copCar) {
      if (player.car) {
        player.car.health -= C.police.ramDamage;
        spawnSparks(player.x, player.y, 8, '#7ab8ff');
        AudioSys.crash();
        if (player.car.health <= 25) global.PalmeraPlayer.hurt(player, 2, this);
      }
    },
    onPlayerDown: function () { this.state = 'gameover'; AudioSys.stopEngine(); AudioSys.setSiren(false); },
    onStoryComplete: function () { this.state = 'complete'; }
  };

  function spawnSparks(x, y, n, color) {
    for (let i = 0; i < n; i++) sparks.push({ x: x, y: y, vx: U.rand(-160, 160), vy: U.rand(-160, 160), life: U.rand(0.2, 0.55), color: color });
  }

  function startGame() {
    if (game.state === 'gameover') {
      player.health = C.player.maxHealth; player.dead = false;
      player.car = null;
      player.x = city.landmarks.hotel.door.x; player.y = city.landmarks.hotel.door.y + 30;
      police.heat = 0; police.cars = []; police.officers = [];
    }
    game.state = 'playing';
    AudioSys.ensure(); AudioSys.startMusic();
    if (!runner.active && !runner.complete && runner.jobIndex === 0) runner.say('Marisol: "Club Sirena, hotshot. First job is waiting."', 5);
  }
  game.startGame = startGame;

  // --- Input -------------------------------------------------------------
  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right'
  };
  global.addEventListener('keydown', function (e) {
    if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.shift = true;
    if (e.code === 'Space') { input.dodgePressed = true; e.preventDefault(); }
    if (e.code === 'KeyE' || e.code === 'KeyF') input.interactPressed = true;
    if (e.code === 'Tab') { player.weapon = player.weapon === 'fists' ? 'pistol' : 'fists'; e.preventDefault(); }
    if (e.code === 'KeyM') { game.toast(AudioSys.toggleMute() ? 'Sound off' : 'Sound on'); }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (game.state === 'playing') game.state = 'paused';
      else if (game.state === 'paused') game.state = 'playing';
    }
    if (e.code === 'Enter') {
      if (game.state === 'title' || game.state === 'gameover' || game.state === 'complete') startGame();
    }
  });
  global.addEventListener('keyup', function (e) {
    if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.shift = false;
  });
  canvas.addEventListener('mousemove', function (e) { input.mouseX = e.clientX; input.mouseY = e.clientY; });
  canvas.addEventListener('mousedown', function () { input.attackHeld = true; input.attackPressed = true; if (game.state === 'title') startGame(); });
  global.addEventListener('mouseup', function () { input.attackHeld = false; });

  // --- Collisions: damage billed once per pair per frame ------------------
  function resolveCarCollisions(dt) {
    dedupe.reset();
    const all = traffic.concat(police.cars);
    if (player.car && all.indexOf(player.car) < 0) all.push(player.car);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      const d = U.distance(a.x, a.y, b.x, b.y);
      const minD = (a.w + b.w) / 2 * 0.72;
      if (d >= minD || d === 0) continue;
      // Separate the pair gently so they do not stick.
      const push = (minD - d) / 2;
      const nx = (b.x - a.x) / d, ny = (b.y - a.y) / d;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      if (!dedupe.claim(a.id, b.id)) continue; // already billed this frame
      const impact = Math.abs(a.speed - b.speed);
      if (impact > 55) {
        a.health -= impact * 0.05; b.health -= impact * 0.05;
        spawnSparks((a.x + b.x) / 2, (a.y + b.y) / 2, 9, '#ffb347');
        AudioSys.crash();
        if (a === player.car || b === player.car) {
          game.onCrime(b.isPolice || a.isPolice ? 'hitPolice' : 'hitCar', player.x, player.y);
        }
        a.speed *= 0.55; b.speed *= 0.55;
      }
    }
    // Running into a pedestrian with a car is a serious crime.
    for (const car of all) {
      if (Math.abs(car.speed) < 40) continue;
      for (const ped of peds) {
        if (ped.health > 0 && U.distance(car.x, car.y, ped.x, ped.y) < 26) {
          ped.health = 0; ped.state = 'down';
          if (car === player.car) game.onCrime('hitPed', car.x, car.y);
        }
      }
    }
    void dt;
  }

  // --- Staged screenshot scenes -------------------------------------------
  function stageShot(name) {
    startGame();
    if (name === 'neon-drive') {
      game.hour = 19.3;
      const door = city.landmarks.showroom.door;
      const car = trafficSpawn.azure;
      car.parked = false;
      global.PalmeraPlayer.enterCar(player, car, game);
      police.heat = 0;
      car.x = door.x - 170; car.y = door.y + 33; car.angle = 0; car.speed = 150;
      player.x = car.x; player.y = car.y;
    } else if (name === 'police-chase') {
      game.hour = 18.8;
      const wh = city.landmarks.warehouse.door;
      const car = traffic[0];
      global.PalmeraPlayer.enterCar(player, car, game);
      car.x = wh.x - 260; car.y = wh.y - 184; car.angle = 0; car.speed = 185;
      player.x = car.x; player.y = car.y;
      police.addHeat(120); police.computeStars();
      while (police.cars.length < 3) global.PalmeraPolice.spawnCopCar(police, player);
      police.cars.forEach(function (c, i) { c.x = car.x - 140 - i * 120; c.y = car.y; c.angle = 0; c.speed = 176; c.parked = false; });
    } else if (name === 'boardwalk-fight') {
      game.hour = 18.4;
      const bw = city.landmarks.boardwalk.door;
      player.x = bw.x; player.y = bw.y; player.weapon = 'fists'; player.punchTimer = 0.2;
      let placed = 0;
      for (const ped of peds) {
        if (placed >= 3) break;
        ped.x = bw.x + 30 + placed * 26; ped.y = bw.y + (placed % 2 ? 14 : -10);
        ped.hostile = true; ped.state = 'flee'; ped.speed = 0; placed++;
      }
      peds[0].chatText = 'You picked the wrong beach!'; peds[0].chatShow = 9;
      runner.fightsWon = 0;
    } else if (name === 'azure-steal') {
      game.hour = 19.0;
      const door = city.landmarks.showroom.door;
      const azure = trafficSpawn.azure;
      azure.x = door.x + 130; azure.y = door.y + 33; azure.angle = 0; azure.parked = true;
      player.x = azure.x - 44; player.y = azure.y + 6;
      player.aimAngle = 0;
      game.nearCar = azure;
    }
  }

  const shotParam = new URLSearchParams(global.location.search).get('shot');
  if (shotParam) stageShot(shotParam);

  // --- Main loop ------------------------------------------------------------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const W = global.innerWidth, H = global.innerHeight;
    input.mouseWorldX = cam.x + input.mouseX; input.mouseWorldY = cam.y + input.mouseY;

    if (game.state === 'playing') {
      game.time += dt;
      game.hour = (game.hour + dt * (24 / C.dayLengthSeconds)) % 24;
      // Interact: enter / exit cars, start taxi fares.
      game.nearCar = player.car ? null : global.PalmeraPlayer.nearestCar(player, traffic.concat(police.cars), 52);
      if (input.interactPressed) {
        if (player.car) {
          if (Math.abs(player.car.speed) < 12 && player.car.type === 'taxi' && !runner.taxi) {
            // Sitting in a taxi with no fare: offer one, stay in the car.
            runner.startTaxiFare(game);
          } else global.PalmeraPlayer.exitCar(player);
        } else if (game.nearCar) global.PalmeraPlayer.enterCar(player, game.nearCar, game);
      }
      global.PalmeraPlayer.update(player, dt, input, game);
      global.PalmeraVehicles.updateTraffic(traffic, dt, player.car);
      global.PalmeraPolice.update(police, dt, player, game);
      const danger = { x: player.x, y: player.y, hot: police.stars > 0 || player.punchTimer > 0.1 || Math.abs(player.car ? player.car.speed : 0) > 200 };
      global.PalmeraPeds.update(peds, dt, danger);
      runner.update(dt, game);
      resolveCarCollisions(dt);
      for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
      for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life <= 0) sparks.splice(i, 1);
      game.toasts.forEach(function (t) { t.life -= dt; });
      game.toasts = game.toasts.filter(function (t) { return t.life > 0; });
      const district = city.districtAt(player.x, player.y);
      if (district !== game.lastDistrict) { game.lastDistrict = district; game.districtToast = 2.2; }
      game.districtToast = Math.max(0, game.districtToast - dt);
      player.cash = Save.data.cash;
    }
    input.attackPressed = false; input.dodgePressed = false; input.interactPressed = false;

    // Crash shake decays fast and nudges the camera while it lasts.
    game.shake = Math.max(0, (game.shake || 0) - dt * 26);
    const shakeX = game.shake ? U.rand(-game.shake, game.shake) : 0;
    const shakeY = game.shake ? U.rand(-game.shake, game.shake) : 0;
    // Camera with speed lookahead.
    const lookX = player.car ? Math.cos(player.car.angle) * player.car.speed * 0.42 : 0;
    const lookY = player.car ? Math.sin(player.car.angle) * player.car.speed * 0.42 : 0;
    cam.x = U.lerp(cam.x, player.x + lookX - W / 2, 0.08);
    cam.y = U.lerp(cam.y, player.y + lookY - H / 2, 0.08);
    cam.x = U.clamp(cam.x, 0, Math.max(0, C.world.width - W));
    cam.y = U.clamp(cam.y, 0, Math.max(0, C.world.height - H));

    // --- Draw ---------------------------------------------------------------
    const darkness = game.hour < 6 || game.hour > 18.2 ? 0.34 : (game.hour > 16.8 ? (game.hour - 16.8) / 1.4 * 0.3 : 0);
    ctx.fillStyle = game.hour > 17 && game.hour < 20.4 ? '#2b2138' : '#10131c';
    ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(-cam.x + shakeX, -cam.y + shakeY);
    global.PalmeraCity.draw(ctx, cam, city, game.hour, game.time);
    for (const car of traffic) global.PalmeraVehicles.drawCar(ctx, car, game.hour);
    for (const car of police.cars) global.PalmeraVehicles.drawCar(ctx, car, game.hour);
    for (const ped of peds) global.PalmeraPeds.draw(ctx, ped);
    for (const cop of police.officers) global.PalmeraPolice.drawOfficer(ctx, cop);
    global.PalmeraPlayer.draw(ctx, player, game.time);
    for (const s of sparks) { ctx.fillStyle = s.color; ctx.fillRect(s.x - 2, s.y - 2, 4, 4); }
    // Objective marker in the world.
    const obj = runner.objective();
    if (obj.x && game.state === 'playing') {
      ctx.fillStyle = 'rgba(255,215,106,0.9)';
      const bob = Math.sin(game.time * 4) * 5;
      ctx.beginPath(); ctx.moveTo(obj.x, obj.y - 26 + bob); ctx.lineTo(obj.x - 9, obj.y - 42 + bob); ctx.lineTo(obj.x + 9, obj.y - 42 + bob); ctx.fill();
      ctx.strokeStyle = 'rgba(255,215,106,0.55)'; ctx.beginPath(); ctx.arc(obj.x, obj.y, 20 + Math.sin(game.time * 4) * 3, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    if (darkness > 0) { ctx.fillStyle = 'rgba(10,10,40,' + darkness + ')'; ctx.fillRect(0, 0, W, H); }
    // Vignette.
    const grad = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    if (game.state === 'playing' || game.state === 'paused') global.PalmeraHUD.draw(ctx, game);
    if (game.state !== 'playing') global.PalmeraHUD.drawScreen(ctx, game);

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  global.__palmera = {
    player: player, police: police, runner: runner, city: city,
    traffic: traffic, peds: peds, startGame: startGame, game: game
  };
})(typeof window !== 'undefined' ? window : globalThis);
