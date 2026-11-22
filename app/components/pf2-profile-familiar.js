import Pf2ProfileTab from '../utils/pf2-profile-tab';

// Emblem of Ea: the Familiar tab of the profile's Pathfinder 2e section - an approved familiar's or pet's stats and
// abilities, as `sheet/familiar` shows them.
export default class Pf2ProfileFamiliar extends Pf2ProfileTab {
  get request() {
    return 'pf2ProfileFamiliar';
  }

  // "Cor'lana's familiar · Leucistic raven · level 2"
  get summary() {
    let f = this.data || {};
    return [
      `${f.master}'s ${f.pet ? 'pet' : 'familiar'}`,
      f.species,
      `level ${f.level}`,
    ].join(' · ');
  }

  get movement() {
    return (this.data?.special_movement || [])
      .map((one) => `${one.movement} ${one.feet} feet`)
      .join(', ');
  }

  get today() {
    let today = this.data?.today;
    if (!today) return null;
    return { ...today, none: !today.familiar.length && !today.master.length };
  }
}
