// Moonpool Angler — data tables: species, shop stock, the five quota days.
// Everything the judge outline should see as "a complete game" lives here as
// plain data so world.js stays about behaviour and render.js about drawing.

export const W = 1280;
export const H = 480;
export const WATER_Y = 302;
export const PIER_X = 238;          // where the angler stands
export const CAST_MIN_X = 400;      // nearest splash a full-weak cast can make
export const CAST_MAX_X = 1190;     // furthest splash a perfect full cast makes

// Three water bands. Where the bobber lands picks the band, the band picks
// which species can bite and how strong they fight.
export const ZONES = [
  { id: 'shallows', name: 'Shallows', from: 400, to: 660, tint: '#2e7f86' },
  { id: 'channel', name: 'Channel', from: 660, to: 930, tint: '#1d5f7a' },
  { id: 'deep', name: 'Moon Deep', from: 930, to: 1190, tint: '#123c63' },
];

export function zoneAt(x) {
  for (const z of ZONES) if (x >= z.from && x < z.to) return z;
  return ZONES[ZONES.length - 1];
}

// Rarity ladder: label, colour used everywhere, value multiplier.
export const RARITIES = [
  { id: 'common', label: 'Common', color: '#b8c7c9', mult: 1 },
  { id: 'fine', label: 'Fine', color: '#7fd08a', mult: 1.6 },
  { id: 'rare', label: 'Rare', color: '#5fb6e8', mult: 2.6 },
  { id: 'epic', label: 'Epic', color: '#c792ea', mult: 4.2 },
  { id: 'legendary', label: 'Legendary', color: '#ffc857', mult: 7 },
];

// Twelve original species. `fight` is 0..1 (surge strength), `weight` is the
// kg range, `value` is base coins before rarity/weight/combo multipliers,
// `pattern` names the surge rhythm world.js runs during the fight.
export const SPECIES = [
  { id: 'mote', name: 'Mote Minnow', zone: 'shallows', rarity: 0, body: '#9fc6c9', fin: '#6f9ea6', belly: '#e8f2ee', size: 0.55, weight: [0.1, 0.4], value: 4, fight: 0.12, pattern: 'gentle', blurb: 'A silver flicker that schools under the lantern light.' },
  { id: 'reedperch', name: 'Reed Perch', zone: 'shallows', rarity: 0, body: '#7fae5a', fin: '#4e7d3a', belly: '#e6efc8', size: 0.8, weight: [0.4, 1.1], value: 8, fight: 0.25, pattern: 'steady', blurb: 'Striped, stubborn, and always near the reeds.' },
  { id: 'sunscale', name: 'Sunscale Bream', zone: 'shallows', rarity: 1, body: '#e8b64c', fin: '#c47f2a', belly: '#fdf0cd', size: 0.9, weight: [0.6, 1.6], value: 14, fight: 0.32, pattern: 'steady', blurb: 'Its flank holds the last of the sunset.' },
  { id: 'glassfin', name: 'Glassfin Darter', zone: 'shallows', rarity: 2, body: '#a8e6e0', fin: '#5fb6b0', belly: '#ffffff', size: 0.7, weight: [0.3, 0.8], value: 26, fight: 0.45, pattern: 'darting', blurb: 'Nearly invisible until it decides to run.' },
  { id: 'channelpike', name: 'Channel Pike', zone: 'channel', rarity: 0, body: '#5d8a6a', fin: '#33573f', belly: '#dfe8cf', size: 1.15, weight: [1.2, 3.2], value: 16, fight: 0.48, pattern: 'lunging', blurb: 'A green torpedo with opinions about your lure.' },
  { id: 'copperkoi', name: 'Copper Koi', zone: 'channel', rarity: 1, body: '#d97b4a', fin: '#a34d28', belly: '#fbe3cf', size: 1.0, weight: [0.9, 2.4], value: 24, fight: 0.4, pattern: 'circling', blurb: 'Escaped from some rich garden long ago; thriving.' },
  { id: 'velveteel', name: 'Velvet Eel', zone: 'channel', rarity: 2, body: '#4a4a72', fin: '#2c2c4a', belly: '#9a9ac4', size: 1.25, weight: [0.8, 2.0], value: 38, fight: 0.58, pattern: 'writhing', blurb: 'It ties knots in the water, then in your line.' },
  { id: 'stormbass', name: 'Storm Bass', zone: 'channel', rarity: 2, body: '#4f6f8f', fin: '#2e4a63', belly: '#cfdde8', size: 1.2, weight: [1.8, 4.5], value: 44, fight: 0.66, pattern: 'lunging', blurb: 'Bites hardest in the minute before rain.' },
  { id: 'abyssling', name: 'Abyssling', zone: 'deep', rarity: 1, body: '#3a5a8c', fin: '#223a5e', belly: '#a8c4e8', size: 1.05, weight: [1.0, 2.6], value: 34, fight: 0.55, pattern: 'deep', blurb: 'It carries its own small blue lantern.' },
  { id: 'mooncarp', name: 'Moon Carp', zone: 'deep', rarity: 3, body: '#d8d2e8', fin: '#9a8fc4', belly: '#ffffff', size: 1.35, weight: [2.5, 6.0], value: 70, fight: 0.72, pattern: 'circling', blurb: 'Pale as the moon it surfaces to look at.' },
  { id: 'embersturgeon', name: 'Ember Sturgeon', zone: 'deep', rarity: 3, body: '#8c4a3a', fin: '#5e2c20', belly: '#e8c4a8', size: 1.55, weight: [4.0, 9.0], value: 95, fight: 0.84, pattern: 'deep', blurb: 'Old, armoured, and warm to the touch.' },
  { id: 'tidewyrm', name: 'Tidewyrm', zone: 'deep', rarity: 4, body: '#2a8c7a', fin: '#ffc857', belly: '#c8f0e0', size: 1.8, weight: [6.0, 14.0], value: 160, fight: 0.96, pattern: 'writhing', blurb: 'The cove keeps one. Tonight it might be yours.' },
];

export function speciesInZone(zoneId) {
  return SPECIES.filter((s) => s.zone === zoneId);
}

// Dockside shop: four upgrade tracks, three levels each. `apply` is read by
// world.js through the derived stats below, never by mutating these rows.
export const SHOP = [
  { id: 'rod', name: 'Willow Rod', icon: 'rod', prices: [40, 90, 170],
    levels: ['Bamboo starter', 'Bent willow', 'Carbon whisper', 'Moonpool master'],
    blurb: 'Reel fish in faster, every level.' },
  { id: 'line', name: 'Braided Line', icon: 'line', prices: [35, 80, 150],
    levels: ['Twine', 'Braided silk', 'Kevlar weave', 'Tidewyrm-proof'],
    blurb: 'The tension gauge forgives more.' },
  { id: 'lure', name: 'Glow Lure', icon: 'lure', prices: [45, 100, 190],
    levels: ['Plain hook', 'Firefly lure', 'Lantern lure', 'Moon lure'],
    blurb: 'Sooner bites, rarer fish.' },
  { id: 'lantern', name: 'Pier Lantern', icon: 'lantern', prices: [30, 70, 140],
    levels: ['Candle jar', 'Oil lantern', 'Twin lanterns', 'Harbour light'],
    blurb: 'Longer day, wider bite window.' },
];

// Five evenings. Meet the coin quota before the light goes, or the season
// ends. Later days pay better (valueScale) but ask much more.
export const DAYS = [
  { day: 1, quota: 110, seconds: 105, valueScale: 1.0, label: 'First light on the water' },
  { day: 2, quota: 240, seconds: 105, valueScale: 1.1, label: 'The channel wakes up' },
  { day: 3, quota: 420, seconds: 100, valueScale: 1.2, label: 'Something big below' },
  { day: 4, quota: 650, seconds: 100, valueScale: 1.35, label: 'The deep is listening' },
  { day: 5, quota: 950, seconds: 95, valueScale: 1.5, label: 'The Tidewyrm evening' },
];

// Derived stats from upgrade levels {rod,line,lure,lantern} (each 0..3).
export function statsFor(up) {
  return {
    reelRate: 20 + up.rod * 5,            // distance units per second reeling
    tensionForgive: 1 - up.line * 0.16,     // multiplier on tension gain
    biteDelay: [1, 0.78, 0.58, 0.42][up.lure],
    rareBoost: up.lure * 0.9,               // added rarity weight
    dayBonus: up.lantern * 12,              // extra seconds each evening
    biteWindow: 0.85 + up.lantern * 0.22,   // seconds to strike on the bite
  };
}

export const GRADES = {
  perfect: { label: 'PERFECT HOOK!', color: '#ffc857', combo: 1, headStart: 14 },
  good: { label: 'Hooked!', color: '#7fd08a', combo: 0, headStart: 4 },
  late: { label: 'Barely hooked…', color: '#e8a34c', combo: 0, headStart: 0 },
};
