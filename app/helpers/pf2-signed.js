import { helper } from '@ember/component/helper';

// A modifier as a sheet writes it: `+3`, `-1`, `+0`. Nothing known reads as a dash.
export function pf2Signed([value]) {
  if (value === null || value === undefined || value === '') return '—';
  let number = Number(value);
  if (Number.isNaN(number)) return String(value);
  return number < 0 ? `${number}` : `+${number}`;
}

export default helper(pf2Signed);
