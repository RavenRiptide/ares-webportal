import Pf2ProfileTab from '../utils/pf2-profile-tab';

// Emblem of Ea: the Animal Companion tab of the profile's Pathfinder 2e section - an approved companion's stats and
// what it wears, as `sheet/companion` shows them.
export default class Pf2ProfileCompanion extends Pf2ProfileTab {
  get request() {
    return 'pf2ProfileCompanion';
  }

  // "Rowan's animal companion · Wolf · Young · Level 1"
  get summary() {
    let c = this.data || {};
    return [
      `${c.master}'s animal companion`,
      c.type,
      c.stage,
      `Level ${c.level}`,
    ].join(' · ');
  }

  get movement() {
    return (this.data?.special_movement || [])
      .map((one) => `${one.movement} ${one.feet} feet`)
      .join(', ');
  }
}
