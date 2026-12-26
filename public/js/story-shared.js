// Story Chain bits shared by the one-screen game, its class view and the online rooms.
import { esc } from './html.js';

/** Opening lines, short enough for beginners. English and Korean versions of the same line. */
export const STARTERS = [
  { en: 'One rainy morning, Mina found a small key.', ko: '비 오는 아침, 미나는 작은 열쇠를 찾았어요.' },
  { en: 'There was a strange noise under the bed.', ko: '침대 밑에서 이상한 소리가 났어요.' },
  { en: 'The cat looked at me and said, "Hello."', ko: '고양이가 나를 보고 "안녕"이라고 말했어요.' },
  { en: 'Last night, all the lights went out.', ko: '어젯밤에 모든 불이 꺼졌어요.' },
  { en: 'A big box came to my house today.', ko: '오늘 우리 집에 큰 상자가 왔어요.' },
  { en: 'Jun woke up and he was very, very small.', ko: '준이 일어나 보니 몸이 아주아주 작아져 있었어요.' },
  { en: 'The bus stopped, but there was no driver.', ko: '버스가 멈췄는데 운전기사가 없었어요.' },
  { en: 'My grandmother has a secret.', ko: '우리 할머니에게는 비밀이 있어요.' },
  { en: 'On the first day of vacation, we got lost.', ko: '방학 첫날, 우리는 길을 잃었어요.' },
  { en: 'A robot moved in next door.', ko: '옆집에 로봇이 이사를 왔어요.' },
  { en: 'We opened the door and saw snow. It was July.', ko: '문을 열었더니 눈이 왔어요. 7월이었어요.' },
  { en: 'Somebody ate the last piece of cake.', ko: '누군가 마지막 케이크 한 조각을 먹었어요.' },
  { en: 'The teacher was late, and she was wearing a crown.', ko: '선생님이 늦게 오셨는데 왕관을 쓰고 계셨어요.' },
  { en: 'I found an old map in a library book.', ko: '도서관 책 속에서 오래된 지도를 찾았어요.' },
  { en: 'The phone rang at midnight.', ko: '한밤중에 전화가 울렸어요.' },
  { en: 'Two friends went to the beach and found a bottle.', ko: '두 친구가 바다에 갔다가 병을 하나 발견했어요.' },
];

/* ---------------- was the word used? ----------------
   A helper, not a judge: it knows common endings and irregular verbs, but it can miss some,
   so nothing in the game is ever blocked by it. */

const IRREGULAR = {
  be: 'am is are was were been being', begin: 'began begun', bite: 'bit bitten', blow: 'blew blown', break: 'broke broken', bring: 'brought',
  build: 'built', buy: 'bought', catch: 'caught', choose: 'chose chosen', come: 'came', do: 'does did done', draw: 'drew drawn', drink: 'drank drunk',
  drive: 'drove driven', eat: 'ate eaten', fall: 'fell fallen', feed: 'fed', feel: 'felt', fight: 'fought', find: 'found', fly: 'flew flown flies',
  forget: 'forgot forgotten', forgive: 'forgave forgiven', freeze: 'froze frozen', get: 'got gotten', give: 'gave given', go: 'goes went gone', grow: 'grew grown',
  have: 'has had', hear: 'heard', hide: 'hid hidden', hold: 'held', keep: 'kept', know: 'knew known', leave: 'left', lend: 'lent', lose: 'lost', make: 'made',
  meet: 'met', pay: 'paid', ride: 'rode ridden', ring: 'rang rung', rise: 'rose risen', run: 'ran', say: 'said', see: 'saw seen', sell: 'sold', send: 'sent',
  shake: 'shook shaken', shoot: 'shot', sing: 'sang sung', sit: 'sat', sleep: 'slept', speak: 'spoke spoken', spend: 'spent', stand: 'stood', steal: 'stole stolen',
  swim: 'swam swum', take: 'took taken', teach: 'taught', tell: 'told', think: 'thought', throw: 'threw thrown', understand: 'understood', wake: 'woke woken',
  wear: 'wore worn', win: 'won', write: 'wrote written',
  child: 'children', foot: 'feet', tooth: 'teeth', man: 'men', woman: 'women', mouse: 'mice', person: 'people', goose: 'geese',
  leaf: 'leaves', knife: 'knives', wife: 'wives', life: 'lives', wolf: 'wolves', half: 'halves', shelf: 'shelves',
  good: 'better best', bad: 'worse worst', far: 'farther further',
};
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function enTest(word) {
  const w = word.toLowerCase();
  const last = w.slice(-1);
  const forms = [reEsc(w) + "(?:'?s|s'|es|d|ed|ing|er|r|est|st|ly|n|en)?"];
  if (last === 'e') forms.push(`${reEsc(w.slice(0, -1))}ing`);
  if (last === 'y') forms.push(`${reEsc(w.slice(0, -1))}(?:ies|ied|ier|iest|ily)`);
  if (/[^aeiou][aeiou][^aeiouwxy]$/.test(w) || /^[aeiou][^aeiou]$/.test(w)) forms.push(`${reEsc(w)}${reEsc(last)}(?:ed|ing|er|est|y)`);
  if (IRREGULAR[w]) forms.push(...IRREGULAR[w].split(' '));
  const re = new RegExp(`^(?:${forms.join('|')})$`);
  return (t) => re.test(t.toLowerCase().replace(/’/g, "'"));
}

// Korean verbs and adjectives change their last syllable (마시다 → 마셨어요): the first sound stays,
// and the vowel stays or merges in one of these ways. Numbers are vowel positions in Unicode order.
const VOWEL_MERGE = { 0: [0, 1], 8: [8, 9], 11: [11, 10], 13: [13, 14], 18: [18, 4, 0], 20: [20, 6] };
const split = (ch) => { const c = ch.charCodeAt(0) - 0xac00; return c < 0 || c > 11171 ? null : { first: Math.floor(c / 588), vowel: Math.floor((c % 588) / 28) }; };
function koTest(word) {
  if (!/^[가-힣]{2,}$/.test(word) || !word.endsWith('다')) return (t) => t.includes(word);
  const stem = word.slice(0, -1);
  const head = stem.slice(0, -1);
  const end = split(stem.slice(-1));
  const vowels = VOWEL_MERGE[end.vowel] || [end.vowel];
  return (t) => {
    if (t.startsWith(stem)) return true;
    const x = t.startsWith(head) && t[head.length] ? split(t[head.length]) : null;
    return !!x && x.first === end.first && vowels.includes(x.vowel);
  };
}
const TOKEN = /[\p{L}\p{N}]+(?:['’-][\p{L}]+)*/gu;
const testersFor = (word) => (String(word).replace(/\([^)]*\)/g, ' ').match(TOKEN) || [])
  .filter((w, _, all) => all.length === 1 || !/^(a|an|the|to)$/i.test(w))
  .map((w) => (/[가-힣]/.test(w) ? koTest(w) : enTest(w)));

/** Does the sentence seem to use the word (in any common form)? */
export function usesWord(text, word) {
  const tokens = String(text).match(TOKEN) || [];
  const tests = testersFor(word);
  return tests.length > 0 && tests.every((ok) => tokens.some(ok));
}

/** The sentence as HTML, with the word highlighted. */
export function markWord(text, word) {
  const tests = word && usesWord(text, word) ? testersFor(word) : [];
  let out = ''; let at = 0;
  for (const m of String(text).matchAll(TOKEN)) {
    if (!tests.some((ok) => ok(m[0]))) continue;
    out += `${esc(text.slice(at, m.index))}<mark>${esc(m[0])}</mark>`;
    at = m.index + m[0].length;
  }
  return out + esc(text.slice(at));
}

export const cleanSentence = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 240);
/** The whole story as plain text, for copying. */
export const storyText = (lines) => lines.map((l) => l.text).join(' ');

/** Copy text; falls back to a pop-up where the clipboard is blocked. */
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { window.prompt('Copy the story', text); return false; }
}
