// Palmera Heat - pedestrians: wander, chat in pairs, flee danger.
(function (global) {
  'use strict';
  const U = global.PalmeraUtils;
  const C = global.PalmeraConfig;
  const CHAT_LINES = ['Heat tonight, huh?', 'Saw Marisol at the diner.', 'Cops are everywhere.', 'That azure GT is gorgeous.', 'Boardwalk at sunset!', 'Taxi! Over here!', 'Watch the neon, kid.'];
  const SHIRT_COLORS = ['#e86aa8', '#ffd76a', '#31e0b0', '#7ab8ff', '#ff7a29', '#f4f6f8', '#c44dff', '#31b06a'];
  let nextId = 5000;

  function spawnPeds() {
    const peds = [];
    for (let i = 0; i < C.pedestrians.count; i++) {
      const onBoardwalk = i > 24;
      peds.push({
        id: nextId++, x: U.rand(180, 3420), y: onBoardwalk ? U.rand(C.boardwalkY + 12, C.boardwalkY + 58) : U.rand(180, 2200),
        angle: U.rand(0, Math.PI * 2), speed: U.rand(34, 62), state: 'wander',
        health: 30, shirt: U.choice(SHIRT_COLORS), chatTimer: U.rand(2, 9),
        chatText: '', chatShow: 0, wanderTimer: U.rand(1, 4), hostile: false, hitFlash: 0
      });
    }
    return peds;
  }

  function updatePeds(peds, dt, danger) {
    for (const ped of peds) {
      if (ped.health <= 0) { ped.state = 'down'; continue; }
      ped.hitFlash = Math.max(0, ped.hitFlash - dt * 5);
      ped.chatShow = Math.max(0, ped.chatShow - dt);
      const dangerDist = danger ? U.distance(ped.x, ped.y, danger.x, danger.y) : Infinity;
      if (danger && dangerDist < 150 && danger.hot) {
        ped.state = 'flee';
        ped.angle = U.angleTo(danger.x, danger.y, ped.x, ped.y);
        ped.speed = 175;
      } else if (ped.state === 'flee') { ped.state = 'wander'; ped.speed = U.rand(34, 62); }
      if (ped.state === 'wander') {
        ped.wanderTimer -= dt;
        if (ped.wanderTimer <= 0) { ped.wanderTimer = U.rand(1.5, 4.5); ped.angle = U.rand(0, Math.PI * 2); }
        ped.chatTimer -= dt;
        if (ped.chatTimer <= 0) {
          ped.chatTimer = U.rand(5, 12);
          // Chat only lands when a neighbour is close enough to hear it.
          for (const other of peds) {
            if (other !== ped && U.distance(ped.x, ped.y, other.x, other.y) < 70) {
              ped.chatText = U.choice(CHAT_LINES); ped.chatShow = 2.6; break;
            }
          }
        }
      }
      if (ped.state !== 'chat') {
        ped.x += Math.cos(ped.angle) * ped.speed * dt;
        ped.y += Math.sin(ped.angle) * ped.speed * dt;
      }
      ped.x = U.clamp(ped.x, 40, C.world.width - 40);
      ped.y = U.clamp(ped.y, 40, C.world.height - 90);
    }
  }

  function drawPed(ctx, ped) {
    ctx.save(); ctx.translate(ped.x, ped.y);
    if (ped.state === 'down') {
      ctx.fillStyle = ped.shirt; ctx.fillRect(-13, -5, 26, 10);
      ctx.fillStyle = '#e8b08a'; ctx.beginPath(); ctx.arc(-16, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore(); return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(2, 3, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ped.hitFlash > 0 ? '#ffffff' : ped.shirt;
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8b08a'; ctx.beginPath(); ctx.arc(Math.cos(ped.angle) * 3, Math.sin(ped.angle) * 3, 5.5, 0, Math.PI * 2); ctx.fill();
    if (ped.hostile) { ctx.fillStyle = '#ff3b30'; ctx.fillRect(-7, -16, 14, 4); }
    ctx.restore();
    if (ped.chatShow > 0 && ped.chatText) {
      ctx.font = '12px system-ui, sans-serif'; ctx.textAlign = 'center';
      const w = ctx.measureText(ped.chatText).width + 14;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.roundRect(ped.x - w / 2, ped.y - 42, w, 20, 8); ctx.fill();
      ctx.fillStyle = '#22262b'; ctx.fillText(ped.chatText, ped.x, ped.y - 28);
    }
  }

  global.PalmeraPeds = { spawn: spawnPeds, update: updatePeds, draw: drawPed, CHAT_LINES: CHAT_LINES };
})(typeof window !== 'undefined' ? window : globalThis);
