import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';

// Emblem of Ea: the Alt Registration tab, on the profile (@place="profile") and in chargen (@place="chargen"). It asks
// the game for the registration and draws what comes back; each form sends its change to the game, which answers
// with what the game command would say and the registration as it now stands. The game decides who sees what:
// is_self (register or move this character), is_own (change the email and code word), and is_staff (staff tools).
export default class AltRegistration extends Component {
  @service gameApi;

  @tracked data = null;
  @tracked loadError = null;
  @tracked busy = false;
  // The code word and the rest of the registration are hidden until the viewer asks to see them.
  @tracked shown = false;
  // Is this the player's first character, or are they joining a registration they already have?
  @tracked kind = 'first';
  // What the viewer has typed into each field, by name.
  @tracked drafts = {};
  // The result of the last change, shown beside the form it came from: { section, ok, text }.
  @tracked status = null;

  constructor(owner, args) {
    super(owner, args);
    this.load();
  }

  get isChargen() {
    return this.args.place === 'chargen';
  }

  get name() {
    return this.data?.name || this.args.char?.name;
  }

  get isFirst() {
    return this.kind === 'first';
  }

  // Staff looking at someone else's registration see it at once; the player's own stays hidden until asked.
  get staffOnly() {
    return this.data?.is_staff && !this.data?.is_own;
  }

  statusFor(section) {
    return this.status?.section === section ? this.status : null;
  }

  get registerStatus() {
    return this.statusFor('register');
  }

  get moveStatus() {
    return this.statusFor('move');
  }

  get changeStatus() {
    return this.statusFor('change');
  }

  get staffStatus() {
    return this.statusFor('staff');
  }

  async load() {
    let answer = await this.gameApi.request('altRegistration', { id: this.args.char?.id });
    if (this.isDestroying || this.isDestroyed) return;
    if (!answer) this.loadError = 'The game did not answer.';
    else if (answer.error) this.loadError = answer.error;
    else {
      this.data = answer;
      this.shown = !!answer.is_staff && !answer.is_own;
    }
  }

  async send(request, args, section, fields) {
    if (this.busy) return;
    this.busy = true;
    this.status = null;
    let answer = await this.gameApi.request(request, { id: this.args.char?.id, ...args });
    if (this.isDestroying || this.isDestroyed) return;
    this.busy = false;
    if (!answer) {
      this.status = { section, ok: false, text: 'The game did not answer.' };
    } else if (answer.error) {
      this.status = { section, ok: false, text: answer.error };
    } else {
      this.data = answer.registration;
      this.status = { section, ok: true, text: answer.message };
      let drafts = { ...this.drafts };
      fields.forEach((field) => delete drafts[field]);
      this.drafts = drafts;
    }
  }

  @action
  update(field, event) {
    this.drafts = { ...this.drafts, [field]: event.target.value };
  }

  @action
  pick(kind) {
    this.kind = kind;
    this.status = null;
  }

  @action
  toggle() {
    this.shown = !this.shown;
  }

  @action
  register(event) {
    event?.preventDefault();
    if (this.isFirst) {
      this.send('altRegister', { target: this.drafts.email, codeword: this.drafts.codeword }, 'register', ['email', 'codeword']);
    } else {
      this.send('altRegister', { target: this.drafts.who, codeword: this.drafts.whoCodeword }, 'register', ['who', 'whoCodeword']);
    }
  }

  @action
  move(event) {
    event?.preventDefault();
    this.send('altRegister', { target: this.drafts.moveTarget, codeword: this.drafts.moveCodeword }, 'move', ['moveTarget', 'moveCodeword']);
  }

  @action
  changeEmail(event) {
    event?.preventDefault();
    this.send('altChangeEmail', { email: this.drafts.newEmail }, 'change', ['newEmail']);
  }

  @action
  changeCodeword(event) {
    event?.preventDefault();
    this.send('altChangeCodeword', { codeword: this.drafts.newCodeword }, 'change', ['newCodeword']);
  }

  @action
  addAlt(event) {
    event?.preventDefault();
    this.send('altAddAlt', { existing: this.drafts.existing }, 'staff', ['existing']);
  }

  @action
  unregister() {
    this.send('altUnregister', {}, 'staff', []);
  }
}
