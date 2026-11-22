import Pf2ProfileTab from '../utils/pf2-profile-tab';

// Emblem of Ea: the Formulas tab of the profile's Pathfinder 2e section - the character's formula book, a block per
// catalogue and a row per item level.
export default class Pf2ProfileFormulas extends Pf2ProfileTab {
  get request() {
    return 'pf2ProfileFormulas';
  }
}
