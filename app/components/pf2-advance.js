import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import Pf2PickerTab, { pageNumbers } from '../utils/pf2-picker-tab';

// What each pick still open is sent to the game with, by the action the game names for it.
// The box a change was made in, whose message is shown just above it.
const MESSAGE_BOXES = {
  set_familiar_detail: 'familiar',
  choose_specific_familiar: 'familiar',
  make_familiar_choice: 'familiar',
  choose_pet_abilities: 'familiar',
  name_companion: 'companion',
};

const PICK_ARGS = {
  select_advance_feat: (entry, value) => ({ type: entry.type, feat: value }),
  advance_raise: (entry, value) =>
    entry.slot
      ? { type: entry.type, slot: entry.slot, value }
      : { type: entry.type, value },
  advance_language: (entry, value) => ({ language: value }),
  advance_option: (entry, value) => ({ feature: entry.feature, value }),
  choose_option: (entry, value) => ({ option: entry.choice, value }),
  retrain_feat: (entry, value) => ({ feat: value }),
  advance_archetype: (entry, value) => ({ type: entry.type, value }),
};

// The heading over each kind of pick. A feature's option and a feat's choice are headed by their own name.
const HEADINGS = {
  feat: (entry) => `${entry.label} Feat`,
  raise_ability: () => 'Attribute Boosts',
  raise_skill: (entry) =>
    entry.slot === 'untrained' ? 'Untrained Skill Training' : 'Skill Increase',
  raise_skill_choice: () => 'Skill Increase',
  language: () => 'Languages',
  class_option: (entry) => entry.feature,
  feat_choice: (entry) => entry.choice,
  retrain: () => 'Retrained Feat',
  repertoire: (entry) => entry.heading,
  spellbook: (entry) => entry.heading,
  innate: (entry) => entry.heading,
  signature: (entry) => entry.heading,
  familiar: (entry) => entry.title,
};

// The kinds of pick that are a list of spells, each rank opening the picker.
const SPELL_LISTS = ['repertoire', 'spellbook', 'innate'];

// How many skills and lores a page of the skill list holds.
const SKILLS_PAGE = 20;

// Emblem of Ea: the Level Advancement tab of the profile's Pathfinder 2e section, seen only by the character. It starts
// their next level, sends each choice to the game the moment they make it, and finishes or resets the level. The game
// decides everything: what to offer, whether a choice goes through, and what's left. Every change sends back the
// `stamp` of the view it was made from, so the game can refuse a page that's out of date. The player can also make
// choices in the game, so the tab asks again whenever the window comes back into view.
export default class Pf2Advance extends Pf2PickerTab {
  // The attributes chosen to boost but not yet sent. They last until the pick is made, as do the `drafts`: what's
  // selected for other picks, by the pick's key (a signature spell's by its key and rank), the swap's spell to swap out
  // (`swap`), and the familiar's or companion's details, by field.
  @tracked boosts = [];
  // What the player typed to find a skill or lore, and the page shown of what it found.
  @tracked search = '';
  @tracked skillsPage = 1;
  // 'finish' or 'reset' while its confirmation is open.
  @tracked confirming = null;
  // The box the last change was made in, when it was the familiar's or the companion's (MESSAGE_BOXES).
  @tracked messageBox = null;

  get request() {
    return 'pf2AdvanceState';
  }

  get optionsRequest() {
    return 'pf2AdvanceOptions';
  }

  optionsArgs(picker) {
    return { group: picker.group || '', replace: picker.replace || '' };
  }

  constructor(owner, args) {
    super(owner, args);
    this.refresh = () => {
      if (document.visibilityState === 'visible' && !this.busy) this.load();
    };
    window.addEventListener('focus', this.refresh);
    document.addEventListener('visibilitychange', this.refresh);
  }

  willDestroy() {
    super.willDestroy(...arguments);
    window.removeEventListener('focus', this.refresh);
    document.removeEventListener('visibilitychange', this.refresh);
  }

  // An answer that crossed a choice on its way to the game is older than the choice's own answer, so it's dropped. One
  // that fails leaves the page as it was, under the error. `lastSent` has no field of its own, since this first runs
  // before this class's fields are set.
  async load() {
    let lastSent = this.lastSent;
    let answer = await this.gameApi.request(this.request, {
      id: this.args.char?.id,
    });
    if (this.isDestroying || this.isDestroyed) return;
    if (this.busy || this.lastSent !== lastSent) return;

    if (!answer || answer.error) {
      this.error = answer?.error || 'The game did not answer.';
      return;
    }
    this.error = null;
    this.take(answer);
  }

  // ---- What the page shows ----

  get advancing() {
    return this.data?.state === 'advancing';
  }

  get chosen() {
    return this.data?.chosen || [];
  }

  // The picks made here, each with a key that stays the same from one view to the next, and what the player has
  // selected for it so far. An archetype's picks share one heading. A spell list's `list` names it as the picker does,
  // and a signature spell's rank carries what's selected for it.
  get open() {
    let picks = (this.data?.open || []).filter((entry) => !entry.in_game);
    return picks.map((entry, index) => {
      let name = entry.slot || entry.type || entry.feature || entry.choice;
      let key = [`${entry.kind}:${name || index}`, entry.class]
        .filter((part) => part)
        .join(' ');
      let archetype = entry.action === 'advance_archetype';
      let follows = archetype && picks[index - 1]?.action === entry.action;
      return {
        ...entry,
        key,
        heading: archetype
          ? !follows && entry.heading
          : HEADINGS[entry.kind]?.(entry),
        listHeading:
          entry.heading || entry.choice || 'Choose a Replacement Feat',
        draft: this.draftOf(entry, key),
        training: entry.slot === 'untrained',
        spellList: SPELL_LISTS.includes(entry.kind),
        list: SPELL_LISTS.includes(entry.kind)
          ? `${entry.type}:${entry.class || ''}`
          : null,
        open:
          entry.kind === 'signature'
            ? entry.open.map((slot) => ({
                ...slot,
                draft: this.signatureDraft(key, slot),
              }))
            : entry.open,
      };
    });
  }

  // The level's repertoires and spellbooks under Your Choices So Far, each spell with Replace.
  get chosenLists() {
    return (this.data?.chosen || []).flatMap((group) => group.lists || []);
  }

  // The spell selected for a signature spell's rank, while the game still offers it.
  signatureDraft(key, slot) {
    let draft = this.drafts[`${key}/${slot.rank}`];
    return slot.options.includes(draft) ? draft : null;
  }

  // The swap's spell to swap out, as selected, while the game still offers it.
  get swapOut() {
    return (this.data?.swap?.options || []).find(
      (one) => one.label === this.drafts.swap,
    );
  }

  // The familiar or pet whose details are set here: the one the level gives, or an approved one the level raises.
  // It's the entry as the game sent it, since `open` is rebuilt whenever something is selected, and the familiar's
  // box would be drawn again with it.
  get familiarControls() {
    return (
      (this.data?.open || []).find(
        (entry) => entry.kind === 'familiar' && !entry.in_game,
      ) || this.data?.familiar
    );
  }

  // Where the game's message goes: above the familiar's or the companion's box when the change was made there and the
  // box is still shown, and otherwise above What's Left.
  get messageAt() {
    if (this.messageBox === 'familiar' && this.familiarControls)
      return 'familiar';
    if (
      this.messageBox === 'companion' &&
      (this.data?.companion || this.data?.companion_name)
    )
      return 'companion';
    return 'left';
  }

  get familiarHeading() {
    return this.data?.familiar ? this.data.familiar.title : 'Familiar or Pet';
  }

  get inGame() {
    return (this.data?.open || []).filter((entry) => entry.in_game);
  }

  // The option selected for a pick, while the game still offers it.
  draftOf(entry, key) {
    let offered =
      entry.options || (entry.groups || []).flatMap((group) => group.options);
    let draft = this.drafts[key];
    return offered.includes(draft) ? draft : null;
  }

  get boostEntry() {
    return this.open.find((entry) => entry.kind === 'raise_ability');
  }

  // The attributes to boost. Once enough are chosen, the rest can't be until one is taken back.
  get attributes() {
    let entry = this.boostEntry;
    if (!entry) return [];
    let full = this.boosts.length >= entry.count;
    return entry.attributes.map((attribute) => {
      let chosen = this.boosts.includes(attribute.name);
      return { ...attribute, chosen, closed: full && !chosen };
    });
  }

  get boostsReady() {
    return this.boosts.length === this.boostEntry?.count;
  }

  // What the open skill list holds: the skills and the lores the character is trained in, or what matches the search.
  get skillsFound() {
    let entry = this.open.find((one) => one.key === this.picker?.element);
    let text = this.search.trim().toLowerCase();
    let candidates = entry?.candidates || [];
    if (!text)
      return candidates.filter((one) => !one.lore || one.from !== 'untrained');
    return candidates.filter((one) => one.name.toLowerCase().includes(text));
  }

  get skills() {
    let start = (this.skillsPage - 1) * SKILLS_PAGE;
    return this.skillsFound.slice(start, start + SKILLS_PAGE);
  }

  get skillsPages() {
    return pageNumbers(Math.ceil(this.skillsFound.length / SKILLS_PAGE));
  }

  // The open confirmation's question, warning, and button labels.
  get confirmation() {
    return this.confirming && this.data?.[this.confirming];
  }

  // ---- What the game answers ----

  // Shows a new view. One that says what the page already shows changes nothing, so an open picker, its search, and the
  // keyboard's place are left alone.
  take(answer) {
    let view = { ...answer };
    delete view.notices;
    delete view.refused;
    if (JSON.stringify(view) === JSON.stringify(this.data)) return;

    this.data = view;
    this.drafts = Object.fromEntries(
      Object.entries(this.drafts).filter(([key]) => this.draftLive(key)),
    );
    if (!this.boostEntry) this.boosts = [];
    if (!this.advancing || (this.confirming === 'finish' && !view.finish.ready))
      this.confirming = null;
    this.keepPicker();
  }

  // Whether a draft still has a pick to go to: its own, the swap, or a familiar's or companion's detail, whose keys
  // are the fields' own and have no colon.
  draftLive(key) {
    if (key === 'swap') return !!this.data?.swap;
    if (!key.includes(':'))
      return !!(this.familiarControls || this.data?.companion_name);
    return this.open.some(
      (entry) => key === entry.key || key.startsWith(`${entry.key}/`),
    );
  }

  // The picker stays on its list while that pick is open, asking for the list again since a choice can change it.
  // Otherwise it opens on the first feat still to choose, or else the first rank of spells, if there is one.
  keepPicker() {
    if (!this.picker || !this.pickerLive(this.picker)) this.openNext();
    else if (!this.entryListed(this.picker.element)?.candidates)
      this.reloadPicker();
  }

  // Whether the game still offers the picker's list: a spell to swap out, a chosen spell to replace, a rank of spells
  // with picks left, or a pick's own list.
  pickerLive(picker) {
    let element = picker.element;
    if (picker.swap)
      return (this.data?.swap?.options || []).some(
        (one) => one.element === element && one.value === picker.replace,
      );
    let lists = this.open.filter((entry) => entry.spellList);
    if (picker.replace)
      return this.chosenLists.some((list) =>
        list.spells.some(
          (spell) => spell.element === element && spell.name === picker.replace,
        ),
      );
    if (element.startsWith('spell:'))
      return lists.some((entry) =>
        (entry.open || []).some((rank) => rank.element === element),
      );
    return !!this.entryListed(element);
  }

  openNext() {
    let next = this.open.find((entry) => entry.kind === 'feat');
    let rank = this.open
      .filter((entry) => entry.spellList)
      .flatMap((entry) => entry.open || [])[0];
    if (next) this.openList(next.element, next.listHeading);
    else if (rank) this.showSpells(rank.element, rank.heading, null);
    else this.closePicker();
  }

  // An archetype's feats are no longer a group once its dedication is taken back, so the list starts again.
  async reloadPicker() {
    await this.loadOptions(this.picker.page);
    if (this.isDestroying || this.isDestroyed) return;
    if (this.picker?.error && this.picker.group) {
      this.picker = { ...this.picker, group: '' };
      this.loadOptions();
    }
  }

  // What the picker calls an entry's list. A skill list is in the view already, so it goes by the entry's key.
  listOf(entry) {
    return entry.candidates ? entry.key : entry.element;
  }

  entryListed(list) {
    return this.open.find((entry) => this.listOf(entry) === list);
  }

  // Sends one change, shows the answer, and says whether it went through.
  async send(request, args) {
    if (this.busy) return false;
    this.busy = true;
    let answer = await this.gameApi
      .request(request, {
        id: this.args.char?.id,
        stamp: this.data?.stamp,
        ...args,
      })
      .catch(() => null);
    if (this.isDestroying || this.isDestroyed) return false;
    this.busy = false;
    this.lastSent = {};

    this.refused = answer
      ? answer.error || answer.refused || null
      : 'The game did not answer.';
    this.notices = answer?.notices || [];
    this.messageBox = MESSAGE_BOXES[args?.action] || null;
    this.confirming = null;
    if (!answer || answer.error) return false;
    this.error = null;
    this.take(answer);
    return !answer.refused;
  }

  // Sends one action, then moves the keyboard's place to what the game said or, when it said nothing, to the page's
  // opening.
  async act(name, args = {}, done = () => {}) {
    if (this.busy) return;
    let went = await this.send('pf2AdvanceAct', { action: name, args });
    if (this.isDestroying || this.isDestroyed) return;
    if (went) done();
    this.focusOn('pf2-adv-message', 'pf2-adv-opening');
  }

  // Focuses the first of these the page has and can use, once it's drawn.
  focusOn(...ids) {
    this.onceDrawn(() => {
      ids
        .map((id) => document.getElementById(id))
        .find((found) => found && !found.disabled)
        ?.focus();
    });
  }

  // ---- What the player does ----

  @action
  start() {
    this.act('start_advancement');
  }

  // Makes a pick. If the pick has more to choose, its list starts again.
  @action
  pick(entry, value) {
    if (!value) return;
    let list = this.listOf(entry);
    this.act(entry.action, PICK_ARGS[entry.action](entry, value), () => {
      this.drafts = { ...this.drafts, [entry.key]: null };
      let more = list && this.entryListed(list);
      if (more && this.picker?.element === list) this.openPick(more);
    });
  }

  // Selects a row of the open list: a feat or option for its pick, a spell for its rank (sent at the row's own rank,
  // since a slot of any rank lists spells of several), or the spell a swap brings in.
  @action
  selectRow(row) {
    let picker = this.picker;
    let element = picker?.element || '';
    if (picker?.swap) {
      this.act('swap_spell', {
        type: 'repertoire',
        rank: picker.rank,
        old: picker.replace,
        new: row.name,
      });
    } else if (element.startsWith('spell:')) {
      let [, type, ...source] = element.split(':');
      source.pop();
      let args = {
        type,
        class: source.join(':'),
        rank: row.rank,
        spell: row.name,
      };
      if (picker.replace) args.old = picker.replace;
      this.act('advance_spell', args);
    } else {
      let entry = this.entryListed(element);
      if (entry) this.pick(entry, row.name);
    }
  }

  // Opens the picker on a rank of spells (`spell:<type>:<source>:<rank>`), or, given a chosen spell's row, on the
  // spells that could take its place, and moves the keyboard's place to it.
  @action
  openSpellPicker(element, heading, row) {
    this.showSpells(element, heading, row);
    this.focusOn('pf2-cg-picker-panel');
  }

  showSpells(element, heading, row) {
    let found = row
      ? this.chosenLists.find((list) =>
          list.spells.some(
            (one) => one.element === element && one.name === row.name,
          ),
        )
      : this.open.find(
          (entry) =>
            entry.spellList &&
            (entry.open || []).some((one) => one.element === element),
        );
    this.openList(element, heading, {
      list: found?.list,
      replace: row ? row.name : null,
      replaceLine: row ? row.replace_line : null,
    });
  }

  // Opens the picker on the spells that could take the place of the one selected to swap out.
  @action
  openSwap(heading) {
    let out = this.swapOut;
    if (!out) return;
    this.openList(out.element, heading, {
      swap: true,
      rank: out.rank,
      replace: out.value,
    });
    this.focusOn('pf2-cg-picker-panel');
  }

  @action
  pickSignature(entry, slot) {
    if (!slot.draft) return;
    let key = `${entry.key}/${slot.rank}`;
    this.act(
      'advance_spell',
      {
        type: 'signature',
        class: slot.class,
        rank: slot.rank,
        spell: slot.draft,
      },
      () => {
        this.drafts = { ...this.drafts, [key]: null };
      },
    );
  }

  @action
  boostThese() {
    this.pick(this.boostEntry, this.boosts.join(', '));
  }

  @action
  toggleBoost(name, event) {
    let others = this.boosts.filter((one) => one !== name);
    this.boosts = event.target.checked ? [...others, name] : others;
  }

  @action
  setSearch(event) {
    this.search = event.target.value;
    this.skillsPage = 1;
  }

  @action
  showSkillsPage(page) {
    this.skillsPage = page;
  }

  openPick(entry) {
    if (entry.candidates) {
      this.search = '';
      this.skillsPage = 1;
      this.selected = null;
      this.picker = { element: entry.key };
    } else {
      this.openList(entry.element, entry.listHeading);
    }
  }

  // Opens a pick's list from its closed row, which the list takes the place of.
  @action
  openRow(entry) {
    this.openPick(entry);
    this.focusOn('pf2-cg-picker-panel');
  }

  // Shows another group of a class feat's list.
  @action
  showGroup(group) {
    this.picker = {
      ...this.picker,
      group,
      pages: [],
      rows: [],
      note: null,
      loaded: false,
    };
    this.selected = null;
    this.loadOptions();
  }

  // Undo and Redo keep the keyboard's place on their button, or on the other one when theirs has nothing left to do.
  @action
  async move(direction) {
    if (this.busy) return;
    let undoing = direction === 'undo';
    let went = await this.send(
      undoing ? 'pf2AdvanceUndo' : 'pf2AdvanceRedo',
      {},
    );
    if (this.isDestroying || this.isDestroyed) return;
    if (went)
      this.focusOn(
        `pf2-adv-${direction}`,
        `pf2-adv-${undoing ? 'redo' : 'undo'}`,
      );
    else this.focusOn('pf2-adv-message');
  }

  @action
  ask(what) {
    this.confirming = what;
    this.focusOn('pf2-adv-cancel');
  }

  @action
  cancel() {
    let what = this.confirming;
    this.confirming = null;
    this.focusOn(`pf2-adv-${what}`);
  }

  @action
  cancelOnEscape(event) {
    if (event.key === 'Escape' && !this.busy) this.cancel();
  }

  @action
  confirm() {
    this.act(`${this.confirming}_advancement`);
  }
}
