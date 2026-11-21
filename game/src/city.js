// Palmera Heat - the neon coastal city: grid, buildings, beach, props.
// Landmark door positions are chosen so the streets line up with them:
// the showroom door sits just north of the 1300 street, the warehouse
// door just south of it, which keeps staged driving shots on tarmac.
(function (global) {
  'use strict';
  const U = global.PalmeraUtils;
  const C = global.PalmeraConfig;

  function buildCity() {
    const landmarks = {
      showroom: { name: 'Azure Motors Showroom', x: 1380, y: 1080, w: 280, h: 187, color: '#123a5e', neon: '#19b8e8', door: { x: 1520, y: 1267 } },
      warehouse: { name: 'Portside Warehouse', x: 2180, y: 1484, w: 340, h: 220, color: '#3d3230', neon: '#ff7a29', door: { x: 2350, y: 1484 } },
      hotel: { name: 'Palmera Grand Hotel', x: 380, y: 880, w: 240, h: 260, color: '#4a2a52', neon: '#e86aa8', door: { x: 500, y: 1140 } },
      diner: { name: 'Neon Palms Diner', x: 980, y: 380, w: 220, h: 200, color: '#5e2a2a', neon: '#f2b21b', door: { x: 1090, y: 580 } },
      policeStation: { name: 'Palmera PD', x: 2780, y: 880, w: 260, h: 240, color: '#24304a', neon: '#7ab8ff', door: { x: 2910, y: 1120 } },
      marina: { name: 'Marina Club', x: 2780, y: 1880, w: 280, h: 200, color: '#1d4a44', neon: '#31e0b0', door: { x: 2920, y: 2080 } },
      club: { name: 'Club Sirena', x: 380, y: 1480, w: 240, h: 220, color: '#38184a', neon: '#c44dff', door: { x: 500, y: 1700 } },
      boardwalk: { name: 'Palmera Boardwalk', x: 1200, y: 2310, w: 700, h: 70, color: '#8a5a2b', neon: '#ffd76a', door: { x: 1550, y: 2345 } }
    };

    const buildings = [];
    const palette = ['#2c3550', '#3a2c4e', '#24384a', '#4e3428', '#2e4a3a', '#503a56', '#37415e', '#5e4632'];
    const neonPalette = ['#ff4fd8', '#19b8e8', '#ffd76a', '#31e0b0', '#ff7a29', '#c44dff', '#7ab8ff'];
    let seed = 1234567;
    function seeded() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }

    for (let bx = 0; bx < C.avenues.length - 1; bx++) {
      for (let by = 0; by < C.streets.length - 1; by++) {
        const x0 = C.avenues[bx] + C.roadWidth / 2 + 18;
        const x1 = C.avenues[bx + 1] - C.roadWidth / 2 - 18;
        const y0 = C.streets[by] + C.roadWidth / 2 + 18;
        const y1 = C.streets[by + 1] - C.roadWidth / 2 - 18;
        const cols = 2, rows = 2;
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
          const w = (x1 - x0) / cols - 22, h = (y1 - y0) / rows - 22;
          const x = x0 + i * ((x1 - x0) / cols) + 11;
          const y = y0 + j * ((y1 - y0) / rows) + 11;
          // Skip plots that a landmark already owns.
          let clash = false;
          for (const key in landmarks) {
            const L = landmarks[key];
            if (x < L.x + L.w + 30 && x + w > L.x - 30 && y < L.y + L.h + 30 && y + h > L.y - 30) clash = true;
          }
          if (clash) continue;
          buildings.push({
            x: x, y: y, w: w, h: h,
            color: palette[Math.floor(seeded() * palette.length)],
            neon: neonPalette[Math.floor(seeded() * neonPalette.length)],
            floors: 2 + Math.floor(seeded() * 5),
            sign: seeded() > 0.55
          });
        }
      }
    }
    // Landmark footprints join the solid list so cars and people collide.
    for (const key in landmarks) {
      const L = landmarks[key];
      if (key !== 'boardwalk') buildings.push({ x: L.x, y: L.y, w: L.w, h: L.h, color: L.color, neon: L.neon, floors: 3, sign: true, landmark: key });
    }

    const palms = [];
    for (let i = 0; i < 90; i++) {
      const onBeach = i > 55;
      palms.push({
        x: onBeach ? 120 + seeded() * 3360 : U.choice(C.avenues) + (seeded() > 0.5 ? 78 : -78),
        y: onBeach ? C.boardwalkY + seeded() * 55 : 140 + seeded() * 2100,
        sway: seeded() * Math.PI * 2
      });
    }
    const props = [];
    const propKinds = ['crate', 'bench', 'hydrant', 'umbrella', 'barrel'];
    for (let i = 0; i < 70; i++) {
      props.push({
        kind: propKinds[i % propKinds.length],
        x: 140 + seeded() * 3300,
        y: i > 45 ? C.boardwalkY + seeded() * 60 : 160 + seeded() * 2050,
        r: 10
      });
    }
    // Keep props off the middle of roads roughly by nudging x to a kerb.
    props.forEach(function (p) {
      for (const a of C.avenues) if (Math.abs(p.x - a) < 40) p.x = a + 72;
    });

    const districts = [
      { name: 'Azure Row', x: 1500, y: 1300 }, { name: 'Old Port', x: 2400, y: 1600 },
      { name: 'Grand Palms', x: 500, y: 1000 }, { name: 'Neon Mile', x: 1000, y: 500 },
      { name: 'Marina District', x: 2900, y: 1950 }, { name: 'The Boardwalk', x: 1550, y: 2345 },
      { name: 'Sirena Quarter', x: 500, y: 1600 }, { name: 'North Palmera', x: 2900, y: 500 }
    ];

    return {
      landmarks: landmarks, buildings: buildings, palms: palms, props: props,
      districts: districts, width: C.world.width, height: C.world.height,
      districtAt: function (x, y) {
        let best = districts[0], bestD = Infinity;
        for (const d of districts) { const dd = U.distance(x, y, d.x, d.y); if (dd < bestD) { bestD = dd; best = d; } }
        return best.name;
      },
      isOnRoad: function (x, y) {
        const half = C.roadWidth / 2;
        for (const a of C.avenues) if (Math.abs(x - a) <= half) return true;
        for (const s of C.streets) if (Math.abs(y - s) <= half) return true;
        return false;
      },
      collideBuildings: function (x, y, r) {
        for (const b of buildings) {
          if (x + r > b.x && x - r < b.x + b.w && y + r > b.y && y - r < b.y + b.h) return b;
        }
        return null;
      }
    };
  }

  function drawCity(ctx, cam, city, hour, time) {
    const W = global.innerWidth, H = global.innerHeight;
    const x0 = cam.x - 60, y0 = cam.y - 60, x1 = cam.x + W + 60, y1 = cam.y + H + 60;
    const night = hour < 6 || hour > 18.2;
    const dusk = hour >= 17.2 && hour <= 20.2;

    // Ground: block pavement, then beach sand at the south edge.
    ctx.fillStyle = dusk ? '#4a4453' : (night ? '#232733' : '#6f7a72');
    ctx.fillRect(cam.x, cam.y, W, H);
    ctx.fillStyle = dusk ? '#c9a06a' : (night ? '#6b5836' : '#e8cf92');
    ctx.fillRect(x0, C.beachY, x1 - x0, C.world.height - C.beachY);
    // Sea shimmer below the sand.
    ctx.fillStyle = night || dusk ? '#123a5e' : '#2a9fd8';
    ctx.fillRect(x0, C.world.height - 60, x1 - x0, 60);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 14; i++) {
      const wx = x0 + ((i * 271 + Math.sin(time * 1.4 + i) * 22) % (W + 120));
      ctx.fillRect(wx, C.world.height - 48 + (i % 3) * 14, 46, 3);
    }
    // Boardwalk planks.
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(x0, C.boardwalkY, x1 - x0, 70);
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2;
    for (let x = Math.floor(x0 / 44) * 44; x < x1; x += 44) { ctx.beginPath(); ctx.moveTo(x, C.boardwalkY); ctx.lineTo(x, C.boardwalkY + 70); ctx.stroke(); }

    // Roads.
    ctx.fillStyle = night ? '#1a1c22' : '#33363d';
    for (const a of C.avenues) ctx.fillRect(a - C.roadWidth / 2, y0, C.roadWidth, y1 - y0);
    for (const s of C.streets) ctx.fillRect(x0, s - C.roadWidth / 2, x1 - x0, C.roadWidth);
    // Centre dashes.
    ctx.fillStyle = 'rgba(255,214,106,0.75)';
    for (const a of C.avenues) for (let y = Math.floor(y0 / 54) * 54; y < y1; y += 54) ctx.fillRect(a - 2, y, 4, 28);
    for (const s of C.streets) for (let x = Math.floor(x0 / 54) * 54; x < x1; x += 54) ctx.fillRect(x, s - 2, 28, 4);
    // Crosswalks at intersections.
    ctx.fillStyle = 'rgba(240,240,240,0.5)';
    for (const a of C.avenues) for (const s of C.streets) {
      for (let i = -2; i <= 2; i++) {
        ctx.fillRect(a - 46, s + i * 18 - 5, 20, 10);
        ctx.fillRect(a + 26, s + i * 18 - 5, 20, 10);
      }
    }

    // Buildings with lit windows and neon signs after dark.
    for (const b of city.buildings) {
      if (b.x + b.w < x0 || b.x > x1 || b.y + b.h < y0 || b.y > y1) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(b.x + 6, b.y + 8, b.w, b.h);
      ctx.fillStyle = b.color; ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h);
      const lit = night || dusk;
      ctx.fillStyle = lit ? 'rgba(255,214,120,0.85)' : 'rgba(190,220,240,0.5)';
      const cols = Math.max(2, Math.floor(b.w / 34)), rows = Math.max(2, Math.floor(b.h / 34));
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        if ((i * 7 + j * 13 + b.floors) % 3 === 0) continue;
        ctx.fillRect(b.x + 10 + i * 32, b.y + 10 + j * 32, 15, 11);
      }
      if (b.sign && lit) {
        ctx.save();
        ctx.shadowColor = b.neon; ctx.shadowBlur = 18;
        ctx.fillStyle = b.neon; ctx.fillRect(b.x + 8, b.y + 6, Math.min(90, b.w - 16), 7);
        ctx.restore();
      }
    }
    // Landmark name boards.
    ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    for (const key in city.landmarks) {
      const L = city.landmarks[key];
      if (L.x + L.w < x0 || L.x > x1 || L.y + L.h < y0 || L.y > y1) continue;
      ctx.save(); ctx.shadowColor = L.neon; ctx.shadowBlur = night || dusk ? 16 : 0;
      ctx.fillStyle = L.neon; ctx.fillText(L.name, L.x + L.w / 2, L.y - 10); ctx.restore();
      ctx.fillStyle = '#ffd76a'; ctx.fillRect(L.door.x - 5, L.door.y - 5, 10, 10);
    }

    // Streetlights: warm pools of light along every road after dark.
    if (night || dusk) {
      ctx.fillStyle = 'rgba(255,196,92,0.16)';
      for (const a of C.avenues) for (let y = Math.floor(y0 / 220) * 220; y < y1; y += 220) {
        ctx.beginPath(); ctx.arc(a - C.roadWidth / 2 - 8, y, 26, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(a + C.roadWidth / 2 + 8, y + 110, 26, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffc45c';
      for (const a of C.avenues) for (let y = Math.floor(y0 / 220) * 220; y < y1; y += 220) {
        ctx.fillRect(a - C.roadWidth / 2 - 10, y - 2, 4, 4);
        ctx.fillRect(a + C.roadWidth / 2 + 6, y + 108, 4, 4);
      }
    }

    // Billboards.
    ctx.fillStyle = '#10131c';
    const boards = [[620, 620], [1820, 620], [2420, 1080], [620, 1980], [3020, 1520]];
    for (const bp of boards) {
      ctx.fillRect(bp[0], bp[1], 150, 62);
      ctx.save(); ctx.shadowColor = '#ff4fd8'; ctx.shadowBlur = 14;
      ctx.fillStyle = '#ff4fd8'; ctx.font = 'bold 17px system-ui'; ctx.fillText('PALMERA', bp[0] + 75, bp[1] + 28);
      ctx.fillStyle = '#19b8e8'; ctx.font = '12px system-ui'; ctx.fillText('HEAT IS ON', bp[0] + 75, bp[1] + 48); ctx.restore();
    }

    // Props.
    for (const p of city.props) {
      if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
      if (p.kind === 'crate') { ctx.fillStyle = '#9a6a34'; ctx.fillRect(p.x - 10, p.y - 10, 20, 20); ctx.strokeStyle = '#5e3f1c'; ctx.strokeRect(p.x - 10, p.y - 10, 20, 20); }
      else if (p.kind === 'bench') { ctx.fillStyle = '#5e4632'; ctx.fillRect(p.x - 15, p.y - 5, 30, 10); }
      else if (p.kind === 'hydrant') { ctx.fillStyle = '#d8362e'; ctx.fillRect(p.x - 5, p.y - 8, 10, 16); }
      else if (p.kind === 'umbrella') { ctx.fillStyle = '#e86aa8'; ctx.beginPath(); ctx.arc(p.x, p.y, 17, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#ddd'; ctx.fillRect(p.x - 1, p.y, 2, 14); }
      else { ctx.fillStyle = '#7a4a22'; ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.fill(); }
    }
    // Palms: trunk plus swaying fronds.
    for (const palm of city.palms) {
      if (palm.x < x0 || palm.x > x1 || palm.y < y0 || palm.y > y1) continue;
      ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(palm.x, palm.y); ctx.lineTo(palm.x + 5, palm.y - 20); ctx.stroke();
      ctx.strokeStyle = night ? '#1f7a46' : '#2fae5f'; ctx.lineWidth = 3;
      const sway = Math.sin(time * 1.6 + palm.sway) * 4;
      for (let f = 0; f < 6; f++) {
        const a = (f / 6) * Math.PI * 2 + sway * 0.03;
        ctx.beginPath(); ctx.moveTo(palm.x + 5, palm.y - 20);
        ctx.lineTo(palm.x + 5 + Math.cos(a) * 22, palm.y - 20 + Math.sin(a) * 12 - 4); ctx.stroke();
      }
    }
  }

  global.PalmeraCity = { build: buildCity, draw: drawCity };
})(typeof window !== 'undefined' ? window : globalThis);
