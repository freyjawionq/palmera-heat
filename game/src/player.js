// Palmera Heat - the player: on foot and behind the wheel.
// On foot this module owns walking, sprinting on stamina, the dodge
// roll with its invulnerability window, fist and pistol attacks aimed
// with the mouse, and taking damage. Behind the wheel it owns throttle,
// steering with speed lookahead feel, handbrake slides and exiting.
// Crimes are reported through world.reportCrime so the wanted system
// (and the police) react in exactly one place.
(function () {
  'use strict';
  var U = globalThis.U;
  var CFG = globalThis.CFG;
  var P = CFG.PLAYER;

  function create(startX, startY) {
    var player = {
      x: startX, y: startY, angle: -Math.PI / 2,
      radius: P.radius,
      health: P.maxHealth, stamina: P.maxStamina,
      cash: 0, weapon: 'fists', // fists | pistol
      ammo: 24,
      car: null, driving: false,
      rollTimer: 0, invulnTimer: 0, fireTimer: 0, hurtTimer: 0,
      attackFlash: 0, dead: false, moving: false, sprinting: false,

      speedRatio: function () {
        return this.car ? U.clamp(this.car.speed / this.car.topSpeed, -1, 1) : 0;
      },

      heal: function (amount) {
        this.health = U.clamp(this.health + amount, 0, P.maxHealth);
      },

      takeDamage: function (amount, world) {
        if (this.invulnTimer > 0 || this.dead) return false;
        this.health -= amount;
        this.hurtTimer = 0.3;
        globalThis.SND.hurt();
        if (world) world.shake(4);
        if (this.health <= 0) {
          this.health = 0;
          this.dead = true;
          if (world) world.onPlayerDown();
        }
        return true;
      },

      enterCar: function (car, world) {
        car.occupied = true;
        car.parked = false;
        this.car = car;
        this.driving = true;
        this.x = car.x; this.y = car.y;
        globalThis.SND.door();
        globalThis.SND.setEngine(0, true);
        if (!car.stolen && !car.wasPlayers) {
          car.stolen = true;
          world.reportCrime('carTheft', car.x, car.y);
          world.toast(car.isAzure ? 'You stole the Azure GT!' : 'Vehicle stolen');
        }
        car.wasPlayers = true;
      },

      exitCar: function () {
        if (!this.car) return;
        var car = this.car;
        car.occupied = false;
        car.speed = 0;
        // Step out on the left side of the car.
        this.x = car.x + Math.cos(car.angle - Math.PI / 2) * 26;
        this.y = car.y + Math.sin(car.angle - Math.PI / 2) * 26;
        this.car = null;
        this.driving = false;
        globalThis.SND.door();
        globalThis.SND.stopEngine();
      },

      update: function (dt, input, world) {
        if (this.dead) return;
        this.rollTimer = Math.max(0, this.rollTimer - dt);
        this.invulnTimer = Math.max(0, this.invulnTimer - dt);
        this.fireTimer = Math.max(0, this.fireTimer - dt);
        this.hurtTimer = Math.max(0, this.hurtTimer - dt);
        this.attackFlash = Math.max(0, this.attackFlash - dt);
        if (this.driving && this.car) this.updateDriving(dt, input, world);
        else this.updateOnFoot(dt, input, world);
      },

      updateOnFoot: function (dt, input, world) {
        var mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        var my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
        var len = Math.sqrt(mx * mx + my * my) || 1;
        mx /= len; my /= len;
        this.sprinting = !!input.sprint && (mx !== 0 || my !== 0) && this.stamina > 2;
        if (this.sprinting) this.stamina = Math.max(0, this.stamina - P.staminaDrainPerSecond * dt);
        else this.stamina = Math.min(P.maxStamina, this.stamina + P.staminaRegenPerSecond * dt);

        if (input.rollPressed && this.rollTimer <= 0 && this.stamina >= 18) {
          this.rollTimer = P.rollSeconds;
          this.invulnTimer = P.rollInvulnSeconds;
          this.stamina -= 18;
          this.rollAngle = (mx !== 0 || my !== 0) ? Math.atan2(my, mx) : this.angle;
          globalThis.SND.swing();
        }
        var speed = this.rollTimer > 0 ? P.rollSpeed : (this.sprinting ? P.sprintSpeed : P.walkSpeed);
        var vx = 0, vy = 0;
        if (this.rollTimer > 0) {
          vx = Math.cos(this.rollAngle) * speed;
          vy = Math.sin(this.rollAngle) * speed;
        } else if (mx !== 0 || my !== 0) {
          vx = mx * speed; vy = my * speed;
        }
        this.moving = vx !== 0 || vy !== 0;
        var resolved = world.city.resolveCircle(this.x + vx * dt, this.y + vy * dt, this.radius);
        this.x = resolved.x; this.y = resolved.y;
        // Aim follows the mouse; movement direction is the fallback.
        if (world.mouseWorld) this.angle = U.angleTo(this.x, this.y, world.mouseWorld.x, world.mouseWorld.y);
        else if (this.moving) this.angle = Math.atan2(vy, vx);

        if (input.attacking && this.fireTimer <= 0) this.attack(world);
      },

      attack: function (world) {
        if (this.weapon === 'pistol') {
          if (this.ammo <= 0) { globalThis.SND.dryFire(); this.fireTimer = 0.3; return; }
          this.ammo--;
          this.fireTimer = P.fireCooldown;
          this.attackFlash = 0.07;
          globalThis.SND.shot();
          world.fireBullet(this);
          world.reportCrime('gunshot', this.x, this.y);
          world.peds.scare(this.x, this.y, 220);
        } else {
          this.fireTimer = 0.32;
          this.attackFlash = 0.12;
          globalThis.SND.swing();
          var tx = this.x + Math.cos(this.angle) * P.punchRange;
          var ty = this.y + Math.sin(this.angle) * P.punchRange;
          var hitSomething = world.meleeAt(tx, ty, P.punchDamage, this);
          if (hitSomething) globalThis.SND.punch();
        }
      },

      updateDriving: function (dt, input, world) {
        var car = this.car;
        var boost = input.sprint ? 1.22 : 1;
        if (input.up) car.speed += car.accel * boost * dt;
        else if (input.down) car.speed -= (car.speed > 4 ? car.accel * 1.15 : car.accel * 0.55) * dt;
        else car.speed -= car.speed * 0.55 * dt; // engine braking
        var handbrake = input.roll; // Space while driving
        if (handbrake) car.speed -= car.speed * 1.7 * dt;
        car.speed = U.clamp(car.speed, -car.topSpeed * 0.36, car.topSpeed * boost);
        var steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        var speedFactor = U.clamp(Math.abs(car.speed) / 130, 0, 1.25);
        if (steer !== 0 && Math.abs(car.speed) > 3) {
          car.angle += steer * car.grip * speedFactor * dt * Math.sign(car.speed) * (handbrake ? 1.5 : 1);
          if (Math.abs(car.speed) > 150) world.addSkid(car);
        }
        var nx = car.x + Math.cos(car.angle) * car.speed * dt;
        var ny = car.y + Math.sin(car.angle) * car.speed * dt;
        // Buildings stop cars dead with a crunch.
        var probe = world.city.resolveCircle(nx, ny, 17);
        if (Math.abs(probe.x - nx) > 1 || Math.abs(probe.y - ny) > 1) {
          if (Math.abs(car.speed) > 95) {
            world.onCarCrash(car, null, Math.abs(car.speed));
            this.takeDamage(6, world);
          }
          car.speed *= -0.22;
          nx = probe.x; ny = probe.y;
        }
        car.x = U.clamp(nx, 20, world.city.width - 20);
        car.y = U.clamp(ny, 20, world.city.height - 20);
        this.x = car.x; this.y = car.y;
        this.angle = car.angle;
        globalThis.SND.setEngine(this.speedRatio(), true);
        if (Math.abs(car.speed) > 60) world.trafficPedsCheck(car);
      },

      draw: function (ctx, darkness) {
        if (this.driving) return; // the car is drawn by the vehicle pass
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(0, 9, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
        if (this.rollTimer > 0) ctx.rotate(this.angle + (P.rollSeconds - this.rollTimer) * 16);
        else ctx.rotate(this.angle);
        var hurt = this.hurtTimer > 0;
        ctx.fillStyle = hurt ? '#ff6b6b' : '#26304a';
        ctx.fillRect(-4, -3, 9, 5); ctx.fillRect(-4, 2, 9, 5); // legs
        ctx.fillStyle = hurt ? '#ff8787' : '#e84393'; // the famous pink shirt
        ctx.fillRect(-7, -7, 14, 12);
        ctx.fillStyle = '#e8b48c';
        ctx.beginPath(); ctx.arc(1, 0, 6, 0, Math.PI * 2); ctx.fill();
        if (this.weapon === 'pistol') {
          ctx.fillStyle = '#191c20';
          ctx.fillRect(6, -2, 13, 4);
          if (this.attackFlash > 0) {
            ctx.fillStyle = 'rgba(255,210,90,0.95)';
            ctx.beginPath(); ctx.arc(22, 0, 6, 0, Math.PI * 2); ctx.fill();
          }
        } else if (this.attackFlash > 0) {
          ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(10, 0, 12, -0.7, 0.7); ctx.stroke();
        }
        ctx.restore();
        if (this.invulnTimer > 0 && this.rollTimer <= 0) {
          ctx.strokeStyle = 'rgba(140,220,255,0.6)';
          ctx.beginPath(); ctx.arc(this.x, this.y, 18, 0, Math.PI * 2); ctx.stroke();
        }
      }
    };
    return player;
  }

  globalThis.PalmeraPlayer = { create: create };
  globalThis.PLAYER = globalThis.PalmeraPlayer;
})();
