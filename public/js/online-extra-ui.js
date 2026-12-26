// Screens for Story Chain and How Well Do You Know Me? in online rooms (rules: online-extra.js).
// Used by the players' page (online-play.js) and, watching only, by the main screen (screen.js).
import { esc, SET_LABEL } from './core.js';
import { STARTERS, markWord, usesWord, storyText, copyText } from './story-shared.js';
import { QUESTION } from './know-questions.js';
import { storyCount, guessers } from './online-extra.js';

/**
 * ctx: { stage, t, ui(), state(), pid, online(), send, hand(), langName, display }
 * hand() returns up to 8 cards from this player's own decks.
 */
export function mountExtra(ctx) {
  const { stage, t } = ctx;
  let formKey = null;    // which sentence / question the text box belongs to
  let askedFor = null;   // the turn I've already sent my words for
  let translate = null;  // question whose translation is showing

  const nm = (p) => ctx.state().players[p]?.name || '?';
  const lineText = (l) => (l.starter !== undefined ? STARTERS[l.starter]?.[ctx.ui()] || '' : l.text);
  const who = (l) => (ctx.state().players[l.by]?.name || l.name || '?');

  /** Only touch the page where something changed, so nothing being typed is disturbed. */
  const put = (sel, html) => { const el = stage.querySelector(sel); if (el && el._html !== html) { el._html = html; el.innerHTML = html; } };
  function frame(kind) {
    if (stage.firstElementChild?.dataset.extra === kind) return;
    formKey = null;
    stage.innerHTML = `<div class="xg xg-${kind}" data-extra="${kind}"><div class="xg-top"></div><div class="xg-form"></div><div class="xg-rest"></div></div>`;
  }
  function form(key, html, after) {
    if (formKey === key) return;
    formKey = key;
    put('.xg-form', html);
    after?.(stage.querySelector('.xg-form'));
  }

  const storyHtml = (lines, names = true) => `<div class="story-page" translate="no">${lines.length
    ? lines.map((l) => `<p class="${l.starter !== undefined ? 'starter' : ''}" ${l.lang ? `lang="${l.lang}"` : ''}>${l.starter !== undefined ? esc(lineText(l)) : markWord(l.text, l.word)}${names && l.by ? ` <span class="story-by">${esc(who(l))}</span>` : ''}</p>`).join('')
    : `<p class="muted">${esc(t('storyEmpty'))}</p>`}</div>`;

  /* ---------------- Story Chain ---------------- */
  function renderStory(s) {
    const y = s.story;
    const mine = y.next === ctx.pid && !ctx.display;
    frame('story');
    const len = s.settings.storyLength;
    const last = len && storyCount(y) === len - 1;
    const turn = `${y.next}:${y.lines.length}`;
    if (!mine) askedFor = null; // a sentence can be taken back, so the same turn can come round again
    if (mine && !y.card && askedFor !== turn) {
      const cards = ctx.hand();
      if (cards.length) { askedFor = turn; ctx.send({ type: 'storyHand', cards }); }
    }
    if (mine && y.card) {
      const lang = y.card.lang;
      put('.xg-top', `<p class="eyebrow">${esc(t('storyYour'))}${last ? ` · <b>${esc(t('storyLast'))}</b>` : ''}</p>
        <div class="xg-word" translate="no" lang="${lang}"><span class="level-tag small">${esc(SET_LABEL(y.card.level) || '')}</span>${esc(y.card.word)}</div>
        ${y.swaps > 1 ? `<button type="button" class="link small" data-x="swap">↻ ${esc(t('storySwap'))}</button>` : ''}`);
      form(`s${turn}`, `<label class="sr" for="xg-text">${esc(t('storyWrite'))}</label>
        <textarea id="xg-text" rows="3" maxlength="240" placeholder="${esc(t('storyWrite'))}"></textarea>
        <div class="xg-actions"><span class="xg-used" id="xg-used"></span><button type="button" class="btn primary big" data-x="add">${esc(t('storyAdd'))}</button></div>`,
      (el) => { const box = el.querySelector('textarea'); box.value = y.back || ''; box.focus({ preventScroll: true }); });
      badge();
    } else {
      const away = !ctx.online().has(y.next);
      put('.xg-top', `<p class="eyebrow">${esc(t('upNext'))}</p><h1 class="xg-title">${esc(mine ? t('errNoCards') : t('storyWaiting', { name: nm(y.next) }))}</h1>
        ${!ctx.display && !mine ? `<p class="muted">${esc(t('laterNote'))}</p>` : ''}
        ${away && !ctx.display ? `<button type="button" class="link" data-x="pass">${esc(t('storyPass', { name: nm(y.next) }))}</button>` : ''}`);
      form(`w${turn}`, '');
    }
    const lastLine = y.lines[y.lines.length - 1];
    put('.xg-rest', `${storyHtml(y.lines)}${lastLine?.by === ctx.pid && !ctx.display ? `<button type="button" class="link small" data-x="undo">${esc(t('storyUndo'))}</button>` : ''}`);
    if (ctx.display) stage.querySelector('.story-page').scrollTop = 1e6;
  }
  function badge() {
    const box = stage.querySelector('#xg-text'); const el = stage.querySelector('#xg-used');
    const word = ctx.state().story?.card?.word;
    if (!box || !el || !word) return;
    const ok = usesWord(box.value, word);
    el.classList.toggle('ok', ok);
    el.textContent = !box.value.trim() ? '' : ok ? t('storyUsed') : t('storyNotYet', { word });
  }

  /* ---------------- How Well Do You Know Me? ---------------- */
  // The question shows in the language each player is practising, with the other one a tap away.
  const myLang = () => ctx.state().players[ctx.pid]?.lang || ctx.ui();
  function question(k) {
    const q = QUESTION[k.q]; if (!q) return '';
    if (ctx.display) return `<h1 class="xg-title" translate="no">${esc(q.en)}</h1><p class="xg-trans" translate="no">${esc(q.ko)}</p>`;
    const l = myLang(); const other = l === 'ko' ? 'en' : 'ko';
    return `<h1 class="xg-title" translate="no" lang="${l}">${esc(q[l])}</h1>${translate === k.key
      ? `<p class="xg-trans" translate="no" lang="${other}">${esc(q[other])}</p>`
      : `<button type="button" class="link small" data-x="translate">${esc(t('knowTranslate'))}</button>`}`;
  }
  function renderKnow(s) {
    const k = s.know;
    frame('know');
    const about = k.subject === ctx.pid && !ctx.display;
    const eyebrow = about ? t('knowAboutYou') : t('knowAbout', { name: nm(k.subject) });
    put('.xg-top', `<p class="eyebrow">${esc(eyebrow)}</p>${question(k)}`);
    if (k.step === 'answer') {
      const mine = k.answers[ctx.pid];
      const playing = k.who.includes(ctx.pid) && !ctx.display;
      const waiting = k.who.filter((p) => !k.answered.includes(p));
      if (playing && mine === undefined) {
        const ph = about ? t('knowTruth') : t('knowGuess', { name: nm(k.subject) });
        form(`k${k.key}`, `<label class="sr" for="xg-text">${esc(ph)}</label>
          <input id="xg-text" maxlength="120" autocomplete="off" placeholder="${esc(ph)}">
          <div class="xg-actions"><span class="hint">${esc(t('knowIn', { lang: ctx.langName(myLang()) }))}</span><button type="button" class="btn primary big" data-x="answer">${esc(t('knowSend'))}</button></div>`,
        (el) => el.querySelector('input').focus({ preventScroll: true }));
      } else form(`k${k.key}-sent-${mine ?? ''}`, playing ? `<div class="xg-mine" translate="no">${esc(mine)}</div>` : '');
      const truthIn = k.answered.includes(k.subject);
      const guessIn = k.answered.some((p) => p !== k.subject);
      const someoneAway = waiting.some((p) => !ctx.online().has(p));
      put('.xg-rest', `<ul class="xg-status">${k.who.map((p) => `<li class="${k.answered.includes(p) ? 'in' : ''}">${k.answered.includes(p) ? '✓' : '…'} <span translate="no">${esc(nm(p))}</span></li>`).join('')}</ul>
        ${mine !== undefined ? `<p class="muted">${esc(t('laterNote'))}</p>` : ''}
        ${ctx.display ? '' : `<div class="xg-links">
          ${truthIn && guessIn && someoneAway ? `<button type="button" class="link" data-x="reveal">${esc(t('knowReveal'))}</button>` : ''}
          <button type="button" class="link small" data-x="skip">↻ ${esc(t('knowSkip'))}</button>
          ${!ctx.online().has(k.subject) ? `<button type="button" class="link small" data-x="kpass">${esc(t('storyPass', { name: nm(k.subject) }))}</button>` : ''}</div>`}`);
    } else {
      const g = guessers(k);
      const ready = g.every((p) => p in k.marks);
      form(`r${k.key}`, '');
      put('.xg-rest', `<div class="xg-reveal">
          <div class="xg-answer truth"><span translate="no">${esc(nm(k.subject))}</span><b translate="no">${esc(k.answers[k.subject])}</b></div>
          ${g.map((p) => `<div class="xg-answer ${k.marks[p] === true ? 'yes' : k.marks[p] === false ? 'no' : ''}"><span>${esc(t('knowGuessed', { name: nm(p) }))}</span><b translate="no">${esc(k.answers[p])}</b>
            ${about ? `<span class="xg-mark"><button type="button" class="rv correct ${k.marks[p] === true ? 'on' : ''}" data-x="mark" data-pid="${p}" data-ok="1" aria-label="${esc(t('knowYes'))}">✓</button><button type="button" class="rv taboo ${k.marks[p] === false ? 'on' : ''}" data-x="mark" data-pid="${p}" data-ok="" aria-label="${esc(t('knowNo'))}">✕</button></span>`
    : `<span class="xg-verdict">${k.marks[p] === true ? '✓' : k.marks[p] === false ? '✕' : ''}</span>`}</div>`).join('')}
        </div>
        <p class="muted">${esc(about ? t('knowJudge') : ready ? '' : t('knowJudging', { name: nm(k.subject) }))}</p>
        ${ctx.display ? '' : `<button type="button" class="btn primary big" data-x="next" ${ready ? '' : 'disabled'}>${esc(k.n + 1 >= k.total ? t('knowFinish') : t('knowNext'))}</button>`}`);
    }
  }

  /* ---------------- the end ---------------- */
  function renderOver(s) {
    frame('over');
    form('over', '');
    const lobby = ctx.display ? '' : `<button type="button" class="btn primary" data-act="lobby">${esc(t('toLobby'))}</button>`;
    if (s.settings.style === 'story') {
      put('.xg-top', `<p class="eyebrow">${esc(t('storyDone'))}</p>`);
      put('.xg-rest', `${storyHtml(s.story?.lines || [])}<div class="row-btns">${ctx.display ? '' : `<button type="button" class="btn ghost" data-x="copy">${esc(t('storyCopy'))}</button>`}${lobby}</div>`);
      return;
    }
    const k = s.know; const L = ctx.ui();
    const right = s.scores[0] || 0; const total = Object.values(k?.asked || {}).reduce((a, b) => a + b, 0);
    put('.xg-top', `<p class="eyebrow">${esc(t('gameOver'))}</p><h1 class="ready-team">${esc(t('knowTotal', { n: right, m: total }))}</h1>
      <ul class="xg-status">${Object.keys(k?.asked || {}).map((p) => `<li class="in"><span translate="no">${esc(nm(p))}</span> ${k.pts[p] || 0} / ${k.asked[p]}</li>`).join('')}</ul>`);
    put('.xg-rest', `<div class="xg-history" translate="no">${(k?.done || []).map((d) => `<div><p>${esc(nm(d.subject))} · ${esc(QUESTION[d.q]?.[L] || '')}</p><b>${esc(d.answer)}</b>${d.guesses.map((g) => `<span class="${g.ok ? 'yes' : 'no'}">${g.ok ? '✓' : '✕'} ${esc(nm(g.pid))}: ${esc(g.text)}</span>`).join('')}</div>`).join('')}</div>
      <div class="row-btns">${lobby}</div>`);
  }

  function render() {
    const s = ctx.state();
    if (s.phase === 'story') renderStory(s);
    else if (s.phase === 'know') renderKnow(s);
    else renderOver(s);
  }

  /** "Sentence 3 of 12" / "Question 2 of 10" for the top bar. */
  function progress() {
    const s = ctx.state();
    if (s.phase === 'over') return t('gameOver');
    if (s.settings.style === 'story') { const n = storyCount(s.story) + 1; return s.settings.storyLength ? t('storyN', { n, m: s.settings.storyLength }) : t('storyOpen', { n }); }
    return t('knowN', { n: s.know.n + 1, m: s.know.total });
  }

  if (!ctx.display) {
    const submit = () => {
      const box = stage.querySelector('#xg-text');
      const text = box?.value.trim();
      if (!text) { box?.focus(); return; }
      const s = ctx.state();
      if (s.phase === 'story') ctx.send({ type: 'storyAdd', text });
      else ctx.send({ type: 'knowAnswer', key: s.know.key, text });
    };
    stage.addEventListener('input', (e) => { if (e.target.id === 'xg-text') badge(); });
    stage.addEventListener('keydown', (e) => { // Enter sends — but not the Enter that finishes a Korean syllable
      if (e.target.id === 'xg-text' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
    });
    stage.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-x]'); if (!b) return;
      const s = ctx.state(); const x = b.dataset.x; const key = s.know?.key;
      if (x === 'add' || x === 'answer') submit();
      else if (x === 'swap') ctx.send({ type: 'storySwap' });
      else if (x === 'undo') ctx.send({ type: 'storyUndo' });
      else if (x === 'pass') ctx.send({ type: 'storyPass', from: s.story.next });
      else if (x === 'translate') { translate = key; render(); }
      else if (x === 'reveal') ctx.send({ type: 'knowReveal', key });
      else if (x === 'skip') ctx.send({ type: 'knowSkip', key });
      else if (x === 'kpass') ctx.send({ type: 'knowPass', key });
      else if (x === 'mark') ctx.send({ type: 'knowMark', key, pid: b.dataset.pid, ok: !!b.dataset.ok });
      else if (x === 'next') ctx.send({ type: 'knowNext', key });
      else if (x === 'copy' && await copyText(storyText(s.story.lines.map((l) => ({ text: lineText(l) }))))) b.textContent = t('storyCopied');
    });
  }
  return { render, progress, reset() { formKey = null; askedFor = null; } };
}
