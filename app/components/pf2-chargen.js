import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import Pf2ProfileTab from '../utils/pf2-profile-tab';

// Emblem of Ea: the Pathfinder 2e tab of the chargen page. It shows the sheet as the game has it, and on steps 1 to 4
// it sends each choice to the game the moment the player makes it. The game decides everything: which
// options to offer, whether a choice goes through, and what's left. This only lays out what it sends back. A player
// can also make choices in the game, so the tab asks again whenever the window comes back into view.
export default class Pf2Chargen extends Pf2ProfileTab {
  // The step being looked at, when it isn't the one the character is at.
  @tracked picked = null;
  // A choice is on its way to the game.
  @tracked busy = false;
  // Why the game refused the last choice, and what it said about the last one that went through.
  @tracked refused = null;
  @tracked notices = [];
  // The player asked to go back a step and hasn't confirmed it yet.
  @tracked confirmingBack = false;
  @tracked search = '';
  @tracked language = '';
  // Step 4: which part is shown (feats, spells, the familiar or pet, or the animal companion), the list open in the
  // picker, the picker row whose card is shown beside it, the chosen feat or pick whose card is open in place (as
  // "<where>:<card key>"), and what the player has typed or selected for a detail but not yet set, by field.
  @tracked part = 'feats';
  @tracked picker = null;
  @tracked selected = null;
  @tracked expanded = null;
  @tracked drafts = {};

  get request() {
    return 'pf2ChargenState';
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
    clearTimeout(this.filterTimer);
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

  // A pet's two abilities and, when either is one that asks for a Speed (Fast Movement), the Speeds the game says it
  // can raise beside the other one.
  get petSlots() {
    let pet = this.controls.familiar?.pet;
    if (!pet) return [];
    let held = pet.value || [];
    let first = this.drafts['pet-first'] ?? held[0]?.name ?? '';
    let second = this.drafts['pet-second'] ?? held[1]?.name ?? '';
    let slots = [
      { key: 'pet-first', label: 'First ability', options: pet.options, value: first },
      { key: 'pet-second', label: 'Second ability', options: pet.options, value: second },
    ];
    let asking = [first, second].find((name) => pet.choice.includes(name));
    if (asking) {
      let other = asking === first ? second : first;
      let chosen = held.find((one) => one.name === asking)?.choice || '';
      slots.push({
        key: 'pet-speed',
        label: 'Fast Movement Speed',
        options: other ? pet.speeds[other] || [] : [],
        value: this.drafts['pet-speed'] ?? chosen,
      });
    }
    return slots;
  }

  get petReady() {
    return this.petSlots.length > 1 && this.petSlots.every((slot) => slot.value);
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
      this.drafts = {};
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

  // One page of the list open in the picker, from the game, which filters it and says which options can be selected.
  async loadOptions(append) {
    let picker = this.picker;
    if (!picker) return;
    let page = append ? picker.page + 1 : 1;
    let answer = await this.gameApi.request('pf2ChargenOptions', {
      id: this.args.char?.id,
      element: picker.element,
      filter: picker.filter,
      page,
      all: picker.all,
      replace: picker.replace || '',
    });
    if (this.isDestroying || this.isDestroyed || this.picker?.element !== picker.element) return;

    if (!answer || answer.error) {
      this.picker = { ...this.picker, error: answer?.error || 'The game did not answer.', loaded: true };
      return;
    }
    this.picker = {
      ...this.picker,
      page,
      more: answer.more,
      rows: append ? [...this.picker.rows, ...answer.rows] : answer.rows,
      error: null,
      loaded: true,
    };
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

  // Opens the picker on a feat slot's list or a long choice's. A feat list's element is "feat:<type>", a choice's
  // "choice:<name>".
  @action
  openPicker(element, heading) {
    this.picker = {
      element,
      heading,
      feats: element.startsWith('feat:'),
      choice: element.startsWith('choice:'),
      filter: '',
      all: false,
      page: 1,
      rows: [],
      more: false,
      loaded: false,
    };
    this.selected = null;
    this.loadOptions(false);
  }

  // Opens the picker on a spell list's rank ("spell:<list>:<rank>"), or, given a chosen spell's row, on the spells
  // that could take its place.
  @action
  openSpellPicker(element, heading, row) {
    this.picker = {
      element,
      heading,
      list: element.split(':')[1],
      replace: row ? row.name : null,
      replaceLine: row ? row.replace_line : null,
      filter: '',
      all: false,
      page: 1,
      rows: [],
      more: false,
      loaded: false,
    };
    this.selected = null;
    this.loadOptions(false);
  }

  @action
  closePicker() {
    this.picker = null;
    this.selected = null;
  }

  // Asks the game again a moment after the player stops typing.
  @action
  setFilter(event) {
    let filter = event.target.value;
    this.picker = { ...this.picker, filter };
    clearTimeout(this.filterTimer);
    this.filterTimer = setTimeout(() => this.loadOptions(false), 300);
  }

  @action
  toggleAll(event) {
    this.picker = { ...this.picker, all: event.target.checked };
    this.loadOptions(false);
  }

  @action
  moreOptions() {
    this.loadOptions(true);
  }

  // Shows a picker row's card beside the list.
  @action
  showCard(row) {
    this.selected = row;
  }

  // Opens or closes a chosen feat's or pick's card in place.
  @action
  toggleCard(place) {
    this.expanded = this.expanded === place ? null : place;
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

  // Keeps what the player typed or selected for a detail until they set it.
  @action
  draft(field, event) {
    this.drafts = { ...this.drafts, [field]: event.target.value };
  }

  @action
  setDetail(field, current) {
    this.act('set_familiar_detail', { field, value: this.drafts[field] ?? current ?? '' });
  }

  @action
  setSpecific(current) {
    this.act('choose_specific_familiar', { name: this.drafts.specific ?? current });
  }

  @action
  setFamiliarChoice(word, current) {
    this.act('make_familiar_choice', { choice: word, answer: this.drafts[`choice-${word}`] ?? current ?? '' });
  }

  // The two abilities as the game reads them: "Fast Movement (land), Tough".
  @action
  setPetAbilities() {
    let [first, second, speed] = this.petSlots;
    let choosing = this.controls.familiar.pet.choice;
    let named = (slot) => (speed && choosing.includes(slot.value) ? `${slot.value} (${speed.value})` : slot.value);
    this.act('choose_pet_abilities', { abilities: `${named(first)}, ${named(second)}` });
  }

  @action
  nameCompanion(current) {
    this.act('name_companion', { name: this.drafts['companion-name'] ?? current ?? '' });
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

  // Clears what the game said about the last choice. The next choice replaces it anyway.
  @action
  closeNotices() {
    this.notices = [];
  }

  @action
  goBack() {
    this.act('restore_stage', { checkpoint: this.controls.back?.checkpoint });
  }
}
