import { helper } from '@ember/component/helper';

// Text in lowercase, as the Pathfinder Compendium's filters read a trait.
export function pf2Lower([value]) {
  return String(value ?? '').toLowerCase();
}

export default helper(pf2Lower);
