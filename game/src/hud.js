// Palmera Heat - HUD and screens: bars, stars, clock, minimap, toasts,
// dialogue, title / pause / game-over / complete overlays.
(function (global) {
  'use strict';
  const U = global.PalmeraUtils;
  const C = global.PalmeraConfig;

  function bar(ctx, x, y, w, h, ratio, color, back) {
    ctx.fillStyle = back || 'rgba(10,10,16,0.72)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color; ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * U.clamp(ratio, 0, 1)), h - 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
  }

  function drawHUD(ctx, game) {
    const W = global.innerWidth, H = global.innerHeight;
    const p = game.player;
    // Bottom-left vitals.
    bar(ctx, 18, H - 56, 210, 16, p.health / C.player.maxHealth, p.health > 30 ? '#e8364f' : '#ff2020');
    bar(ctx, 18, H - 34, 210, 10, p.stamina / C.player.maxStamina, '#31e0b0');
    ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
    ctx.fillText(p.car ? 'DRIVING - ' + p.car.type.toUpperCase() : ('ON FOOT - ' + p.weapon.toUpperCase()), 18, H - 66);
    // Speedometer while driving, so boosts and chases read at a glance.
    if (p.car) {
      const kmh = Math.round(Math.abs(p.car.speed) * 0.36 * 3.2);
      ctx.font = 'bold 26px system-ui'; ctx.fillStyle = kmh > 110 ? '#ff7a29' : '#dfe8f2';
      ctx.fillText(kmh + ' km/h', 18, H - 78);
      bar(ctx, 18, H - 74, 120, 5, Math.abs(p.car.speed) / p.car.topSpeed, '#19b8e8');
    }
    // Top-left cash and clock.
    ctx.font = 'bold 22px system-ui'; ctx.fillStyle = '#ffd76a';
    ctx.fillText(U.formatCash(global.PalmeraSave.data.cash), 18, 34);
    ctx.font = '15px system-ui'; ctx.fillStyle = '#dfe8f2';
    ctx.fillText(U.formatClock(game.hour) + '  -  ' + game.city.districtAt(p.x, p.y), 18, 58);
    if (global.PalmeraAudio.muted) ctx.fillText('MUTED (M)', 18, 80);
    // Wanted stars top-centre.
    ctx.font = '30px system-ui'; ctx.textAlign = 'center';
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i < game.police.stars ? '#ffd76a' : 'rgba(255,255,255,0.22)';
      ctx.fillText('★', W / 2 - 64 + i * 32, 40);
    }
    // Objective top-right under the minimap.
    const obj = game.runner.objective();
    ctx.font = '14px system-ui'; ctx.textAlign = 'right'; ctx.fillStyle = '#fff';
    const objText = obj.text.length > 52 ? obj.text.slice(0, 52) + '…' : obj.text;
    ctx.fillText(objText, W - 18, 178);
    if (obj.x) {
      ctx.fillStyle = '#ffd76a';
      ctx.fillText(Math.round(U.distance(p.x, p.y, obj.x, obj.y)) + ' m', W - 18, 198);
    }
    if (game.nearCar && !p.car) {
      ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
      ctx.fillText('Press E to enter ' + game.nearCar.type, W / 2, H - 90);
    }
    if (game.runner.taxi === null && p.car && p.car.type === 'taxi') {
      ctx.font = '13px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd76a';
      ctx.fillText('Taxi: press E at a standstill with no fare to find a passenger run', W / 2, H - 66);
    }
    drawMinimap(ctx, game, W);
    // Toasts.
    ctx.textAlign = 'center';
    game.toasts.forEach(function (t, i) {
      ctx.globalAlpha = Math.min(1, t.life);
      ctx.font = 'bold 16px system-ui'; ctx.fillStyle = '#ffd76a';
      ctx.fillText(t.text, W / 2, 92 + i * 24);
      ctx.globalAlpha = 1;
    });
    // District toast big centre fade.
    if (game.districtToast > 0) {
      ctx.globalAlpha = Math.min(1, game.districtToast);
      ctx.font = 'bold 34px system-ui'; ctx.fillStyle = '#fff';
      ctx.fillText(game.city.districtAt(p.x, p.y), W / 2, 140);
      ctx.globalAlpha = 1;
    }
    // Dialogue box.
    if (game.runner.dialogueTimer > 0 && game.runner.dialogue) {
      ctx.fillStyle = 'rgba(8,10,18,0.86)';
      ctx.beginPath(); ctx.roundRect(W / 2 - 330, H - 168, 660, 62, 10); ctx.fill();
      ctx.strokeStyle = '#e86aa8'; ctx.stroke();
      ctx.font = '15px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9f6';
      wrapText(ctx, game.runner.dialogue, W / 2, H - 138, 620, 19);
    }
    if (p.hurtFlash > 0.3) {
      ctx.fillStyle = 'rgba(220,30,40,' + (p.hurtFlash * 0.16) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  function wrapText(ctx, text, x, y, maxW, lineH) {
    const words = text.split(' '); let line = '', yy = y;
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = word; yy += lineH; }
      else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
  }

  function drawMinimap(ctx, game, W) {
    const size = 132, x = W - size - 16, y = 14;
    const sx = size / C.world.width, sy = size / C.world.height;
    ctx.fillStyle = 'rgba(10,14,22,0.82)'; ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.strokeRect(x, y, size, size);
    ctx.fillStyle = '#c9a06a'; ctx.fillRect(x, y + C.beachY * sy, size, 6); // beach strip
    ctx.fillStyle = '#ffd76a';
    const obj = game.runner.objective();
    if (obj.x) { ctx.beginPath(); ctx.arc(x + obj.x * sx, y + obj.y * sy, 4, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#3b82f6';
    for (const c of game.police.cars) { ctx.fillRect(x + c.x * sx - 2, y + c.y * sy - 2, 4, 4); }
    ctx.fillStyle = '#ff3b30';
    for (const c of game.police.officers) { ctx.fillRect(x + c.x * sx - 1.5, y + c.y * sy - 1.5, 3, 3); }
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x + game.player.x * sx, y + game.player.y * sy, 3.5, 0, Math.PI * 2); ctx.fill();
  }

  function overlay(ctx, game, title, subtitle, lines) {
    const W = global.innerWidth, H = global.innerHeight;
    ctx.fillStyle = 'rgba(6,6,16,0.78)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.save(); ctx.shadowColor = '#ff4fd8'; ctx.shadowBlur = 26;
    ctx.font = 'bold 64px system-ui'; ctx.fillStyle = '#ff4fd8';
    ctx.fillText(title, W / 2, H / 2 - 90); ctx.restore();
    ctx.font = 'bold 20px system-ui'; ctx.fillStyle = '#19b8e8';
    ctx.fillText(subtitle, W / 2, H / 2 - 54);
    ctx.font = '16px system-ui'; ctx.fillStyle = '#e8ecf4';
    lines.forEach(function (line, i) { ctx.fillText(line, W / 2, H / 2 - 8 + i * 25); });
  }

  function drawScreen(ctx, game) {
    if (game.state === 'title') {
      overlay(ctx, game, 'PALMERA HEAT', 'a neon coastal crime story', [
        'Enter - start', 'WASD / arrows - move & drive   Mouse - aim   Click - attack',
        'E / F - enter or steal a car   Space - dodge roll   Shift - sprint / boost',
        'Tab - fists / pistol   M - mute   P / Esc - pause',
        'Take jobs from Marisol Vega at Club Sirena. Earn cash. Dodge the heat.'
      ]);
    } else if (game.state === 'paused') {
      overlay(ctx, game, 'PAUSED', 'Palmera waits for no one - except now', ['P / Esc - resume', 'Cash: ' + U.formatCash(global.PalmeraSave.data.cash) + '   Jobs done: ' + global.PalmeraSave.data.jobsDone]);
    } else if (game.state === 'gameover') {
      overlay(ctx, game, 'WASTED', 'the Palmera night claims another', ['Enter - wake up at the hotel, cash kept', 'Jobs done: ' + global.PalmeraSave.data.jobsDone]);
    } else if (game.state === 'complete') {
      overlay(ctx, game, 'PALMERA IS YOURS', 'Marisol\'s chain is complete', ['Enter - keep free-roaming', 'Final cash: ' + U.formatCash(global.PalmeraSave.data.cash), 'Taxi fares and sunsets remain.']);
    }
  }

  global.PalmeraHUD = { draw: drawHUD, drawScreen: drawScreen };
})(typeof window !== 'undefined' ? window : globalThis);
