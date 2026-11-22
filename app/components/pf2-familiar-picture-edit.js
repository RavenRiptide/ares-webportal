import Component from '@glimmer/component';
import { action, set } from '@ember/object';

// Emblem of Ea: the Edit page's Familiar tab. The player chooses a picture of their familiar or pet from the files in
// their character's folder, as they choose a profile image. The Edit page's Save button saves it.
export default class Pf2FamiliarPictureEdit extends Component {
  get familiar() {
    return this.args.char?.custom?.pf2_familiar || {};
  }

  // "Smudge", or "your familiar" before it has a name.
  get called() {
    return (
      this.familiar.name || (this.familiar.pet ? 'your pet' : 'your familiar')
    );
  }

  @action
  pictureChanged(file) {
    set(this.args.char, 'custom.pf2_familiar.image', file);
  }
}
