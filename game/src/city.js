// Palmera Heat - the city of Palmera.
// A neon coastal grid: five east-west avenues, six north-south streets,
// city blocks filled with varied rooftops, a boardwalk and beach along
// the southern shore, and a set of named landmarks whose front doors
// sit on real streets (missions, fares and staged scenes all navigate
// by those doors). Palmera Boulevard, the avenue at y=680, is the neon
// strip: the Azure Motors showroom fronts it from the north side and
// the old freight warehouse fronts it from the south, which is why
// both of their doors resolve to the same cruising lane.
(function () {
  'use strict';
  var U = globalThis.U;
  var CFG = globalThis.CFG;

  var ROOF_COLORS = ['#8a5a44', '#6e4a5e', '#4a5e78', '#7a6a4a', '#5e4a6e', '#44605a', '#94502e', '#3e4a3d', '#71563f', '#54486e'];
  var NEON_TEXTS = ['PALMERA', 'HOTEL SOL', 'CLUB VICE', 'DINER 24H', 'AZURE MOTORS', 'NOCHE', 'MARINA', 'CASA SOL', 'RADIO 98', 'TACOS', 'HOTEL MAR', 'CINE LUZ'];

  function buildLandmarks() {
    var list = [
      { id: 'showroom', name: 'Azure Motors Showroom', x: 872, y: 492, w: 256, h: 142, color: '#2b6f8e', neon: 'AZURE MOTORS', door: { x: 1000, y: 647 } },
      { id: 'warehouse', name: 'Old Freight Warehouse', x: 1476, y: 864, w: 264, h: 176, color: '#5e4632', neon: '', door: { x: 1600, y: 864 } },
      { id: 'hotel', name: 'Hotel Sol', x: 372, y: 330, w: 220, h: 130, color: '#8e6a2b', neon: 'HOTEL SOL', door: { x: 482, y: 473 } },
      { id: 'club', name: 'Club Vice', x: 1372, y: 330, w: 220, h: 130, color: '#6e2b5e', neon: 'CLUB VICE', door: { x: 1482, y: 473 } },
      { id: 'diner', name: 'Starlight Diner', x: 872, y: 1212, w: 210, h: 124, color: '#8e3b2b', neon: 'DINER 24H', door: { x: 977, y: 1209 } },
      { id: 'garage', name: 'Palmera Garage', x: 1972, y: 1212, w: 230, h: 140, color: '#4a5e4a', neon: '', door: { x: 2087, y: 1209 } },
      { id: 'bank', name: 'Banco Palmera', x: 372, y: 1652, w: 230, h: 140, color: '#5e5e6e', neon: 'BANCO', door: { x: 487, y: 1649 } },
      { id: 'marina', name: 'Marina Office', x: 1972, y: 1652, w: 230, h: 132, color: '#2b5e6e', neon: 'MARINA', door: { x: 2087, y: 1649 } }
    ];
    var byId = {};
    list.forEach(function (lm) { byId[lm.id] = lm; });
    return { list: list, byId: byId };
  }

  function buildBlocks(rng, landmarks) {
    var blocks = [];
    var W = CFG.WORLD;
    var xs = [-40].concat(W.streets, [W.width + 40]);
    var ys = [-40].concat(W.avenues, [W.boardwalkY]);
    for (var row = 0; row < ys.length - 1; row++) {
      for (var col = 0; col < xs.length - 1; col++) {
        var x0 = xs[col] + W.roadHalf + 14;
        var x1 = xs[col + 1] - W.roadHalf - 14;
        var y0 = ys[row] + W.roadHalf + 14;
        var y1 = ys[row + 1] - W.roadHalf - 14;
        if (x1 - x0 < 90 || y1 - y0 < 80) continue;
        // Landmark plots keep their own footprint; skip filler there.
        var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        var onLandmark = landmarks.list.some(function (lm) {
          return cx > lm.x - 60 && cx < lm.x + lm.w + 60 && cy > lm.y - 60 && cy < lm.y + lm.h + 60;
        });
        if (onLandmark) continue;
        var split = rng() > 0.45 && (x1 - x0) > 300;
        var spans = split ? [[x0, x0 + (x1 - x0) * 0.48], [x0 + (x1 - x0) * 0.54, x1]] : [[x0, x1]];
        spans.forEach(function (span, i) {
          blocks.push({
            x: span[0], y: y0, w: span[1] - span[0], h: y1 - y0,
            color: U.pick(rng, ROOF_COLORS),
            neon: rng() > 0.62 ? U.pick(rng, NEON_TEXTS) : '',
            neonColor: U.pick(rng, ['#ff5da2', '#19b6e6', '#f2e14c', '#7dff8a', '#ff8c42']),
            floors: U.randInt(rng, 2, 9),
            seed: rng() * 1000
          });
        });
      }
    }
    landmarks.list.forEach(function (lm) {
      blocks.push({ x: lm.x, y: lm.y, w: lm.w, h: lm.h, color: lm.color, neon: lm.neon, neonColor: '#19b6e6', floors: 3, seed: lm.x, landmark: lm.id });
    });
    return blocks;
  }

  function buildProps(rng) {
    var props = [];
    var W = CFG.WORLD;
    // Palms shade the boulevard and the boardwalk.
    for (var x = 120; x < W.width; x += 170) {
      props.push({ kind: 'palm', x: x + U.randRange(rng, -18, 18), y: 612 + U.randRange(rng, -6, 6) });
      props.push({ kind: 'palm', x: x + 60, y: W.boardwalkY - 14 });
    }
    for (var bx = 200; bx < W.width; bx += 320) {
      props.push({ kind: 'bench', x: bx, y: W.boardwalkY + 22 });
      props.push({ kind: 'umbrella', x: bx + 130, y: 2210 + U.randRange(rng, 0, 40), color: U.pick(rng, CFG.CAR_COLORS) });
    }
    for (var c = 0; c < 14; c++) {
      props.push({ kind: 'crate', x: 1440 + U.randRange(rng, 0, 340), y: 1060 + U.randRange(rng, 0, 60) });
    }
    W.streets.forEach(function (sx) {
      W.avenues.forEach(function (ay) {
        props.push({ kind: 'hydrant', x: sx + W.roadHalf + 10, y: ay + W.roadHalf + 10 });
        props.push({ kind: 'lamp', x: sx - W.roadHalf - 8, y: ay - W.roadHalf - 8 });
        props.push({ kind: 'lamp', x: sx + W.roadHalf + 8, y: ay + W.roadHalf + 8 });
      });
    });
    // Lifeguard stands watch over the swimming shore.
    for (var lg = 500; lg < W.width; lg += 640) {
      props.push({ kind: 'lifeguard', x: lg, y: 2246 });
    }
    props.push({ kind: 'billboard', x: 420, y: 560, text: 'AZURE GT - FEEL THE HEAT' });
    props.push({ kind: 'billboard', x: 2300, y: 560, text: 'VISIT PALMERA BEACH' });
    props.push({ kind: 'billboard', x: 900, y: 1000, text: 'CLUB VICE - OPEN ALL NIGHT' });
    return props;
  }

  function create(seed) {
    var rng = U.mulberry32(seed || 1986);
    var landmarks = buildLandmarks();
    var blocks = buildBlocks(rng, landmarks);
    var city = {
      width: CFG.WORLD.width,
      height: CFG.WORLD.height,
      landmarks: landmarks.byId,
      landmarkList: landmarks.list,
      blocks: blocks,
      props: buildProps(rng),
      avenues: CFG.WORLD.avenues,
      streets: CFG.WORLD.streets,

      isRoad: function (x, y) {
        var half = CFG.WORLD.roadHalf;
        if (CFG.WORLD.avenues.some(function (a) { return Math.abs(y - a) <= half; })) return true;
        if (CFG.WORLD.streets.some(function (s) { return Math.abs(x - s) <= half; })) return true;
        return y >= CFG.WORLD.boardwalkY - 6 && y <= CFG.WORLD.boardwalkY + 60;
      },
      districtAt: function (x, y) {
        for (var i = 0; i < CFG.DISTRICTS.length; i++) {
          var d = CFG.DISTRICTS[i];
          if (x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) return d.name;
        }
        return 'Palmera';
      },
      // Push a circle out of every building it overlaps; returns the
      // corrected position so callers stay simple.
      resolveCircle: function (x, y, r) {
        for (var i = 0; i < blocks.length; i++) {
          var b = blocks[i];
          if (x + r < b.x || x - r > b.x + b.w || y + r < b.y || y - r > b.y + b.h) continue;
          var nx = U.clamp(x, b.x, b.x + b.w);
          var ny = U.clamp(y, b.y, b.y + b.h);
          var dx = x - nx, dy = y - ny;
          var d2 = dx * dx + dy * dy;
          if (d2 > 0.0001) {
            var d = Math.sqrt(d2);
            x = nx + (dx / d) * r;
            y = ny + (dy / d) * r;
          } else {
            // Centre inside the rect: exit through the nearest face.
            var left = x - b.x, right = b.x + b.w - x, top = y - b.y, bot = b.y + b.h - y;
            var min = Math.min(left, right, top, bot);
            if (min === left) x = b.x - r; else if (min === right) x = b.x + b.w + r;
            else if (min === top) y = b.y - r; else y = b.y + b.h + r;
          }
        }
        return { x: U.clamp(x, r, this.width - r), y: U.clamp(y, r, this.height - r) };
      },
      draw: drawCity
    };
    return city;
  }

  function drawCity(ctx, cam, view, darkness, time) {
    var W = CFG.WORLD;
    var x0 = cam.x - view.w / 2 - 80, x1 = cam.x + view.w / 2 + 80;
    var y0 = cam.y - view.h / 2 - 80, y1 = cam.y + view.h / 2 + 80;
    // Base ground: sun-bleached pavement blocks.
    ctx.fillStyle = '#9c8f7a';
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // Roads.
    ctx.fillStyle = '#33363d';
    W.avenues.forEach(function (a) { ctx.fillRect(x0, a - W.roadHalf, x1 - x0, W.roadHalf * 2); });
    W.streets.forEach(function (s) { ctx.fillRect(s - W.roadHalf, y0, W.roadHalf * 2, y1 - y0); });
    // Lane dashes.
    ctx.strokeStyle = 'rgba(242,225,140,0.55)';
    ctx.lineWidth = 3; ctx.setLineDash([26, 22]);
    W.avenues.forEach(function (a) { ctx.beginPath(); ctx.moveTo(x0, a); ctx.lineTo(x1, a); ctx.stroke(); });
    W.streets.forEach(function (s) { ctx.beginPath(); ctx.moveTo(s, y0); ctx.lineTo(s, y1); ctx.stroke(); });
    ctx.setLineDash([]);
    // Crosswalks at every junction.
    ctx.fillStyle = 'rgba(240,240,235,0.5)';
    W.streets.forEach(function (s) {
      W.avenues.forEach(function (a) {
        if (s < x0 - 80 || s > x1 + 80 || a < y0 - 80 || a > y1 + 80) return;
        for (var i = -3; i <= 3; i++) {
          ctx.fillRect(s - 34, a + i * 13 - 4, 68, 7);
          ctx.fillRect(s + i * 13 - 4, a - 34, 7, 68);
        }
      });
    });
    // Boardwalk, sand and animated surf along the south shore.
    ctx.fillStyle = '#b08954';
    ctx.fillRect(x0, W.boardwalkY, x1 - x0, 60);
    ctx.strokeStyle = 'rgba(90,60,30,0.5)'; ctx.lineWidth = 2;
    for (var bx = Math.floor(x0 / 44) * 44; bx < x1; bx += 44) { ctx.beginPath(); ctx.moveTo(bx, W.boardwalkY); ctx.lineTo(bx, W.boardwalkY + 60); ctx.stroke(); }
    ctx.fillStyle = '#e6cf9a';
    ctx.fillRect(x0, W.beachY, x1 - x0, 140);
    ctx.fillStyle = '#2e86a8';
    ctx.fillRect(x0, 2280, x1 - x0, W.height - 2280);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (var wx = x0; wx <= x1; wx += 26) {
      var wy = 2284 + Math.sin(wx * 0.02 + time * 1.6) * 5;
      if (wx === x0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
    }
    ctx.stroke();
    drawBlocks(ctx, this, x0, y0, x1, y1, darkness);
    drawProps(ctx, this, x0, y0, x1, y1, darkness, time);
  }

  function drawBlocks(ctx, city, x0, y0, x1, y1, darkness) {
    city.blocks.forEach(function (b) {
      if (b.x + b.w < x0 || b.x > x1 || b.y + b.h < y0 || b.y > y1) return;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(b.x + 7, b.y + 9, b.w, b.h);
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      // Rooftop clutter: vents and a water tank, seeded per building.
      var rng = U.mulberry32(Math.floor(b.seed) + 7);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (var i = 0; i < 3; i++) {
        ctx.fillRect(b.x + 12 + rng() * Math.max(10, b.w - 50), b.y + 12 + rng() * Math.max(10, b.h - 50), 22, 14);
      }
      // Lit windows bloom as darkness falls.
      if (darkness > 0.25) {
        ctx.fillStyle = 'rgba(255,214,120,' + (0.25 + darkness * 0.5) + ')';
        for (var wy = b.y + 14; wy < b.y + b.h - 12; wy += 22) {
          for (var wx = b.x + 14; wx < b.x + b.w - 12; wx += 26) {
            if (rng() > 0.45) ctx.fillRect(wx, wy, 9, 11);
          }
        }
      }
      if (b.neon && darkness > 0.15) {
        ctx.save();
        ctx.font = 'bold 17px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = b.neonColor;
        ctx.shadowBlur = 16;
        ctx.fillStyle = b.neonColor;
        ctx.fillText(b.neon, b.x + b.w / 2, b.y + b.h + 20);
        ctx.restore();
      }
    });
    // Landmark doors get a warm porch light and a name plate.
    city.landmarkList.forEach(function (lm) {
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.arc(lm.door.x, lm.door.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(lm.name, lm.door.x, lm.door.y + 20);
    });
  }

  function drawProps(ctx, city, x0, y0, x1, y1, darkness, time) {
    city.props.forEach(function (p) {
      if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) return;
      if (p.kind === 'palm') {
        ctx.strokeStyle = '#6e4f30'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 4, p.y - 20); ctx.stroke();
        ctx.strokeStyle = '#3f9e4d'; ctx.lineWidth = 3;
        for (var i = 0; i < 6; i++) {
          var a = (i / 6) * Math.PI * 2 + 0.4;
          ctx.beginPath(); ctx.moveTo(p.x + 4, p.y - 20);
          ctx.lineTo(p.x + 4 + Math.cos(a) * 17, p.y - 20 + Math.sin(a) * 8 - 3); ctx.stroke();
        }
      } else if (p.kind === 'crate') {
        ctx.fillStyle = '#8a6a42'; ctx.fillRect(p.x - 9, p.y - 9, 18, 18);
        ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.strokeRect(p.x - 9, p.y - 9, 18, 18);
      } else if (p.kind === 'bench') {
        ctx.fillStyle = '#5e4632'; ctx.fillRect(p.x - 14, p.y - 4, 28, 8);
      } else if (p.kind === 'umbrella') {
        ctx.fillStyle = p.color || '#e77fb1';
        ctx.beginPath(); ctx.arc(p.x, p.y, 15, Math.PI, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#eee'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y + 12); ctx.stroke();
      } else if (p.kind === 'lifeguard') {
        ctx.fillStyle = '#e8e3d8';
        ctx.fillRect(p.x - 10, p.y - 16, 20, 14);
        ctx.fillStyle = '#c33b4e';
        ctx.fillRect(p.x - 10, p.y - 16, 20, 5);
        ctx.strokeStyle = '#8a7a5e'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p.x - 8, p.y - 2); ctx.lineTo(p.x - 12, p.y + 12);
        ctx.moveTo(p.x + 8, p.y - 2); ctx.lineTo(p.x + 12, p.y + 12); ctx.stroke();
      } else if (p.kind === 'hydrant') {
        ctx.fillStyle = '#c33b4e'; ctx.fillRect(p.x - 4, p.y - 6, 8, 12);
      } else if (p.kind === 'lamp') {
        ctx.fillStyle = '#22242a'; ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        if (darkness > 0.2) {
          var g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 52);
          g.addColorStop(0, 'rgba(255,220,140,0.5)');
          g.addColorStop(1, 'rgba(255,220,140,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(p.x, p.y, 52, 0, Math.PI * 2); ctx.fill();
        }
      } else if (p.kind === 'billboard') {
        ctx.fillStyle = '#20242c'; ctx.fillRect(p.x - 90, p.y - 20, 180, 40);
        ctx.strokeStyle = '#19b6e6'; ctx.lineWidth = 2; ctx.strokeRect(p.x - 90, p.y - 20, 180, 40);
        ctx.fillStyle = '#f5f2ea'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y + 5);
      }
    });
  }

  globalThis.PalmeraCity = { create: create };
  globalThis.CITY = globalThis.PalmeraCity;
})();
