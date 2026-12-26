// Rules for the online games that aren't "guess words against the clock":
//   story — Story Chain: players take turns adding a sentence that uses the word on their card
//   know  — How Well Do You Know Me?: one player answers about themselves, everyone else guesses
// Pure functions, no DOM, like online-engine.js: the server applies every action. Neither game has a
// timer, so players can answer hours apart.
import { STARTERS, cleanSentence } from './story-shared.js';
import { QUESTIONS, KNOW_CATS } from './know-questions.js';

export const EXTRA_STYLES = ['story', 'know'];
export const isExtra = (s) => EXTRA_STYLES.includes(s.settings.style);
export const EXTRA_DEFAULTS = {
  storyLength: 12,      // sentences in the story · 0 = until you end it
  storyStarter: true,   // begin with a random opening line
  knowCount: 5,         // questions about each player
  knowCats: [...KNOW_CATS],
};

export const cleanStr = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);
export const clampInt = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
export function cleanCard(c) {
  if (!c || typeof c !== 'object') return null;
  const word = cleanStr(c.word, 60);
  const taboo = Array.isArray(c.taboo) ? c.taboo.slice(0, 6).map((t) => cleanStr(t, 40)).filter(Boolean) : [];
  if (!word) return null;
  return { word, taboo, level: cleanStr(c.level, 12), lang: c.lang === 'ko' ? 'ko' : 'en', id: cleanStr(c.id, 80) };
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const after = (s, pid) => s.order[(s.order.indexOf(pid) + 1) % s.order.length];

export function extraSettings(st, p) {
  if (p.storyLength !== undefined) st.storyLength = clampInt(p.storyLength, 0, 60, 12);
  if (p.storyStarter !== undefined) st.storyStarter = !!p.storyStarter;
  if (p.knowCount !== undefined) st.knowCount = clampInt(p.knowCount, 1, 20, 5);
  if (Array.isArray(p.knowCats)) st.knowCats = KNOW_CATS.filter((c) => p.knowCats.includes(c));
  if (EXTRA_STYLES.includes(st.style)) st.mode = 'coop'; // both games are played together
}

/** Start a game. Returns an error string or null. */
export function startExtra(s) {
  const st = Object.assign(s.settings, { ...EXTRA_DEFAULTS, ...s.settings }); // rooms made before these games existed
  if (st.style === 'know' && !st.knowCats.length) return 'no-cats';
  s.turn = null; s.lastTurn = null; s.history = []; s.scores = [0]; s.story = null; s.know = null;
  if (st.style === 'story') {
    s.story = { lines: st.storyStarter ? [{ starter: Math.floor(Math.random() * STARTERS.length) }] : [], next: pick(s.order), hand: [], idx: 0, back: '' };
    s.phase = 'story';
  } else {
    s.know = { n: 0, total: st.knowCount * s.order.length, subject: null, pts: {}, asked: {}, done: [] };
    ask(s, pick(s.order));
    s.phase = 'know';
  }
  return null;
}

export const storyCount = (story) => story.lines.filter((l) => l.starter === undefined).length;

/** Ask a new question about `subject`, avoiding ones this room has had. */
function ask(s, subject) {
  const pool = QUESTIONS.filter((q) => s.settings.knowCats.includes(q.cat));
  s.knowUsed ||= [];
  let fresh = pool.filter((q) => !s.knowUsed.includes(q.id));
  if (!fresh.length) {
    const now = s.know.q;
    s.knowUsed = s.knowUsed.filter((id) => !pool.some((q) => q.id === id));
    fresh = pool.filter((q) => q.id !== now);
  }
  const q = pick(fresh);
  s.knowUsed.push(q.id);
  Object.assign(s.know, { subject, q: q.id, key: `${Date.now()}-${q.id}`, who: [...s.order], answers: {}, marks: {}, step: 'answer' });
}

const same = (a, b) => { const k = (x) => x.toLowerCase().replace(/[\s.,!?'"’]/g, ''); return k(a) !== '' && k(a) === k(b); };
export const guessers = (k) => k.who.filter((p) => p !== k.subject && k.answers[p] !== undefined);
function reveal(k) {
  k.step = 'reveal';
  // the same answer is marked straight away; the rest wait for the player the question is about
  for (const p of guessers(k)) if (same(k.answers[p], k.answers[k.subject])) k.marks[p] = true;
}

/** Apply an action during one of these games. undefined = not ours, let the main engine handle it. */
export function applyExtra(s, pid, a) {
  if (a.type === 'endGame') { s.phase = 'over'; return null; }
  if (s.phase === 'story') return applyStory(s, pid, a);
  if (s.phase === 'know') return applyKnow(s, pid, a);
  return undefined;
}

function applyStory(s, pid, a) {
  const y = s.story;
  switch (a.type) {
    case 'storyHand': { // my word choices, from my own decks
      if (y.next !== pid || y.hand.length) return 'no';
      const cards = (Array.isArray(a.cards) ? a.cards : []).slice(0, 8).map(cleanCard).filter(Boolean);
      if (!cards.length) return 'no-cards';
      y.hand = cards; y.idx = 0;
      return null;
    }
    case 'storySwap': {
      if (y.next !== pid || !y.hand.length) return 'no';
      y.idx = (y.idx + 1) % y.hand.length;
      return null;
    }
    case 'storyAdd': {
      const text = cleanSentence(a.text);
      const card = y.hand[y.idx];
      if (y.next !== pid || !card || !text) return 'no';
      y.lines.push({ by: pid, name: s.players[pid].name, word: card.word, lang: card.lang, card, text });
      y.next = after(s, pid); y.hand = []; y.idx = 0; y.back = '';
      if (s.settings.storyLength && storyCount(y) >= s.settings.storyLength) s.phase = 'over';
      return null;
    }
    case 'storyUndo': { // take back my own sentence while it's still the last one
      const last = y.lines[y.lines.length - 1];
      if (!last || last.by !== pid) return 'no';
      y.lines.pop();
      y.next = pid; y.hand = [last.card]; y.idx = 0; y.back = last.text;
      return null;
    }
    case 'storyPass': { // the writer is away
      if (a.from !== y.next) return 'stale';
      y.next = after(s, y.next); y.hand = []; y.idx = 0; y.back = '';
      return null;
    }
    default: return undefined;
  }
}

function applyKnow(s, pid, a) {
  const k = s.know;
  if (a.type.startsWith('know') && a.key !== k.key) return 'stale'; // aimed at a question that's already gone
  switch (a.type) {
    case 'knowAnswer': {
      const text = cleanStr(a.text, 120);
      if (k.step !== 'answer' || !k.who.includes(pid) || !text) return 'no';
      k.answers[pid] = text;
      if (k.who.every((p) => k.answers[p] !== undefined)) reveal(k);
      return null;
    }
    case 'knowReveal': { // someone is away: go on with the answers we have
      if (k.step !== 'answer' || k.answers[k.subject] === undefined || !guessers(k).length) return 'no';
      reveal(k);
      return null;
    }
    case 'knowMark': {
      if (k.step !== 'reveal' || pid !== k.subject || !guessers(k).includes(a.pid)) return 'no';
      k.marks[a.pid] = !!a.ok;
      return null;
    }
    case 'knowNext': {
      const g = guessers(k);
      if (k.step !== 'reveal' || !g.every((p) => p in k.marks)) return 'no';
      for (const p of g) { k.asked[p] = (k.asked[p] || 0) + 1; if (k.marks[p]) { k.pts[p] = (k.pts[p] || 0) + 1; s.scores[0] += 1; } }
      k.done.push({ q: k.q, subject: k.subject, answer: k.answers[k.subject], guesses: g.map((p) => ({ pid: p, text: k.answers[p], ok: k.marks[p] })) });
      k.n += 1;
      if (k.n >= k.total) s.phase = 'over';
      else ask(s, after(s, k.subject));
      return null;
    }
    case 'knowSkip': { // a different question about the same player
      if (k.step !== 'answer') return 'no';
      ask(s, k.subject);
      return null;
    }
    case 'knowPass': { // the player it's about is away
      ask(s, after(s, k.subject));
      return null;
    }
    default: return undefined;
  }
}

/** Hide what this player shouldn't see yet: other people's answers, and the next writer's word. */
export function hideExtra(v, pid, display) {
  delete v.knowUsed;
  if (v.story) {
    const mine = v.phase === 'story' && v.story.next === pid && !display;
    v.story = { ...v.story, hand: undefined, idx: undefined, back: mine ? v.story.back : '', card: mine ? v.story.hand[v.story.idx] || null : null, swaps: mine ? v.story.hand.length : 0 };
  }
  if (v.know && v.know.step === 'answer') {
    const mine = v.know.answers[pid];
    v.know = { ...v.know, answered: Object.keys(v.know.answers), answers: !display && mine !== undefined ? { [pid]: mine } : {} };
  }
  return v;
}
