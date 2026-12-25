// Game UI: screens, event skinning, swipe handling, persistence. Rules live in engine.js.
import {
  METERS, SLOTS, LAST_DAY, GOOD_RANGE, newState, snapshot, restoreCheckpoint, drawSlot,
  applyChoice, checkFall, fallEndingId, goodEndingId, startNextDay, isRisky, topCauses, cardsForEvent, fillWords,
} from './engine.js';
import {
  resolveEvent, DAY_NAMES, DAY_NAMES_ACC, SLOT_NAMES, SLOT_ICONS,
  METER_ICONS, METER_NAMES,
} from './events.js';
import { $, el } from './dom.js';
import { parseLink, storagePrefix, openSession, finishRun, startNotice, endNotice, registrationUrl } from './kissj.js';

const SWIPE_THRESHOLD = 90; // px of horizontal drag that commits a choice

let activeEvent = resolveEvent();
let cards = [];
let cardsById = new Map();
let endings = [];
let state = null;
let slotIndex = 0;
let queue = [];
let current = null;
let presented = null; // { left: 'left'|'right', right: 'left'|'right' } mapping shown side -> data side
let usedToday = [];
let busy = false;
let session = {
  kind: 'none', prefix: storagePrefix(activeEvent.id), link: null, deal: null, pending: false, api: null,
};

function storageKey(suffix) {
  return `${session.prefix}:${suffix}`;
}

// ---------- storage (best effort: private mode may throw) ----------

function getStorage() {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function load(key, fallback) {
  try {
    const raw = getStorage()?.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    getStorage()?.setItem(key, JSON.stringify(value));
  } catch {
    /* progress just won't survive a reload */
  }
}

function markEndingFound(id) {
  const key = storageKey('endings');
  const found = load(key, []);
  if (!found.includes(id)) save(key, [...found, id]);
}

function foundText() {
  const found = load(storageKey('endings'), []);
  return found.length ? `Objevené konce: ${found.length} / ${endings.length}` : '';
}

// ---------- shell & event loading ----------

function mountShell() {
  const app = $('app');
  if ($('screen-intro')) return;
  app.innerHTML = `
    <!-- Intro -->
    <section id="screen-intro" class="screen" hidden>
      <div class="panel">
        <header class="masthead">
          <p class="kicker" id="intro-kicker"></p>
          <h1 id="intro-title" tabindex="-1"></h1>
        </header>
        <p id="intro-body"></p>
        <div class="link-status" id="link-status">
          <p id="link-status-text"></p>
          <p class="note" id="link-status-note" hidden></p>
          <a class="button primary" id="link-registration" hidden>Otevřít registraci</a>
        </div>
        <p>Kartu táhni doleva nebo doprava, nebo klepni na volbu.</p>
        <div class="meters" id="intro-meters" aria-hidden="true"></div>
        <ul class="bullets">
          <li><b>Bezpečí</b> - jsou lidé kolem tebe v bezpečí</li>
          <li><b>Důvěra</b> - dá se za tebou přijít</li>
          <li><b>Parta</b> - vztahy s ostatními</li>
          <li><b>Energie</b> - kolik máš sil</li>
        </ul>
        <p>Pozor: ani prázdný, ani přetékající ukazatel nevěstí nic dobrého.</p>
        <p class="subhead">Na akci ti pomůžou</p>
        <ul class="bullets">
          <li><b>SOS</b> (Skautská ochranná služba) - kvůli bezpečí</li>
          <li><b id="service-health">SZT</b> (Skautský záchranný tým) - kvůli zdraví</li>
          <li><b>Uši pro duši</b> - když je těžko na duši</li>
          <li><b>Infostan</b> a <b id="service-info">registrace</b> - pro všechno ostatní</li>
        </ul>
        <p class="note warning-note">Hra obsahuje situace týkající se alkoholu, šikany, nevhodného chování a zneužívání. Pokud tě něco z toho tíží, zavolej na Skautskou krizovou linku <a href="tel:+420737205520">737 205 520</a> (nonstop) nebo napiš na <a href="mailto:poradna@skaut.cz">poradna@skaut.cz</a>.</p>
        <div class="actions">
          <button id="btn-continue" class="primary" hidden></button>
          <button id="btn-new" class="primary"></button>
        </div>
        <p id="found-intro" class="found"></p>
      </div>
    </section>

    <!-- Game -->
    <section id="screen-game" class="screen" hidden>
      <header class="meters" id="meters"></header>
      <p class="when" id="when"></p>
      <div class="stage">
        <article class="card" id="card" tabindex="0" aria-live="polite">
          <p class="choice-hint" id="choice-hint"></p>
          <p class="character" id="character"></p>
          <p class="text" id="text"></p>
        </article>
      </div>
      <div class="choices">
        <button id="btn-left" class="choice"></button>
        <button id="btn-right" class="choice"></button>
      </div>
    </section>

    <!-- Daily log -->
    <section id="screen-log" class="screen" hidden>
      <div class="panel">
        <p class="kicker" id="log-kicker"></p>
        <h2 id="log-title" tabindex="-1"></h2>
        <ol id="log-list" class="log"></ol>
        <div class="actions"><button id="btn-log-next" class="primary"></button></div>
      </div>
    </section>

    <!-- Ending (fall or good) -->
    <section id="screen-ending" class="screen" hidden>
      <div class="panel">
        <p class="ending-icon" id="ending-icon" aria-hidden="true"></p>
        <p class="kicker" id="ending-kicker"></p>
        <h2 id="ending-title" tabindex="-1"></h2>
        <p id="ending-text"></p>
        <p id="ending-near" class="near" hidden></p>
        <div id="ending-causes" class="causes" hidden>
          <p class="subhead">Co k tomu vedlo</p>
          <ol id="causes-list" class="log"></ol>
        </div>
        <div class="debrief">
          <p class="subhead" id="ending-debrief-heading"></p>
          <p id="ending-debrief"></p>
        </div>
        <div class="link-status" id="report" hidden>
          <p id="report-text" role="status" tabindex="-1"></p>
          <a class="button primary" id="report-registration" hidden></a>
          <button id="btn-report-retry" hidden>Zkusit znovu</button>
        </div>
        <div id="seal" class="seal" hidden>
          <p class="subhead" id="seal-title"></p>
          <p class="seal-code" id="seal-code"></p>
          <p class="note">Kód ukaž organizátorům, zapíšou ti splnění ručně.</p>
        </div>
        <p id="found-ending" class="found"></p>
        <div class="actions"><button id="btn-ending-next" class="primary"></button></div>
      </div>
    </section>
  `;
}

function applyEventChrome(ev) {
  document.title = ev.title;
  const themeLink = $('event-theme');
  if (themeLink) themeLink.href = ev.css;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = ev.themeColor;

  $('intro-kicker').textContent = ev.kicker;
  $('intro-title').textContent = ev.title;
  $('intro-body').textContent = ev.intro;
  $('service-health').textContent = ev.healthTeam;
  $('service-info').textContent = ev.infoTeam;
  $('log-kicker').textContent = ev.logKicker;
  $('ending-debrief-heading').textContent = ev.debriefHeading;
  $('seal-title').textContent = ev.sealTitle;
}

async function loadEventData(ev) {
  const [nextCards, nextEndings] = await Promise.all([
    fetch(ev.cards).then((r) => r.json()),
    fetch(ev.endings).then((r) => r.json()),
  ]);
  activeEvent = ev;
  cards = fillWords(cardsForEvent(nextCards, ev.id), ev.words);
  endings = nextEndings;
  cardsById = new Map(cards.map((c) => [c.id, c]));
  applyEventChrome(ev);
}

// ---------- screens ----------

function show(name) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== `screen-${name}`;
  const focusTarget = {
    intro: $('intro-title'),
    game: $('card'),
    log: $('log-title'),
    ending: $('ending-title'),
  }[name];
  if (focusTarget) focusTarget.focus({ preventScroll: true });
}

function showIntro() {
  const saved = load(storageKey('state'), null);
  const btnContinue = $('btn-continue');
  const btnNew = $('btn-new');
  const notice = startNotice(session);
  $('link-status-text').textContent = notice.text;
  $('link-status-note').hidden = notice.note === null;
  $('link-status-note').textContent = notice.note ?? '';
  const registrationLink = $('link-registration');
  registrationLink.hidden = notice.registration === false;
  registrationLink.href = registrationUrl(session, activeEvent.registrationUrl);
  btnContinue.hidden = !saved;
  btnContinue.classList.toggle('primary', notice.registration === false);
  if (saved) {
    btnContinue.textContent = `Pokračovat (${DAY_NAMES_ACC[saved.checkpoint.day]})`;
    btnNew.textContent = 'Začít znovu';
    btnNew.classList.remove('primary');
  } else {
    btnNew.textContent = notice.startLabel ?? activeEvent.ctaStart;
    btnNew.classList.toggle('primary', notice.registration === false);
  }
  $('found-intro').textContent = foundText();
  show('intro');
}

// ---------- meters ----------

function gaugeEl(m) {
  const gauge = el('span', 'gauge');
  const icon = el('span', 'icon', METER_ICONS[m]);
  icon.setAttribute('aria-hidden', 'true');
  gauge.append(el('span', 'fill'), icon);
  return gauge;
}

// The same gauges as in the game, at their starting level, with names. Decorative: the list below explains them.
function renderIntroMeters() {
  const { meters } = newState();
  $('intro-meters').replaceChildren(...METERS.map((m) => {
    const meter = el('div', 'meter');
    const gauge = gaugeEl(m);
    gauge.querySelector('.fill').style.height = `${meters[m]}%`;
    meter.append(gauge, el('span', 'meter-name', METER_NAMES[m]));
    return meter;
  }));
}

function renderMeters() {
  const box = $('meters');
  if (!box.children.length) {
    for (const m of METERS) {
      const meter = el('div', 'meter');
      meter.dataset.meter = m;
      meter.title = METER_NAMES[m];
      meter.setAttribute('role', 'meter');
      meter.setAttribute('aria-label', METER_NAMES[m]);
      meter.setAttribute('aria-valuemin', '0');
      meter.setAttribute('aria-valuemax', '100');
      const dot = el('span', 'dot');
      dot.setAttribute('aria-hidden', 'true');
      meter.append(gaugeEl(m), dot);
      box.append(meter);
    }
  }
  for (const m of METERS) {
    const meter = box.querySelector(`[data-meter="${m}"]`);
    const v = state.meters[m];
    meter.setAttribute('aria-valuenow', String(v));
    meter.querySelector('.fill').style.height = `${v}%`;
    meter.classList.toggle('danger', v <= 15 || v >= 85);
  }
}

// Shows which meters a choice touches (dot size = magnitude), never the direction.
function previewEffect(effect) {
  for (const m of METERS) {
    const dot = $('meters').querySelector(`[data-meter="${m}"] .dot`);
    const d = Math.abs((effect && effect[m]) || 0);
    dot.className = 'dot' + (d === 0 ? '' : d <= 10 ? ' s' : d <= 20 ? ' m' : ' l');
  }
}

// ---------- day flow ----------

function startDay() {
  state.checkpoint = snapshot(state);
  save(storageKey('state'), state);
  slotIndex = 0;
  usedToday = [];
  queue = drawSlot(cards, state.day, SLOTS[0], state.flags, usedToday);
  show('game');
  renderMeters();
  nextCard();
}

function nextCard() {
  while (!queue.length) {
    slotIndex++;
    if (slotIndex >= SLOTS.length) return showLog();
    queue = drawSlot(cards, state.day, SLOTS[slotIndex], state.flags, usedToday);
  }
  current = queue.shift();
  usedToday.push(current.id);
  const flip = Math.random() < 0.5;
  presented = flip ? { left: 'right', right: 'left' } : { left: 'left', right: 'right' };
  renderWhen();
  $('character').textContent = current.character || '';
  $('text').textContent = current.text;
  $('btn-left').textContent = current[presented.left].label;
  $('btn-right').textContent = current[presented.right].label;
  $('choice-hint').textContent = '';
  $('choice-hint').className = 'choice-hint';
  const card = $('card');
  card.style.transform = '';
  card.classList.remove('leaving');
  card.classList.add('entering');
  requestAnimationFrame(() => requestAnimationFrame(() => card.classList.remove('entering')));
  previewEffect(null);
  busy = false;
}

// Day name plus a strip of the four parts of the day; the current one is highlighted.
function renderWhen() {
  const when = $('when');
  when.replaceChildren();
  const day = el('span', 'day', DAY_NAMES[state.day]);
  const strip = el('span', 'slots');
  SLOTS.forEach((s, i) => {
    const pill = el('span', 'slot' + (i === slotIndex ? ' now' : i < slotIndex ? ' done' : ''));
    pill.title = SLOT_NAMES[s];
    pill.append(el('span', 'icon', SLOT_ICONS[s]), el('span', 'label', SLOT_NAMES[s]));
    strip.append(pill);
  });
  when.append(day, strip);
}

function choose(shownSide) {
  if (busy || !current) return;
  busy = true;
  const side = presented[shownSide];
  const card = $('card');
  card.classList.add('leaving');
  card.style.transform = `translateX(${shownSide === 'left' ? -150 : 150}%) rotate(${shownSide === 'left' ? -20 : 20}deg)`;
  applyChoice(state, current, side);
  previewEffect(null);
  renderMeters();
  const fall = checkFall(state.meters);
  setTimeout(() => (fall ? showEnding(fallEndingId(fall)) : nextCard()), 350);
}

function showLog() {
  $('log-title').textContent = DAY_NAMES[state.day];
  const list = $('log-list');
  list.replaceChildren();
  for (const h of state.history) {
    if (h.day !== state.day) continue;
    const card = cardsById.get(h.id);
    if (!card) continue;
    const comment = card[h.side].logChoice || card.log;
    // Risky choices are listed even without a comment, so the player sees where to take a second look.
    if (!comment && !isRisky(card, h.side)) continue;
    list.append(logItem(card, h.side, comment, false));
  }
  if (!list.children.length) {
    list.append(el('li', '', 'Klidný den, nic k zápisu.'));
  }
  $('btn-log-next').textContent = state.day < LAST_DAY ? `Pokračovat na ${DAY_NAMES_ACC[state.day + 1]}` : activeEvent.logFinish;
  show('log');
}

// One entry of the daily log or of the "what led to this" block on an ending.
function logItem(card, side, comment, withContext) {
  const li = document.createElement('li');
  const risky = isRisky(card, side);
  li.classList.toggle('risky', risky);
  if (withContext) li.append(el('p', 'log-context', card.text));
  const prefix = `${risky ? '⚠️ ' : ''}${card.character ? `${card.character}: ` : ''}`;
  li.append(el('p', 'log-choice', `${prefix}${card[side].label}`));
  if (comment) li.append(el('p', 'log-comment', comment));
  return li;
}

// Fills the "Co k tomu vedlo" block with the choices that pushed `meter` towards `edge`.
function renderCauses(history, meter, edge, onlyRisky = false) {
  const list = $('causes-list');
  list.replaceChildren();
  const causes = topCauses(history, cardsById, meter, edge, { onlyRisky });
  for (const { card, side } of causes) {
    list.append(logItem(card, side, card[side].logChoice || card.log, true));
  }
  $('ending-causes').hidden = !causes.length;
  return causes.length;
}

// Sentence for a meter that ended near an edge. The authored `near` text names a mistake,
// so it is used only when a risky choice actually pushed the meter there.
function nearSentence({ meter, edge }, blamed) {
  if (blamed) return endings.find((y) => y.id === `${meter}-${edge}`).near;
  return `${METER_ICONS[meter]} ${METER_NAMES[meter]}: na konci blízko kraje (${state.meters[meter]}) - spíš cena za správné kroky než chyba.`;
}

// Meters outside GOOD_RANGE at the end, worst first, as { meter, edge, distance }.
function nearEdges() {
  return METERS
    .map((m) => {
      const v = state.meters[m];
      const edge = v < 50 ? 0 : 100;
      return { meter: m, edge, distance: Math.abs(v - edge) };
    })
    .filter((x) => state.meters[x.meter] < GOOD_RANGE[0] || state.meters[x.meter] > GOOD_RANGE[1])
    .sort((a, b) => a.distance - b.distance);
}

function afterLog() {
  if (state.day < LAST_DAY) {
    startNextDay(state);
    startDay();
  } else {
    showEnding(goodEndingId(state));
  }
}

function renderEndingDetails(e) {
  const near = $('ending-near');
  near.hidden = true;
  $('ending-causes').hidden = true;
  if (e.kind === 'fall') {
    const [meter, edge] = e.id.split('-');
    renderCauses(state.history.filter((h) => h.day === state.day), meter, Number(edge));
  } else if (e.id === 'scarred-harbor') {
    const edges = nearEdges();
    const blamed = new Set(
      edges.filter((x) => topCauses(state.history, cardsById, x.meter, x.edge, { onlyRisky: true }).length).map((x) => x.meter),
    );
    near.textContent = edges.map((x) => nearSentence(x, blamed.has(x.meter))).join('\n');
    near.hidden = !edges.length;
    const worst = edges.find((x) => blamed.has(x.meter));
    if (worst) renderCauses(state.history, worst.meter, worst.edge, true);
  }
}

function renderReport(notice) {
  const hasRegistration = notice.registrationLabel !== null;
  $('report').hidden = false;
  $('report').classList.toggle('success', notice.success);
  $('report-text').textContent = notice.text;
  const registrationLink = $('report-registration');
  registrationLink.hidden = !hasRegistration;
  registrationLink.textContent = notice.registrationLabel ?? '';
  registrationLink.href = registrationUrl(session, activeEvent.registrationUrl);
  $('btn-report-retry').hidden = notice.retry === false;
  $('seal').hidden = notice.seal === false;
  $('btn-ending-next').classList.toggle('primary', !hasRegistration);
  if (notice.seal) $('seal-code').textContent = sealCode();
}

async function reportRun() {
  const btn = $('btn-ending-next');
  btn.hidden = true;
  renderReport(endNotice(session, 'sending'));
  const outcome = await finishRun(session, getStorage());
  renderReport(endNotice(session, outcome));
  btn.hidden = false;
}

function renderEndingActions(e) {
  const btn = $('btn-ending-next');
  if (e.kind === 'good') {
    try { getStorage()?.removeItem(storageKey('state')); } catch { /* ignore */ }
    btn.textContent = 'Hrát znovu a hledat další konce';
    btn.onclick = () => { state = newState(); startDay(); };
    $('btn-report-retry').onclick = async () => {
      await reportRun();
      $('report-text').focus();
    };
    reportRun();
  } else {
    $('report').hidden = true;
    $('seal').hidden = true;
    btn.classList.add('primary');
    btn.hidden = false;
    btn.textContent = `Zkusit ${DAY_NAMES_ACC[state.day]} znovu`;
    btn.onclick = () => { restoreCheckpoint(state); startDay(); };
  }
}

function showEnding(id) {
  const e = endings.find((x) => x.id === id);
  markEndingFound(id);
  $('ending-icon').textContent = e.icon;
  $('ending-kicker').textContent = e.kind === 'fall' ? `Pád · ${DAY_NAMES[state.day]}` : 'Konec akce';
  $('ending-title').textContent = e.title;
  $('ending-text').textContent = e.text;
  $('ending-debrief').textContent = e.debrief;
  renderEndingDetails(e);
  renderEndingActions(e);
  $('found-ending').textContent = foundText();
  show('ending');
}

function sealCode() {
  const key = storageKey('seal');
  let code = load(key, null);
  if (!code) {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    const chars = [...bytes].map((b) => alphabet[b % alphabet.length]).join('');
    code = `${activeEvent.sealPrefix}-${chars.slice(0, 4)}-${chars.slice(4)}`;
    save(key, code);
  }
  return code;
}

// ---------- input ----------

function setupSwipe() {
  const card = $('card');
  let startX = null;
  let dx = 0;

  card.addEventListener('pointerdown', (ev) => {
    if (busy) return;
    startX = ev.clientX;
    dx = 0;
    card.setPointerCapture(ev.pointerId);
    card.classList.add('dragging');
  });

  card.addEventListener('pointermove', (ev) => {
    if (startX === null) return;
    dx = ev.clientX - startX;
    card.style.transform = `translateX(${dx}px) rotate(${dx / 20}deg)`;
    const shownSide = dx < -20 ? 'left' : dx > 20 ? 'right' : null;
    $('choice-hint').textContent = shownSide ? current[presented[shownSide]].label : '';
    $('choice-hint').className = 'choice-hint' + (shownSide ? ` ${shownSide}` : '');
    previewEffect(shownSide ? current[presented[shownSide]].effect : null);
  });

  const end = () => {
    if (startX === null) return;
    startX = null;
    card.classList.remove('dragging');
    if (Math.abs(dx) >= SWIPE_THRESHOLD) {
      choose(dx < 0 ? 'left' : 'right');
    } else {
      card.style.transform = '';
      $('choice-hint').textContent = '';
      $('choice-hint').className = 'choice-hint';
      previewEffect(null);
    }
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);

  for (const shownSide of ['left', 'right']) {
    const btn = $(`btn-${shownSide}`);
    btn.addEventListener('click', () => choose(shownSide));
    const preview = () => current && presented && previewEffect(current[presented[shownSide]].effect);
    btn.addEventListener('pointerenter', preview);
    btn.addEventListener('focus', preview);
    btn.addEventListener('pointerleave', () => previewEffect(null));
    btn.addEventListener('blur', () => previewEffect(null));
  }

  document.addEventListener('keydown', (ev) => {
    if ($('screen-game').hidden) return;
    if (ev.key === 'ArrowLeft') choose('left');
    if (ev.key === 'ArrowRight') choose('right');
  });
}

// ---------- boot ----------

async function boot() {
  mountShell();
  const hash = window.location.hash;
  if (parseLink(hash).kind !== 'none') {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  window.addEventListener('hashchange', () => window.location.reload());
  const [, opened] = await Promise.all([
    loadEventData(activeEvent),
    openSession({ hash, storage: getStorage(), eventId: activeEvent.id }),
  ]);
  session = opened;
  setupSwipe();
  renderIntroMeters();
  $('btn-new').onclick = () => { state = newState(); startDay(); };
  $('btn-continue').onclick = () => {
    state = { ...newState(), ...load(storageKey('state'), null) };
    restoreCheckpoint(state, { penalty: false });
    startDay();
  };
  $('btn-log-next').onclick = afterLog;
  showIntro();
}

boot().catch((err) => {
  document.body.textContent = `Hru se nepodařilo načíst: ${err.message}`;
});
