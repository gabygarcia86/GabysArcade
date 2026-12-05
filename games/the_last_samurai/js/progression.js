// Save data (localStorage), upgrade shop and the player stats derived from upgrades.
const SAVE_KEY = 'theLastSamurai.save.v1';
export const LEVEL_COUNT = 10;

export const UPGRADES = [
  // Katana
  { id: 'edge', cat: 'katana', name: 'Tempered Edge', desc: 'Katana damage +10% per rank.', max: 5 },
  { id: 'swift', cat: 'katana', name: 'Swift Strikes', desc: 'Attacks are 6% faster per rank.', max: 4 },
  { id: 'chain', cat: 'katana', name: 'Flowing Chain', desc: 'Adds a spinning cut, then a lunging thrust, to your light combo.', max: 2 },
  { id: 'crush', cat: 'katana', name: 'Crushing Blow', desc: 'Heavy attacks deal 15% more damage per rank and stagger harder.', max: 4 },
  // Defense
  { id: 'vitality', cat: 'defense', name: 'Iron Body', desc: 'Maximum health +15 per rank.', max: 5 },
  { id: 'armor', cat: 'defense', name: 'Hardened Armor', desc: 'Incoming damage -6% per rank.', max: 4 },
  { id: 'guard', cat: 'defense', name: 'Steady Guard', desc: 'Blocking stops 5% more damage per rank and the parry window widens.', max: 4 },
  // Agility
  { id: 'fleet', cat: 'agility', name: 'Fleet Foot', desc: 'Movement speed +5% per rank.', max: 4 },
  { id: 'windstep', cat: 'agility', name: 'Wind Step', desc: 'Dodge distance +12% per rank.', max: 3 },
  { id: 'recovery', cat: 'agility', name: 'Quick Recovery', desc: 'Dodge cooldown -15% per rank.', max: 3 },
  // Special
  { id: 'spirit', cat: 'special', name: 'Spirit Strike', desc: 'Special attack damage +20% per rank.', max: 4 },
  { id: 'focus', cat: 'special', name: 'Inner Focus', desc: 'Ki regenerates 30% faster per rank.', max: 4 },
  { id: 'lasting', cat: 'special', name: 'Lasting Spirit', desc: 'The Spirit Blade lasts 2 seconds longer per rank.', max: 3 },
];
export const CATEGORIES = [
  { id: 'katana', name: 'Katana', kanji: '刀' },
  { id: 'defense', name: 'Defense', kanji: '守' },
  { id: 'agility', name: 'Agility', kanji: '速' },
  { id: 'special', name: 'Spirit', kanji: '魂' },
];

export function upgradeCost(rank) {
  // rank is the rank being bought (1-based).
  return { coins: 120 * rank + 40 * rank * rank, steel: [1, 1, 2, 3, 4][rank - 1] || 4 };
}

function defaults() {
  return {
    version: 1,
    unlocked: 1,
    completed: [],
    best: {}, // level -> { score, rating, time }
    found: {}, // level -> [collectible ids]
    upgrades: {},
    coins: 0,
    steel: 0,
    totalScore: 0,
    campaign: null, // { level, score, time, defeats, kills, startedAt, runId, submitted }
    settings: {
      quality: 'auto', shadows: 'medium', particles: 1, drawDistance: 1, resolution: 1, post: true,
      music: 0.6, sfx: 0.85, sensitivity: 1, invertY: false, fullscreen: true, showFps: false, shake: 1,
      // On-screen controls: global size and transparency, plus per-control positions and sizes.
      touch: { size: 1, opacity: 0.85, forceShow: false, layout: {}, scales: {} },
    },
    leaderboard: { name: '', mine: [] },
    seenIntro: false,
  };
}

export class Progression {
  constructor() {
    this.data = defaults();
    this.load();
  }
  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      const d = defaults();
      this.data = { ...d, ...parsed, settings: { ...d.settings, ...(parsed.settings || {}) }, leaderboard: { ...d.leaderboard, ...(parsed.leaderboard || {}) } };
    } catch (e) {
      console.warn('[save] Could not read the save, starting fresh.', e);
    }
  }
  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch (e) {
      // Storage full or blocked: progress lasts for this session only.
    }
  }
  reset() {
    const keep = { settings: this.data.settings, leaderboard: this.data.leaderboard };
    this.data = { ...defaults(), ...keep };
    this.save();
  }

  get settings() { return this.data.settings; }
  rank(id) { return this.data.upgrades[id] || 0; }

  canBuy(id) {
    const u = UPGRADES.find((x) => x.id === id);
    const r = this.rank(id);
    if (!u || r >= u.max) return false;
    const c = upgradeCost(r + 1);
    return this.data.coins >= c.coins && this.data.steel >= c.steel;
  }
  buy(id) {
    if (!this.canBuy(id)) return false;
    const r = this.rank(id);
    const c = upgradeCost(r + 1);
    this.data.coins -= c.coins;
    this.data.steel -= c.steel;
    this.data.upgrades[id] = r + 1;
    this.save();
    return true;
  }

  // Player stats with upgrades applied.
  stats() {
    const r = (id) => this.rank(id);
    return {
      maxHp: 100 + 15 * r('vitality'),
      dmgMult: 1 + 0.1 * r('edge'),
      atkSpeed: 1 + 0.06 * r('swift'),
      comboLen: 3 + r('chain'),
      heavyMult: 1 + 0.15 * r('crush'),
      heavyStagger: 1 + 0.25 * r('crush'),
      dmgTaken: 1 - 0.06 * r('armor'),
      blockReduce: Math.min(1, 0.8 + 0.05 * r('guard')),
      parryWindow: 0.2 + 0.03 * r('guard'),
      moveMult: 1 + 0.05 * r('fleet'),
      dodgeDist: 1 + 0.12 * r('windstep'),
      dodgeCooldown: 0.55 * (1 - 0.15 * r('recovery')),
      specialMult: 1 + 0.2 * r('spirit'),
      kiRegen: 2.2 * (1 + 0.3 * r('focus')),
      spiritDuration: 6 + 2 * r('lasting'),
    };
  }

  markFound(level, id) {
    const list = this.data.found[level] || (this.data.found[level] = []);
    if (!list.includes(id)) list.push(id);
  }
  isFound(level, id) { return (this.data.found[level] || []).includes(id); }
  foundCount() { return Object.values(this.data.found).reduce((a, l) => a + l.length, 0); }

  completeLevel(level, result) {
    if (!this.data.completed.includes(level)) this.data.completed.push(level);
    this.data.unlocked = Math.max(this.data.unlocked, Math.min(LEVEL_COUNT, level + 1));
    const prev = this.data.best[level];
    if (!prev || result.score > prev.score) this.data.best[level] = { score: result.score, rating: result.rating, time: Math.round(result.time) };
    this.save();
  }

  // ---------------------------------------------------------------- campaign run
  newCampaign() {
    this.data.campaign = { level: 1, score: 0, time: 0, defeats: 0, kills: 0, runId: Math.random().toString(36).slice(2), submitted: 0, startedAt: Date.now() };
    this.save();
    return this.data.campaign;
  }
  get campaign() { return this.data.campaign; }
  endCampaign() {
    this.data.campaign = null;
    this.save();
  }
}
