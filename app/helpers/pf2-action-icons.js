import { helper } from '@ember/component/helper';
import { htmlSafe } from '@ember/template';

// An index row's action code as the icons a card shows: 1, 2, 3, r (reaction), f (free), a range like "1-3", a choice like
// "1/2", or "long" for a casting time of a minute or more.
const ICONS = {
  1: ['1action', 'One action'],
  2: ['2action', 'Two actions'],
  3: ['3action', 'Three actions'],
  r: ['react', 'Reaction'],
  f: ['freeact', 'Free action'],
};

function icon(code) {
  let found = ICONS[code];
  if (!found) return '';
  return `<img class="pf2-action" src="/game/uploads/theme_images/${found[0]}-w.webp" alt="${found[1]}">`;
}

export function pf2ActionIcons([code]) {
  if (!code) return '';
  if (code === 'long') return '1 minute or more';
  let range = /^(\d)([-/])(\d)$/.exec(code);
  if (range) {
    let word = range[2] === '-' ? 'to' : 'or';
    return htmlSafe(`${icon(range[1])} ${word} ${icon(range[3])}`);
  }
  return htmlSafe(icon(code));
}

export default helper(pf2ActionIcons);
