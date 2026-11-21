// Palmera Heat - game loop and world wiring.
// This module owns the canvas, the input map, the camera, combat
// resolution, crash billing, particles and the day-night cycle, and it
// stitches the specialist systems (city, traffic, pedestrians, player,
// police, missions, HUD, audio, save) into one world object that they
// all share. It also stages the four photographic ?shot= scenes the
// screenshot tool visits, and publishes window.__palmera for it.
(function () {
  'use strict';
  var U = globalThis.U;
  var CFG = globalThis.CFG;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var view = { w: 1280, h: 800 };

  function resize() {
    view.w = window.innerWidth;
    view.h = window.innerHeight;
    canvas.width = view.w;
    canvas.height = view.h;
  }
  window.addEventListener('resize', resize);
  resize();

  // ------------------------------------------------------------ world
  var save = globalThis.SAVE.load();
  var city = globalThis.CITY.create(1986);
  var traffic = globalThis.VEH.create ? globalThis.PalmeraVehicles.create(city) : null;
  var peds = globalThis.PEDS.create(city);
  var showroomDoor = city.landmarks.showroom.door;
  var player = globalThis.PLAYER.create(showroomDoor.x - 40, showroomDoor.y + 58);
  player.cash = save.cash || 0;
  var police = globalThis.POLICE.create(city);
  var runner = globalThis.MISSIONS.create(city, save);
  runner.index = Math.min(save.jobsDone ? save.jobsDone.length : 0, runner.jobs.length);

  var crashDedupe = U.createPairDedupe();
  var crashCooldowns = new Map();

  var world = {
    mode: 'title', // title | playing | paused | over | complete
    city: city, traffic: traffic, peds: peds, player: player,
    police: police, runner: runner, save: save,
    clockMinutes: CFG.DAY.startMinutes,
    district: 'Neon Strip',
    toasts: [], hintText: '', hintTimer: 0,
    mouseWorld: null,
    shakeAmount: 0, time: 0,
    bullets: [], tracers: [], particles: [], skids: [], thugs: [],
    input: null, // filled below
    fightSpawned: false,

    toast: function (text) {
      this.toasts.push({ text: text, ttl: 3.4 });
      if (this.toasts.length > 4) this.toasts.shift();
    },
    hint: function (text) { this.hintText = text; this.hintTimer = 1.2; },
    shake: function (amount) { this.shakeAmount = Math.min(14, this.shakeAmount + amount); },
    earn: function (amount) {
      this.save.cash = this.player.cash;
      this.save.lifetimeEarned += amount;
      this.persist();
    },
    persist: function () {
      this.save.cash = this.player.cash;
      this.save.jobsDone = this.runner.completed.slice();
      this.save.jobsCompleted = this.runner.completed.length;
      this.save.storyComplete = this.runner.isComplete();
      globalThis.SAVE.store(this.save);
    },
    reportCrime: function (kind, x, y) {
      if (this.police.report(kind, x, y, this)) {
        this.peds.scare(x, y, 180);
      }
    },
    trafficPedsCheck: function (car) { this.peds.scare(car.x, car.y, 66); },

    // ------------------------------------------------------ combat
    meleeAt: function (x, y, damage, attacker) {
      var hit = false;
      this.thugs.forEach(function (thug) {
        if (!thug.dead && U.distance(x, y, thug.x, thug.y) < 30) {
          thug.health -= damage; hit = true;
          if (thug.health <= 0) { thug.dead = true; this.onThugDown(thug); }
        }
      }, this);
      this.peds.list.forEach(function (ped) {
        if (!ped.dead && ped.state !== 'down' && U.distance(x, y, ped.x, ped.y) < 26) {
          ped.health -= damage; hit = true;
          if (ped.health <= 0) { ped.state = 'down'; ped.dead = true; }
          this.reportCrime('assault', ped.x, ped.y);
          this.peds.scare(ped.x, ped.y, 200);
        }
      }, this);
      this.police.officers.forEach(function (officer) {
        if (!officer.dead && U.distance(x, y, officer.x, officer.y) < 28) {
          officer.health -= damage; hit = true;
          if (officer.health <= 0) officer.dead = true;
          this.reportCrime('policeHit', officer.x, officer.y);
        }
      }, this);
      return hit;
    },
    fireBullet: function (shooter) {
      var range = CFG.PLAYER.pistolRange;
      var best = null, bestDist = range;
      var self = this;
      function consider(x, y, radius, apply) {
        var d = U.distance(shooter.x, shooter.y, x, y);
        if (d > bestDist) return;
        var ang = U.angleTo(shooter.x, shooter.y, x, y);
        if (Math.abs(U.angleDelta(shooter.angle, ang)) > 0.09 + Math.atan2(radius, d)) return;
        bestDist = d; best = { x: x, y: y, apply: apply };
      }
      this.thugs.forEach(function (thug) {
        if (!thug.dead) consider(thug.x, thug.y, 12, function () {
          thug.health -= CFG.PLAYER.pistolDamage;
          if (thug.health <= 0) { thug.dead = true; self.onThugDown(thug); }
        });
      });
      this.peds.list.forEach(function (ped) {
        if (!ped.dead && ped.state !== 'down') consider(ped.x, ped.y, 10, function () {
          ped.state = 'down'; ped.dead = true;
          self.reportCrime('assault', ped.x, ped.y);
        });
      });
      this.police.officers.forEach(function (officer) {
        if (!officer.dead) consider(officer.x, officer.y, 11, function () {
          officer.health -= CFG.PLAYER.pistolDamage;
          if (officer.health <= 0) officer.dead = true;
          self.reportCrime('policeHit', officer.x, officer.y);
        });
      });
      var endX = shooter.x + Math.cos(shooter.angle) * (best ? bestDist : range);
      var endY = shooter.y + Math.sin(shooter.angle) * (best ? bestDist : range);
      if (best) best.apply();
      this.addTracer(shooter.x + Math.cos(shooter.angle) * 20, shooter.y + Math.sin(shooter.angle) * 20, endX, endY);
      // A spent casing pops out and skitters across the pavement.
      this.particles.push({
        kind: 'casing', x: shooter.x, y: shooter.y,
        vx: Math.cos(shooter.angle + Math.PI / 2) * 60, vy: Math.sin(shooter.angle + Math.PI / 2) * 60,
        ttl: 0.7, max: 0.7
      });
    },
    addTracer: function (x1, y1, x2, y2) {
      this.tracers.push({ x1: x1, y1: y1, x2: x2, y2: y2, ttl: 0.09 });
    },
    onThugDown: function (thug) {
      this.toast('Crew member down');
      this.runner.onEnemyDown(this);
      this.burst(thug.x, thug.y, '#e84393', 10);
    },

    // ------------------------------------------------------ crashes
    // Crash damage is billed once per unordered pair per frame (the
    // pair-key dedupe in utils), plus a short cooldown so a grinding
    // contact does not melt both cars in a second.
    onCarCrash: function (a, b, impact) {
      if (b) {
        var key = U.pairKey(a.id, b.id);
        if (!crashDedupe.claim(key)) return;
        var now = this.time;
        if (crashCooldowns.get(key) && now - crashCooldowns.get(key) < 0.35) return;
        crashCooldowns.set(key, now);
      }
      var damage = U.clamp((impact - 55) * 0.16, 2, 26);
      if (damage <= 0) return;
      a.health -= damage / a.bulk;
      if (b) {
        b.health -= damage / b.bulk;
        if (b.isPolice) this.reportCrime('policeHit', b.x, b.y);
        else if (!b.occupied) this.reportCrime('assault', b.x, b.y);
      }
      this.burst((a.x + (b ? b.x : a.x)) / 2, (a.y + (b ? b.y : a.y)) / 2, '#ffd76a', 12);
      this.shake(U.clamp(impact * 0.03, 2, 9));
      globalThis.SND.crash();
    },
    addSkid: function (car) {
      this.skids.push({ x: car.x - Math.cos(car.angle) * 14, y: car.y - Math.sin(car.angle) * 14, angle: car.angle, ttl: 7 });
      if (this.skids.length > 420) this.skids.splice(0, this.skids.length - 420);
    },
    burst: function (x, y, color, count) {
      for (var i = 0; i < count; i++) {
        var a = Math.random() * Math.PI * 2;
        var s = U.randRange(Math.random, 30, 170);
        this.particles.push({ kind: 'spark', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ttl: 0.45, max: 0.45, color: color });
      }
    },

    onPlayerDown: function () {
      this.mode = 'over';
      this.toast('Wasted');
      globalThis.SND.setSiren(false);
      globalThis.SND.stopEngine();
      this.persist();
    },
    onStoryComplete: function () {
      this.mode = 'complete';
      this.save.storyComplete = true;
      this.persist();
    }
  };

  // ------------------------------------------------------------ input
  var input = {
    up: false, down: false, left: false, right: false,
    sprint: false, roll: false,
    attacking: false, interactPressed: false, rollPressed: false
  };
  world.input = input;
  var mouse = { x: view.w / 2, y: view.h / 2, down: false };

  var KEYMAP = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'roll'
  };
  window.addEventListener('keydown', function (ev) {
    globalThis.SND.unlock();
    if (ev.code === 'Tab') {
      ev.preventDefault();
      if (world.mode === 'playing') {
        player.weapon = player.weapon === 'fists' ? 'pistol' : 'fists';
        world.hint('Weapon: ' + player.weapon);
      }
      return;
    }
    if (ev.code === 'Enter') {
      if (world.mode === 'title' || world.mode === 'over') startGame();
      else if (world.mode === 'complete') world.mode = 'playing';
      return;
    }
    if (ev.code === 'KeyM') { if (!ev.repeat) world.hint(globalThis.SND.toggleMute() ? 'Muted' : 'Sound on'); return; }
    if (ev.code === 'KeyH') {
      // A horn blast behind the wheel startles the pavement crowd.
      if (!ev.repeat && world.mode === 'playing' && player.driving) {
        globalThis.SND.horn();
        peds.scare(player.x, player.y, 120);
      }
      return;
    }
    if (ev.code === 'KeyP' || ev.code === 'Escape') {
      if (world.mode === 'playing') world.mode = 'paused';
      else if (world.mode === 'paused') world.mode = 'playing';
      return;
    }
    if (ev.code === 'KeyE' || ev.code === 'KeyF') { if (!ev.repeat) input.interactPressed = true; return; }
    if (ev.code === 'Space') { if (!ev.repeat) input.rollPressed = true; ev.preventDefault(); }
    var slot = KEYMAP[ev.code];
    if (slot) { input[slot] = true; ev.preventDefault(); }
  });
  window.addEventListener('keyup', function (ev) {
    var slot = KEYMAP[ev.code];
    if (slot) input[slot] = false;
  });
  canvas.addEventListener('mousemove', function (ev) { mouse.x = ev.clientX; mouse.y = ev.clientY; });
  canvas.addEventListener('mousedown', function (ev) { globalThis.SND.unlock(); mouse.down = true; input.attacking = true; });
  window.addEventListener('mouseup', function () { mouse.down = false; input.attacking = false; });
  canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
  // Losing the tab mid-chase should never cost a run: auto-pause.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && world.mode === 'playing') {
      world.mode = 'paused';
      world.toast('Auto-paused');
    }
  });

  // ------------------------------------------------------------ flow
  function startGame() {
    if (player.dead) {
      player.dead = false;
      player.health = CFG.PLAYER.maxHealth;
      player.x = showroomDoor.x - 40; player.y = showroomDoor.y + 58;
      police.clear();
    }
    world.mode = 'playing';
    globalThis.SND.unlock();
  }

  function interact() {
    if (player.driving) { player.exitCar(); return; }
    var car = traffic.nearestStealable(player.x, player.y, 54);
    if (car) { player.enterCar(car, world); return; }
    // Talking to a contact near any landmark door starts the next job,
    // or hails a fare when the story is between beats.
    var nearDoor = city.landmarkList.some(function (lm) {
      return U.distance(player.x, player.y, lm.door.x, lm.door.y) < 72;
    });
    if (nearDoor && !runner.active) {
      if (!runner.startNext(world)) runner.startFare(world);
    }
  }

  function spawnFightCrew() {
    world.thugs = [];
    for (var i = 0; i < 3; i++) {
      world.thugs.push({
        id: 900 + i, x: 1440 + i * 60, y: CFG.WORLD.boardwalkY + 30 + (i % 2) * 26,
        angle: Math.PI, health: 46, dead: false, punchTimer: 0
      });
    }
    world.fightSpawned = true;
  }

  function updateThugs(dt) {
    world.thugs.forEach(function (thug) {
      if (thug.dead) return;
      var d = U.distance(thug.x, thug.y, player.x, player.y);
      thug.angle = U.angleTo(thug.x, thug.y, player.x, player.y);
      if (d > 30) {
        thug.x += Math.cos(thug.angle) * 118 * dt;
        thug.y += Math.sin(thug.angle) * 118 * dt;
      }
      thug.punchTimer -= dt;
      if (d < 36 && thug.punchTimer <= 0) {
        thug.punchTimer = 0.9;
        globalThis.SND.punch();
        player.takeDamage(8, world);
      }
    });
  }

  // ------------------------------------------------------------ shots
  // The four staged scenes. Each one puts the world into a photogenic,
  // truthful state: real car, real cops, real boardwalk, real azure GT.
  function stageShot(kind) {
    startGame();
    if (kind === 'neon-drive') {
      world.clockMinutes = 19 * 60 + 25; // dusk, neon just blooming
      var car = traffic.azure;
      player.enterCar(car, world);
      car.x = showroomDoor.x - 170; car.y = showroomDoor.y + 33;
      car.angle = 0; car.speed = 150;
      player.x = car.x; player.y = car.y;
      world.toast('Palmera Boulevard at dusk');
    } else if (kind === 'police-chase') {
      world.clockMinutes = 21 * 60 + 10;
      var chaseCar = traffic.nearestStealable(showroomDoor.x, showroomDoor.y, 400) || traffic.azure;
      player.enterCar(chaseCar, world);
      police.heat = 130; police.recomputeStars();
      police.spawnCar(world); police.spawnCar(world); police.spawnCar(world);
      world.toast('Three stars over Warehouse Row');
    } else if (kind === 'boardwalk-fight') {
      world.clockMinutes = 18 * 60 + 50;
      player.x = 1500; player.y = CFG.WORLD.boardwalkY + 30;
      player.angle = 0;
      spawnFightCrew();
      world.thugs.forEach(function (thug, i) {
        thug.x = player.x + 44 + i * 20;
        thug.y = player.y - 18 + i * 18;
      });
      player.attackFlash = 0.12;
      peds.scare(player.x, player.y, 150);
    } else if (kind === 'azure-steal') {
      world.clockMinutes = 19 * 60 + 5;
      var azure = traffic.azure;
      player.x = azure.x - 34; player.y = azure.y + 6;
      player.angle = 0;
      world.hint('E - steal the Azure GT');
    }
  }

  var shotKind = null;
  try {
    shotKind = new URLSearchParams(window.location.search).get('shot');
  } catch (err) { shotKind = null; }
  if (shotKind) stageShot(shotKind);

  // ------------------------------------------------------------ loop
  var camera = { x: player.x, y: player.y };
  var last = performance.now();

  function darknessAt(minutes) {
    if (minutes >= CFG.DAY.nightStart || minutes < CFG.DAY.dawnStart) return 1;
    if (minutes >= CFG.DAY.duskStart) return (minutes - CFG.DAY.duskStart) / (CFG.DAY.nightStart - CFG.DAY.duskStart);
    if (minutes >= CFG.DAY.dawnStart && minutes < CFG.DAY.dayStart) return 1 - (minutes - CFG.DAY.dawnStart) / (CFG.DAY.dayStart - CFG.DAY.dawnStart);
    return 0;
  }

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    world.time += dt;
    if (world.mode === 'playing') update(dt);
    render();
    input.interactPressed = false;
    input.rollPressed = false;
    requestAnimationFrame(frame);
  }

  function update(dt) {
    crashDedupe.beginFrame();
    world.clockMinutes = (world.clockMinutes + CFG.DAY.minutesPerSecond * dt) % 1440;
    if (input.interactPressed) interact();
    player.update(dt, input, world);
    traffic.update(dt, player.car);
    peds.update(dt, { city: city, playerCar: player.car });
    police.update(dt, world);
    // Player-car versus world-car crash checks.
    if (player.car) {
      traffic.all.forEach(function (other) {
        if (other === player.car || other.occupied || other.dead) return;
        if (U.distance(player.car.x, player.car.y, other.x, other.y) < 38) {
          world.onCarCrash(player.car, other, Math.abs(player.car.speed));
          other.speed = Math.max(other.speed, 40);
        }
      });
      police.roadblocks.forEach(function (rb) {
        if (Math.abs(player.car.x - rb.x) < 26 && Math.abs(player.car.y - rb.y) < rb.h / 2) {
          world.onCarCrash(player.car, null, Math.abs(player.car.speed));
          player.car.speed *= -0.3;
          player.car.x -= 12;
        }
      });
    }
    // Story fight staging.
    if (runner.active && runner.active.job.fight && !world.fightSpawned) spawnFightCrew();
    if (!runner.active) world.fightSpawned = false;
    updateThugs(dt);
    runner.update(dt, world);
    // District tracking with a toast on change.
    var district = city.districtAt(player.x, player.y);
    if (district !== world.district) {
      world.district = district;
      world.toast(district);
    }
    // Ephemera.
    world.toasts.forEach(function (t) { t.ttl -= dt; });
    world.toasts = world.toasts.filter(function (t) { return t.ttl > 0; });
    if (world.hintTimer > 0) { world.hintTimer -= dt; if (world.hintTimer <= 0) world.hintText = ''; }
    world.tracers.forEach(function (t) { t.ttl -= dt; });
    world.tracers = world.tracers.filter(function (t) { return t.ttl > 0; });
    world.skids.forEach(function (s) { s.ttl -= dt; });
    world.skids = world.skids.filter(function (s) { return s.ttl > 0; });
    world.particles.forEach(function (p) {
      p.ttl -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92;
    });
    world.particles = world.particles.filter(function (p) { return p.ttl > 0; });
    world.shakeAmount = Math.max(0, world.shakeAmount - dt * 26);
    globalThis.SND.update(dt, { mode: world.mode, driving: player.driving });
    globalThis.SND.setEngine(player.speedRatio(), player.driving);
    // Camera: follow with a lookahead along travel direction.
    var look = player.driving ? 0.42 : 0.12;
    var tx = player.x + Math.cos(player.angle) * (player.car ? player.car.speed * look : 0);
    var ty = player.y + Math.sin(player.angle) * (player.car ? player.car.speed * look : 0);
    camera.x = U.lerp(camera.x, tx, 1 - Math.pow(0.0015, dt));
    camera.y = U.lerp(camera.y, ty, 1 - Math.pow(0.0015, dt));
    world.mouseWorld = {
      x: camera.x + (mouse.x - view.w / 2),
      y: camera.y + (mouse.y - view.h / 2)
    };
  }

  function render() {
    var darkness = darknessAt(world.clockMinutes);
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.save();
    var shX = (Math.random() - 0.5) * world.shakeAmount;
    var shY = (Math.random() - 0.5) * world.shakeAmount;
    ctx.translate(view.w / 2 - camera.x + shX, view.h / 2 - camera.y + shY);
    city.draw(ctx, camera, view, darkness, world.time);
    // Skid marks under everything that moves.
    ctx.fillStyle = 'rgba(12,12,14,0.5)';
    world.skids.forEach(function (s) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
      ctx.globalAlpha = Math.min(0.5, s.ttl * 0.2);
      ctx.fillRect(-8, -13, 16, 5); ctx.fillRect(-8, 8, 16, 5);
      ctx.restore();
    });
    ctx.globalAlpha = 1;
    traffic.draw(ctx, darkness);
    if (player.car) globalThis.VEH.drawCar(ctx, player.car, darkness, true);
    police.draw(ctx, darkness);
    peds.draw(ctx);
    world.thugs.forEach(function (thug) {
      if (thug.dead) return;
      ctx.save(); ctx.translate(thug.x, thug.y); ctx.rotate(thug.angle);
      ctx.fillStyle = '#5b2333'; ctx.fillRect(-7, -7, 14, 12);
      ctx.fillStyle = '#c68863'; ctx.beginPath(); ctx.arc(1, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    player.draw(ctx, darkness);
    // Tracers and particles.
    world.tracers.forEach(function (t) {
      ctx.strokeStyle = 'rgba(255,226,130,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(t.x1, t.y1); ctx.lineTo(t.x2, t.y2); ctx.stroke();
    });
    world.particles.forEach(function (p) {
      ctx.globalAlpha = U.clamp(p.ttl / p.max, 0, 1);
      ctx.fillStyle = p.kind === 'casing' ? '#d8b13a' : (p.color || '#ffd76a');
      ctx.fillRect(p.x - 2, p.y - 2, p.kind === 'casing' ? 3 : 4, p.kind === 'casing' ? 2 : 4);
    });
    ctx.globalAlpha = 1;
    // Objective marker: a bouncing gold chevron over the target.
    var target = runner.targetPoint();
    if (target && world.mode === 'playing') {
      var bob = Math.sin(world.time * 5) * 5;
      ctx.fillStyle = '#ffd32a';
      ctx.beginPath();
      ctx.moveTo(target.x, target.y - 34 + bob);
      ctx.lineTo(target.x - 9, target.y - 48 + bob);
      ctx.lineTo(target.x + 9, target.y - 48 + bob);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // Night wash.
    if (darkness > 0.05 && world.mode !== 'title') {
      ctx.fillStyle = 'rgba(8,10,34,' + (darkness * 0.28) + ')';
      ctx.fillRect(0, 0, view.w, view.h);
    }
    if (world.mode === 'title') {
      globalThis.HUD.drawMenu(ctx, view, 'PALMERA HEAT', 'A neon coastal crime story', [
        'Enter - start  ·  WASD drive & walk  ·  Mouse aim, click attack',
        'E/F enter or steal a car  ·  Tab swap fists / pistol  ·  Space dodge roll',
        'Six jobs for fixer Marisol Vega, taxi fares between them.',
        'Your saved cash and progress live in this browser.'
      ]);
    } else if (world.mode === 'paused') {
      globalThis.HUD.draw(ctx, world, view);
      globalThis.HUD.drawMenu(ctx, view, 'PAUSED', 'Palmera waits for no one else', ['P or Esc - resume']);
    } else if (world.mode === 'over') {
      globalThis.HUD.drawMenu(ctx, view, 'WASTED', 'The heat got you this time', ['Enter - wake up outside Azure Motors']);
    } else if (world.mode === 'complete') {
      globalThis.HUD.drawMenu(ctx, view, 'PALMERA IS YOURS', 'Story complete - thanks for playing', [
        'Final cash: ' + U.formatCash(player.cash),
        'Enter - keep free-roaming the city'
      ]);
    } else {
      globalThis.HUD.draw(ctx, world, view);
    }
  }

  // Published for the screenshot tool and for curious consoles.
  window.__palmera = {
    player: player,
    police: police,
    runner: runner,
    city: city,
    traffic: traffic,
    peds: peds,
    startGame: startGame,
    world: world
  };

  requestAnimationFrame(frame);
})();
