// Palmera Heat - wanted level and the Palmera PD.
// Heat builds from witnessed crimes and drains slowly when the player
// breaks line of sight. Stars gate the response: one star brings a
// curious patrol, three bring a real pursuit with ramming, four add
// roadblocks across the avenues, and five floods the district. Patrol
// cars steer for an intercept point ahead of the target; when a chase
// stalls, officers bail out and continue on foot.
(function () {
  'use strict';
  var U = globalThis.U;
  var CFG = globalThis.CFG;

  function create(city) {
    var system = {
      heat: 0,
      stars: 0,
      cars: [],
      officers: [],
      roadblocks: [],
      hiddenTimer: 0,
      spawnTimer: 0,

      report: function (kind, x, y, world) {
        var amount = CFG.WANTED[kind] || 10;
        // A crime only counts when someone could plausibly witness it:
        // a bystander, a camera district, or a patrol already nearby.
        var witnessed = world.peds.list.some(function (ped) {
          return !ped.dead && U.distance(x, y, ped.x, ped.y) < 260;
        }) || this.cars.length > 0 || Math.random() < 0.35;
        if (!witnessed) return false;
        this.heat = U.clamp(this.heat + amount, 0, 320);
        this.hiddenTimer = 0;
        return true;
      },

      recomputeStars: function () {
        var t = CFG.WANTED.thresholds;
        var stars = 0;
        for (var i = 1; i < t.length; i++) if (this.heat >= t[i]) stars = i;
        this.stars = stars;
        return stars;
      },

      wantedLevel: function () { return this.stars; },

      clear: function () {
        this.heat = 0; this.stars = 0;
        this.cars.forEach(function (c) { c.dead = true; });
        this.officers.forEach(function (o) { o.dead = true; });
        this.cars = []; this.officers = []; this.roadblocks = [];
        globalThis.SND.setSiren(false);
      },

      update: function (dt, world) {
        var player = world.player;
        var seen = this.cars.some(function (c) {
          return U.distance(c.x, c.y, player.x, player.y) < 430;
        }) || this.officers.some(function (o) {
          return U.distance(o.x, o.y, player.x, player.y) < 300;
        });
        if (!seen && this.heat > 0) {
          this.hiddenTimer += dt;
          var rate = this.hiddenTimer > 2 ? CFG.WANTED.decayWhenHiddenPerSecond : CFG.WANTED.decayPerSecond;
          this.heat = Math.max(0, this.heat - rate * dt);
        }
        var before = this.stars;
        this.recomputeStars();
        if (this.stars !== before) {
          if (this.stars > before) world.toast('Wanted level ' + this.stars);
          if (this.stars === 0) world.toast('You lost the cops');
          if (this.stars >= 4 && before < 4) this.placeRoadblocks(world);
          if (this.stars < 4) this.roadblocks = [];
        }
        globalThis.SND.setSiren(this.stars >= 2 && this.cars.length > 0);

        // Spawn pressure scales with stars.
        this.spawnTimer -= dt;
        this.updateCars(dt, world);
        this.updateOfficers(dt, world);
      },

      desiredCars: function () {
        return [0, 1, 2, 3, 4, 6][this.stars] || 0;
      },

      spawnCar: function (world) {
        var player = world.player;
        var avenue = CFG.WORLD.avenues.reduce(function (best, a) {
          return Math.abs(a - player.y) < Math.abs(best - player.y) ? a : best;
        }, CFG.WORLD.avenues[0]);
        var dir = Math.random() < 0.5 ? 1 : -1;
        var x = U.clamp(player.x - dir * U.randRange(Math.random, 420, 560), 60, CFG.WORLD.width - 60);
        var car = globalThis.VEH.makeCar(x, avenue + dir * 17, dir > 0 ? 0 : Math.PI, 'sedan', '#1c2733', false);
        car.isPolice = true;
        car.label = 'Police Interceptor';
        car.topSpeed = 342; car.accel = 305; car.cruise = 300;
        car.color = '#20303f';
        this.cars.push(car);
        world.traffic.all.push(car);
      },

      placeRoadblocks: function (world) {
        this.roadblocks = [];
        var player = world.player;
        CFG.WORLD.avenues.forEach(function (avenue) {
          if (Math.abs(avenue - player.y) < 60) return;
          var street = CFG.WORLD.streets.reduce(function (best, s) {
            return Math.abs(s - player.x) < Math.abs(best - player.x) ? s : best;
          }, CFG.WORLD.streets[0]);
          this.roadblocks.push({ x: street, y: avenue, w: 10, h: 88 });
        }, this);
      },

      updateCars: function (dt, world) {
        var player = world.player;
        if (this.stars > 0 && this.cars.filter(function (c) { return !c.dead; }).length < this.desiredCars() && this.spawnTimer <= 0) {
          this.spawnTimer = 2.4;
          this.spawnCar(world);
        }
        this.cars.forEach(function (car) {
          if (car.dead) return;
          // Intercept: aim ahead of the target along its heading.
          var lead = player.driving ? 0.55 : 0.15;
          var tx = player.x + Math.cos(player.angle) * (player.car ? player.car.speed * lead : 0);
          var ty = player.y + Math.sin(player.angle) * (player.car ? player.car.speed * lead : 0);
          var dist = U.distance(car.x, car.y, player.x, player.y);
          var targetAngle = U.angleTo(car.x, car.y, tx, ty);
          car.angle = U.turnToward(car.angle, targetAngle, car.grip * dt * (dist > 200 ? 0.8 : 1.15));
          var targetSpeed = car.topSpeed * (dist > 320 ? 1 : 0.82);
          car.speed = U.clamp(car.speed + (targetSpeed - car.speed) * Math.min(1, dt * 1.1), 0, car.topSpeed);
          car.x += Math.cos(car.angle) * car.speed * dt;
          car.y += Math.sin(car.angle) * car.speed * dt;
          var resolved = world.city.resolveCircle(car.x, car.y, 17);
          car.x = resolved.x; car.y = resolved.y;
          car.x = U.clamp(car.x, 24, world.city.width - 24);
          car.y = U.clamp(car.y, 24, world.city.height - 24);
          // Ram contact: shove the player's car and bill crash damage.
          if (player.car && U.distance(car.x, car.y, player.car.x, player.car.y) < 40) {
            world.onCarCrash(car, player.car, Math.abs(car.speed - player.car.speed) + 60);
            car.speed *= 0.55;
          }
          // A wrecked or beached patrol bails its officer out on foot.
          if (car.health <= 12 && !car.officerOut) {
            car.officerOut = true; car.dead = true;
            this.officers.push({ x: car.x + 20, y: car.y, angle: 0, health: 30, dead: false, shootTimer: 1 });
          }
        }, this);
        this.cars = this.cars.filter(function (c) { return !c.dead || c.officerOut; });
      },

      updateOfficers: function (dt, world) {
        var player = world.player;
        this.officers.forEach(function (officer) {
          if (officer.dead) return;
          var dist = U.distance(officer.x, officer.y, player.x, player.y);
          officer.angle = U.angleTo(officer.x, officer.y, player.x, player.y);
          if (dist > 120) {
            officer.x += Math.cos(officer.angle) * 138 * dt;
            officer.y += Math.sin(officer.angle) * 138 * dt;
            var resolved = world.city.resolveCircle(officer.x, officer.y, 10);
            officer.x = resolved.x; officer.y = resolved.y;
          } else if (this.stars >= 3) {
            officer.shootTimer -= dt;
            if (officer.shootTimer <= 0) {
              officer.shootTimer = U.randRange(Math.random, 0.9, 1.5);
              globalThis.SND.shot();
              if (Math.random() < 0.42) player.takeDamage(7, world);
              world.addTracer(officer.x, officer.y, player.x, player.y);
            }
          } else if (dist < 26) {
            player.takeDamage(5, world); // baton tackle at low heat
          }
        }, this);
        this.officers = this.officers.filter(function (o) { return !o.dead; });
      },

      draw: function (ctx, darkness) {
        this.roadblocks.forEach(function (rb) {
          ctx.fillStyle = '#e86a17';
          for (var y = rb.y - rb.h / 2; y < rb.y + rb.h / 2; y += 18) ctx.fillRect(rb.x - 5, y, 10, 10);
          ctx.fillStyle = '#fff';
          ctx.fillRect(rb.x - 5, rb.y - 6, 10, 12);
        });
        this.cars.forEach(function (car) {
          if (car.dead) return;
          globalThis.VEH.drawCar(ctx, car, darkness, false);
          ctx.save();
          ctx.translate(car.x, car.y); ctx.rotate(car.angle);
          ctx.fillStyle = '#f5f7fa'; ctx.fillRect(-14, -9, 26, 18);
          ctx.fillStyle = (Math.floor(performance.now() / 300) % 2 === 0) ? '#ff3b30' : '#2f7bff';
          ctx.fillRect(-4, -4, 8, 8);
          ctx.fillStyle = '#10222e'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('POLICE', 0, -12);
          ctx.restore();
        });
        this.officers.forEach(function (officer) {
          if (officer.dead) return;
          ctx.save();
          ctx.translate(officer.x, officer.y); ctx.rotate(officer.angle);
          ctx.fillStyle = '#1d2f45'; ctx.fillRect(-6, -6, 12, 12);
          ctx.fillStyle = '#e8b48c'; ctx.beginPath(); ctx.arc(1, 0, 5.4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#101c2a'; ctx.fillRect(6, -2, 11, 4);
          ctx.restore();
        });
      }
    };
    return system;
  }

  globalThis.PalmeraPolice = { create: create };
  globalThis.POLICE = globalThis.PalmeraPolice;
})();
