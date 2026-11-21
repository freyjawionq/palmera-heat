// Palmera Heat - pedestrians.
// Townsfolk stroll the pavements and the boardwalk, stop to chat in
// pairs with little speech bubbles, and scatter when a car mounts the
// kerb, a shot cracks out, or a fistfight starts next to them. A few
// named locals double as flavour for the story: they always spawn in
// the same spots and trade lines with anyone who walks up.
(function () {
  'use strict';
  var U = globalThis.U;
  var CFG = globalThis.CFG;

  var CHATTER = [
    'Heat like this, eh?', 'You hear about Club Vice?', 'Azure GT outside the showroom!',
    'Cops are jumpy tonight.', 'Best tacos on the Strip.', 'Marisol is looking for a driver.',
    'Watch the boardwalk at dusk.', 'I left my heart in Old Palmera.', 'Taxi! ...never mind.',
    'That warehouse gives me chills.', 'Surf is up tomorrow.', 'Five stars and you are done, friend.'
  ];
  var PANIC = ['Look out!', 'He has a gun!', 'Run!', 'My car!', 'Call the police!', 'Madman!'];
  var SKINS = ['#e8b48c', '#c68863', '#8c5a3c', '#f0c8a0', '#6e4530'];
  var SHIRTS = ['#e77fb1', '#4ecdc4', '#f2e14c', '#57a773', '#e0a526', '#7a4fa3', '#e8e3d8', '#3f7fbf', '#d96c2c'];

  var nextId = 1;

  function makePed(x, y, rng, name) {
    return {
      id: nextId++,
      x: x, y: y, angle: U.randRange(rng, 0, Math.PI * 2),
      speed: 0, walkSpeed: U.randRange(rng, 34, 62),
      state: 'wander', // wander | chat | flee | down
      timer: U.randRange(rng, 1, 5),
      chatText: '', chatTimer: 0,
      health: 40, name: name || '',
      skin: U.pick(rng, SKINS), shirt: U.pick(rng, SHIRTS),
      phase: rng() * Math.PI * 2, dead: false
    };
  }

  function create(city) {
    var rng = U.mulberry32(777);
    var peds = [];
    // Pavement crowds along the boulevard and the boardwalk.
    for (var i = 0; i < 46; i++) {
      var onBoardwalk = i > 32;
      var x = U.randRange(rng, 80, CFG.WORLD.width - 80);
      var y = onBoardwalk
        ? CFG.WORLD.boardwalkY + U.randRange(rng, 8, 52)
        : 680 + (rng() < 0.5 ? -62 : 62) + U.randRange(rng, -8, 8);
      peds.push(makePed(x, y, rng));
    }
    // A scatter through the other districts.
    for (var j = 0; j < 26; j++) {
      var avenue = U.pick(rng, CFG.WORLD.avenues);
      peds.push(makePed(U.randRange(rng, 80, CFG.WORLD.width - 80), avenue + (rng() < 0.5 ? -60 : 60), rng));
    }
    // Named locals.
    var sm = city.landmarks.showroom.door;
    peds.push(makePed(sm.x - 60, sm.y - 26, rng, 'Lola'));
    var wh = city.landmarks.warehouse.door;
    peds.push(makePed(wh.x + 60, wh.y + 40, rng, 'Eddie'));
    var bw = city.landmarks.club.door;
    peds.push(makePed(bw.x - 50, bw.y + 30, rng, 'Rico'));

    var system = {
      list: peds,
      scare: function (x, y, radius) {
        peds.forEach(function (ped) {
          if (ped.dead || ped.state === 'down') return;
          if (U.distance(x, y, ped.x, ped.y) < radius) {
            ped.state = 'flee';
            ped.timer = U.randRange(Math.random, 1.6, 3.2);
            ped.angle = U.angleTo(x, y, ped.x, ped.y);
            if (Math.random() < 0.5) { ped.chatText = U.pick(Math.random, PANIC); ped.chatTimer = 1.4; }
          }
        });
      },
      update: function (dt, world) {
        peds.forEach(function (ped) {
          if (ped.dead || ped.state === 'down') return;
          ped.timer -= dt;
          if (ped.chatTimer > 0) ped.chatTimer -= dt;
          var speed = 0;
          if (ped.state === 'flee') {
            speed = 168;
            if (ped.timer <= 0) { ped.state = 'wander'; ped.timer = 2; }
          } else if (ped.state === 'chat') {
            if (ped.timer <= 0) { ped.state = 'wander'; ped.timer = U.randRange(Math.random, 2, 6); }
          } else {
            speed = ped.walkSpeed;
            if (ped.timer <= 0) {
              ped.timer = U.randRange(Math.random, 2.5, 6);
              if (Math.random() < 0.22) {
                ped.state = 'chat';
                ped.chatText = U.pick(Math.random, CHATTER);
                ped.chatTimer = 2.6;
                ped.timer = 2.6;
              } else {
                // Prefer strolling along the nearest road line.
                ped.angle += U.randRange(Math.random, -1.2, 1.2);
              }
            }
          }
          if (speed > 0) {
            var nx = ped.x + Math.cos(ped.angle) * speed * dt;
            var ny = ped.y + Math.sin(ped.angle) * speed * dt;
            var resolved = world.city.resolveCircle(nx, ny, 9);
            if (Math.abs(resolved.x - nx) > 0.5 || Math.abs(resolved.y - ny) > 0.5) {
              ped.angle += Math.PI * 0.6; // bumped a wall: turn away
            }
            ped.x = resolved.x; ped.y = resolved.y;
            ped.phase += dt * (speed > 100 ? 13 : 8);
          }
          // Danger sense: a fast car close by is worth running from.
          if (world.playerCar && Math.abs(world.playerCar.speed) > 130 &&
              U.distance(ped.x, ped.y, world.playerCar.x, world.playerCar.y) < 74) {
            ped.state = 'flee'; ped.timer = 1.4;
            ped.angle = U.angleTo(world.playerCar.x, world.playerCar.y, ped.x, ped.y);
          }
        });
      },
      draw: function (ctx) {
        peds.forEach(function (ped) { drawPed(ctx, ped); });
      }
    };
    return system;
  }

  function drawPed(ctx, ped) {
    ctx.save();
    ctx.translate(ped.x, ped.y);
    if (ped.state === 'down' || ped.dead) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = ped.shirt;
      ctx.fillRect(-10, -5, 20, 10);
      ctx.fillStyle = ped.skin;
      ctx.beginPath(); ctx.arc(13, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    var bob = Math.sin(ped.phase) * 1.6;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 8, 8, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#26304a';
    ctx.fillRect(-5, 1 + bob * 0.4, 4, 8);
    ctx.fillRect(1, 1 - bob * 0.4, 4, 8);
    ctx.fillStyle = ped.shirt;
    ctx.fillRect(-6, -6 + bob * 0.3, 12, 9);
    ctx.fillStyle = ped.skin;
    ctx.beginPath(); ctx.arc(0, -10 + bob * 0.3, 5.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (ped.chatTimer > 0 && ped.chatText) {
      ctx.save();
      ctx.font = '11px system-ui, sans-serif';
      var w = ctx.measureText(ped.chatText).width + 12;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      roundRect(ctx, ped.x - w / 2, ped.y - 40, w, 17, 6); ctx.fill();
      ctx.fillStyle = '#22242a'; ctx.textAlign = 'center';
      ctx.fillText(ped.chatText, ped.x, ped.y - 28);
      ctx.restore();
    }
    if (ped.name) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '10px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(ped.name, ped.x, ped.y + 22);
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  globalThis.PalmeraPeds = { create: create };
  globalThis.PEDS = globalThis.PalmeraPeds;
})();
