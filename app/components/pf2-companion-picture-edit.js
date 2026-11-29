import Component from '@glimmer/component';
import { action, set } from '@ember/object';

// Emblem of Ea: the Edit page's Animal Companion tab. The player chooses a picture of their animal companion from the
// files in their character's folder, as they choose a familiar's. The Edit page's Save button saves it.
export default class Pf2CompanionPictureEdit extends Component {
  get companion() {
    return this.args.char?.custom?.pf2_companion || {};
  }

  // "Ash", or "your animal companion" before it has a name.
  get called() {
    return this.companion.name || 'your animal companion';
  }

  @action
  pictureChanged(file) {
    set(this.args.char, 'custom.pf2_companion.image', file);
  }
}
