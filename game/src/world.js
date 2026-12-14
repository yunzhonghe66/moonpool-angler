// Moonpool Angler — game state and rules. No drawing, no DOM: main.js feeds
// it input events and render.js reads it. Deterministic when seeded (the
// screenshot scenes and the play-test both rely on that).

import {
  W, WATER_Y, PIER_X, CAST_MIN_X, CAST_MAX_X,
  ZONES, zoneAt, RARITIES, SPECIES, speciesInZone, SHOP, DAYS, statsFor, GRADES,
} from './config.js';
import { sfx } from './audio.js';

// Small seeded RNG (mulberry32) so ?seed= reproduces a scene exactly.
export function makeRng(seed = 1) {
  let a = seed >>> 0 || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

export class World {
  constructor(seed = 1) {
    this.rng = makeRng(seed);
    this.seed = seed;
    this.screen = 'title';        // title | play | shop | win | lose
    this.phase = 'aim';           // aim|charging|flying|waiting|bite|fight|caught|banner
    this.time = 0;
    this.paused = false;
    this.showHelp = false;
    this.banner = null;           // {text, color, until}
    this.floaters = [];           // rising score texts {x,y,text,color,age}
    this.particles = [];          // splash droplets, sparkles, bubbles
    this.ripples = [];            // expanding rings on the surface
    this.resetSeason();
    this.spawnAmbientFish();
  }

  resetSeason() {
    this.dayIndex = 0;
    this.coins = 25;
    this.totalEarned = 0;
    this.upgrades = { rod: 0, line: 0, lure: 0, lantern: 0 };
    this.log = [];                // every catch this season, newest first
    this.bestCatch = null;
    this.combo = 0;
    this.casts = 0;
    this.hooked = 0;
    this.landed = 0;
    this.escaped = 0;
    this.startDay();
  }

  get day() { return DAYS[this.dayIndex]; }
  get stats() { return statsFor(this.upgrades); }

  startDay() {
    const stats = this.stats;
    this.timeLeft = this.day.seconds + stats.dayBonus;
    this.earnedToday = 0;
    this.catchesToday = 0;
    this.phase = 'aim';
    this.aimX = 760;
    this.power = 0;
    this.powerDir = 1;
    this.bobber = null;           // {x,y,vx,vy,landed}
    this.hookedFish = null;       // the fish on the line during a fight
    this.lastCatch = null;
    this.biteAt = 0;
    this.biteEndsAt = 0;
    this.nibbleAt = 0;
    this.tension = 0;
    this.distance = 0;
    this.snapMeter = 0;
    this.slackMeter = 0;
    this.surge = { state: 'calm', until: 0 };
    this.rodBend = 0;
    this.reelHeld = false;
    this.chargeHeld = false;
  }

  // Ambient fish that cruise under the surface whether or not you cast.
  spawnAmbientFish() {
    this.ambient = [];
    for (let i = 0; i < 9; i++) {
      const sp = SPECIES[Math.floor(this.rng() * SPECIES.length)];
      this.ambient.push({
        species: sp,
        x: 380 + this.rng() * 820,
        y: WATER_Y + 34 + this.rng() * 118,
        dir: this.rng() < 0.5 ? -1 : 1,
        speed: 14 + this.rng() * 26,
        phase: this.rng() * Math.PI * 2,
        scale: 0.55 + this.rng() * 0.5,
      });
    }
  }

  say(text, color = '#f4ead8', seconds = 1.6) {
    this.banner = { text, color, until: this.time + seconds };
  }

  floater(x, y, text, color = '#ffc857') {
    this.floaters.push({ x, y, text, color, age: 0 });
  }

  splash(x, big = false) {
    const n = big ? 42 : 20;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (this.rng() - 0.5) * 1.5;
      const sp = 60 + this.rng() * (big ? 190 : 120);
      this.particles.push({
        x, y: WATER_Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        age: 0, life: 0.55 + this.rng() * 0.4, kind: 'drop',
        size: 1.5 + this.rng() * 2.4,
      });
    }
    this.ripples.push({ x, age: 0, big });
    sfx.splash(big);
  }

  sparkle(x, y, color = '#ffc857', n = 16) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = 24 + this.rng() * 80;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        age: 0, life: 0.6 + this.rng() * 0.5, kind: 'spark', color,
        size: 1.6 + this.rng() * 2.2,
      });
    }
  }

  // --- Input verbs (main.js maps keys/mouse/touch onto these) -------------

  pressAction() {
    if (this.screen === 'title') { this.screen = 'play'; this.say(`Day 1 — earn ${this.day.quota} coins before dark`, '#ffc857', 2.4); return; }
    if (this.screen === 'win' || this.screen === 'lose') { this.resetSeason(); this.screen = 'play'; return; }
    if (this.screen !== 'play' || this.paused) return;
    if (this.phase === 'aim') {
      this.phase = 'charging';
      this.power = 0;
      this.powerDir = 1;
      this.chargeHeld = true;
    } else if (this.phase === 'bite') {
      this.strike();
    } else if (this.phase === 'fight') {
      this.reelHeld = true;
    } else if (this.phase === 'caught' || this.phase === 'banner') {
      this.phase = 'aim';
      this.bobber = null;
      this.lastCatch = null;
    }
  }

  releaseAction() {
    if (this.screen !== 'play') return;
    if (this.phase === 'charging' && this.chargeHeld) {
      this.chargeHeld = false;
      this.cast();
    }
    this.reelHeld = false;
  }

  setAim(x) {
    if (this.phase === 'aim' || this.phase === 'charging') {
      this.aimX = clamp(x, CAST_MIN_X, CAST_MAX_X);
    }
  }

  moveAim(dx) { this.setAim(this.aimX + dx); }

  // The sweet-spot power for the current aim: land exactly on the marker.
  idealPower() {
    return ((this.aimX - CAST_MIN_X) / (CAST_MAX_X - CAST_MIN_X)) * 100;
  }

  cast() {
    this.casts++;
    const ideal = this.idealPower();
    const error = (this.power - ideal) / 100;              // -1..1
    const landX = clamp(this.aimX + error * 340, CAST_MIN_X - 30, CAST_MAX_X + 10);
    const fromX = PIER_X + 34;
    const fromY = WATER_Y - 118;
    const flight = 0.85;
    this.bobber = {
      x: fromX, y: fromY,
      vx: (landX - fromX) / flight,
      vy: (WATER_Y - fromY) / flight - 0.5 * 520 * flight,
      landed: false, landX, dip: 0,
    };
    this.phase = 'flying';
    this.castQuality = Math.abs(error) < 0.045 ? 'perfect'
      : Math.abs(error) < 0.13 ? 'good' : 'wild';
    sfx.cast();
  }

  landBobber() {
    const b = this.bobber;
    b.landed = true;
    b.x = b.landX;
    b.y = WATER_Y;
    this.splash(b.x, false);
    const zone = zoneAt(b.x);
    this.currentZone = zone;
    if (this.castQuality === 'perfect') {
      this.say('Perfect cast — right on the ripple ring!', '#ffc857', 1.5);
      this.sparkle(b.x, WATER_Y - 8, '#ffc857', 12);
    } else {
      this.say(`${zone.name} water…`, '#cfe8e2', 1.1);
    }
    // Schedule nibbles then the real bite; lure + cast quality speed it up.
    const stats = this.stats;
    let delay = (2.2 + this.rng() * 3.4) * stats.biteDelay;
    if (this.castQuality === 'perfect') delay *= 0.55;
    if (this.castQuality === 'wild') delay *= 1.35;
    this.biteAt = this.time + delay;
    this.nibbleAt = this.time + delay * (0.35 + this.rng() * 0.3);
    this.nibbled = false;
    this.phase = 'waiting';
    // An ambient fish drifts over to inspect the bobber.
    const curious = this.ambient[Math.floor(this.rng() * this.ambient.length)];
    curious.targetX = b.x;
    curious.targetY = WATER_Y + 26;
  }

  pickSpecies() {
    const zone = this.currentZone || zoneAt(this.bobber.x);
    const pool = speciesInZone(zone.id);
    const stats = this.stats;
    // Rarer fish are exponentially less likely; lure and combo tilt the odds,
    // and later days tilt them a little more.
    const weights = pool.map((sp) => {
      const base = Math.pow(0.42, sp.rarity);
      const tilt = 1 + sp.rarity * (stats.rareBoost * 0.35 + this.dayIndex * 0.08 + this.combo * 0.05);
      return base * tilt;
    });
    let roll = this.rng() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return pool[i];
    }
    return pool[0];
  }

  strike() {
    const remaining = this.biteEndsAt - this.time;
    const window = this.stats.biteWindow;
    const frac = remaining / window;               // 1 = instant, 0 = last gasp
    const grade = frac > 0.72 ? 'perfect' : frac > 0.3 ? 'good' : 'late';
    const species = this.pickSpecies();
    const weight = lerp(species.weight[0], species.weight[1], Math.pow(this.rng(), 1.4));
    this.hookedFish = {
      species, weight, grade,
      x: this.bobber.x, y: WATER_Y + 30,
      dir: this.bobber.x > 760 ? -1 : 1,
      phase: this.rng() * Math.PI * 2,
    };
    this.distance = clamp(58 + (this.bobber.x - CAST_MIN_X) / 14 - GRADES[grade].headStart, 26, 96);
    this.tension = 34;
    this.snapMeter = 0;
    this.slackMeter = 0;
    this.surge = { state: 'calm', until: this.time + 1.1 };
    this.phase = 'fight';
    this.hooked++;
    if (grade === 'perfect') this.combo++;
    else if (grade === 'late') this.combo = 0;
    this.say(GRADES[grade].label, GRADES[grade].color, 1.3);
    this.splash(this.bobber.x, true);
    sfx.hook(grade === 'perfect');
  }

  // Surge rhythm per species pattern: returns pull strength 0..1.4 and
  // whether the fish is telegraphing (render shows the warning).
  surgePull() {
    const fish = this.hookedFish;
    if (!fish) return { pull: 0, telegraph: false, state: 'calm' };
    const now = this.time;
    if (now >= this.surge.until) {
      const p = fish.species.pattern;
      const calmFor = { gentle: [1.6, 2.6], steady: [1.2, 2.0], darting: [0.7, 1.3],
        lunging: [1.0, 1.7], circling: [1.1, 1.8], writhing: [0.6, 1.1], deep: [1.3, 2.2] }[p];
      if (this.surge.state === 'calm') {
        this.surge = { state: 'telegraph', until: now + 0.55 };
      } else if (this.surge.state === 'telegraph') {
        const surgeFor = 0.65 + this.rng() * 0.7;
        this.surge = { state: 'surge', until: now + surgeFor };
        sfx.splash(false);
        this.splash(fish.x, false);
      } else {
        this.surge = { state: 'calm', until: now + lerp(calmFor[0], calmFor[1], this.rng()) };
      }
    }
    const f = fish.species.fight;
    if (this.surge.state === 'surge') return { pull: 0.55 + f * 0.95, telegraph: false, state: 'surge' };
    if (this.surge.state === 'telegraph') return { pull: 0.22 + f * 0.2, telegraph: true, state: 'telegraph' };
    return { pull: 0.08 + f * 0.22, telegraph: false, state: 'calm' };
  }

  updateFight(dt) {
    const fish = this.hookedFish;
    const stats = this.stats;
    const { pull, state } = this.surgePull();
    this.surgeState = state;

    if (this.reelHeld) {
      // Reeling gains line but loads the tension; surging fish load it hard.
      const gain = (11 + pull * 34) * stats.tensionForgive;
      this.tension += gain * dt;
      const reelEfficiency = clamp(1.15 - pull * 0.75, 0.18, 1.1);
      this.distance -= stats.reelRate * reelEfficiency * dt;
      this.reelClickAt = (this.reelClickAt || 0) - dt;
      if (this.reelClickAt <= 0) { sfx.reelClick(); this.reelClickAt = 0.09; }
      if (this.tension > 78 && this.rng() < dt * 6) sfx.strain();
    } else {
      // Easing off sheds tension fast, but the fish takes line back —
      // gently when calm, greedily mid-surge.
      this.tension -= 46 * dt;
      this.distance += (1.2 + pull * 8) * dt;
    }
    this.tension = clamp(this.tension, 0, 100);
    this.distance = clamp(this.distance, 0, 108);

    // Danger meters: sustained red-line snaps, sustained slack shakes free.
    this.snapMeter = this.tension > 90 ? this.snapMeter + dt : Math.max(0, this.snapMeter - dt * 1.6);
    this.slackMeter = this.tension < 9 ? this.slackMeter + dt : Math.max(0, this.slackMeter - dt * 1.6);
    if (this.snapMeter > 0.55) return this.loseFish('The line snapped!');
    if (this.slackMeter > 1.15) return this.loseFish('It shook the hook in the slack…');
    if (this.distance >= 108) return this.loseFish('It ran for the deep and won.');
    if (this.distance <= 0) return this.landFish();

    // Fish position: distance maps onto the water between pier and bobber.
    const targetX = PIER_X + 90 + (this.distance / 100) * (CAST_MAX_X - PIER_X - 90);
    fish.x += (targetX - fish.x) * Math.min(1, dt * 3.2);
    fish.y = WATER_Y + 30 + Math.sin(this.time * 2.1 + fish.phase) * 13
      - (state === 'surge' ? 12 : 0);
    fish.dir = state === 'surge' ? 1 : -1;
    this.rodBend = clamp(this.tension / 100, 0.12, 1);
    if (this.bobber) { this.bobber.x = fish.x; this.bobber.y = WATER_Y; }
  }

  landFish() {
    const fish = this.hookedFish;
    const sp = fish.species;
    const rarity = RARITIES[sp.rarity];
    const weightFrac = (fish.weight - sp.weight[0]) / (sp.weight[1] - sp.weight[0]);
    const comboMult = 1 + Math.min(this.combo, 5) * 0.06;
    const value = Math.max(1, Math.round(
      sp.value * (0.7 + weightFrac * 0.7) * comboMult * this.day.valueScale,
    ));
    const entry = {
      species: sp, weight: fish.weight, value, rarity: sp.rarity,
      grade: fish.grade, day: this.day.day, zone: this.currentZone?.name || '',
      isBest: !this.bestCatch || value > this.bestCatch.value,
    };
    this.log.unshift(entry);
    if (entry.isBest) this.bestCatch = entry;
    this.lastCatch = entry;
    this.coins += value;
    this.earnedToday += value;
    this.totalEarned += value;
    this.catchesToday++;
    this.landed++;
    this.phase = 'caught';
    this.caughtAt = this.time;
    this.hookedFish = null;
    this.rodBend = 0.25;
    this.splash(PIER_X + 96, true);
    this.sparkle(PIER_X + 96, WATER_Y - 46, rarity.color, 26);
    this.floater(PIER_X + 130, WATER_Y - 110, `+${value} coins`, '#ffc857');
    sfx.catchFish(sp.rarity);
    sfx.coin();
  }

  loseFish(reason) {
    this.escaped++;
    this.combo = 0;
    if (this.hookedFish) this.splash(this.hookedFish.x, true);
    this.hookedFish = null;
    this.bobber = null;
    this.phase = 'banner';
    this.bannerUntil = this.time + 1.5;
    this.say(reason, '#e88a7a', 1.5);
    this.rodBend = 0;
    sfx.snap();
    sfx.escape();
  }

  missBite() {
    this.combo = 0;
    this.bobber = null;
    this.phase = 'banner';
    this.bannerUntil = this.time + 1.3;
    this.say('Too slow — it took the bait and left.', '#e8a34c', 1.3);
    sfx.escape();
  }

  // --- Shop / day flow ------------------------------------------------------

  buy(trackId) {
    const track = SHOP.find((t) => t.id === trackId);
    const level = this.upgrades[trackId];
    if (!track || level >= 3) { sfx.denied(); return false; }
    const price = track.prices[level];
    if (this.coins < price) { sfx.denied(); this.say('Not enough coins yet.', '#e88a7a', 1.2); return false; }
    this.coins -= price;
    this.upgrades[trackId]++;
    sfx.buy();
    this.say(`${track.name}: ${track.levels[level + 1]}`, '#7fd08a', 1.6);
    return true;
  }

  endDay() {
    sfx.dayBell();
    if (this.earnedToday >= this.day.quota) {
      if (this.dayIndex >= DAYS.length - 1) {
        this.screen = 'win';
        sfx.fanfare();
      } else {
        this.screen = 'shop';
        this.say(`Quota met! Day ${this.day.day} done.`, '#7fd08a', 2.2);
      }
    } else {
      this.screen = 'lose';
    }
    this.reelHeld = false;
    this.chargeHeld = false;
  }

  nextDay() {
    if (this.screen !== 'shop') return;
    this.dayIndex++;
    this.startDay();
    this.screen = 'play';
    this.say(`Day ${this.day.day} — ${this.day.label}. Quota ${this.day.quota}.`, '#ffc857', 2.6);
  }

  // --- Per-frame update -----------------------------------------------------

  update(dt) {
    this.time += dt;
    // Particles, ripples, floaters always drift (even on menus).
    for (const p of this.particles) {
      p.age += dt;
      p.vy += (p.kind === 'drop' ? 620 : 60) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const r of this.ripples) r.age += dt;
    this.ripples = this.ripples.filter((r) => r.age < 1.6);
    for (const f of this.floaters) { f.age += dt; f.y -= 34 * dt; }
    this.floaters = this.floaters.filter((f) => f.age < 1.8);
    if (this.banner && this.time > this.banner.until) this.banner = null;

    // Ambient fish cruise and turn at the cove edges.
    for (const f of this.ambient) {
      if (f.targetX !== undefined && this.phase === 'waiting') {
        f.x += clamp(f.targetX - f.x, -1, 1) * 34 * dt;
        f.y += clamp(f.targetY - f.y, -1, 1) * 20 * dt;
        f.dir = f.targetX >= f.x ? 1 : -1;
      } else {
        f.x += f.dir * f.speed * dt;
        f.y += Math.sin(this.time * 0.9 + f.phase) * 6 * dt;
        if (f.x < 370) f.dir = 1;
        if (f.x > 1220) f.dir = -1;
        f.y = clamp(f.y, WATER_Y + 26, WATER_Y + 148);
      }
    }

    if (this.screen !== 'play' || this.paused) return;

    // The evening runs out — but a fish already on the line gets its fight.
    if (this.phase !== 'fight' && this.phase !== 'caught') {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) { this.timeLeft = 0; this.endDay(); return; }
    }

    switch (this.phase) {
      case 'charging': {
        this.power += this.powerDir * 118 * dt;
        if (this.power >= 100) { this.power = 100; this.powerDir = -1; }
        if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
        this.rodBend = 0.25 + (this.power / 100) * 0.55;
        break;
      }
      case 'flying': {
        const b = this.bobber;
        b.vy += 520 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y >= WATER_Y) this.landBobber();
        break;
      }
      case 'waiting': {
        if (!this.nibbled && this.time >= this.nibbleAt) {
          this.nibbled = true;
          this.bobber.dip = 1;
          this.ripples.push({ x: this.bobber.x, age: 0, big: false });
          sfx.nibble();
        }
        if (this.bobber) this.bobber.dip = Math.max(0, (this.bobber.dip || 0) - dt * 2.4);
        if (this.time >= this.biteAt) {
          this.phase = 'bite';
          this.biteEndsAt = this.time + this.stats.biteWindow;
          this.bobber.dip = 1;
          this.splash(this.bobber.x, false);
          sfx.bite();
        }
        break;
      }
      case 'bite': {
        if (this.time >= this.biteEndsAt) this.missBite();
        break;
      }
      case 'fight': {
        this.updateFight(dt);
        break;
      }
      case 'caught': {
        this.rodBend = Math.max(0.08, this.rodBend - dt * 0.4);
        if (this.time - this.caughtAt > 3.4) {
          this.phase = 'aim'; this.bobber = null; this.lastCatch = null;
        }
        break;
      }
      case 'banner': {
        if (this.time >= this.bannerUntil) this.phase = 'aim';
        break;
      }
      default: break;
    }
    if (this.phase === 'aim') this.rodBend = Math.max(0.06, this.rodBend - dt * 1.4);
  }

  // --- Screenshot scenes (real state, posed) --------------------------------
  // ?shot=cover|catch|shop|title builds a truthful mid-game moment from the
  // same state the player would reach: catches in the log, coins counted, a
  // rare fish on the line. Nothing here is drawn that gameplay cannot draw.

  poseShot(name) {
    this.screen = 'play';
    this.dayIndex = 2;
    this.coins = 186;
    this.totalEarned = 512;
    this.upgrades = { rod: 1, line: 1, lure: 1, lantern: 1 };
    this.startDay();
    this.timeLeft = 64;
    this.earnedToday = 286;
    this.catchesToday = 8;
    this.landed = 8;
    this.hooked = 10;
    this.combo = 2;
    const mk = (id, weight, value, grade) => {
      const species = SPECIES.find((s) => s.id === id);
      return { species, weight, value, rarity: species.rarity, grade, day: 3, zone: 'Channel', isBest: false };
    };
    this.log = [
      mk('stormbass', 3.4, 48, 'perfect'),
      mk('copperkoi', 1.9, 31, 'good'),
      mk('sunscale', 1.2, 17, 'perfect'),
      mk('reedperch', 0.8, 9, 'good'),
    ];
    this.bestCatch = this.log[0];

    if (name === 'title') { this.screen = 'title'; return; }
    if (name === 'shop') { this.screen = 'shop'; this.earnedToday = 468; this.catchesToday = 11; this.landed = 11; return; }
    if (name === 'catch') {
      const species = SPECIES.find((s) => s.id === 'mooncarp');
      this.lastCatch = { species, weight: 4.6, value: 96, rarity: 3, grade: 'perfect', day: 3, zone: 'Moon Deep', isBest: true };
      this.log.unshift(this.lastCatch);
      this.bestCatch = this.lastCatch;
      this.coins = 282; this.earnedToday = 382; this.catchesToday = 9; this.landed = 9;
      this.phase = 'caught';
      this.caughtAt = this.time;
      this.bobber = { x: PIER_X + 96, y: WATER_Y, landed: true, dip: 0 };
      this.rodBend = 0.3;
      return;
    }
    // cover / fight: a Moon Carp mid-surge, line taut, tension in the green.
    const species = SPECIES.find((s) => s.id === 'mooncarp');
    this.currentZone = ZONES[2];
    this.aimX = 1010;
    this.bobber = { x: 842, y: WATER_Y, landed: true, dip: 0.4 };
    this.hookedFish = { species, weight: 4.6, grade: 'perfect', x: 842, y: WATER_Y + 34, dir: 1, phase: 1.2 };
    this.phase = 'fight';
    this.distance = 52;
    this.tension = 63;
    this.surge = { state: 'surge', until: this.time + 30 };
    this.surgeState = 'surge';
    this.rodBend = 0.72;
    this.reelHeld = true;
  }
}

export { clamp, lerp, W };
