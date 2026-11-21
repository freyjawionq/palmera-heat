// Palmera Heat - story jobs and taxi fares.
// Fixer Marisol Vega runs a six-job chain out of the Neon Strip:
// a delivery, a theft, an escort, a getaway, a showdown and a finale,
// each introduced with a short dialogue exchange and paid in cash,
// with a bonus for finishing inside the clean-run par time. Between
// story beats, any taxi can be worked for fares: pick a passenger up,
// drop them at their door, get paid by distance. The runner object
// exposed here is the same one the game loop and screenshots drive.
(function () {
  'use strict';
  var U = globalThis.U;

  var JOBS = [
    {
      id: 'delivery', title: 'First Delivery', pay: 220, par: 110,
      intro: [
        ['Marisol', 'You drive, you keep quiet, you get paid. That is the whole contract.'],
        ['You', 'And the package?'],
        ['Marisol', 'A sealed case for the Hotel Sol. Do not open it, do not drop it, do not be late.']
      ],
      objective: 'Take the case to the Hotel Sol door',
      from: 'showroom', to: 'hotel', needsCar: false
    },
    {
      id: 'theft', title: 'Showroom Nerves', pay: 340, par: 120,
      intro: [
        ['Marisol', 'Azure Motors keeps a GT on the kerb like it is nothing. It is not nothing.'],
        ['You', 'You want the azure car.'],
        ['Marisol', 'I want it at the warehouse before anyone misses it. Steal it clean.']
      ],
      objective: 'Steal the azure GT and park it at the warehouse',
      from: 'showroom', to: 'warehouse', needsCar: true, specificCar: 'azure'
    },
    {
      id: 'escort', title: 'Escort the Singer', pay: 420, par: 130,
      intro: [
        ['Marisol', 'Lola sings at Club Vice tonight. Her ex has other plans for her evening.'],
        ['You', 'So I am a chauffeur with fists.'],
        ['Marisol', 'You are whatever keeps her safe until the club door. Drive her there.']
      ],
      objective: 'Drive the singer from the showroom to Club Vice',
      from: 'showroom', to: 'club', needsCar: true
    },
    {
      id: 'getaway', title: 'Dockside Getaway', pay: 560, par: 105,
      intro: [
        ['Marisol', 'A friend robbed the wrong safe at the marina. The police agree with me.'],
        ['You', 'Pick him up and lose the heat.'],
        ['Marisol', 'Pick him up, lose the heat, THEN bring him to the diner. In that order.']
      ],
      objective: 'Reach the marina, lose the cops, then reach the diner',
      from: 'marina', to: 'diner', needsCar: true, heatOnPickup: 95
    },
    {
      id: 'showdown', title: 'Boardwalk Showdown', pay: 700, par: 140,
      intro: [
        ['Marisol', 'Rico and his crew jumped my courier on the boardwalk. Send a message.'],
        ['You', 'Fists or iron?'],
        ['Marisol', 'Your choice. Just make sure three of them stay down and you walk away.']
      ],
      objective: 'Win the boardwalk fight: drop 3 of Rico\'s crew',
      from: 'boardwalk', to: 'boardwalk', fight: 3
    },
    {
      id: 'finale', title: 'Palmera Heat', pay: 1100, par: 170,
      intro: [
        ['Marisol', 'Last job. The bank courier case goes from Banco Palmera to my garage.'],
        ['You', 'And every cop in town will want a word.'],
        ['Marisol', 'Then do not stop to chat. Finish this and Palmera is yours, partner.']
      ],
      objective: 'Carry the bank case to Palmera Garage',
      from: 'bank', to: 'garage', needsCar: false
    }
  ];

  function create(city, save) {
    var runner = {
      jobs: JOBS,
      index: 0,
      active: null, // { job, phase, elapsed, target, fightLeft }
      dialogue: null,
      dialogueTimer: 0,
      completed: save && save.jobsDone ? save.jobsDone.slice() : [],
      fare: null,

      currentJob: function () {
        return this.index < JOBS.length ? JOBS[this.index] : null;
      },
      isComplete: function () { return this.index >= JOBS.length; },

      startNext: function (world) {
        var job = this.currentJob();
        if (!job || this.active) return false;
        this.dialogue = job.intro.slice();
        this.dialogueTimer = 7;
        this.active = { job: job, phase: 'go', elapsed: 0, fightLeft: job.fight || 0, heatApplied: false };
        globalThis.SND.objective();
        world.toast('New job: ' + job.title);
        return true;
      },

      targetPoint: function () {
        if (this.fare) return this.fare.target;
        if (!this.active) return null;
        var job = this.active.job;
        if (job.fight) return { x: 1500, y: CFG_BOARDWALK_Y(), name: 'Boardwalk' };
        var lm = city.landmarks[job.to];
        return lm ? { x: lm.door.x, y: lm.door.y, name: lm.name } : null;
      },

      objectiveText: function () {
        if (this.fare) return this.fare.phase === 'pickup' ? 'Pick up your fare' : 'Drop your fare at ' + this.fare.targetName;
        if (this.dialogue) return 'Marisol is talking...';
        if (this.active) return this.active.job.objective;
        if (this.isComplete()) return 'Story complete - free roam Palmera';
        var job = this.currentJob();
        return job ? 'Meet Marisol\'s contact: start "' + job.title + '" (E near a marker)' : 'Free roam';
      },

      update: function (dt, world) {
        if (this.dialogue) {
          this.dialogueTimer -= dt;
          if (this.dialogueTimer <= 0 || world.input.interactPressed) this.dialogue = null;
        }
        // Taxi fare lifecycle.
        if (this.fare) { this.updateFare(dt, world); return; }
        if (!this.active || this.dialogue) return;
        var job = this.active.job;
        this.active.elapsed += dt;
        if (job.fight) return; // progress arrives via onEnemyDown
        var target = this.targetPoint();
        if (!target) return;
        var player = world.player;
        var near = U.distance(player.x, player.y, target.x, target.y) < 58;
        if (!near) return;
        if (job.needsCar && !player.driving) { world.hint('You need a car for this drop'); return; }
        if (job.specificCar === 'azure' && !(player.car && player.car.isAzure)) {
          world.hint('Marisol wants the azure GT specifically');
          return;
        }
        if (job.heatOnPickup && !this.active.heatApplied) {
          // Arriving at the marina IS the pickup: heat arrives, then
          // the drop only counts once the stars are gone.
          this.active.heatApplied = true;
          world.police.heat = Math.max(world.police.heat, job.heatOnPickup);
          world.toast('That is him - now lose the cops!');
          return;
        }
        if (job.heatOnPickup && world.police.stars > 0) {
          world.hint('Lose the wanted stars before the drop');
          return;
        }
        this.completeJob(world);
      },

      completeJob: function (world) {
        var job = this.active.job;
        var elapsed = this.active.elapsed;
        var bonus = elapsed <= job.par ? Math.round(job.pay * 0.35) : 0;
        var total = job.pay + bonus;
        world.player.cash += total;
        world.earn(total);
        this.completed.push(job.id);
        world.toast('Job done: ' + job.title + '  +' + U.formatCash(total) + (bonus ? ' (clean-run bonus!)' : ''));
        globalThis.SND.cash();
        this.active = null;
        this.index++;
        if (this.isComplete()) world.onStoryComplete();
      },

      onEnemyDown: function (world) {
        if (!this.active || !this.active.job.fight) return;
        this.active.fightLeft--;
        world.toast('Crew down: ' + (this.active.job.fight - this.active.fightLeft) + '/' + this.active.job.fight);
        if (this.active.fightLeft <= 0) this.completeJob(world);
      },

      // --- Taxi fares: repeatable income between story beats. ---
      startFare: function (world) {
        if (this.fare) return false;
        var ped = world.peds.list.find(function (p) { return !p.dead && p.state !== 'down'; });
        if (!ped) return false;
        var doors = city.landmarkList;
        var lm = doors[Math.floor(Math.random() * doors.length)];
        this.fare = {
          phase: 'pickup', passenger: ped,
          target: { x: lm.door.x, y: lm.door.y }, targetName: lm.name,
          pay: 0
        };
        ped.state = 'chat'; ped.chatText = 'Taxi! Over here!'; ped.chatTimer = 3;
        world.toast('Fare waiting - pick them up in a taxi');
        return true;
      },
      updateFare: function (dt, world) {
        var fare = this.fare;
        var player = world.player;
        if (fare.phase === 'pickup') {
          if (player.driving && player.car && player.car.type === 'taxi' &&
              U.distance(player.x, player.y, fare.passenger.x, fare.passenger.y) < 52) {
            fare.phase = 'dropoff';
            fare.passenger.state = 'down'; // riding along, hidden from the street
            fare.passenger.dead = true;
            fare.pay = Math.max(35, Math.round(U.distance(player.x, player.y, fare.target.x, fare.target.y) * 0.09));
            world.toast('Fare aboard: ' + fare.targetName);
            globalThis.SND.pickup();
          }
        } else if (U.distance(player.x, player.y, fare.target.x, fare.target.y) < 56) {
          player.cash += fare.pay;
          world.earn(fare.pay);
          world.save.faresServed++;
          world.toast('Fare paid ' + U.formatCash(fare.pay));
          globalThis.SND.cash();
          this.fare = null;
        }
      }
    };

    function CFG_BOARDWALK_Y() { return globalThis.CFG.WORLD.boardwalkY + 30; }
    return runner;
  }

  globalThis.PalmeraMissions = { create: create, JOBS: JOBS };
  globalThis.MISSIONS = globalThis.PalmeraMissions;
})();
