// Link to a KISSJ registration: reading the link, remembering it, reporting completion, and the texts around it.
// No DOM access here.

export const ALLOWED_APIS = [
  'https://kissj.net', 'https://www.kissj.net', 'https://staging.kissj.net', 'http://localhost:8080',
];
export const REQUEST_TIMEOUT_MS = 10000;

const TOKEN_PATTERN = /^[0-9a-f]{64}$/;
const PREFIX_TOKEN_LENGTH = 16;

// ---------- link ----------

function isValidLink(token, api) {
  return typeof token === 'string' && TOKEN_PATTERN.test(token) && ALLOWED_APIS.includes(api);
}

export function parseLink(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const token = params.get('token');
  if (token === null) return { kind: 'none' };
  const api = params.get('api');
  if (!isValidLink(token, api)) return { kind: 'invalid' };
  return { kind: 'ok', token, api };
}

// ---------- storage ----------

export function storagePrefix(eventId, token = null) {
  const base = `sfh:${eventId}`;
  return token === null ? base : `${base}:${token.slice(0, PREFIX_TOKEN_LENGTH)}`;
}

function readItem(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeItem(storage, key, value) {
  try {
    storage.setItem(key, value);
  } catch {}
}

function removeItem(storage, key) {
  try {
    storage.removeItem(key);
  } catch {}
}

const linkKey = (eventId) => `${storagePrefix(eventId)}:link`;

export function rememberLink(storage, eventId, link) {
  writeItem(storage, linkKey(eventId), JSON.stringify({ token: link.token, api: link.api }));
}

export function recallLink(storage, eventId) {
  const stored = readItem(storage, linkKey(eventId));
  if (stored === null) return null;
  try {
    const { token, api } = JSON.parse(stored);
    return isValidLink(token, api) ? { token, api } : null;
  } catch {
    return null;
  }
}

export function forgetLink(storage, eventId) {
  removeItem(storage, linkKey(eventId));
}

// ---------- KISSJ calls ----------

function toDeal(body) {
  return { eventName: body.eventName, name: body.name, isDone: body.isDone };
}

function isDealBody(body) {
  return body !== null
    && typeof body === 'object'
    && typeof body.eventName === 'string'
    && typeof body.name === 'string'
    && typeof body.isDone === 'boolean';
}

async function toResult(response) {
  let body;
  try {
    body = await response.json();
  } catch {
    return { kind: 'unreachable' };
  }
  if (body === null || typeof body !== 'object') return { kind: 'unreachable' };
  if (response.status === 200 && typeof body.slug === 'string' && body.slug !== 'sfh') return { kind: 'invalid' };
  if (response.status === 200 && body.slug === 'sfh' && isDealBody(body)) return { kind: 'ok', deal: toDeal(body) };
  if (response.status === 404 && body.error === 'unknownToken') return { kind: 'invalid' };
  return { kind: 'unreachable' };
}

function timeoutSignal() {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  return controller.signal;
}

async function callDeal(url, options, fetchImpl) {
  try {
    const response = await fetchImpl(url, { ...options, signal: timeoutSignal() });
    return await toResult(response);
  } catch {
    return { kind: 'unreachable' };
  }
}

export function fetchDeal(link, fetchImpl = fetch) {
  return callDeal(`${link.api}/v3/deal/${link.token}`, { method: 'GET' }, fetchImpl);
}

export function reportCompletion(link, fetchImpl = fetch) {
  return callDeal(`${link.api}/v3/deal/${link.token}/completion`, { method: 'POST' }, fetchImpl);
}

// ---------- session ----------

const notLinked = (kind, eventId, api = null) => ({
  kind, prefix: storagePrefix(eventId), link: null, deal: null, pending: false, api,
});

export function registrationUrl(session, fallbackUrl) {
  if (session.api === null) return fallbackUrl;
  return `${session.api}${new URL(fallbackUrl).pathname}`;
}

function chooseLink(hash, storage, eventId) {
  const parsed = parseLink(hash);
  if (parsed.kind === 'invalid') return { kind: 'invalid' };
  if (parsed.kind === 'ok') return { kind: 'linked', link: { token: parsed.token, api: parsed.api }, fromAddress: true };
  const remembered = recallLink(storage, eventId);
  return remembered === null ? { kind: 'none' } : { kind: 'linked', link: remembered, fromAddress: false };
}

function forgetIfRemembered(storage, eventId, link) {
  const remembered = recallLink(storage, eventId);
  if (remembered !== null && remembered.token === link.token) forgetLink(storage, eventId);
}

export async function openSession({ hash, storage, eventId, fetchImpl = fetch }) {
  const chosen = chooseLink(hash, storage, eventId);
  if (chosen.kind !== 'linked') return notLinked(chosen.kind, eventId);

  const { link } = chosen;
  const prefix = storagePrefix(eventId, link.token);
  const wasPending = readItem(storage, `${prefix}:pending`) !== null;
  const result = wasPending ? await reportCompletion(link, fetchImpl) : await fetchDeal(link, fetchImpl);

  if (result.kind === 'invalid') {
    forgetIfRemembered(storage, eventId, link);
    return notLinked('invalid', eventId, link.api);
  }
  if (chosen.fromAddress) rememberLink(storage, eventId, link);
  if (result.kind === 'unreachable') {
    return { kind: 'linked', prefix, link, deal: null, pending: wasPending, api: link.api };
  }

  removeItem(storage, `${prefix}:pending`);
  if (result.deal.isDone) writeItem(storage, `${prefix}:done`, 'true');
  return { kind: 'linked', prefix, link, deal: result.deal, pending: false, api: link.api };
}

// ---------- end of a run ----------

export async function finishRun(session, storage, fetchImpl = fetch) {
  if (session.kind !== 'linked') return 'demo';
  if (session.deal !== null && session.deal.isDone) return 'recorded';

  writeItem(storage, `${session.prefix}:pending`, 'true');
  const result = await reportCompletion(session.link, fetchImpl);
  if (result.kind !== 'ok') return 'failed';
  session.deal = result.deal;
  session.pending = false;
  removeItem(storage, `${session.prefix}:pending`);
  writeItem(storage, `${session.prefix}:done`, 'true');
  return 'recorded';
}

// ---------- texts ----------

const NOT_RECORDED = 'Tenhle průchod se ti nezapíše. Aby se ti trénink započítal, otevři ho tlačítkem ve své registraci.';
const DEMO_LABEL = 'Projít jen na zkoušku';
const OPEN_REGISTRATION = 'Otevřít registraci';
const CHECK_REGISTRATION = 'Zkontrolovat v registraci';

export function startNotice(session) {
  if (session.kind === 'none') {
    return { text: NOT_RECORDED, note: null, registration: true, startLabel: DEMO_LABEL };
  }
  if (session.kind === 'invalid') {
    return {
      text: 'Odkaz neplatí. Otevři trénink znovu tlačítkem ve své registraci.',
      note: null,
      registration: true,
      startLabel: DEMO_LABEL,
    };
  }
  if (session.deal === null && session.pending) {
    return {
      text: 'Splnění se nepodařilo zapsat do registrace. Zkusíme to znovu, až trénink příště otevřeš.',
      note: null,
      registration: false,
      startLabel: 'Projít znovu',
    };
  }
  if (session.deal === null) {
    return {
      text: 'Registraci se teď nepodařilo načíst. Splnění zkusíme zapsat na konci.',
      note: null,
      registration: false,
      startLabel: null,
    };
  }
  const { eventName, name, isDone } = session.deal;
  // KISSJ sends a nickname or a first name in the nominative, so the greeting must not need the vocative.
  const greeting = name === '' ? 'Ahoj!' : `Ahoj! Hraješ jako ${name}.`;
  const note = name === '' ? null : `Nejsi ${name}? Otevři trénink odkazem ze své registrace.`;
  if (isDone) {
    return {
      text: `${greeting} Trénink máš splněný a zapsaný v registraci na akci ${eventName}. Můžeš si ho projít znovu.`,
      note,
      registration: false,
      startLabel: 'Projít znovu',
    };
  }
  return {
    text: `${greeting} Procházíš trénink pro akci ${eventName}. Na konci se splnění zapíše do registrace.`,
    note,
    registration: false,
    startLabel: null,
  };
}

export function endNotice(session, outcome) {
  if (outcome === 'sending') {
    return {
      text: 'Zapisuji splnění do registrace…', registrationLabel: null, success: false, seal: false, retry: false,
    };
  }
  if (outcome === 'recorded') {
    const eventName = session.deal === null ? '' : session.deal.eventName;
    return {
      text: `Zapsáno. Splnění tréninku máš v registraci na akci ${eventName}. Mrkni tam, jestli je všechno zapsané správně.`,
      registrationLabel: CHECK_REGISTRATION,
      success: true,
      seal: false,
      retry: false,
    };
  }
  if (outcome === 'failed') {
    return {
      text: 'Splnění se nepodařilo zapsat do registrace. Zkusíme to znovu, až trénink příště otevřeš.',
      registrationLabel: null,
      success: false,
      seal: true,
      retry: true,
    };
  }
  return { text: NOT_RECORDED, registrationLabel: OPEN_REGISTRATION, success: false, seal: false, retry: false };
}
