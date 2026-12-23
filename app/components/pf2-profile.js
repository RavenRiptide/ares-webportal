import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';

// Emblem of Ea: the Pathfinder 2e section of a character's profile. `char.custom.pf2` says which tabs the character has;
// without it the section isn't drawn. Like the stock profile sections, it opens on a blank '+' tab that only shows
// the section title, so the profile stays compact. A tab loads the first time it is opened and stays loaded.
const INDEX_TAB = { key: 'index', label: '+' };
const TABS = [
  { key: 'sheet', label: 'Sheet' },
  { key: 'combat', label: 'Combat' },
  { key: 'spells', label: 'Spells' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'formulas', label: 'Formulas' },
  { key: 'familiar', label: 'Familiar' },
  { key: 'companion', label: 'Animal Companion' },
  { key: 'advance', label: 'Level Advancement' },
];

export default class Pf2Profile extends Component {
  @tracked active = 'index';
  @tracked opened = [];

  get flags() {
    return this.args.char?.custom?.pf2;
  }

  get tabs() {
    let flags = this.flags || {};
    return [INDEX_TAB, ...TABS.filter((tab) => flags[tab.key])].map((tab) => ({
      ...tab,
      active: tab.key === this.active,
      opened: this.opened.includes(tab.key),
    }));
  }

  get advance() {
    return this.tabs.find((tab) => tab.key === 'advance');
  }

  @action
  show(key) {
    this.active = key;
    // The index pane is drawn on its own in the template, so it never joins the loaded tabs.
    if (key !== INDEX_TAB.key && !this.opened.includes(key)) this.opened = [...this.opened, key];
  }
}
