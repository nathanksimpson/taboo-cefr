// Story Chain on the projector: the word, the story so far and the sentence being typed.
import { makeSync, esc, fmtTime, shortcutKey } from './core.js';
import { markWord } from './story-shared.js';

const sync = makeSync('story.game.v1', 'story-chain');
const cv = document.getElementById('cv');
let game = sync.load();
let shown = '';

function render() {
  if (!game?.lines) {
    cv.innerHTML = '<div class="cv-center"><div class="cv-logo">Story Chain</div><p class="cv-sub">Waiting for the story to start…</p></div>';
    return;
  }
  const over = game.phase === 'over';
  const t = game.teams[game.current];
  document.body.style.setProperty('--team', t.color);
  // smaller text as the story grows, so more of it stays on screen
  const chars = game.lines.reduce((n, l) => n + l.text.length, 0) + game.draft.length;
  const size = chars < 160 ? 6.4 : chars < 340 ? 5.2 : chars < 620 ? 4.3 : 3.6;
  const html = `<div class="cv-story">
    <div class="cv-story-top">${over ? '<span class="cv-story-word">The end</span>' : `${game.coop ? '' : `<span class="cv-story-team">${esc(t.name)}</span>`}
      <span class="cv-story-word" translate="no">${esc(game.card?.word || '')}</span>${game.endAt ? '<span class="cv-story-time" id="cv-time"></span>' : ''}`}</div>
    <div class="cv-story-page" translate="no" style="font-size:${size}vmin">${game.lines.map((l) => `<span class="${l.starter ? 'starter' : ''}">${markWord(l.text, l.word)}</span>`).join(' ')}${game.draft ? ` <span class="draft">${esc(game.draft)}</span>` : ''}</div>
  </div>${game.coop ? '' : `<div class="cv-scores">${game.teams.map((x, i) => `<div class="cv-score ${i === game.current && !over ? 'cur' : ''}" style="--team:${x.color}"><span class="cv-score-name">${esc(x.name)}</span><b>${x.score}</b></div>`).join('')}</div>`}`;
  if (html === shown) return;
  shown = html;
  cv.innerHTML = html;
  const page = cv.querySelector('.cv-story-page'); page.scrollTop = page.scrollHeight;
  tick();
}
function tick() {
  const el = document.getElementById('cv-time'); if (!el) return;
  const ms = Math.max(0, game.endAt - Date.now());
  el.textContent = fmtTime(ms); el.classList.toggle('low', ms <= 10000);
}
setInterval(tick, 200);
sync.onMessage((m) => { if (m?.type === 'state') { game = m.game; render(); } });
sync.send({ type: 'hello' });
render();
const fs = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
document.getElementById('fullscreen').onclick = fs;
document.addEventListener('keydown', (e) => { if (shortcutKey(e) === 'f') fs(); });
