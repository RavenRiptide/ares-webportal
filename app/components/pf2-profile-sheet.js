import Pf2ProfileTab from '../utils/pf2-profile-tab';

// Emblem of Ea: the Sheet tab of the profile's Pathfinder 2e section - what `sheet` shows outside an encounter.
// The chargen tab's Done step shows the same layout from its own request (@request).
export default class Pf2ProfileSheet extends Pf2ProfileTab {
  get request() {
    return this.args.request || 'pf2ProfileSheet';
  }

  // "Human (Versatile Human) · Scholar · Rune patron", under the class and level.
  get summary() {
    let who = this.data?.identity || {};
    let ancestry = who.heritage
      ? `${who.ancestry} (${who.heritage})`
      : who.ancestry;
    let subclass = who.subclass
      ? `${who.subclass} ${String(who.subclass_label || '').toLowerCase()}`
      : null;
    return [ancestry, who.background, subclass]
      .filter((part) => part)
      .join(' · ');
  }

  get subclass() {
    let who = this.data?.identity || {};
    return who.subclass_option
      ? `${who.subclass} (${who.subclass_option})`
      : who.subclass;
  }

  // A weapon group's ranks, as "simple trained, martial expert".
  get groups() {
    return (this.data?.proficiencies?.groups || []).map((group) => ({
      name: group.name,
      ranks: Object.entries(group.ranks || {})
        .filter(([, rank]) => rank)
        .map(([kind, rank]) => `${kind} ${rank}`)
        .join(', '),
    }));
  }
}
