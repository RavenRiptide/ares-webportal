import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import Pf2PickerTab from '../utils/pf2-picker-tab';

// Emblem of Ea: the Pathfinder 2e tab of the chargen page. It shows the sheet as the game has it, and on steps 1 to 4
// it sends each choice to the game the moment the player makes it. The game decides everything: which
// options to offer, whether a choice goes through, and what's left. This only lays out what it sends back. A player
// can also make choices in the game, so the tab asks again whenever the window comes back into view.
export default class Pf2Chargen extends Pf2PickerTab {
  // The step being looked at, when it isn't the one the character is at.
  @tracked picked = null;
  // The player asked to go back a step and hasn't confirmed it yet.
  @tracked confirmingBack = false;
  @tracked search = '';
  @tracked language = '';
  // Step 4: which part is shown (feats, spells, the familiar or pet, or the animal companion).
  @tracked part = 'feats';

  get request() {
    return 'pf2ChargenState';
  }

  get optionsRequest() {
    return 'pf2ChargenOptions';
  }

  optionsArgs(picker) {
    return { replace: picker.replace || '' };
  }

  constructor(owner, args) {
    super(owner, args);
    this.refresh = () => {
      if (document.visibilityState === 'visible' && !this.busy) this.load();
    };
    window.addEventListener('focus', this.refresh);
    document.addEventListener('visibilitychange', this.refresh);
  }

  async load() {
    await super.load();
    this.openNextSlot();
  }

  willDestroy() {
    super.willDestroy(...arguments);
    window.removeEventListener('focus', this.refresh);
    document.removeEventListener('visibilitychange', this.refresh);
  }

  // A step the character has since left behind, or not reached, falls back to the one they're at.
  get viewing() {
    let steps = this.data?.steps || [];
    let picked = steps.find((step) => step.key === this.picked);
    return picked && picked.state !== 'later' ? picked.key : this.data?.step;
  }

  get atCurrent() {
    return this.viewing === this.data?.step;
  }

  // The step at hand offers choices: the game sends controls only to the player, for steps 1 to 3.
  get editing() {
    return this.atCurrent && !!this.data?.controls;
  }

  get controls() {
    return this.data?.controls || {};
  }

  get steps() {
    return (this.data?.steps || []).map((step, index) => ({
      ...step,
      number: index + 1,
      viewing: step.key === this.viewing,
    }));
  }

  get open() {
    return this.data?.open || {};
  }

  // The familiar or pet and the animal companion, each with its own open choices. While step 4 is being edited, each
  // has a part of its own instead.
  get pets() {
    if (this.editing && this.viewing === 'feats') return [];
    let feats = this.data?.feats || {};
    return [
      feats.familiar && { ...feats.familiar, open: this.open.familiar },
      feats.companion && { ...feats.companion, open: this.open.companion },
    ].filter((pet) => pet);
  }

  // The part of step 4 on show: the one picked, while the game still sends it, else Feats.
  get shownPart() {
    let parts = (this.controls.parts || []).map((part) => part.key);
    return parts.includes(this.part) ? this.part : 'feats';
  }

  get familiarControls() {
    return this.controls.familiar;
  }

  // Skills and lores whose names include what the player typed: a free skill on step 3, or one a feat reopened.
  get searchResults() {
    let text = this.search.trim().toLowerCase();
    if (!text) return [];
    let candidates = (this.controls.free || this.controls.featskills)?.candidates || [];
    return candidates.filter((name) => name.toLowerCase().includes(text)).slice(0, 12);
  }

  async send(request, args) {
    if (this.busy) return;
    this.busy = true;
    let answer = await this.gameApi.request(request, {
      id: this.args.char?.id,
      ...args,
    });
    if (this.isDestroying || this.isDestroyed) return;
    this.busy = false;

    if (!answer) {
      this.refused = 'The game did not answer.';
      return;
    }
    if (answer.error) {
      this.refused = answer.error;
      return;
    }
    this.data = answer;
    this.refused = answer.refused || null;
    this.notices = answer.notices || [];
    this.confirmingBack = false;
    let was = this.picker;
    this.search = '';
    this.language = '';
    this.picked = null;
    if (!answer.refused) {
      this.picker = null;
      this.selected = null;
    }
    this.openNextSlot(was);
  }

  // On step 4's feats, the picker stays open on a feat slot with a pick left: the one already open, else the first.
  // With no slot open, or a reopened skill to choose first, a feat picker closes. A choice's picker is left alone.
  // On its spells, the picker reopens on the rank it was choosing from (@was) while that rank has a pick left, but
  // not after a replacement.
  openNextSlot(was = null) {
    if (this.shownPart === 'spells') {
      let spells = this.controls.spells || {};
      let opens = [...(spells.lists || []), spells.innate, spells.makeshift].flatMap((group) => group?.open || []);
      let open = was?.list && !was.replace && opens.find((one) => one.element === was.element);
      if (!this.picker && open) this.openSpellPicker(open.element, open.heading, null);
      return;
    }
    if (this.shownPart !== 'feats') return;
    let feats = this.editing && this.viewing === 'feats' && !this.controls.featskills;
    let open = feats ? (this.controls.slots || []).filter((kind) => kind.open > 0) : [];
    if (this.picker && (!this.picker.feats || open.some((kind) => kind.element === this.picker.element))) return;
    if (open.length) this.openPicker(open[0].element, open[0].heading);
    else this.picker = null;
  }

  act(name, args) {
    return this.send('pf2ChargenAct', { action: name, args });
  }

  @action
  view(key) {
    this.picked = key;
  }

  @action
  undo() {
    this.send('pf2ChargenUndo', {});
  }

  @action
  redo() {
    this.send('pf2ChargenRedo', {});
  }

  @action
  setField(element, event) {
    let value = event.target.value;
    if (value) this.act('set_base_info', { element, value });
  }

  @action
  setBoost(type, event) {
    let ability = event.target.value;
    if (ability) this.act('set_boost', { type, ability });
  }

  @action
  chooseSkill(type, event) {
    let skill = event.target.value;
    if (skill) this.act('train_skill', { type, skill });
  }

  @action
  trainFree(skill) {
    this.act('train_skill', { type: 'free', skill });
  }

  @action
  untrain(type, skill) {
    this.act('untrain_skill', { type, skill });
  }

  @action
  setSearch(event) {
    this.search = event.target.value;
  }

  @action
  setLanguage(event) {
    this.language = event.target.value;
  }

  @action
  learn() {
    if (this.language) this.act('learn_language', { language: this.language });
  }

  @action
  forget(language) {
    this.act('forget_language', { language });
  }

  @action
  showPart(part) {
    this.part = part;
    this.picker = null;
    this.selected = null;
    this.openNextSlot();
  }

  // Opens the picker on a feat slot's list or a long choice's.
  @action
  openPicker(element, heading) {
    this.openList(element, heading);
  }

  // Opens the picker on a spell list's rank ("spell:<list>:<rank>"), or, given a chosen spell's row, on the spells
  // that could take its place.
  @action
  openSpellPicker(element, heading, row) {
    this.openList(element, heading, {
      list: element.split(':')[1],
      replace: row ? row.name : null,
      replaceLine: row ? row.replace_line : null,
    });
  }

  // Selects the option a row offers, for the list the picker has open.
  @action
  selectRow(row) {
    let element = this.picker?.element || '';
    let [kind, name] = [element.slice(0, element.indexOf(':')), element.slice(element.indexOf(':') + 1)];
    if (kind === 'feat') {
      this.act('select_feat', { type: name, feat: row.name });
    } else if (kind === 'spell') {
      this.selectSpell(name, row.name);
    } else {
      this.act('choose_option', { option: name, value: row.name });
    }
  }

  // A spell for a list's rank ("<list>:<rank>"), in place of the one the picker is replacing, if any.
  selectSpell(name, spell) {
    let [list, rank] = name.split(':');
    let old = this.picker?.replace || '';
    if (list === 'innate') {
      this.act('learn_innate_spell', { rank, spell, old });
    } else if (list === 'makeshift') {
      this.act('choose_makeshift_spell', { rank, spell, old });
    } else {
      let found = (this.controls.spells?.lists || []).find((one) => one.list === list);
      this.act('learn_spell', { class: found?.class, rank, spell, old });
    }
  }

  @action
  chooseFont(font) {
    this.act('choose_divine_font', { font });
  }

  @action
  chooseOption(option, value) {
    this.act('choose_option', { option, value });
  }

  @action
  lockFeatSkills() {
    this.act('commit_stage', { stage: this.controls.featskills?.commit });
  }

  @action
  next() {
    this.act('commit_stage', { stage: this.controls.next?.commit });
  }

  @action
  askBack() {
    this.confirmingBack = true;
  }

  @action
  stay() {
    this.confirmingBack = false;
  }

  @action
  goBack() {
    this.act('restore_stage', { checkpoint: this.controls.back?.checkpoint });
  }
}
