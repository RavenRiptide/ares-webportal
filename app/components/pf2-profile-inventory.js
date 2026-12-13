import Pf2ProfileTab from '../utils/pf2-profile-tab';

// Emblem of Ea: the Inventory tab of the profile's Pathfinder 2e section - what `gear` shows, with each bag's contents.
export default class Pf2ProfileInventory extends Pf2ProfileTab {
  get request() {
    return 'pf2ProfileInventory';
  }

  // Gear and consumables in one list, each saying which it is.
  get carried() {
    let gear = (this.data?.gear || []).map((one) => ({
      ...one,
      kind: 'Adventuring gear',
    }));
    let consumables = (this.data?.consumables || []).map((one) => ({
      ...one,
      kind: 'Consumable',
    }));
    return [...gear, ...consumables];
  }

  get empty() {
    let data = this.data || {};
    return (
      [
        'weapons',
        'armor',
        'shields',
        'worn',
        'assistive',
        'gear',
        'consumables',
        'bags',
      ].every((key) => !(data[key] || []).length) && !data.companion_worn
    );
  }
}
