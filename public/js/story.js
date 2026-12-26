// Story Chain on one screen: each turn adds a sentence that uses the word on the card.
// The class view (story-class.html) follows along, including the sentence being typed.
import {
  SETS, SET_LABEL, LANG_NAME, store, allCards, activeCards, wordKey, seenStore, buildDeck, unplayedCount, shuffle, esc, sfx,
  bringMatch, makeSync, settingsStore, DEFAULT_SETS, fmtTime, cardLang,
} from './core.js';
import { setupTeams, ensureColors, teamLang, langWarning, teamOwnSets, allSets, teamFilter, ownDecksNote, everyTeamHasCards } from './teams.js';
import { isCoop, setupModeSwitch, COOP_COLOR } from './coop.js';
import { setupDeckPicker, deckSummary } from './decks.js';
import { openCardManager } from './cardmanager.js';
import { STARTERS, usesWord, markWord, storyText, cleanSentence, copyText } from './story-shared.js';
import { getLang } from './i18n.js';

const $ = (s) => document.querySelector(s);
const seen = seenStore('story');
const sync = makeSync('story.game.v1', 'story-chain');
const store_ = settingsStore('story.settings.v1', {
  sets: [...DEFAULT_SETS], mode: 'coop', teams: ['Team 1', 'Team 2'], length: 10, seconds: 0, sounds: true, starter: null,
});
const settings = store_.get();
let game = sync.load();

/* ---------------- setup ---------------- */
let renderDecks = () => {};
let renderMode = null;
const persist = () => store_.set(settings);
const save = () => { persist(); renderSetup(); };
const coop = () => isCoop(settings);
const setsInPlay = () => (coop() ? settings.sets : allSets(settings));
const newStarter = () => {
  const pool = STARTERS.map((s) => s[getLang()]).filter((s) => s !== settings.starter);
  settings.starter = pool[Math.floor(Math.random() * pool.length)];
};
if (settings.starter === null) newStarter();

function renderSetup() {
  renderMode?.();
  renderDecks();
  const cards = activeCards(setsInPlay());
  const n = cards.length;
  const fresh = n ? unplayedCount(cards, seen) : 0;
  $('#deck-count').innerHTML = esc(deckSummary(settings.sets, activeCards(settings.sets).length))
    + (coop() ? '' : ownDecksNote(settings).map((x) => `<br>${esc(x)}`).join(''))
    + (n && fresh < n ? ` <span class="seen-note">${fresh ? `${fresh} not played yet, so those come first.` : 'Every word has been played, so the next game starts a fresh round.'} <button type="button" class="link small" data-reset-seen>Start fresh</button></span>` : '')
    + (coop() ? '' : langWarning(settings).map((x) => `<br><b>${esc(x)}</b>`).join(''));
  $('#start').disabled = !n || !(coop() || everyTeamHasCards(settings));
  $('#setup-summary').textContent = n ? [`${n} cards`, coop() ? 'Everyone together' : `${settings.teams.length} teams`, settings.length ? `${settings.length} sentences` : 'Until you end it'].join(' · ') : 'Pick at least one card set to start.';
  if (document.activeElement !== $('#starter')) $('#starter').value = settings.starter;
  $('#length-presets').innerHTML = [6, 10, 15, 20].map((x) => `<button type="button" data-len="${x}" class="${settings.length === x ? 'on' : ''}">${x}</button>`).join('');
  if (document.activeElement !== $('#length')) $('#length').value = settings.length;
  $('#timer-presets').innerHTML = [0, 30, 60, 90, 120].map((s) => `<button type="button" data-sec="${s}" class="${settings.seconds === s ? 'on' : ''}">${s ? (s >= 60 ? `${s / 60} min` : `${s}s`) : 'No timer'}</button>`).join('');
  $('#sounds').checked = settings.sounds;
  $('#resume-banner').hidden = !(game && game.phase === 'writing');
}
$('#starter').addEventListener('input', (e) => { settings.starter = e.target.value; persist(); });
$('#starter-new').onclick = () => { newStarter(); save(); };
$('#length-presets').addEventListener('click', (e) => { const b = e.target.closest('[data-len]'); if (b) { settings.length = +b.dataset.len; save(); } });
$('#length').addEventListener('change', (e) => { const n = parseInt(e.target.value, 10); settings.length = Number.isFinite(n) ? Math.min(60, Math.max(0, n)) : 10; e.target.value = settings.length; save(); });
$('#timer-presets').addEventListener('click', (e) => { const b = e.target.closest('[data-sec]'); if (b) { settings.seconds = +b.dataset.sec; save(); } });
$('#sounds').onchange = (e) => { settings.sounds = e.target.checked; persist(); };
$('#deck-count').addEventListener('click', (e) => { if (e.target.closest('[data-reset-seen]')) { seen.clear(); renderSetup(); } });

$('#start').onclick = () => {
  if (game && game.phase === 'writing' && !confirm('Start a new story? The current one will be cleared.')) return;
  ensureColors(settings);
  const sets = setsInPlay();
  let teams = coop()
    ? [{ id: 0, name: 'Everyone together', color: COOP_COLOR, score: 0 }]
    : settings.teams.map((name, i) => ({ id: i, name: name.trim() || `Team ${i + 1}`, color: settings.colors[i], score: 0, lang: teamLang(settings, i), sets: teamOwnSets(settings, i) || undefined }));
  if (!coop() && settings.randomOrder) teams = shuffle(teams);
  const starter = cleanSentence(settings.starter);
  game = {
    phase: 'writing', coop: coop(), settings: { sets, length: settings.length, seconds: settings.seconds, sounds: settings.sounds },
    teams, current: 0, deck: buildDeck(activeCards(sets), seen), pos: 0, used: [], card: null, draft: '', endAt: 0,
    lines: starter ? [{ text: starter, starter: true }] : [],
  };
  settings.starter = null; newStarter(); persist(); // a different opening line next time
  nextWord(); startClock();
  showPlay();
};
$('#resume').onclick = () => { startClock(); showPlay(); };

/* ---------------- game ---------------- */
const team = () => game.teams[game.current];
const play = (n) => { if (game.settings.sounds) sfx[n](); };
const count = () => game.lines.filter((l) => !l.starter).length;
const publish = () => sync.publish(game);
let usedTouched = false; // the teacher ticked or unticked "Uses the word" by hand

/** Draw the next word this team can use, unplayed words first. */
function nextWord() {
  const map = new Map(allCards().map((c) => [c.id, c]));
  const ex = store.getExcluded();
  const ok = game.coop ? null : teamFilter(game, team());
  for (let round = 0; round < 2; round++) {
    while (bringMatch(game.deck, game.pos, ok, map)) {
      const c = map.get(game.deck[game.pos++]);
      if (!c || ex.has(c.id)) continue;
      const k = wordKey(c.word);
      if (game.used.includes(k)) continue;
      game.used.push(k); seen.add(k);
      game.card = { id: c.id, word: c.word, level: c.level, label: SET_LABEL(c.level), lang: cardLang(c) };
      return;
    }
    game.used = game.card ? [wordKey(game.card.word)] : []; // every word used: go round again
    game.deck = buildDeck(activeCards(game.settings.sets), seen); game.pos = 0;
  }
}
function startClock() { game.endAt = game.settings.seconds ? Date.now() + game.settings.seconds * 1000 : 0; timeUpPlayed = false; }
function newTurn(step) {
  game.current = (game.current + step + game.teams.length) % game.teams.length;
  game.draft = ''; usedTouched = false;
}

function add() {
  const text = cleanSentence($('#sentence').value);
  if (!text) { $('#sentence').focus(); return; }
  const used = $('#used').checked;
  game.lines.push({ text, word: game.card?.word, lang: game.card?.lang, card: game.card, team: game.current, used });
  if (used && !game.coop) team().score += 1;
  play('correct');
  newTurn(1);
  if (game.settings.length && count() >= game.settings.length) { game.phase = 'over'; game.card = null; } else { nextWord(); startClock(); }
  render();
}
function undo() {
  if (!count()) return;
  const last = game.lines.pop();
  if (last.used && !game.coop) game.teams[last.team].score -= 1;
  game.phase = 'writing'; game.current = last.team; game.card = last.card; game.draft = last.text; usedTouched = false;
  startClock(); render();
}

/* ---------------- drawing ---------------- */
function showPlay() { document.activeElement?.blur?.(); $('#setup').hidden = true; $('#play').hidden = false; render(); }
function showSetup() { $('#play').hidden = true; $('#setup').hidden = false; renderSetup(); }

function render() {
  const over = game.phase === 'over';
  const t = team();
  publish();
  $('#play').style.setProperty('--team', t.color);
  $('#cur-team').innerHTML = over ? '<span class="chip-text">The end</span>' : `<span class="dot" style="background:${t.color}"></span><span class="chip-text">${esc(t.name)}</span>${t.lang ? ` <span class="lang-tag ${t.lang}">${LANG_NAME[t.lang]}</span>` : ''}`;
  $('#end-game').hidden = over;
  $('#story-play').classList.toggle('over', over);
  $('#story-turn').hidden = over;
  $('#over-btns').hidden = !over;
  $('#word').innerHTML = game.card ? `<span class="level-tag small">${esc(game.card.label)}</span>${esc(game.card.word)}` : '';
  $('#sentence').value = game.draft;
  $('#sentence').lang = game.card?.lang || 'en';
  $('#used-label').textContent = game.coop ? 'Uses the word' : 'Uses the word (+1 point)';
  $('#undo').disabled = !count();
  const n = count() + 1; const len = game.settings.length;
  $('#progress').textContent = over ? 'The end' : len && n === len ? 'Last sentence: finish the story!' : len && n < len ? `Sentence ${n} of ${len}` : `Sentence ${n}`;
  renderStory(); checkUsed(); tick();
  $('#scoreboard').hidden = game.coop;
  $('#scoreboard').innerHTML = game.coop ? '' : game.teams.map((x, i) => `<div class="score ${i === game.current && !over ? 'cur' : ''}" style="--team:${x.color}"><span class="score-name">${esc(x.name)}</span>
    <span class="score-adj"><button data-adj="${i}" data-d="-1" aria-label="Minus one">−</button><b>${x.score}</b><button data-adj="${i}" data-d="1" aria-label="Plus one">+</button></span></div>`).join('');
  if (!over && matchMedia('(pointer: fine)').matches) $('#sentence').focus({ preventScroll: true });
}
function renderStory() {
  $('#story').innerHTML = game.lines.map((l, i) => `<p class="${l.starter ? 'starter' : ''}" data-line="${i}" tabindex="0" role="button" ${l.lang ? `lang="${l.lang}"` : ''} ${game.coop || l.starter ? '' : `style="--team:${game.teams[l.team].color}"`}>${markWord(l.text, l.word)}</p>`).join('');
  $('#story').scrollTop = 1e6;
}
/** Tick "Uses the word" for the teacher, unless they've set it by hand this turn. */
function checkUsed() { if (!usedTouched) $('#used').checked = !!game.card && usesWord($('#sentence').value, game.card.word); }

$('#sentence').addEventListener('input', (e) => { game.draft = e.target.value; checkUsed(); publish(); });
$('#sentence').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); add(); } });
$('#used').onchange = () => { usedTouched = true; };
$('#add').onclick = add;
$('#swap').onclick = () => { nextWord(); usedTouched = false; render(); };
$('#undo').onclick = undo;
$('#pass').onclick = () => { newTurn(1); nextWord(); startClock(); render(); };
$('#end-game').onclick = () => { if (!confirm('End the story here?')) return; game.phase = 'over'; game.card = null; game.draft = ''; render(); };
$('#more').onclick = () => { game.phase = 'writing'; game.settings.length = 0; nextWord(); startClock(); render(); };
$('#again').onclick = showSetup;
$('#copy').onclick = async (e) => { const b = e.currentTarget; if (await copyText(storyText(game.lines))) { b.textContent = '✓ Copied'; setTimeout(() => { b.textContent = '📋 Copy story'; }, 1500); } };
$('#scoreboard').addEventListener('click', (e) => { const b = e.target.closest('[data-adj]'); if (b) { game.teams[+b.dataset.adj].score += +b.dataset.d; render(); } });

// Tap a sentence to correct it in place.
function edit(p) {
  const i = +p.dataset.line; const line = game.lines[i];
  const box = document.createElement('textarea');
  box.value = line.text; box.rows = 2; box.maxLength = 240; box.className = 'story-edit';
  p.replaceWith(box); box.focus();
  let done = false;
  const finish = (keep) => { if (done) return; done = true; const text = cleanSentence(box.value); if (keep && text) line.text = text; publish(); renderStory(); };
  box.onblur = () => finish(true);
  box.onkeydown = (e) => { if (e.key === 'Escape') finish(false); else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); finish(true); } };
}
$('#story').addEventListener('click', (e) => { const p = e.target.closest('[data-line]'); if (p) edit(p); });
$('#story').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-line]')) { e.preventDefault(); edit(e.target); } });

/* ---------------- thinking time (a nudge: nothing stops when it runs out) ---------------- */
let timeUpPlayed = false;
let lastSec = null;
function tick() {
  const on = game && game.phase === 'writing' && game.endAt;
  $('#timer').textContent = on ? fmtTime(Math.max(0, game.endAt - Date.now())) : '';
  if (!on || $('#play').hidden) return;
  const sec = Math.ceil((game.endAt - Date.now()) / 1000);
  $('#timer').classList.toggle('low', sec <= 10);
  if (sec !== lastSec && sec > 0 && sec <= 5) play('tick');
  if (sec <= 0 && !timeUpPlayed) { timeUpPlayed = true; play('timeUp'); }
  lastSec = sec;
}
setInterval(tick, 200);

/* ---------------- boot ---------------- */
let classWin = null;
$('#open-class').onclick = () => {
  if (classWin && !classWin.closed) { classWin.focus(); return; }
  classWin = window.open('story-class.html', 'story-class', 'popup,width=1280,height=760');
  if (!classWin) alert('Your browser blocked the pop-up. Allow pop-ups for this site, or open /story-class.html in a new window.');
};
const openCards = () => openCardManager({
  onAdd(level) { if (!settings.sets.includes(level)) { settings.sets = SETS.filter((x) => x === level || settings.sets.includes(x)); persist(); } },
  onClose: renderSetup,
});
$('#manage-cards').onclick = openCards;
$('#manage-cards-top').onclick = openCards;
sync.onMessage((m) => { if (m?.type === 'hello' && game) publish(); });

renderDecks = setupDeckPicker({ settings, save });
ensureColors(settings);
setupTeams({ settings, min: 2, save, persist });
renderMode = setupModeSwitch({ settings, save, kind: 'story' });
renderSetup();
