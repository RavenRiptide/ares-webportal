import Component from '@glimmer/component';
import { service } from '@ember/service';
import { action } from '@ember/object';

// Emblem of Ea: one rules card from the Pathfinder Compendium, by @cardKey ("spell:Fireball").
//
// A link inside the card calls @onFollow with its key; with no @onFollow it opens that card's own page.
// @onBack and @backKey add "Back to <name>", @onClose adds Close, and @standalone leaves out the link to the
// card's own page, for that page itself.
export default class Pf2Card extends Component {
  @service pf2Lookup;
  @service router;

  get card() {
    return this.pf2Lookup.cardNow(this.args.cardKey);
  }

  get rarity() {
    let rarity = this.card?.rarity;
    return rarity && rarity !== 'common' ? rarity : null;
  }

  get heightened() {
    return this.card?.kind === 'spell';
  }

  // "Abundant Step is now Shrink the Span.", with the new name as a link.
  get renamed() {
    let card = this.card;
    if (!card?.renamed_to) return null;
    let message = card.message || '';
    let at = message.lastIndexOf(card.name);
    if (at < 0) return { before: message, name: card.name, after: '' };
    return {
      before: message.slice(0, at),
      name: card.name,
      after: message.slice(at + card.name.length),
    };
  }

  get renamedHref() {
    let key = this.card?.renamed_to;
    return key
      ? `/pf2/compendium/${this.kindOf(key)}/${encodeURIComponent(this.nameOf(key))}`
      : null;
  }

  get backName() {
    return this.nameOf(this.args.backKey);
  }

  nameOf(key) {
    let at = String(key || '').indexOf(':');
    return at < 0 ? key : key.slice(at + 1);
  }

  kindOf(key) {
    return String(key || '').split(':')[0];
  }

  go(key) {
    if (this.args.onFollow) {
      this.args.onFollow(key);
    } else {
      this.router.transitionTo(
        'pf2-compendium-card',
        this.kindOf(key),
        this.nameOf(key),
      );
    }
  }

  @action
  clicked(event) {
    let link = event.target.closest('a[data-pf2-key]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    this.go(link.dataset.pf2Key);
  }

  @action
  openRenamed(event) {
    event.preventDefault();
    this.go(this.card.renamed_to);
  }

  @action
  traitKey(trait) {
    return String(trait).toLowerCase();
  }
}
