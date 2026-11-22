import { helper } from '@ember/component/helper';

// A number without its sign, for a sum that writes the sign as its own term: `10 − 1`.
export function pf2Abs([value]) {
  return Math.abs(Number(value) || 0);
}

export default helper(pf2Abs);
