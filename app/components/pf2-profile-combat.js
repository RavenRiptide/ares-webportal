import Pf2ProfileTab from '../utils/pf2-profile-tab';

// Emblem of Ea: the Combat tab of the profile's Pathfinder 2e section - what `csheet` shows outside an encounter.
export default class Pf2ProfileCombat extends Pf2ProfileTab {
  get request() {
    return 'pf2ProfileCombat';
  }
}
