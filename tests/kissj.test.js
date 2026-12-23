import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_APIS, parseLink, storagePrefix, rememberLink, recallLink, forgetLink,
  fetchDeal, reportCompletion, openSession, finishRun, startNotice, endNotice, registrationUrl,
} from '../js/kissj.js';

const TOKEN_A = '0123456789abcdef'.repeat(4);
const TOKEN_B = 'fedcba9876543210'.repeat(4);
const API = 'https://kissj.net';
const LINK_A = { token: TOKEN_A, api: API };
const LINK_B = { token: TOKEN_B, api: API };
const PREFIX = 'sfh:navigamus';
const PREFIX_A = 'sfh:navigamus:0123456789abcdef';
const LINK_KEY = 'sfh:navigamus:link';
const DEAL_BODY = { slug: 'sfh', eventName: 'Navigamus 2027', name: 'Kuba', isDone: false };
const DONE_BODY = { ...DEAL_BODY, isDone: true };
const DEAL = { eventName: 'Navigamus 2027', name: 'Kuba', isDone: false };
const DONE_DEAL = { ...DEAL, isDone: true };
const UNKNOWN_BODY = { error: 'unknownToken', message: 'x' };
const NO_SESSION = { kind: 'none', prefix: PREFIX, link: null, deal: null, pending: false, api: null };
const INVALID_SESSION = { kind: 'invalid', prefix: PREFIX, link: null, deal: null, pending: false, api: null };
const hashOf = (token, api = API) => `#token=${token}&api=${encodeURIComponent(api)}`;
const linked = (deal, pending = false) => ({ kind: 'linked', prefix: PREFIX_A, link: LINK_A, deal, pending, api: API });

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
  };
}

const throwingStorage = {
  getItem() { throw new Error('denied'); },
  setItem() { throw new Error('denied'); },
  removeItem() { throw new Error('denied'); },
};

function fakeFetch(status, body) {
  const impl = async (url, options = {}) => {
    impl.calls.push({
      url, method: options.method ?? 'GET', headers: options.headers, body: options.body, signal: options.signal,
    });
    return { status, json: async () => { if (body === undefined) throw new SyntaxError('not json'); return body; } };
  };
  impl.calls = [];
  return impl;
}

const failingFetch = async () => { throw new TypeError('Failed to fetch'); };

// ---------- link ----------

test('an address without a token has no link', () => {
  for (const hash of ['', '#', '#foo=bar', '#api=https%3A%2F%2Fkissj.net']) {
    assert.deepEqual(parseLink(hash), { kind: 'none' });
  }
});

test('a link with a token and an allowed api is read', () => {
  assert.deepEqual(ALLOWED_APIS, [
    'https://kissj.net', 'https://www.kissj.net', 'https://staging.kissj.net', 'http://localhost:8080',
  ]);
  for (const api of ALLOWED_APIS) {
    assert.deepEqual(parseLink(hashOf(TOKEN_A, api)), { kind: 'ok', token: TOKEN_A, api });
  }
});

test('a link with a wrong token or a foreign api is invalid', () => {
  const invalid = [
    hashOf(TOKEN_A.toUpperCase()),
    hashOf(TOKEN_A.slice(1)),
    hashOf(`${TOKEN_A}0`),
    hashOf(TOKEN_A, 'https://evil.example'),
    hashOf(TOKEN_A, 'https://kissj.net.evil.example'),
    hashOf(TOKEN_A, 'https://kissj.net/'),
    hashOf(TOKEN_A, 'http://kissj.net'),
    `#token=${TOKEN_A}`,
  ];
  for (const hash of invalid) assert.deepEqual(parseLink(hash), { kind: 'invalid' }, hash);
});

// ---------- storage ----------

test('the storage prefix is per event and per token', () => {
  assert.equal(storagePrefix('navigamus'), PREFIX);
  assert.equal(storagePrefix('navigamus', null), PREFIX);
  assert.equal(storagePrefix('navigamus', TOKEN_A), PREFIX_A);
  assert.equal(storagePrefix('obrok', TOKEN_B), 'sfh:obrok:fedcba9876543210');
});

test('a link is remembered per event and can be forgotten', () => {
  const storage = fakeStorage();
  rememberLink(storage, 'navigamus', LINK_A);
  assert.deepEqual(JSON.parse(storage.data.get(LINK_KEY)), LINK_A);
  assert.deepEqual(recallLink(storage, 'navigamus'), LINK_A);
  assert.equal(recallLink(storage, 'obrok'), null);
  forgetLink(storage, 'navigamus');
  assert.equal(recallLink(storage, 'navigamus'), null);
});

test('a broken or outdated remembered link reads as none', () => {
  assert.equal(recallLink(fakeStorage({ [LINK_KEY]: '{' }), 'navigamus'), null);
  assert.equal(recallLink(fakeStorage({ [LINK_KEY]: '"text"' }), 'navigamus'), null);
  const foreign = JSON.stringify({ token: TOKEN_A, api: 'https://old.example' });
  assert.equal(recallLink(fakeStorage({ [LINK_KEY]: foreign }), 'navigamus'), null);
});

test('missing or throwing storage never throws', () => {
  for (const storage of [null, throwingStorage]) {
    rememberLink(storage, 'navigamus', LINK_A);
    forgetLink(storage, 'navigamus');
    assert.equal(recallLink(storage, 'navigamus'), null);
  }
});

// ---------- KISSJ calls ----------

test('the deal is read by its token', async () => {
  const fetchImpl = fakeFetch(200, DEAL_BODY);
  assert.deepEqual(await fetchDeal(LINK_A, fetchImpl), { kind: 'ok', deal: DEAL });
  assert.equal(fetchImpl.calls.length, 1);
  assert.equal(fetchImpl.calls[0].url, `https://kissj.net/v3/deal/${TOKEN_A}`);
  assert.equal(fetchImpl.calls[0].method, 'GET');
  assert.ok(fetchImpl.calls[0].signal instanceof AbortSignal);
});

test('completion is a POST with no body and no headers', async () => {
  const fetchImpl = fakeFetch(200, DONE_BODY);
  assert.deepEqual(await reportCompletion(LINK_A, fetchImpl), { kind: 'ok', deal: DONE_DEAL });
  assert.equal(fetchImpl.calls.length, 1);
  const { signal, ...call } = fetchImpl.calls[0];
  assert.deepEqual(call, {
    url: `https://kissj.net/v3/deal/${TOKEN_A}/completion`, method: 'POST', headers: undefined, body: undefined,
  });
  assert.ok(signal instanceof AbortSignal);
});

test('an unknown token and a deal that is not sfh are invalid', async () => {
  assert.deepEqual(await fetchDeal(LINK_A, fakeFetch(404, UNKNOWN_BODY)), { kind: 'invalid' });
  assert.deepEqual(await fetchDeal(LINK_A, fakeFetch(200, { ...DEAL_BODY, slug: 'form' })), { kind: 'invalid' });
  assert.deepEqual(await reportCompletion(LINK_A, fakeFetch(404, UNKNOWN_BODY)), { kind: 'invalid' });
  assert.deepEqual(await fetchDeal(LINK_A, fakeFetch(200, { slug: 'form' })), { kind: 'invalid' });
});

test('any other answer means KISSJ was not reachable', async () => {
  const unreachable = [
    fakeFetch(404, undefined),
    fakeFetch(404, { error: 'notFound' }),
    fakeFetch(500, { error: 'unknownToken' }),
    fakeFetch(200, undefined),
    fakeFetch(200, { slug: 'sfh', eventName: 'Navigamus 2027', name: 'Kuba' }),
    fakeFetch(200, null),
    fakeFetch(200, { eventName: 'Navigamus 2027', name: 'Kuba', isDone: false }),
    failingFetch,
  ];
  for (const fetchImpl of unreachable) {
    assert.deepEqual(await fetchDeal(LINK_A, fetchImpl), { kind: 'unreachable' });
    assert.deepEqual(await reportCompletion(LINK_A, fetchImpl), { kind: 'unreachable' });
  }
});

// ---------- session ----------

test('without a link nothing is asked', async () => {
  const fetchImpl = fakeFetch(200, DEAL_BODY);
  const session = await openSession({ hash: '', storage: fakeStorage(), eventId: 'navigamus', fetchImpl });
  assert.deepEqual(session, NO_SESSION);
  assert.equal(fetchImpl.calls.length, 0);
});

test('a link in the address is remembered and opens the deal', async () => {
  const storage = fakeStorage();
  const fetchImpl = fakeFetch(200, DEAL_BODY);
  const session = await openSession({ hash: hashOf(TOKEN_A), storage, eventId: 'navigamus', fetchImpl });
  assert.deepEqual(session, linked(DEAL));
  assert.deepEqual(recallLink(storage, 'navigamus'), LINK_A);
  assert.equal(storage.data.has(`${PREFIX_A}:done`), false);
});

test('a remembered link is used when the address has none', async () => {
  const storage = fakeStorage({ [LINK_KEY]: JSON.stringify(LINK_A) });
  const fetchImpl = fakeFetch(200, DONE_BODY);
  const session = await openSession({ hash: '', storage, eventId: 'navigamus', fetchImpl });
  assert.deepEqual(session, linked(DONE_DEAL));
  assert.equal(fetchImpl.calls[0].url, `https://kissj.net/v3/deal/${TOKEN_A}`);
  assert.equal(storage.data.get(`${PREFIX_A}:done`), 'true');
});

test('an invalid link in the address asks nothing and keeps the remembered link', async () => {
  const storage = fakeStorage({ [LINK_KEY]: JSON.stringify(LINK_A) });
  const fetchImpl = fakeFetch(200, DEAL_BODY);
  const hash = hashOf(TOKEN_B, 'https://evil.example');
  const session = await openSession({ hash, storage, eventId: 'navigamus', fetchImpl });
  assert.deepEqual(session, INVALID_SESSION);
  assert.equal(fetchImpl.calls.length, 0);
  assert.deepEqual(recallLink(storage, 'navigamus'), LINK_A);
});

test('a link that KISSJ refuses is forgotten', async () => {
  const storage = fakeStorage();
  const fetchImpl = fakeFetch(404, UNKNOWN_BODY);
  const session = await openSession({ hash: hashOf(TOKEN_A), storage, eventId: 'navigamus', fetchImpl });
  assert.deepEqual(session, { ...INVALID_SESSION, api: API });
  assert.equal(recallLink(storage, 'navigamus'), null);
});

test('when KISSJ is not reachable the link stays and the deal is unknown', async () => {
  const storage = fakeStorage();
  const session = await openSession({
    hash: hashOf(TOKEN_A), storage, eventId: 'navigamus', fetchImpl: failingFetch,
  });
  assert.deepEqual(session, linked(null));
  assert.deepEqual(recallLink(storage, 'navigamus'), LINK_A);
});

test('a pending report is sent when the person comes back', async () => {
  const storage = fakeStorage({ [LINK_KEY]: JSON.stringify(LINK_A), [`${PREFIX_A}:pending`]: 'true' });
  const fetchImpl = fakeFetch(200, DONE_BODY);
  const session = await openSession({ hash: '', storage, eventId: 'navigamus', fetchImpl });
  assert.deepEqual(session, linked(DONE_DEAL));
  assert.equal(fetchImpl.calls.length, 1);
  assert.equal(fetchImpl.calls[0].method, 'POST');
  assert.equal(storage.data.has(`${PREFIX_A}:pending`), false);
  assert.equal(storage.data.get(`${PREFIX_A}:done`), 'true');
});

test('a pending report that fails again stays pending', async () => {
  const storage = fakeStorage({ [LINK_KEY]: JSON.stringify(LINK_A), [`${PREFIX_A}:pending`]: 'true' });
  const session = await openSession({ hash: '', storage, eventId: 'navigamus', fetchImpl: fakeFetch(500, undefined) });
  assert.deepEqual(session, linked(null, true));
  assert.equal(storage.data.get(`${PREFIX_A}:pending`), 'true');
  assert.deepEqual(startNotice(session), {
    text: 'Splnění se nepodařilo zapsat do registrace. Zkusíme to znovu, až trénink příště otevřeš.',
    note: null,
    registration: false,
    startLabel: 'Projít znovu',
  });
});

test('a link that KISSJ refuses does not wipe the link remembered for another person', async () => {
  const storage = fakeStorage({ [LINK_KEY]: JSON.stringify(LINK_A) });
  const fetchImpl = fakeFetch(404, UNKNOWN_BODY);
  const session = await openSession({ hash: hashOf(TOKEN_B), storage, eventId: 'navigamus', fetchImpl });
  assert.deepEqual(session, { ...INVALID_SESSION, api: API });
  assert.deepEqual(recallLink(storage, 'navigamus'), LINK_A);
});

test('a link works for the page load when storage is missing or throws', async () => {
  for (const storage of [null, throwingStorage]) {
    const session = await openSession({
      hash: hashOf(TOKEN_A), storage, eventId: 'navigamus', fetchImpl: fakeFetch(200, DEAL_BODY),
    });
    assert.deepEqual(session, linked(DEAL));
  }
});

test('a second person on the device gets their own progress', async () => {
  const storage = fakeStorage({ [LINK_KEY]: JSON.stringify(LINK_A), [`${PREFIX_A}:state`]: '{"day":3}' });
  const session = await openSession({
    hash: hashOf(TOKEN_B), storage, eventId: 'navigamus', fetchImpl: fakeFetch(200, DEAL_BODY),
  });
  assert.equal(session.prefix, 'sfh:navigamus:fedcba9876543210');
  assert.deepEqual(session.link, LINK_B);
  assert.deepEqual(recallLink(storage, 'navigamus'), LINK_B);
  assert.equal(storage.data.get(`${PREFIX_A}:state`), '{"day":3}');
});

// ---------- end of a run ----------

test('a run without a link is a demo and reports nothing', async () => {
  const fetchImpl = fakeFetch(200, DONE_BODY);
  assert.equal(await finishRun({ ...NO_SESSION }, fakeStorage(), fetchImpl), 'demo');
  assert.equal(await finishRun({ ...INVALID_SESSION }, fakeStorage(), fetchImpl), 'demo');
  assert.equal(fetchImpl.calls.length, 0);
});

test('a finished run is reported and marked as done', async () => {
  for (const deal of [DEAL, null]) {
    const storage = fakeStorage({ [`${PREFIX_A}:pending`]: 'true' });
    const session = linked(deal);
    const fetchImpl = fakeFetch(200, DONE_BODY);
    assert.equal(await finishRun(session, storage, fetchImpl), 'recorded');
    assert.equal(fetchImpl.calls[0].method, 'POST');
    assert.deepEqual(session.deal, DONE_DEAL);
    assert.equal(storage.data.has(`${PREFIX_A}:pending`), false);
    assert.equal(storage.data.get(`${PREFIX_A}:done`), 'true');
  }
});

test('the run is marked pending before the report is sent', async () => {
  const storage = fakeStorage();
  let pendingAtPost = null;
  const fetchImpl = async () => {
    pendingAtPost = storage.data.get(`${PREFIX_A}:pending`);
    return { status: 200, json: async () => DONE_BODY };
  };
  assert.equal(await finishRun(linked(DEAL), storage, fetchImpl), 'recorded');
  assert.equal(pendingAtPost, 'true');
  assert.equal(storage.data.has(`${PREFIX_A}:pending`), false);
});

test('a deal that is done already is not reported again', async () => {
  const fetchImpl = fakeFetch(200, DONE_BODY);
  assert.equal(await finishRun(linked(DONE_DEAL), fakeStorage(), fetchImpl), 'recorded');
  assert.equal(fetchImpl.calls.length, 0);
});

test('a report that does not get through stays pending', async () => {
  for (const fetchImpl of [failingFetch, fakeFetch(500, undefined), fakeFetch(404, UNKNOWN_BODY)]) {
    const storage = fakeStorage();
    const session = linked(DEAL);
    assert.equal(await finishRun(session, storage, fetchImpl), 'failed');
    assert.equal(storage.data.get(`${PREFIX_A}:pending`), 'true');
    assert.equal(storage.data.has(`${PREFIX_A}:done`), false);
    assert.deepEqual(session.deal, DEAL);
  }
});

test('the end of a run works when storage is missing or throws', async () => {
  for (const storage of [null, throwingStorage]) {
    assert.equal(await finishRun(linked(DEAL), storage, fakeFetch(200, DONE_BODY)), 'recorded');
    assert.equal(await finishRun(linked(DEAL), storage, failingFetch), 'failed');
  }
});

// ---------- texts ----------

const NOT_RECORDED = 'Tenhle průchod se ti nezapíše. Aby se ti trénink započítal, otevři ho tlačítkem ve své registraci.';
const NOT_YOU = 'Nejsi Kuba? Otevři trénink odkazem ze své registrace.';

test('the start says who plays and whether it is recorded', () => {
  assert.deepEqual(startNotice(linked(DEAL)), {
    text: 'Ahoj, Kuba! Procházíš trénink pro akci Navigamus 2027. Až dojdeš do neděle, splnění se ti samo zapíše do registrace.',
    note: NOT_YOU,
    registration: false,
    startLabel: null,
  });
  assert.deepEqual(startNotice(linked(DONE_DEAL)), {
    text: 'Ahoj, Kuba! Trénink máš splněný a zapsaný v registraci na akci Navigamus 2027. Můžeš si ho projít znovu.',
    note: NOT_YOU,
    registration: false,
    startLabel: 'Projít znovu',
  });
  assert.deepEqual(startNotice(linked(null)), {
    text: 'Registraci se teď nepodařilo načíst. Splnění zkusíme zapsat na konci.',
    note: null,
    registration: false,
    startLabel: null,
  });
  assert.deepEqual(startNotice(NO_SESSION), {
    text: NOT_RECORDED, note: null, registration: true, startLabel: 'Projít jen na zkoušku',
  });
  assert.deepEqual(startNotice(INVALID_SESSION), {
    text: 'Odkaz neplatí. Otevři trénink znovu tlačítkem ve své registraci.',
    note: null,
    registration: true,
    startLabel: 'Projít jen na zkoušku',
  });
});

test('the start without a name greets without one', () => {
  assert.deepEqual(startNotice(linked({ ...DEAL, name: '' })), {
    text: 'Ahoj! Procházíš trénink pro akci Navigamus 2027. Až dojdeš do neděle, splnění se ti samo zapíše do registrace.',
    note: null,
    registration: false,
    startLabel: null,
  });
  assert.deepEqual(startNotice(linked({ ...DONE_DEAL, name: '' })), {
    text: 'Ahoj! Trénink máš splněný a zapsaný v registraci na akci Navigamus 2027. Můžeš si ho projít znovu.',
    note: null,
    registration: false,
    startLabel: 'Projít znovu',
  });
});

test('the end says what happened to the report', () => {
  assert.deepEqual(endNotice(linked(DEAL), 'sending'), {
    text: 'Zapisuji splnění do registrace…', registrationLabel: null, success: false, seal: false, retry: false,
  });
  assert.deepEqual(endNotice(linked(DONE_DEAL), 'recorded'), {
    text: 'Zapsáno. Splnění tréninku máš v registraci na akci Navigamus 2027. Mrkni tam, jestli je všechno zapsané správně.',
    registrationLabel: 'Zkontrolovat v registraci',
    success: true,
    seal: false,
    retry: false,
  });
  assert.deepEqual(endNotice(linked(DEAL), 'failed'), {
    text: 'Splnění se nepodařilo zapsat do registrace. Zkusíme to znovu, až trénink příště otevřeš.',
    registrationLabel: null,
    success: false,
    seal: true,
    retry: true,
  });
  assert.deepEqual(endNotice(NO_SESSION, 'demo'), {
    text: NOT_RECORDED, registrationLabel: 'Otevřít registraci', success: false, seal: false, retry: false,
  });
  assert.deepEqual(endNotice(INVALID_SESSION, 'demo'), endNotice(NO_SESSION, 'demo'));
});

// ---------- registration button ----------

const FALLBACK = 'https://kissj.net/v2/event/navigamus27';
const STAGING = 'https://staging.kissj.net';

test('the registration button follows the KISSJ of the link', () => {
  const session = { ...linked(DEAL), api: STAGING };
  assert.equal(registrationUrl(session, FALLBACK), 'https://staging.kissj.net/v2/event/navigamus27');
});

test('the registration button keeps the port of a local KISSJ', () => {
  const session = { ...linked(DEAL), api: 'http://localhost:8080' };
  assert.equal(registrationUrl(session, FALLBACK), 'http://localhost:8080/v2/event/navigamus27');
});

test('without a link the registration button goes to production', () => {
  assert.equal(registrationUrl(NO_SESSION, FALLBACK), FALLBACK);
});

test('a link KISSJ refuses still opens the registration it came from', async () => {
  const session = await openSession({
    hash: hashOf(TOKEN_A, STAGING), storage: fakeStorage(), eventId: 'navigamus',
    fetchImpl: fakeFetch(404, UNKNOWN_BODY),
  });
  assert.equal(session.kind, 'invalid');
  assert.equal(registrationUrl(session, FALLBACK), 'https://staging.kissj.net/v2/event/navigamus27');
});

test('a link with a foreign api sends the registration button to production', async () => {
  const fetchImpl = fakeFetch(200, DEAL_BODY);
  const session = await openSession({
    hash: hashOf(TOKEN_A, 'https://evil.example'), storage: fakeStorage(), eventId: 'navigamus', fetchImpl,
  });
  assert.equal(fetchImpl.calls.length, 0);
  assert.equal(registrationUrl(session, FALLBACK), FALLBACK);
});

test('a remembered link KISSJ refuses still decides the registration button', async () => {
  const storage = fakeStorage({ [LINK_KEY]: JSON.stringify({ token: TOKEN_A, api: STAGING }) });
  const session = await openSession({
    hash: '', storage, eventId: 'navigamus',
    fetchImpl: fakeFetch(404, UNKNOWN_BODY),
  });
  assert.equal(session.kind, 'invalid');
  assert.equal(registrationUrl(session, FALLBACK), 'https://staging.kissj.net/v2/event/navigamus27');
});
