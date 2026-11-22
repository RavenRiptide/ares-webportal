import { helper } from '@ember/component/helper';

// Yes, No, or a dash for something the question doesn't apply to (an item without the invested trait).
export function pf2YesNo([value]) {
  if (value === null || value === undefined) return '—';
  return value ? 'Yes' : 'No';
}

export default helper(pf2YesNo);
