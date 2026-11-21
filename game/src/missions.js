// Palmera Heat - story runner: Marisol Vega's six-job chain, plus
// repeatable taxi fares. Each job is a small state machine of stages:
// go somewhere, do the thing, get paid, hear the next line of dialogue.
(function (global) {
  'use strict';
  const U = global.PalmeraUtils;
  const C = global.PalmeraConfig;
  const Save = global.PalmeraSave;

  function createRunner(city) {
    const L = city.landmarks;
    const jobs = [
      {
        title: 'First Drop', reward: 220,
        intro: 'Marisol: "Simple start, hotshot. Take this envelope to the Neon Palms Diner. No detours."',
        stages: [
          { text: 'Pick up the envelope at Club Sirena', x: L.club.door.x, y: L.club.door.y, radius: 46 },
          { text: 'Deliver the envelope to the Neon Palms Diner', x: L.diner.door.x, y: L.diner.door.y, radius: 46 }
        ],
        outro: 'Marisol: "Clean. The diner crew says you did not even sweat."'
      },
      {
        title: 'Azure Acquisition', reward: 480, crime: true,
        intro: 'Marisol: "There is an azure GT by my showroom with my name on it. Bring it to the warehouse."',
        stages: [
          { text: 'Steal the azure GT at Azure Motors', x: L.showroom.door.x, y: L.showroom.door.y, radius: 90, needAzure: true },
          { text: 'Deliver the azure GT to the Portside Warehouse', x: L.warehouse.door.x, y: L.warehouse.door.y, radius: 70, needCar: true }
        ],
        outro: 'Marisol: "She is beautiful. And so is this payday."'
      },
      {
        title: 'Escort the Singer', reward: 520,
        intro: 'Marisol: "Our singer at the Marina Club needs a ride to the Grand Hotel. Keep her safe."',
        stages: [
          { text: 'Pick up the singer at the Marina Club', x: L.marina.door.x, y: L.marina.door.y, radius: 52 },
          { text: 'Drive the singer to the Palmera Grand Hotel', x: L.hotel.door.x, y: L.hotel.door.y, radius: 60, needCar: true }
        ],
        outro: 'Marisol: "She tipped you in compliments. I will tip you in cash."'
      },
      {
        title: 'Hot Getaway', reward: 700, crime: true,
        intro: 'Marisol: "Warehouse crew grabbed something heavy. Get them out and lose the heat."',
        stages: [
          { text: 'Reach the Portside Warehouse', x: L.warehouse.door.x, y: L.warehouse.door.y, radius: 60 },
          { text: 'Lose the police (reach zero stars)', x: 0, y: 0, radius: 0, needNoWanted: true },
          { text: 'Return to Club Sirena', x: L.club.door.x, y: L.club.door.y, radius: 55 }
        ],
        outro: 'Marisol: "Gone like sea mist. The crew owes you one."'
      },
      {
        title: 'Boardwalk Showdown', reward: 850, crime: true,
        intro: 'Marisol: "Rival crew is muscling the boardwalk. Go remind them whose sand this is."',
        stages: [
          { text: 'Reach the boardwalk', x: L.boardwalk.door.x, y: L.boardwalk.door.y, radius: 70 },
          { text: 'Win the boardwalk fight (drop 3 rivals)', x: L.boardwalk.door.x, y: L.boardwalk.door.y, radius: 120, needFights: 3 }
        ],
        outro: 'Marisol: "The boardwalk breathes again. So do I."'
      },
      {
        title: 'Palmera Finale', reward: 1500,
        intro: 'Marisol: "Last run. Hotel to PD is crawling - take the long neon road to the marina. Fast and clean."',
        stages: [
          { text: 'Start at the Palmera Grand Hotel', x: L.hotel.door.x, y: L.hotel.door.y, radius: 55 },
          { text: 'Finish at the Marina Club - clean run pays a bonus', x: L.marina.door.x, y: L.marina.door.y, radius: 60 }
        ],
        outro: 'Marisol: "Palmera is ours tonight, hotshot. Drinks on the house."'
      }
    ];

    const runner = {
      jobs: jobs,
      jobIndex: Math.min(Save.data.jobIndex || 0, jobs.length),
      stageIndex: 0,
      active: false,
      complete: Save.data.jobIndex >= jobs.length,
      dialogue: '', dialogueTimer: 0,
      fightsWon: 0,
      jobStartTime: 0,
      jobHadWanted: false,
      taxi: null,

      currentJob: function () { return this.jobs[this.jobIndex] || null; },
      currentStage: function () { const j = this.currentJob(); return j ? j.stages[this.stageIndex] : null; },

      startJob: function (game) {
        const job = this.currentJob();
        if (!job || this.active) return;
        this.active = true; this.stageIndex = 0; this.fightsWon = 0;
        this.jobStartTime = game.time; this.jobHadWanted = false;
        this.say(job.intro, 6);
        if (job.crime) game.flagMissionCrimeSoon = true;
        game.toast('New job: ' + job.title);
      },
      say: function (text, seconds) { this.dialogue = text; this.dialogueTimer = seconds || 4; },

      objective: function () {
        if (this.taxi) return { text: 'Taxi: drop your fare at the flag', x: this.taxi.x, y: this.taxi.y };
        const stage = this.currentStage();
        if (!this.active || !stage) {
          if (this.complete) return { text: 'Story complete - free roam Palmera, run taxi fares', x: 0, y: 0 };
          return { text: 'Visit Club Sirena to take Marisol\'s next job', x: city.landmarks.club.door.x, y: city.landmarks.club.door.y };
        }
        if (stage.needNoWanted) return { text: stage.text, x: 0, y: 0 };
        return { text: stage.text, x: stage.x, y: stage.y };
      },

      update: function (dt, game) {
        this.dialogueTimer = Math.max(0, this.dialogueTimer - dt);
        if (game.police.stars > 0) this.jobHadWanted = true;
        // Taxi fare handling.
        if (this.taxi) {
          if (game.player.car && U.distance(game.player.x, game.player.y, this.taxi.x, this.taxi.y) < 62) {
            const fare = C.rewards.taxiBase + this.taxi.dist * C.rewards.taxiPerMeter;
            Save.addCash(fare); Save.data.taxiFares++; Save.store();
            game.toast('Fare paid: ' + U.formatCash(fare));
            global.PalmeraAudio.cash();
            this.taxi = null;
          }
          return;
        }
        if (!this.active) {
          // Standing at the club door starts the next job.
          const door = city.landmarks.club.door;
          if (!this.complete && U.distance(game.player.x, game.player.y, door.x, door.y) < 48 && game.input.interactPressed) this.startJob(game);
          return;
        }
        const stage = this.currentStage();
        if (!stage) return;
        let stageDone = false;
        if (stage.needNoWanted) stageDone = game.police.stars === 0 && game.police.heat < 4;
        else if (stage.needFights) stageDone = this.fightsWon >= stage.needFights;
        else if (stage.needAzure) stageDone = !!(game.player.car && game.player.car.isAzure);
        else if (stage.needCar) stageDone = !!game.player.car && U.distance(game.player.x, game.player.y, stage.x, stage.y) < stage.radius;
        else stageDone = U.distance(game.player.x, game.player.y, stage.x, stage.y) < stage.radius;
        if (!stageDone) return;

        this.stageIndex++;
        global.PalmeraAudio.pickup();
        if (this.stageIndex < this.currentJob().stages.length) { game.toast('Objective updated'); return; }
        // Job finished: pay out, with a clean-run bonus for the finale.
        const job = this.currentJob();
        let pay = job.reward;
        if (this.jobIndex === this.jobs.length - 1 && !this.jobHadWanted) {
          pay += C.rewards.cleanRunBonus;
          const elapsed = game.time - this.jobStartTime;
          if (!Save.data.bestCleanRun || elapsed < Save.data.bestCleanRun) Save.data.bestCleanRun = Math.round(elapsed);
          game.toast('Clean run bonus: +' + U.formatCash(C.rewards.cleanRunBonus));
        }
        Save.addCash(pay); Save.data.jobsDone++;
        this.say(job.outro, 6);
        game.toast(job.title + ' complete: ' + U.formatCash(pay));
        global.PalmeraAudio.cash();
        this.jobIndex++; Save.data.jobIndex = this.jobIndex; Save.store();
        this.active = false; this.stageIndex = 0;
        if (this.jobIndex >= this.jobs.length) { this.complete = true; game.onStoryComplete(); }
      },

      startTaxiFare: function (game) {
        if (this.taxi) return false;
        const spots = [city.landmarks.hotel.door, city.landmarks.marina.door, city.landmarks.diner.door, city.landmarks.boardwalk.door, city.landmarks.showroom.door];
        const dest = U.choice(spots);
        this.taxi = { x: dest.x, y: dest.y, dist: U.distance(game.player.x, game.player.y, dest.x, dest.y) };
        game.toast('Taxi fare: drop-off marked on the minimap');
        return true;
      },

      registerFightWin: function () { this.fightsWon++; }
    };
    return runner;
  }

  global.PalmeraMissions = { create: createRunner };
})(typeof window !== 'undefined' ? window : globalThis);
