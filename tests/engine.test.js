import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DAYS, SLOTS, SLOT_SIZE, cardsForEvent, invalidEventTags, simulate,
  fillWords, unknownWords, twinProblems, neverDrawn,
} from '../js/engine.js';
import { EVENTS } from '../js/events.js';

const card = (id, extra = {}) => ({ id, day: 1, slot: 'morning', ...extra });
const ids = (cards) => cards.map((c) => c.id);

test('cardsForEvent keeps cards without an events tag for every event', () => {
  const deck = [card('shared')];
  assert.deepEqual(ids(cardsForEvent(deck, 'navigamus')), ['shared']);
  assert.deepEqual(ids(cardsForEvent(deck, 'obrok')), ['shared']);
});

test('cardsForEvent drops cards tagged for other events only', () => {
  const deck = [card('shared'), card('boat', { events: ['navigamus'] }), card('rover', { events: ['obrok'] })];
  assert.deepEqual(ids(cardsForEvent(deck, 'navigamus')), ['shared', 'boat']);
  assert.deepEqual(ids(cardsForEvent(deck, 'obrok')), ['shared', 'rover']);
});

test('cardsForEvent keeps a card tagged for several events in each of them', () => {
  const deck = [card('both', { events: ['navigamus', 'obrok'] })];
  assert.deepEqual(ids(cardsForEvent(deck, 'obrok')), ['both']);
});

test('invalidEventTags reports unknown event ids, empty lists and non-lists', () => {
  const deck = [
    card('ok', { events: ['navigamus'] }),
    card('untagged'),
    card('typo', { events: ['navigamsu'] }),
    card('empty', { events: [] }),
    card('string', { events: 'navigamus' }),
  ];
  assert.deepEqual(ids(invalidEventTags(deck, ['navigamus', 'obrok'])), ['typo', 'empty', 'string']);
});

// ---------- words that differ between events ----------

// A placeholder may hold a preposition too: „s posádkou“ but „se skupinou“.
const WORDS = { 'posádka': 'skupina', 'posádky': 'skupiny', 's posádkou': 'se skupinou' };

test('fillWords puts the event word in place of every placeholder, in every text of a card', () => {
  const deck = [card('a', {
    character: 'Kuba (z tvé {posádky})',
    text: 'Tvoje {posádka} má službu.',
    left: { label: 'Jdu {s posádkou}.', effect: { crew: 5 }, logChoice: 'Bez {posádky} to nejde.' },
    right: { label: 'Nejdu.' },
    log: 'Vedoucí {posádky} ví víc.',
  })];
  assert.deepEqual(fillWords(deck, WORDS), [card('a', {
    character: 'Kuba (z tvé skupiny)',
    text: 'Tvoje skupina má službu.',
    left: { label: 'Jdu se skupinou.', effect: { crew: 5 }, logChoice: 'Bez skupiny to nejde.' },
    right: { label: 'Nejdu.' },
    log: 'Vedoucí skupiny ví víc.',
  })]);
});

test('fillWords keeps the capital letter of a placeholder that starts a sentence', () => {
  assert.equal(fillWords([card('a', { text: '{Posádka} Albatros odjíždí.' })], WORDS)[0].text, 'Skupina Albatros odjíždí.');
});

test('fillWords leaves the cards it was given unchanged', () => {
  const deck = [card('a', { text: 'Tvoje {posádka}.' })];
  fillWords(deck, WORDS);
  assert.equal(deck[0].text, 'Tvoje {posádka}.');
});

test('fillWords leaves a placeholder it does not know as it is', () => {
  assert.equal(fillWords([card('a', { text: 'Tvoje {posadka}.' })], WORDS)[0].text, 'Tvoje {posadka}.');
});

test('unknownWords lists the placeholders that the word list does not cover', () => {
  const deck = [
    card('ok', { text: '{Posádka} a {posádky}.' }),
    card('typo', { text: 'Tvoje {posadka}.', left: { label: 'S {posádkami}.' } }),
  ];
  assert.deepEqual(unknownWords(deck, WORDS), [{ id: 'typo', words: ['posadka', 'posádkami'] }]);
});

// ---------- twins: an event-own card and its counterpart in the other event ----------

const own = (id, event, twin, extra = {}) => card(id, {
  events: [event], twin, required: false, intended: 'right',
  left: { label: 'L', effect: { safety: -20, trust: 5 } }, right: { label: 'R', effect: { crew: -5 } }, ...extra,
});

test('twinProblems accepts a pair that differs only in its story', () => {
  const deck = [card('shared'), own('boat', 'navigamus', 'rope'), own('rope', 'obrok', 'boat', { topic: 'other', text: 'Jiný příběh.' })];
  assert.deepEqual(twinProblems(deck), []);
});

test('twinProblems reports an event-own card without a twin', () => {
  const deck = [card('boat', { events: ['navigamus'] })];
  assert.deepEqual(twinProblems(deck).map((p) => p.id), ['boat']);
});

test('twinProblems reports a twin that does not exist, is in the same event, or does not point back', () => {
  assert.deepEqual(twinProblems([own('boat', 'navigamus', 'ghost')]).map((p) => p.id), ['boat']);
  assert.deepEqual(twinProblems([own('a', 'navigamus', 'b'), own('b', 'navigamus', 'a')]).map((p) => p.id), ['a', 'b']);
  assert.deepEqual(
    twinProblems([own('a', 'navigamus', 'b'), own('b', 'obrok', 'c'), own('c', 'navigamus', 'b')]).map((p) => p.id),
    ['a'],
  );
});

for (const [what, change] of Object.entries({
  day: { day: 2 },
  slot: { slot: 'night' },
  'required mark': { required: true },
  'intended side': { intended: 'left' },
  'left effect': { left: { label: 'L', effect: { safety: -25, trust: 5 } } },
  'right effect': { right: { label: 'R', effect: {} } },
})) {
  test(`twinProblems reports twins with a different ${what}`, () => {
    const deck = [own('boat', 'navigamus', 'rope'), own('rope', 'obrok', 'boat', change)];
    assert.deepEqual(twinProblems(deck).map((p) => p.id), ['boat', 'rope']);
  });
}

test('twinProblems accepts the same effect written in another order', () => {
  const deck = [
    own('boat', 'navigamus', 'rope'),
    own('rope', 'obrok', 'boat', { left: { label: 'L', effect: { trust: 5, safety: -20 } } }),
  ];
  assert.deepEqual(twinProblems(deck), []);
});

test('twinProblems accepts chains whose flags are set and required by twins', () => {
  const deck = [
    own('vest', 'navigamus', 'boots', { left: { label: 'L', effect: {}, set: ['no-vest'] } }),
    own('boots', 'obrok', 'vest', { left: { label: 'L', effect: {}, set: ['no-boots'] } }),
    own('fall', 'navigamus', 'cut', { requires: ['no-vest'] }),
    own('cut', 'obrok', 'fall', { requires: ['no-boots'] }),
  ];
  assert.deepEqual(twinProblems(deck), []);
});

test('twinProblems reports a twin that sets no flag where the other one does', () => {
  const deck = [
    own('vest', 'navigamus', 'boots', { left: { label: 'L', effect: { safety: -20, trust: 5 }, set: ['no-vest'] } }),
    own('boots', 'obrok', 'vest'),
  ];
  assert.deepEqual(twinProblems(deck).map((p) => p.id), ['vest', 'boots']);
});

test('twinProblems reports a twin whose condition is not the counterpart of the other one', () => {
  const deck = [
    own('vest', 'navigamus', 'boots', { left: { label: 'L', effect: { safety: -20, trust: 5 }, set: ['no-vest'] } }),
    own('boots', 'obrok', 'vest', { left: { label: 'L', effect: { safety: -20, trust: 5 }, set: ['no-boots'] } }),
    own('fall', 'navigamus', 'cut', { requires: ['no-vest'] }),
    own('cut', 'obrok', 'fall'),
  ];
  assert.deepEqual(twinProblems(deck).map((p) => p.id), ['fall', 'cut']);
});

// ---------- the real deck ----------

const required = (id, extra = {}) => card(id, { required: true, ...extra });
const fullSlot = [required('r1'), required('r2'), required('r3')];

test('neverDrawn reports an optional card in a slot that required cards fill up', () => {
  assert.deepEqual(neverDrawn([...fullSlot, card('extra')]), ['extra']);
});

test('neverDrawn accepts an optional card where required cards leave room', () => {
  assert.deepEqual(neverDrawn([required('r1'), required('r2'), card('extra')]), []);
  assert.deepEqual(neverDrawn([...fullSlot, card('extra', { slot: 'night' })]), []);
  assert.deepEqual(neverDrawn([...fullSlot, card('extra', { day: 2 })]), []);
});

test('neverDrawn accepts a chained card in a full slot, because chained cards are always drawn', () => {
  const start = card('start', { slot: 'night', left: { set: ['went'] } });
  assert.deepEqual(neverDrawn([...fullSlot, start, card('next', { requires: ['went'] })]), []);
});

test('neverDrawn reports a chained card whose flag only a never-drawn card sets', () => {
  const start = card('start', { right: { set: ['went'] } });
  const next = card('next', { day: 2, requires: ['went'] });
  const last = card('last', { day: 3, requires: ['on'] });
  assert.deepEqual(neverDrawn([...fullSlot, start, { ...next, left: { set: ['on'] } }, last]), ['start', 'next', 'last']);
});

test('neverDrawn accepts a chained card when a card that can be drawn sets its flag too', () => {
  const start = card('start', { right: { set: ['went'] } });
  const other = card('other', { slot: 'night', left: { set: ['went'] } });
  assert.deepEqual(neverDrawn([...fullSlot, start, other, card('next', { day: 2, requires: ['went'] })]), ['start']);
});

const allCards = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url), 'utf8'));
// What the player of one event reads: that event's cards with that event's words filled in.
const deckFor = (eventId) => fillWords(cardsForEvent(allCards, eventId), EVENTS[eventId].words);
const texts = (c) => JSON.stringify([c.character, c.text, c.left, c.right, c.log]);

test('every event gives a word for the same placeholders', () => {
  const lists = Object.values(EVENTS).map((ev) => Object.keys(ev.words).sort());
  for (const list of lists) assert.deepEqual(list, lists[0]);
});

test('every placeholder in cards.json has a word in every event', () => {
  for (const ev of Object.values(EVENTS)) assert.deepEqual(unknownWords(allCards, ev.words), [], ev.id);
});

test('every card of one event has a twin with the same numbers in the other event', () => {
  assert.deepEqual(twinProblems(allCards), []);
});

test('cards for every event name the unit only through a placeholder', () => {
  const shared = allCards.filter((c) => !('events' in c));
  const bare = shared.filter((c) => /posádk|posádc|posádek/i.test(texts(c).replace(/\{[^{}]+\}/g, '')));
  assert.deepEqual(ids(bare), []);
});

test('both events play the same number of cards, between 95 and 110', () => {
  const sizes = Object.keys(EVENTS).map((id) => deckFor(id).length);
  assert.equal(new Set(sizes).size, 1, `sizes ${sizes}`);
  assert.ok(sizes[0] >= 95 && sizes[0] <= 110, `size ${sizes[0]}`);
});

// On Obrok every participant plays, the 15-year-olds too, so no Obrok text may put the player
// in charge of children or use the words of a water-scout crew.
test('obrok: no card speaks of children or of a crew', () => {
  assert.deepEqual(ids(deckFor('obrok').filter((c) => /(?<!\p{L})(dět|dít)|posádk|posádc|posádek/iu.test(texts(c)))), []);
});

test('obrok: a preposition before „skupina“ has its long form', () => {
  assert.deepEqual(ids(deckFor('obrok').filter((c) => /(^|[^\p{L}])[szkv] skupin/iu.test(texts(c)))), []);
});

test('every events tag in cards.json names a known event', () => {
  assert.deepEqual(ids(invalidEventTags(allCards, Object.keys(EVENTS))), []);
});

test('Obrok gets no water cards, Navigamus keeps them', () => {
  assert.deepEqual(ids(deckFor('obrok').filter((c) => c.topic === 'water')), []);
  assert.equal(deckFor('navigamus').filter((c) => c.topic === 'water').length, 8);
});

// Texts are reused for every edition of an event, so they must not name where it is held.
const PLACE = /Hlučín|Josefov|Ostrav|Pra(ha|ze|hy|hou)\b|jeze[rř]/i;
const endingsFor = (eventId) => JSON.parse(readFileSync(new URL(EVENTS[eventId].endings), 'utf8'));
const mentions = (items, pattern) => items.filter((x) => pattern.test(JSON.stringify(x))).map((x) => x.id);
const OTHER_EVENT_NAME = { navigamus: /Obrok/i, obrok: /Navigam/i };

test('no card names a place', () => {
  assert.deepEqual(mentions(allCards, PLACE), []);
});

for (const eventId of Object.keys(EVENTS)) {
  test(`${eventId}: endings and event labels name no place`, () => {
    const { id, registrationUrl, css, cards, endings, ...labels } = EVENTS[eventId];
    assert.deepEqual(mentions([...endingsFor(eventId), { id: 'event labels', ...labels }], PLACE), []);
  });

  test(`${eventId}: no card or ending names the other event`, () => {
    assert.deepEqual(mentions([...deckFor(eventId), ...endingsFor(eventId)], OTHER_EVENT_NAME[eventId]), []);
  });

  test(`${eventId}: every topic in the deck has a required card`, () => {
    const deck = deckFor(eventId);
    const missing = [...new Set(deck.map((c) => c.topic))].filter((t) => !deck.some((c) => c.topic === t && c.required));
    assert.deepEqual(missing, []);
  });
}

for (const eventId of Object.keys(EVENTS)) {
  test(`${eventId}: every required flag is set by a card in the same deck`, () => {
    const deck = deckFor(eventId);
    const set = new Set(deck.flatMap((c) => [...(c.left.set || []), ...(c.right.set || [])]));
    const dangling = deck.filter((c) => (c.requires || []).some((f) => !set.has(f)));
    assert.deepEqual(ids(dangling), []);
  });

  test(`${eventId}: every slot has at least ${SLOT_SIZE} unconditional cards`, () => {
    const deck = deckFor(eventId);
    for (const d of DAYS) for (const s of SLOTS) {
      const n = deck.filter((c) => c.day === d && c.slot === s && !(c.requires || []).length).length;
      assert.ok(n >= SLOT_SIZE, `day ${d} ${s}: only ${n}`);
    }
  });

  test(`${eventId}: a player making the intended choices reaches an ending`, () => {
    let seed = 1;
    const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const intended = (c) => (['left', 'right'].includes(c.intended) ? c.intended : 'left');
    assert.ok(simulate(deckFor(eventId), intended, rng).ending);
  });
}

// drawSlot takes required and chained cards first and fills up to SLOT_SIZE with optional ones,
// so an optional card in a slot with SLOT_SIZE required cards is never drawn.
const requiredInSlot = (deck, c) => deck.filter((x) => x.day === c.day && x.slot === c.slot && x.required).length;

test('the scarf thief story can turn up in every event', () => {
  for (const id of Object.keys(EVENTS)) {
    const deck = deckFor(id);
    const byId = new Map(deck.map((c) => [c.id, c]));
    for (const cardId of ['scarves-vanish', 'zoe-caught']) {
      assert.ok(requiredInSlot(deck, byId.get(cardId)) < SLOT_SIZE, `${id}: required cards leave no room for ${cardId}`);
    }
    const flags = [...(byId.get('zoe-caught').left.set || []), ...(byId.get('zoe-caught').right.set || [])];
    assert.deepEqual(byId.get('zoe-and-sos').requires.filter((f) => !flags.includes(f)), [], `${id}: zoe-and-sos follows zoe-caught`);
  }
});

test('every card of every event can be drawn', () => {
  for (const id of Object.keys(EVENTS)) assert.deepEqual(neverDrawn(deckFor(id)), [], id);
});
