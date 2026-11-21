// Palmera Heat - vehicles and traffic.
// Two fleets share the streets: moving traffic that cruises the road
// grid, turning at junctions and braking for the car ahead, and parked
// cars along the kerbs that the player can slip into and steal. Five
// archetypes come from the config table; one azure sports car is parked
// outside the showroom on purpose - it is the fastest ride in town and
// the one the fourth story job revolves around.
(function () {
  'use strict';
  var U = globalThis.U;
  var CFG = globalThis.CFG;

  var nextId = 1;

  function makeCar(x, y, angle, typeName, color, parked) {
    var spec = CFG.VEHICLE_TYPES[typeName];
    return {
      id: nextId++,
      x: x, y: y, angle: angle, speed: 0,
      type: typeName, label: spec.label,
      color: color, w: spec.w, h: spec.h,
      topSpeed: spec.topSpeed, accel: spec.accel, grip: spec.grip, bulk: spec.bulk,
      health: 100, parked: !!parked, occupied: false, stolen: false,
      axis: Math.abs(Math.sin(angle)) > 0.7 ? 'v' : 'h',
      dir: 1, lane: 16, cruise: U.randRange(Math.random, 120, 185),
      honkTimer: 0, dead: false
    };
  }

  function spawnTraffic(city, rng) {
    var cars = [];
    var types = Object.keys(CFG.VEHICLE_TYPES);
    CFG.WORLD.avenues.forEach(function (avenue, ai) {
      for (var i = 0; i < 5; i++) {
        var dir = i % 2 === 0 ? 1 : -1;
        var x = U.randRange(rng, 120, CFG.WORLD.width - 120);
        var car = makeCar(x, avenue + dir * 17, dir > 0 ? 0 : Math.PI, U.pick(rng, types), U.pick(rng, CFG.CAR_COLORS), false);
        car.axis = 'h'; car.dir = dir; car.speed = car.cruise * 0.7;
        car.homeAvenue = avenue;
        cars.push(car);
      }
    });
    CFG.WORLD.streets.forEach(function (street) {
      for (var j = 0; j < 3; j++) {
        var vdir = j % 2 === 0 ? 1 : -1;
        var y = U.randRange(rng, 120, 2000);
        var vcar = makeCar(street + (vdir > 0 ? -17 : 17), y, vdir > 0 ? Math.PI / 2 : -Math.PI / 2, U.pick(rng, types), U.pick(rng, CFG.CAR_COLORS), false);
        vcar.axis = 'v'; vcar.dir = vdir; vcar.speed = vcar.cruise * 0.7;
        cars.push(vcar);
      }
    });
    return cars;
  }

  function spawnParked(city, rng) {
    var parked = [];
    var types = Object.keys(CFG.VEHICLE_TYPES);
    // Kerbside rows along a few avenues, nose-in to the pavement.
    [240, 1120, 1560].forEach(function (avenue) {
      for (var x = 420; x < CFG.WORLD.width - 200; x += 260) {
        if (rng() < 0.3) continue;
        var car = makeCar(x + U.randRange(rng, -20, 20), avenue - CFG.WORLD.roadHalf - 16, 0, U.pick(rng, types), U.pick(rng, CFG.CAR_COLORS), true);
        parked.push(car);
      }
    });
    // A taxi waits outside the hotel, a pickup sleeps by the warehouse.
    var hotel = city.landmarks.hotel.door;
    parked.push(makeCar(hotel.x + 90, hotel.y + 26, 0, 'taxi', '#e0a526', true));
    var wh = city.landmarks.warehouse.door;
    parked.push(makeCar(wh.x + 170, wh.y + 210, Math.PI, 'pickup', '#57a773', true));
    // The azure GT: showroom-fresh, unlocked, and far too tempting.
    var sm = city.landmarks.showroom.door;
    var azure = makeCar(sm.x + 150, sm.y + 24, 0, 'sports', CFG.AZURE, true);
    azure.isAzure = true;
    azure.label = 'Azure GT';
    parked.push(azure);
    return parked;
  }

  function create(city) {
    var rng = U.mulberry32(4242);
    var moving = spawnTraffic(city, rng);
    var parked = spawnParked(city, rng);
    var traffic = {
      cars: moving,
      parked: parked,
      all: moving.concat(parked),
      azure: parked[parked.length - 1],

      nearestStealable: function (x, y, radius) {
        var best = null, bestD = radius;
        this.all.forEach(function (car) {
          if (car.occupied || car.dead) return;
          var d = U.distance(x, y, car.x, car.y);
          if (d < bestD) { bestD = d; best = car; }
        });
        return best;
      },

      update: function (dt, playerCar) {
        var self = this;
        this.cars.forEach(function (car) {
          if (car.occupied || car.dead) return;
          // Slow for whoever is ahead in the same lane.
          var target = car.cruise;
          self.all.forEach(function (other) {
            if (other === car || other.dead) return;
            var ahead = car.axis === 'h'
              ? (other.x - car.x) * car.dir
              : (other.y - car.y) * car.dir;
            var lateral = car.axis === 'h' ? Math.abs(other.y - car.y) : Math.abs(other.x - car.x);
            if (ahead > 0 && ahead < 74 && lateral < 20) target = Math.min(target, Math.max(0, (ahead - 46) * 3));
          });
          if (playerCar && !playerCar.dead) {
            var pahead = car.axis === 'h' ? (playerCar.x - car.x) * car.dir : (playerCar.y - car.y) * car.dir;
            var plat = car.axis === 'h' ? Math.abs(playerCar.y - car.y) : Math.abs(playerCar.x - car.x);
            if (pahead > 0 && pahead < 70 && plat < 20) target = 0;
          }
          car.speed = U.clamp(car.speed + (target - car.speed) * Math.min(1, dt * 1.6), 0, car.topSpeed);
          if (car.axis === 'h') {
            car.x += Math.cos(car.angle) * car.speed * dt;
            maybeTurn(car, 'streets', CFG.WORLD.streets, 'x');
          } else {
            car.y += Math.sin(car.angle) * car.speed * dt;
            maybeTurn(car, 'avenues', CFG.WORLD.avenues, 'y');
          }
          // Wrap around the world edges back onto the grid.
          if (car.x < -80) car.x = CFG.WORLD.width + 60;
          if (car.x > CFG.WORLD.width + 80) car.x = -60;
          if (car.y < -80) car.y = 2000;
          if (car.y > 2100) car.y = -60;
        });
      },

      draw: function (ctx, darkness) {
        this.all.forEach(function (car) {
          if (!car.occupied) drawCar(ctx, car, darkness, false);
        });
      }
    };

    function maybeTurn(car, _kind, lines, axisName) {
      for (var i = 0; i < lines.length; i++) {
        var pos = axisName === 'x' ? car.x : car.y;
        if (Math.abs(pos - lines[i]) < 5 && Math.random() < 0.012) {
          var line = lines[i];
          if (axisName === 'x') {
            car.x = line;
            car.axis = 'v';
            car.dir = Math.random() < 0.5 ? 1 : -1;
            car.angle = car.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
            car.x = line + (car.dir > 0 ? -17 : 17);
            // y snaps to the current avenue lane on the next frame.
          } else {
            car.y = line;
            car.axis = 'h';
            car.dir = Math.random() < 0.5 ? 1 : -1;
            car.angle = car.dir > 0 ? 0 : Math.PI;
            car.y = line + car.dir * 17;
          }
          break;
        }
      }
    }
    return traffic;
  }

  function drawCar(ctx, car, darkness, isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    var w = car.w, h = car.h;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
    ctx.fillStyle = car.color;
    roundRect(ctx, -w / 2, -h / 2, w, h, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.5;
    roundRect(ctx, -w / 2, -h / 2, w, h, 6); ctx.stroke();
    if (car.type === 'pickup') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w * 0.42, h - 6);
    }
    if (car.type === 'convertible') {
      ctx.fillStyle = '#2b2118';
      ctx.fillRect(-6, -h / 2 + 4, 16, h - 8);
    } else {
      ctx.fillStyle = 'rgba(18,28,38,0.9)';
      ctx.fillRect(-4, -h / 2 + 3, 15, h - 6); // windshield + cabin
    }
    ctx.fillStyle = 'rgba(18,28,38,0.75)';
    ctx.fillRect(-w / 2 + 8, -h / 2 + 3, 8, h - 6); // rear window
    if (car.type === 'taxi') {
      ctx.fillStyle = '#fff6c9';
      ctx.fillRect(-3, -5, 10, 10);
      ctx.fillStyle = '#222'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('TAXI', 2, 3);
    }
    if (car.isAzure) {
      ctx.strokeStyle = '#bff1ff'; ctx.lineWidth = 2;
      roundRect(ctx, -w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 5); ctx.stroke();
    }
    // Wheels.
    ctx.fillStyle = '#14161a';
    [[-w / 2 + 7, -h / 2 - 2], [w / 2 - 13, -h / 2 - 2], [-w / 2 + 7, h / 2 - 3], [w / 2 - 13, h / 2 - 3]].forEach(function (wh) {
      ctx.fillRect(wh[0], wh[1], 10, 5);
    });
    // Headlights bloom after dark; brake lights flare when slowing.
    if (darkness > 0.2) {
      var g = ctx.createRadialGradient(w / 2, 0, 2, w / 2 + 30, 0, 46);
      g.addColorStop(0, 'rgba(255,244,190,0.5)');
      g.addColorStop(1, 'rgba(255,244,190,0)');
      ctx.fillStyle = g;
      ctx.fillRect(w / 2, -16, 52, 32);
    }
    ctx.fillStyle = car.speed < -4 ? '#ffdddd' : '#ff4b4b';
    ctx.fillRect(-w / 2 - 2, -h / 2 + 2, 3, 5);
    ctx.fillRect(-w / 2 - 2, h / 2 - 7, 3, 5);
    if (car.health < 45) {
      ctx.fillStyle = 'rgba(60,60,60,0.55)';
      ctx.beginPath(); ctx.arc(-6, 0, 9 + (45 - car.health) * 0.16, 0, Math.PI * 2); ctx.fill();
    }
    if (isPlayer) {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.setLineDash([5, 5]);
      roundRect(ctx, -w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 8); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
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

  globalThis.PalmeraVehicles = { create: create, makeCar: makeCar, drawCar: drawCar };
  globalThis.VEH = globalThis.PalmeraVehicles;
})();
