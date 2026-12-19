// Pure game logic shared by the game (game.js) and the content checker (check.js).
// No DOM access here.

export const METERS = ['safety', 'trust', 'crew', 'energy'];
export const SLOTS = ['morning', 'afternoon', 'evening', 'night'];
export const DAYS = [1, 2, 3, 4];
export const LAST_DAY = DAYS[DAYS.length - 1];
export const START_VALUE = 50;
export const SLOT_SIZE = 3; // minimum cards per slot; required cards may exceed it
export const RESTART_RANGE = [30, 70]; // meters are pulled into this range when a day is retried
export const GOOD_RANGE = [25, 75]; // all meters inside -> "safe harbor" ending
export const NIGHT_REST = 15; // energy regained overnight, so a careful player doesn't burn out by design

export function newState() {
  return {
    day: 1,
    meters: Object.fromEntries(METERS.map((m) => [m, START_VALUE])),
    flags: [],
    seen: [], // ids of cards ever played (all days, all attempts)
    history: [], // { id, side, day } of the choices that count (retried days are dropped)
    checkpoint: null, // snapshot taken at the start of the current day
    perfect: true, // no fall and the intended choice on every card -> secret ending
  };
}

export function snapshot(state) {
  return { day: state.day, meters: { ...state.meters }, flags: [...state.flags], history: [...state.history] };
}

// Restores state to the start-of-day checkpoint.
// On a retry after a fall (`penalty: true`), clears `perfect` and pulls meters into RESTART_RANGE.
export function restoreCheckpoint(state, { penalty = true } = {}) {
  const cp = state.checkpoint;
  if (penalty) state.perfect = false;
  state.day = cp.day;
  state.flags = [...cp.flags];
  state.history = [...(cp.history || [])];
  for (const m of METERS) {
    state.meters[m] = penalty ? clamp(cp.meters[m], RESTART_RANGE[0], RESTART_RANGE[1]) : cp.meters[m];
  }
}

export function startNextDay(state) {
  state.day++;
  state.meters.energy = clamp(state.meters.energy + NIGHT_REST, 0, 100);
}

export function isEligible(card, flags) {
  const has = (f) => flags.includes(f);
  return (card.requires || []).every(has) && !(card.excludes || []).some(has);
}

// The deck one event plays with: cards without an `events` tag belong to every event,
// tagged cards only to the events they list.
export function cardsForEvent(cards, eventId) {
  return cards.filter((c) => !('events' in c) || c.events.includes(eventId));
}

// Cards whose `events` tag is not a non-empty list of known event ids.
// A mistyped id would silently remove the card from every event.
export function invalidEventTags(cards, eventIds) {
  return cards.filter((c) => 'events' in c
    && !(Array.isArray(c.events) && c.events.length && c.events.every((e) => eventIds.includes(e))));
}

// Draws the cards for one slot: all required + all eligible chained cards,
// then random filler up to SLOT_SIZE. `rng` returns a float in [0, 1).
// ---------- words that differ between events ----------
// A card text may hold placeholders such as {posádka} or {s posádkou}. Each event gives its own
// word for every placeholder (events.js), so one shared card reads right on every event.

const PLACEHOLDER = /\{([^{}]+)\}/g;
const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const upperFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function mapTexts(value, fn) {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((v) => mapTexts(v, fn));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapTexts(v, fn)]));
  }
  return value;
}

// The word for one placeholder, or null when the list has none.
// A placeholder that starts with a capital letter gets its word with a capital letter.
function wordFor(key, words) {
  if (Object.hasOwn(words, key)) return words[key];
  const lower = lowerFirst(key);
  return lower !== key && Object.hasOwn(words, lower) ? upperFirst(words[lower]) : null;
}

// Copies of the cards with every known placeholder replaced by the event's word.
export function fillWords(cards, words = {}) {
  return cards.map((c) => mapTexts(c, (text) => text.replace(PLACEHOLDER, (whole, key) => wordFor(key, words) ?? whole)));
}

// Cards with placeholders that the word list does not cover: [{ id, words }].
// The player would see such a placeholder with its braces.
export function unknownWords(cards, words = {}) {
  return cards.map((c) => {
    const found = new Set();
    mapTexts(c, (text) => {
      for (const [, key] of text.matchAll(PLACEHOLDER)) if (wordFor(key, words) === null) found.add(key);
      return text;
    });
    return { id: c.id, words: [...found] };
  }).filter((x) => x.words.length);
}

// ---------- twins ----------
// A card that belongs to one event only (`events`) names its counterpart in the other event (`twin`).
// Twins tell different stories with the same numbers, so every event has the same balance.

const sameEffect = (a = {}, b = {}) => METERS.every((m) => (a[m] || 0) === (b[m] || 0));
const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// Problems with twins: [{ id, problem, fields? }]. `problem` is one of
// 'none' (no twin named), 'missing' (the twin is not in the deck), 'same-event' (the twin is played
// in the same event), 'one-way' (the twin names another card) and 'differs' (`fields` say where).
export function twinProblems(cards) {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const own = cards.filter((c) => 'events' in c);
  const flagsOf = (c, side) => c[side]?.set || [];

  // A flag set by one twin stands for the flag set at the same place by the other twin.
  const counterpart = new Map();
  for (const c of own) {
    const t = byId.get(c.twin);
    if (!t) continue;
    for (const side of ['left', 'right']) {
      flagsOf(c, side).forEach((f, i) => { if (flagsOf(t, side)[i] !== undefined) counterpart.set(f, flagsOf(t, side)[i]); });
    }
  }
  const translated = (flags = []) => flags.map((f) => counterpart.get(f) ?? f).sort();

  const problems = [];
  for (const c of own) {
    const t = byId.get(c.twin);
    const events = Array.isArray(c.events) ? c.events : [];
    if (!c.twin) problems.push({ id: c.id, problem: 'none' });
    else if (!t) problems.push({ id: c.id, problem: 'missing' });
    else if (!Array.isArray(t.events) || t.events.some((e) => events.includes(e))) problems.push({ id: c.id, problem: 'same-event' });
    else if (t.twin !== c.id) problems.push({ id: c.id, problem: 'one-way' });
    else {
      const fields = [];
      for (const f of ['day', 'slot', 'intended']) if (c[f] !== t[f]) fields.push(f);
      if (Boolean(c.required) !== Boolean(t.required)) fields.push('required');
      for (const side of ['left', 'right']) {
        if (!sameEffect(c[side]?.effect, t[side]?.effect)) fields.push(`${side}.effect`);
        if (flagsOf(c, side).length !== flagsOf(t, side).length) fields.push(`${side}.set`);
      }
      for (const f of ['requires', 'excludes']) if (!sameList(translated(c[f]), [...(t[f] || [])].sort())) fields.push(f);
      if (fields.length) problems.push({ id: c.id, problem: 'differs', fields });
    }
  }
  return problems;
}

export function drawSlot(cards, day, slot, flags, usedToday, rng = Math.random) {
  const pool = cards.filter(
    (c) => c.day === day && c.slot === slot && !usedToday.includes(c.id) && isEligible(c, flags),
  );
  const fixed = pool.filter((c) => c.required || (c.requires && c.requires.length));
  const optional = shuffle(pool.filter((c) => !fixed.includes(c)), rng);
  const fill = optional.slice(0, Math.max(0, SLOT_SIZE - fixed.length));
  return shuffle([...fixed, ...fill], rng);
}

export function applyChoice(state, card, side) {
  const choice = card[side];
  if (isRisky(card, side)) state.perfect = false;
  for (const [meter, delta] of Object.entries(choice.effect || {})) {
    state.meters[meter] = clamp(state.meters[meter] + delta, 0, 100);
  }
  for (const f of choice.set || []) {
    if (!state.flags.includes(f)) state.flags.push(f);
  }
  if (!state.seen.includes(card.id)) state.seen.push(card.id);
  state.history.push({ id: card.id, side, day: state.day });
}

// True when the card has an intended side and the player picked the other one.
export function isRisky(card, side) {
  return ['left', 'right'].includes(card.intended) && card.intended !== side;
}

// The choices that pushed `meter` furthest towards `edge` (0 or 100), strongest first.
// `onlyRisky` leaves out intended choices: appropriate steps cost crew or energy by design,
// and listing them as "what led to this" would teach the opposite of what the card meant.
export function topCauses(history, cards, meter, edge, { n = 2, onlyRisky = false } = {}) {
  const byId = cards instanceof Map ? cards : new Map(cards.map((c) => [c.id, c]));
  return history
    .map((h) => {
      const card = byId.get(h.id);
      const delta = ((card?.[h.side].effect || {})[meter] || 0) * (edge === 0 ? -1 : 1);
      return { card, side: h.side, delta };
    })
    .filter((x) => x.card && x.delta > 0 && !(onlyRisky && !isRisky(x.card, x.side)))
    .sort((a, b) => b.delta - a.delta)
    .slice(0, n);
}

// Returns { meter, edge } for the first meter at 0 or 100, otherwise null.
export function checkFall(meters) {
  for (const m of METERS) {
    if (meters[m] <= 0) return { meter: m, edge: 0 };
    if (meters[m] >= 100) return { meter: m, edge: 100 };
  }
  return null;
}

export function goodEndingId(state) {
  const inside = METERS.every((m) => state.meters[m] >= GOOD_RANGE[0] && state.meters[m] <= GOOD_RANGE[1]);
  if (!inside) return 'scarred-harbor';
  return state.perfect ? 'helmsman' : 'safe-harbor';
}

export function fallEndingId(fall) {
  return `${fall.meter}-${fall.edge}`;
}

export function shuffle(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

// Runs one full game with a choice policy; used by the checker to test balance.
// policy(card, state, rng) -> 'left' | 'right'. Returns { ending, falls, played }.
export function simulate(cards, policy, rng = Math.random, maxRetries = 20) {
  const state = newState();
  const falls = [];
  const played = new Set();
  let retries = 0;
  while (state.day <= LAST_DAY) {
    state.checkpoint = snapshot(state);
    let fell = null;
    const usedToday = [];
    for (const slot of SLOTS) {
      if (fell) break;
      for (const card of drawSlot(cards, state.day, slot, state.flags, usedToday, rng)) {
        usedToday.push(card.id);
        played.add(card.id);
        applyChoice(state, card, policy(card, state, rng));
        fell = checkFall(state.meters);
        if (fell) break;
      }
    }
    if (fell) {
      falls.push(fallEndingId(fell));
      if (++retries > maxRetries) return { ending: null, falls, played };
      restoreCheckpoint(state);
      continue;
    }
    if (state.day < LAST_DAY) startNextDay(state);
    else state.day++;
  }
  return { ending: goodEndingId(state), falls, played };
}

// Ids of the cards in one event's deck that no game can draw. drawSlot takes required and chained
// cards first and adds optional ones only up to SLOT_SIZE, so an optional card is lost when required
// cards alone fill its slot. A chained card is lost when only lost cards set a flag it needs.
export function neverDrawn(cards) {
  const requiredIn = (c) => cards.filter((x) => x.day === c.day && x.slot === c.slot && x.required).length;
  const chained = (c) => (c.requires || []).length > 0;
  const lost = new Set(
    cards.filter((c) => !c.required && !chained(c) && requiredIn(c) >= SLOT_SIZE).map((c) => c.id),
  );
  for (let grew = true; grew;) {
    grew = false;
    const reachable = new Set(
      cards.filter((c) => !lost.has(c.id)).flatMap((c) => [...(c.left?.set || []), ...(c.right?.set || [])]),
    );
    for (const c of cards) {
      if (!lost.has(c.id) && (c.requires || []).some((f) => !reachable.has(f))) {
        lost.add(c.id);
        grew = true;
      }
    }
  }
  return cards.filter((c) => lost.has(c.id)).map((c) => c.id);
}
