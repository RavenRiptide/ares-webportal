import { helper } from '@ember/component/helper';

// A spell rank as a heading: `Cantrips` for 0, then `1st rank`, `2nd rank`.
export function pf2SpellRank([rank]) {
  let number = Number(rank) || 0;
  if (number === 0) return 'Cantrips';
  let tens = number % 100;
  let suffix =
    tens >= 11 && tens <= 13
      ? 'th'
      : { 1: 'st', 2: 'nd', 3: 'rd' }[number % 10] || 'th';
  return `${number}${suffix} rank`;
}

export default helper(pf2SpellRank);
