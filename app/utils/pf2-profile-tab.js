import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { service } from '@ember/service';

// Emblem of Ea: a tab of the profile's Pathfinder 2e section. It asks the game for its view once, when the tab is
// first opened, and keeps the answer while the page is open. Each tab names the game's request for it with a
// `request` getter: a class field would be set only after this constructor has already asked.
export default class Pf2ProfileTab extends Component {
  @service gameApi;

  @tracked data = null;
  @tracked error = null;

  constructor(owner, args) {
    super(owner, args);
    this.load();
  }

  async load() {
    let answer = await this.gameApi.request(this.request, {
      id: this.args.char?.id,
    });
    if (this.isDestroying || this.isDestroyed) return;
    if (!answer) this.error = 'The game did not answer.';
    else if (answer.error) this.error = answer.error;
    else this.data = answer;
  }
}
