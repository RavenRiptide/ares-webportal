import { helper } from '@ember/component/helper';

// Emblem of Ea: a trait or rarity as a reader sees it, `{{pf2-trait-label "free-hand"}}` → "Free-Hand".
// The game stores traits lowercase; each word is capitalized, but dice stay lowercase ("Deadly d8", "Two-Hand-d12").
const DICE = /^\d*d\d+$/;

export function pf2TraitLabel(text) {
  return String(text || '').replace(/[a-z0-9]+/gi, (word) =>
    DICE.test(word) ? word : word.charAt(0).toUpperCase() + word.slice(1),
  );
}

// Several traits as one line: `{{pf2-trait-label list}}` → "Emotion, Human, Mental".
export default helper(([value]) =>
  Array.isArray(value)
    ? value.map(pf2TraitLabel).join(', ')
    : pf2TraitLabel(value),
);
