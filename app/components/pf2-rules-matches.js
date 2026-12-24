import Component from '@glimmer/component';
import { service } from '@ember/service';

// Emblem of Ea: the Pathfinder Rules box on Search Wiki. It matches what is typed in Title and Text against the names
// in the `pf2-lookup` index, so it asks the game nothing as you type. A converted wiki list page is a few tags rather
// than hundreds of names, so a wiki search alone would no longer find a spell on it; this box finds it.
const GROUPS = [
  { kind: 'spell', label: 'Spells', noun: 'spells' },
  { kind: 'feat', label: 'Feats', noun: 'feats' },
  { kind: 'item', label: 'Items', noun: 'items' },
  { kind: 'action', label: 'Actions', noun: 'actions' },
  { kind: 'condition', label: 'Conditions', noun: 'conditions' },
  { kind: 'minion', label: 'Minions', noun: 'minions' },
];

const SHOWN = 5;

export default class Pf2RulesMatches extends Component {
  @service pf2Lookup;

  constructor(owner, args) {
    super(owner, args);
    this.pf2Lookup.loadIndex();
  }

  get words() {
    return [this.args.title, this.args.text]
      .map((one) =>
        String(one || '')
          .trim()
          .toLowerCase(),
      )
      .filter((one) => one);
  }

  get typed() {
    return this.words.length > 0;
  }

  // Exact names first, then names starting with what was typed, then names containing it.
  rank(name) {
    let lower = String(name).toLowerCase();
    if (this.words.some((word) => lower === word)) return 0;
    if (this.words.some((word) => lower.startsWith(word))) return 1;
    if (this.words.some((word) => lower.includes(word))) return 2;
    return null;
  }

  get groups() {
    if (!this.typed) return [];
    let rows = this.pf2Lookup.rows || [];

    return GROUPS.map((group) => {
      let found = rows
        .filter((row) => row[0] === group.kind)
        .map((row) => ({ row, rank: this.rank(row[1]) }))
        .filter((one) => one.rank !== null)
        .sort(
          (a, b) =>
            a.rank - b.rank || String(a.row[1]).localeCompare(String(b.row[1])),
        )
        .map((one) => ({ name: one.row[1], kind: group.kind }));

      return {
        ...group,
        total: found.length,
        items: found.slice(0, SHOWN),
        more: found.length > SHOWN,
      };
    }).filter((group) => group.total > 0);
  }

  get total() {
    return this.groups.reduce((sum, group) => sum + group.total, 0);
  }

  // The words the compendium's Name filter is given by "See all".
  get query() {
    return this.words[0] || '';
  }
}
