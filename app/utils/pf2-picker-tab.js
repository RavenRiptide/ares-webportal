import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import Pf2ProfileTab from './pf2-profile-tab';

// The page numbers from 1 to `count`.
export function pageNumbers(count) {
  return Array.from({ length: count }, (_, at) => at + 1);
}

// Emblem of Ea: a tab that makes choices as well as showing them (chargen's and Level Advancement's), with the list one
// open picker shows (components/pf2-chargen-picker). The game filters the list, pages it, and says which options can be
// selected. Each tab names the game's request for a list with an `optionsRequest` getter, adds what else that request
// takes in `optionsArgs`, and says what selecting a row does in `selectRow`. Both tabs also set a familiar's details
// and a companion's name, each naming the familiar it shows in `familiarControls` and sending through its `act`.
export default class Pf2PickerTab extends Pf2ProfileTab {
  // A choice is on its way to the game.
  @tracked busy = false;
  // Why the game refused the last choice, and what it said about the last one that went through.
  @tracked refused = null;
  @tracked notices = [];
  // The list open in the picker, the row whose card is shown beside it, and the chosen feat or pick whose card is open
  // in place (as "<where>:<card key>").
  @tracked picker = null;
  @tracked selected = null;
  @tracked expanded = null;
  // What the player has typed or selected but not yet sent, by the field or pick it's for.
  @tracked drafts = {};

  willDestroy() {
    super.willDestroy(...arguments);
    clearTimeout(this.filterTimer);
  }

  optionsArgs() {
    return {};
  }

  // The familiar or pet whose details the tab sets (components/pf2-chargen-familiar), or nothing.
  get familiarControls() {
    return null;
  }

  // A pet's two abilities and, when either is one that asks for a Speed (Fast Movement), the Speeds the game says it
  // can raise beside the other one.
  get petSlots() {
    let pet = this.familiarControls?.pet;
    if (!pet) return [];
    let held = pet.value || [];
    let first = this.drafts['pet-first'] ?? held[0]?.name ?? '';
    let second = this.drafts['pet-second'] ?? held[1]?.name ?? '';
    let slots = [
      {
        key: 'pet-first',
        label: 'First ability',
        options: pet.options,
        value: first,
      },
      {
        key: 'pet-second',
        label: 'Second ability',
        options: pet.options,
        value: second,
      },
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
    return (
      this.petSlots.length > 1 && this.petSlots.every((slot) => slot.value)
    );
  }

  // Sends a familiar's or companion's detail. Once it's set, what was typed or selected for it is done with; what
  // was typed or selected for the others is kept until it's sent.
  sendDetail(name, args, keys) {
    this.act(name, args, () => {
      this.drafts = Object.fromEntries(
        Object.entries(this.drafts).filter(([key]) => !keys.includes(key)),
      );
    });
  }

  // Runs something once the page shows the change just made, such as moving the keyboard's place to it.
  onceDrawn(todo) {
    requestAnimationFrame(() => {
      if (!this.isDestroying && !this.isDestroyed) todo();
    });
  }

  // Opens the picker on a list. A feat list's element is "feat:<type>", a choice's "choice:<name>".
  openList(element, heading, more = {}) {
    this.picker = {
      element,
      heading,
      feats: element.startsWith('feat:'),
      choice: element.startsWith('choice:'),
      filter: '',
      all: false,
      page: 1,
      pages: [],
      rows: [],
      loaded: false,
      ...more,
    };
    this.selected = null;
    this.loadOptions();
  }

  // One page of the open list. Only the latest question's answer is used, so a slow answer to an earlier search can't
  // replace a later one's. A list that has become too short for the page asked for goes back to its first.
  async loadOptions(page = 1) {
    let picker = this.picker;
    if (!picker) return;
    let question = {};
    this.question = question;
    let answer = await this.gameApi.request(this.optionsRequest, {
      id: this.args.char?.id,
      element: picker.element,
      filter: picker.filter,
      page,
      all: picker.all,
      ...this.optionsArgs(picker),
    });
    if (this.isDestroying || this.isDestroyed) return;
    if (this.question !== question || this.picker?.element !== picker.element)
      return;

    if (!answer || answer.error) {
      this.picker = {
        ...this.picker,
        error: answer?.error || 'The game did not answer.',
        loaded: true,
      };
      return;
    }
    if (page > 1 && !answer.rows.length) {
      await this.loadOptions();
      return;
    }
    // Every page but the last is full, so a page with more after it says how many a page holds.
    let count = answer.more
      ? Math.ceil(answer.total / answer.rows.length)
      : page;
    this.picker = {
      ...this.picker,
      page,
      pages: pageNumbers(count),
      rows: answer.rows,
      group: answer.group,
      groups: answer.groups,
      note: answer.note,
      empty: answer.empty,
      error: null,
      loaded: true,
    };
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
    this.filterTimer = setTimeout(() => this.loadOptions(), 300);
  }

  @action
  toggleAll(event) {
    this.picker = { ...this.picker, all: event.target.checked };
    this.loadOptions();
  }

  @action
  showPage(page) {
    this.selected = null;
    this.loadOptions(page);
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

  // Clears what the game said about the last choice. The next choice replaces it anyway.
  @action
  closeNotices() {
    this.notices = [];
  }

  // Keeps what the player typed or selected until they send it.
  @action
  draft(key, event) {
    this.drafts = { ...this.drafts, [key]: event.target.value };
  }

  @action
  setDetail(field, current) {
    this.sendDetail(
      'set_familiar_detail',
      { field, value: this.drafts[field] ?? current ?? '' },
      [field],
    );
  }

  @action
  setSpecific(current) {
    this.sendDetail(
      'choose_specific_familiar',
      { name: this.drafts.specific ?? current },
      ['specific'],
    );
  }

  @action
  setFamiliarChoice(word, current) {
    let key = `choice-${word}`;
    this.sendDetail(
      'make_familiar_choice',
      { choice: word, answer: this.drafts[key] ?? current ?? '' },
      [key],
    );
  }

  // The two abilities as the game reads them: "Fast Movement (land), Tough".
  @action
  setPetAbilities() {
    let [first, second, speed] = this.petSlots;
    let choosing = this.familiarControls.pet.choice;
    let named = (slot) =>
      speed && choosing.includes(slot.value)
        ? `${slot.value} (${speed.value})`
        : slot.value;
    this.sendDetail(
      'choose_pet_abilities',
      { abilities: `${named(first)}, ${named(second)}` },
      ['pet-first', 'pet-second', 'pet-speed'],
    );
  }

  @action
  nameCompanion(current) {
    this.sendDetail(
      'name_companion',
      { name: this.drafts['companion-name'] ?? current ?? '' },
      ['companion-name'],
    );
  }
}
