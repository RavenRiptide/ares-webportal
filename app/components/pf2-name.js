import Component from '@glimmer/component';
import { service } from '@ember/service';
import { action } from '@ember/object';
import { modifier } from 'ember-modifier';

// Emblem of Ea: a named thing on a page ({ name, kind, label }). A spell, feat, item, action, condition or minion the Pathfinder
// Compendium has is a button that opens its card under the row naming it; anything else is plain text.
// @plain draws it as a name in running text instead of a chip.
export default class Pf2Name extends Component {
  @service pf2Lookup;

  element = null;

  capture = modifier((element) => {
    this.element = element;
  });

  constructor(owner, args) {
    super(owner, args);
    this.pf2Lookup.loadIndex();
  }

  // A name leaving the page takes its open card with it.
  willDestroy() {
    super.willDestroy(...arguments);
    let opened = this.opened;
    if (opened) this.pf2Lookup.close(opened, false);
  }

  get text() {
    return this.args.item?.label || this.args.item?.name;
  }

  get linkable() {
    let item = this.args.item;
    return item && this.pf2Lookup.knows(item.kind, item.name);
  }

  get opened() {
    // Read the open list first, so this redraws whenever a card opens or closes.
    let open = this.pf2Lookup.open;
    return this.element
      ? open.find((one) => one.anchor === this.element)
      : null;
  }

  get expanded() {
    return !!this.opened;
  }

  @action
  toggle(event) {
    let item = this.args.item;
    this.pf2Lookup.toggle(item.kind, item.name, event.currentTarget);
  }
}
