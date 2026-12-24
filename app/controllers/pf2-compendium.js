import Controller from '@ember/controller';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';

// Emblem of Ea: the Pathfinder Compendium's filters, kept in the query string so a filtered list can be bookmarked
// or linked from the wiki. Rows are `[kind, name, level, action, rarity, traits, tags]` from the `pf2-lookup` index.
const KINDS = [
  { value: 'spell', label: 'Spells', noun: 'spells' },
  { value: 'feat', label: 'Feats', noun: 'feats' },
  { value: 'item', label: 'Items', noun: 'items' },
  { value: 'action', label: 'Actions', noun: 'actions' },
  { value: 'condition', label: 'Conditions', noun: 'conditions' },
  { value: 'minion', label: 'Minions', noun: 'minions' },
];

const ACTIONS = [
  { value: '1', label: 'One action' },
  { value: '2', label: 'Two actions' },
  { value: '3', label: 'Three actions' },
  { value: 'r', label: 'Reaction' },
  { value: 'f', label: 'Free action' },
  { value: 'long', label: '1 minute or more' },
];

const RARITIES = ['common', 'uncommon', 'rare', 'unique'];

// What each kind's tags are, as the filter that reads them is labelled.
const TAG_LABELS = {
  spell: 'Tradition',
  feat: 'Feat type',
  item: 'Category',
  action: 'Category',
  minion: 'Category',
};

const PAGE = 100;

export default class Pf2CompendiumController extends Controller {
  @service pf2Lookup;

  queryParams = [
    'kind',
    'q',
    'lmin',
    'lmax',
    'trait',
    'tradition',
    'action',
    'rarity',
  ];

  @tracked kind = 'spell';
  @tracked q = '';
  @tracked lmin = '';
  @tracked lmax = '';
  @tracked trait = '';
  // A spell's tradition, a feat's type, or an item's or action's category: each kind's tag.
  @tracked tradition = '';
  @tracked action = '';
  @tracked rarity = '';

  @tracked shown = PAGE;
  @tracked selected = null;
  // The name last searched for, once typing stops, to offer a renamed entry's new name.
  @tracked checkedName = '';

  kinds = KINDS;
  actions = ACTIONS;
  rarities = RARITIES;

  get noun() {
    return (KINDS.find((one) => one.value === this.kind) || KINDS[0]).noun;
  }

  get levelLabel() {
    return this.kind === 'spell' ? 'Rank' : 'Level';
  }

  get hasLevels() {
    return !['action', 'condition', 'minion'].includes(this.kind);
  }

  // A condition has no action cost, traits, or rarity, so its list shows none of those filters or columns. A
  // minion has traits and rarity but no action cost.
  get hasActions() {
    return !['condition', 'minion'].includes(this.kind);
  }

  get hasTraits() {
    return this.kind !== 'condition';
  }

  get tagLabel() {
    return TAG_LABELS[this.kind];
  }

  get ofKind() {
    return (this.pf2Lookup.rows || []).filter((row) => row[0] === this.kind);
  }

  get traitOptions() {
    return [...new Set(this.ofKind.flatMap((row) => row[5] || []))].sort();
  }

  get tagOptions() {
    return [...new Set(this.ofKind.flatMap((row) => row[6] || []))].sort();
  }

  get results() {
    let words = this.q.trim().toLowerCase();
    let lmin = this.lmin === '' ? null : Number(this.lmin);
    let lmax = this.lmax === '' ? null : Number(this.lmax);

    // A filter the kind doesn't show is left out, so a value carried over from another kind hides nothing.
    let levels = this.hasLevels;
    let traits = this.hasTraits;
    let actions = this.hasActions;

    return this.ofKind.filter((row) => {
      if (words && !String(row[1]).toLowerCase().includes(words)) return false;
      if (levels && lmin !== null && (row[2] ?? -1) < lmin) return false;
      if (levels && lmax !== null && (row[2] ?? 99) > lmax) return false;
      if (traits && this.trait && !(row[5] || []).includes(this.trait))
        return false;
      if (this.tradition && !(row[6] || []).includes(this.tradition))
        return false;
      if (traits && this.rarity && row[4] !== this.rarity) return false;
      if (actions && this.action && !this.costMatches(row[3], this.action))
        return false;
      return true;
    });
  }

  // A range like "1-3" matches each cost inside it, and a choice like "1/2" each of its two.
  costMatches(code, wanted) {
    if (!code) return false;
    let range = /^(\d)[-/](\d)$/.exec(code);
    if (range && /^\d$/.test(wanted)) {
      return (
        Number(wanted) >= Number(range[1]) && Number(wanted) <= Number(range[2])
      );
    }
    return code === wanted;
  }

  get visible() {
    return this.results.slice(0, this.shown);
  }

  get more() {
    return Math.min(PAGE, this.results.length - this.shown);
  }

  get selectedKey() {
    return this.selected;
  }

  // An old name that the game renamed, when the name typed matches nothing.
  get renamedCard() {
    if (this.results.length || !this.checkedName) return null;
    let card = this.pf2Lookup.cardNow(`${this.kind}:${this.checkedName}`);
    return card?.renamed_to ? card : null;
  }

  // "Abundant Step is now Shrink the Span.", split around the new name, which becomes a button.
  get renamedParts() {
    let card = this.renamedCard;
    if (!card) return null;
    let message = card.message || '';
    let at = message.lastIndexOf(card.name);
    if (at < 0) return { before: `${message} `, name: card.name, after: '' };
    return {
      before: message.slice(0, at),
      name: card.name,
      after: message.slice(at + card.name.length),
    };
  }

  rowKey(row) {
    return `${row[0]}:${row[1]}`;
  }

  // Cantrips are listed at 0, before rank 1, and show as "Cantrip 3", from the rank a cantrip's row ends with.
  levelText(row) {
    return row[0] === 'spell' && row[2] === 0 ? `Cantrip ${row[7] ?? 1}` : row[2];
  }

  @action
  setFilter(field, event) {
    this[field] = event.target.value;
    this.shown = PAGE;
    if (field === 'kind') {
      this.trait = '';
      this.tradition = '';
      this.selected = null;
    }
  }

  @action
  typed(event) {
    this.q = event.target.value;
    this.shown = PAGE;
  }

  @action
  checkName(event) {
    this.checkedName = event.target.value.trim();
  }

  @action
  clear() {
    this.q = '';
    this.lmin = '';
    this.lmax = '';
    this.trait = '';
    this.tradition = '';
    this.action = '';
    this.rarity = '';
    this.checkedName = '';
    this.shown = PAGE;
  }

  @action
  showMore() {
    this.shown += PAGE;
  }

  @action
  select(row) {
    this.selected = this.rowKey(row);
  }

  @action
  follow(key) {
    this.selected = key;
  }

  @action
  useName(key) {
    let at = key.indexOf(':');
    this.q = key.slice(at + 1);
    this.checkedName = '';
    this.selected = key;
  }
}
