// Palmera Heat - heads-up display.
// Everything the player reads at a glance: health and stamina bars,
// cash, wanted stars, the day clock, the current objective with its
// distance, district toasts, a speedometer behind the wheel, and a
// minimap that plots the player, the objective, police and the azure
// GT. Menus (title, pause, game over, story complete) are drawn here
// too, so main.js only has to pick a state and hand over the world.
(function () {
  'use strict';
  var U = globalThis.U;
  var CFG = globalThis.CFG;

  function bar(ctx, x, y, w, h, ratio, fill, back) {
    ctx.fillStyle = back || 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w * U.clamp(ratio, 0, 1), h);
  }

  function stars(ctx, x, y, count) {
    for (var i = 0; i < 5; i++) {
      ctx.font = '22px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = i < count ? '#ffd32a' : 'rgba(255,255,255,0.25)';
      ctx.fillText('★', x + i * 24, y);
    }
  }

  function drawMinimap(ctx, world, x, y, size) {
    var W = CFG.WORLD;
    ctx.save();
    ctx.fillStyle = 'rgba(10,16,24,0.78)';
    ctx.fillRect(x, y, size, size * 0.75);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.strokeRect(x, y, size, size * 0.75);
    function px(wx) { return x + (wx / W.width) * size; }
    function py(wy) { return y + (wy / W.height) * size * 0.75; }
    // Roads as a faint grid.
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    W.avenues.forEach(function (a) { ctx.beginPath(); ctx.moveTo(x, py(a)); ctx.lineTo(x + size, py(a)); ctx.stroke(); });
    W.streets.forEach(function (s) { ctx.beginPath(); ctx.moveTo(px(s), y); ctx.lineTo(px(s), y + size * 0.75); ctx.stroke(); });
    ctx.fillStyle = '#2e86a8';
    ctx.fillRect(x, py(2280), size, size * 0.75 - (py(2280) - y));
    // Objective pulses gold.
    var target = world.runner.targetPoint();
    if (target) {
      var pulse = 3.4 + Math.sin(performance.now() * 0.008) * 1.2;
      ctx.fillStyle = '#ffd32a';
      ctx.beginPath(); ctx.arc(px(target.x), py(target.y), pulse, 0, Math.PI * 2); ctx.fill();
    }
    // Police blink blue/red, the azure GT glows cyan.
    world.police.cars.forEach(function (car) {
      if (car.dead) return;
      ctx.fillStyle = Math.floor(performance.now() / 300) % 2 ? '#ff3b30' : '#2f7bff';
      ctx.fillRect(px(car.x) - 2, py(car.y) - 2, 4, 4);
    });
    if (world.traffic.azure && !world.traffic.azure.occupied) {
      ctx.fillStyle = CFG.AZURE;
      ctx.fillRect(px(world.traffic.azure.x) - 2, py(world.traffic.azure.y) - 2, 4, 4);
    }
    // Player arrow.
    ctx.save();
    ctx.translate(px(world.player.x), py(world.player.y));
    ctx.rotate(world.player.angle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -4); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function draw(ctx, world, view) {
    var player = world.player;
    var pad = 16;
    // Health + stamina, bottom-left.
    bar(ctx, pad, view.h - 46, 210, 15, player.health / CFG.PLAYER.maxHealth, player.health > 30 ? '#e84393' : '#ff3b30');
    bar(ctx, pad, view.h - 24, 210, 8, player.stamina / CFG.PLAYER.maxStamina, '#4ecdc4');
    ctx.fillStyle = '#fff'; ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('HEALTH', pad, view.h - 52);
    // Cash + clock + weapon, top-left.
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#7dff8a';
    ctx.fillText(U.formatCash(player.cash), pad, 30);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(U.formatClock(world.clockMinutes) + '  ·  ' + world.district, pad, 54);
    ctx.fillText(player.weapon === 'pistol' ? 'PISTOL · ' + player.ammo : 'FISTS', pad, 76);
    // Story progress and side-work tally sit quietly under the weapon
    // line, so a glance answers "how far in am I?" without a menu.
    var progressLine = world.runner.isComplete()
      ? 'STORY COMPLETE'
      : 'JOB ' + Math.min(world.runner.index + 1, world.runner.jobs.length) + ' OF ' + world.runner.jobs.length;
    if (world.save.faresServed > 0) progressLine += '  ·  FARES ' + world.save.faresServed;
    ctx.fillStyle = 'rgba(255,233,168,0.85)';
    ctx.fillText(progressLine, pad, 98);
    if (globalThis.SND.isMuted()) ctx.fillText('MUTED (M)', pad, 120);
    // Wanted stars, top-right above the minimap.
    stars(ctx, view.w - 16 - 120, 30, world.police.stars);
    drawMinimap(ctx, world, view.w - 16 - 176, 44, 176);
    // Objective banner, top-centre.
    var objective = world.runner.objectiveText();
    ctx.font = '600 16px system-ui, sans-serif';
    var w = ctx.measureText(objective).width + 30;
    ctx.fillStyle = 'rgba(8,10,16,0.62)';
    ctx.fillRect(view.w / 2 - w / 2, 12, w, 30);
    ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center';
    ctx.fillText(objective, view.w / 2, 33);
    var target = world.runner.targetPoint();
    if (target && !world.runner.dialogue) {
      var d = Math.round(U.distance(player.x, player.y, target.x, target.y));
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(d + ' m', view.w / 2, 58);
    }
    // Speedometer while driving.
    if (player.driving && player.car) {
      ctx.textAlign = 'right';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(Math.round(Math.abs(player.car.speed) * 0.42) + '', view.w - 24, view.h - 44);
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText('KM/H · ' + player.car.label, view.w - 24, view.h - 26);
      bar(ctx, view.w - 224, view.h - 20, 140, 7, player.car.health / 100, '#f2e14c');
    }
    // Interact hint.
    if (world.hintText) {
      ctx.textAlign = 'center';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(8,10,16,0.6)';
      var hw = ctx.measureText(world.hintText).width + 26;
      ctx.fillRect(view.w / 2 - hw / 2, view.h - 108, hw, 26);
      ctx.fillStyle = '#fff';
      ctx.fillText(world.hintText, view.w / 2, view.h - 90);
    }
    // Toasts stack above the bottom edge.
    ctx.textAlign = 'center';
    world.toasts.forEach(function (toast, i) {
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.globalAlpha = U.clamp(toast.ttl, 0, 1);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(toast.text, view.w / 2, view.h - 130 - i * 22);
      ctx.globalAlpha = 1;
    });
    // Dialogue box for Marisol's briefings.
    if (world.runner.dialogue) {
      var lines = world.runner.dialogue;
      ctx.fillStyle = 'rgba(6,8,14,0.82)';
      ctx.fillRect(view.w / 2 - 330, view.h - 190, 660, 74);
      ctx.strokeStyle = '#19b6e6'; ctx.strokeRect(view.w / 2 - 330, view.h - 190, 660, 74);
      ctx.textAlign = 'left';
      lines.slice(0, 3).forEach(function (line, i) {
        ctx.font = i === 0 ? 'bold 14px system-ui, sans-serif' : '13px system-ui, sans-serif';
        ctx.fillStyle = i === 0 ? '#7fe7ff' : '#f2f2f2';
        ctx.fillText(line[0] + ': ' + line[1], view.w / 2 - 314, view.h - 162 + i * 20);
      });
    }
    // Low-health vignette.
    if (player.health < 32 && !player.dead) {
      var g = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.3, view.w / 2, view.h / 2, view.h * 0.75);
      g.addColorStop(0, 'rgba(180,0,0,0)');
      g.addColorStop(1, 'rgba(180,0,0,' + (0.35 + Math.sin(performance.now() * 0.01) * 0.1) + ')');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, view.w, view.h);
    }
  }

  function drawMenu(ctx, view, title, subtitle, lines) {
    ctx.fillStyle = 'rgba(5,6,12,0.72)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.textAlign = 'center';
    ctx.save();
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.shadowColor = '#ff5da2'; ctx.shadowBlur = 26;
    ctx.fillStyle = '#ff5da2';
    ctx.fillText(title, view.w / 2, view.h * 0.34);
    ctx.shadowColor = '#19b6e6';
    ctx.fillStyle = '#7fe7ff';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(subtitle, view.w / 2, view.h * 0.34 + 40);
    ctx.restore();
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#f2f2f2';
    lines.forEach(function (line, i) {
      ctx.fillText(line, view.w / 2, view.h * 0.52 + i * 26);
    });
  }

  globalThis.PalmeraHUD = { draw: draw, drawMenu: drawMenu, drawMinimap: drawMinimap };
  globalThis.HUD = globalThis.PalmeraHUD;
})();
