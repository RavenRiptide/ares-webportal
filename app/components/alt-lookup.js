import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';

// Emblem of Ea: Alt Lookup. Staff who manage alts look up a player's registration and ban history by email or by a
// character's name, as `alts <name or email>` does in the game. Admins can lift a ban from here, as `alt/unban` does.
export default class AltLookup extends Component {
  @service gameApi;

  @tracked target = '';
  @tracked busy = false;
  @tracked error = null;
  @tracked players = [];
  @tracked canUnban = false;
  // The email whose Lift Ban is waiting for staff to confirm.
  @tracked confirming = null;
  // What the game said after lifting a ban: { email, message, passwords }.
  @tracked lifted = null;

  constructor(owner, args) {
    super(owner, args);
    if (args.target) {
      this.target = args.target;
      this.search();
    }
  }

  get results() {
    return this.players.map((player) => ({
      ...player,
      currentBan: (player.bans || []).find((ban) => ban.current),
      pastBans: (player.bans || []).filter((ban) => !ban.current),
      confirming: this.confirming === player.email,
      lifted: this.lifted?.email === player.email ? this.lifted : null,
    }));
  }

  @action
  update(event) {
    this.target = event.target.value;
  }

  @action
  async search(event) {
    event?.preventDefault();
    if (this.busy) return;
    this.busy = true;
    this.error = null;
    this.confirming = null;
    this.lifted = null;
    let answer = await this.gameApi.request('altLookup', { target: this.target });
    if (this.isDestroying || this.isDestroyed) return;
    this.busy = false;
    if (!answer) {
      this.error = 'The game did not answer.';
      this.players = [];
    } else if (answer.error) {
      this.error = answer.error;
      this.players = [];
    } else {
      this.players = answer.players;
      this.canUnban = !!answer.can_unban;
    }
  }

  @action
  confirmLift(email) {
    this.confirming = email;
    this.lifted = null;
  }

  @action
  cancelLift() {
    this.confirming = null;
  }

  @action
  async lift(email) {
    if (this.busy) return;
    this.busy = true;
    this.error = null;
    let answer = await this.gameApi.request('altUnban', { target: email });
    if (this.isDestroying || this.isDestroyed) return;
    this.busy = false;
    this.confirming = null;
    if (!answer) {
      this.error = 'The game did not answer.';
    } else if (answer.error) {
      this.error = answer.error;
    } else {
      this.players = this.players.map((player) => (player.email === email ? answer.player : player));
      this.lifted = { email: answer.player.email, message: answer.message, passwords: answer.passwords };
    }
  }
}
