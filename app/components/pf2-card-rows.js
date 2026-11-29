import Component from '@glimmer/component';
import { service } from '@ember/service';
import { action } from '@ember/object';

// Emblem of Ea: draws each card opened from a name into the row the `pf2-lookup` service inserted under that name.
// There is one, in the application template, so a card can open on any page:
//
// - a name on a sheet or in the search box opens its card through `Pf2Name`;
// - a link the game wrote with `data-pf2-key` (a wiki page's pf2link and pf2list tags, a link inside a wiki card)
//   opens its card through the click listener here.
//
// Moving to another page closes every open card.
export default class Pf2CardRows extends Component {
  @service pf2Lookup;
  @service router;

  constructor(owner, args) {
    super(owner, args);
    document.addEventListener('click', this.clicked);
    this.router.on('routeWillChange', this.leaving);
  }

  willDestroy() {
    super.willDestroy(...arguments);
    document.removeEventListener('click', this.clicked);
    this.router.off('routeWillChange', this.leaving);
    this.pf2Lookup.closeAll();
  }

  // A plain click on a card link opens the card in the page. A card handles its own links first, and a click with
  // a key held opens the link's own page, as a link does.
  @action
  clicked(event) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;

    let link = event.target.closest?.('a[data-pf2-key]');
    if (!link) return;

    let key = link.dataset.pf2Key;
    let at = key.indexOf(':');
    if (at < 0) return;

    event.preventDefault();
    this.pf2Lookup.toggle(key.slice(0, at), key.slice(at + 1), link);
  }

  @action
  leaving(transition) {
    if (!transition.queryParamsOnly) this.pf2Lookup.closeAll();
  }

  @action
  follow(opened, key) {
    this.pf2Lookup.follow(opened, key);
  }

  @action
  back(opened) {
    this.pf2Lookup.back(opened);
  }

  @action
  close(opened) {
    this.pf2Lookup.close(opened);
  }

  lastOf(trail) {
    return trail[trail.length - 1];
  }
}
