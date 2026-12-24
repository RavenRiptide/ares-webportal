import Service, { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { TrackedMap } from 'tracked-built-ins';

// Emblem of Ea: the Pathfinder Compendium's rules cards.
//
// - The index: one compact row per spell, feat, item, action, condition and minion,
//   `[kind, name, level, action, rarity, traits, tags]`. Asked for once, the first time something needs it, and kept in localStorage under its version, so a later
//   visit sends that version and usually hears that nothing changed.
// - Cards: asked for by key ("spell:Fireball") when first opened and kept for the visit. Two openings of one name
//   share a request.
// - Open cards: a card opened from a name sits in a row inserted under the row that names it, one per table
//   (`Pf2CardRows` draws them).
const STORAGE_KEY = 'pf2-lookup-index';

export const KINDS = ['spell', 'feat', 'item', 'action', 'condition', 'minion'];

// Scrolls and wands are named for the spell they contain, so no index row lists each one.
const SPELL_ITEM = /^(scroll|wand) of .+ \(rank \d+\)$/i;

// An open card: where it is drawn, the name that opened it, and the cards it was opened from.
class OpenCard {
  @tracked key;
  @tracked host;
  @tracked anchor;
  @tracked trail = [];

  constructor(id, group, host, anchor, key) {
    this.id = id;
    this.group = group;
    this.host = host;
    this.anchor = anchor;
    this.key = key;
  }
}

let nextId = 0;

export default class Pf2LookupService extends Service {
  @service gameApi;

  @tracked rows = null;
  @tracked open = [];

  version = null;
  names = new Map();
  cards = new TrackedMap();
  pending = new Map();
  indexPromise = null;

  // ------------------------------------------------------------------------------
  // The index

  loadIndex() {
    if (!this.indexPromise) {
      this.indexPromise = this.fetchIndex();
    }
    return this.indexPromise;
  }

  async fetchIndex() {
    let stored = this.readStored();
    let answer = await this.gameApi.request('pf2Lookup', {
      version: stored?.version,
    });

    if (!answer || answer.error) {
      if (stored) this.useRows(stored.version, stored.rows);
      else this.indexPromise = null;
      return this.rows;
    }

    if (answer.unchanged && stored) {
      this.useRows(stored.version, stored.rows);
    } else if (answer.rows) {
      this.useRows(answer.version, answer.rows);
      this.store(answer.version, answer.rows);
    }
    return this.rows;
  }

  readStored() {
    try {
      let stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
      return stored?.version && Array.isArray(stored.rows) ? stored : null;
    } catch {
      return null;
    }
  }

  store(version, rows) {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ version, rows }),
      );
    } catch {
      // A full or disabled store only means the next visit asks again.
    }
  }

  useRows(version, rows) {
    this.version = version;
    this.names = new Map(KINDS.map((kind) => [kind, new Map()]));
    rows.forEach((row) =>
      this.names.get(row[0])?.set(String(row[1]).toLowerCase(), row[1]),
    );
    this.rows = rows;
  }

  // Whether a name has a card. Nothing has one until the index arrives.
  knows(kind, name) {
    if (!this.rows || !name) return false;
    if (this.names.get(kind)?.has(String(name).toLowerCase())) return true;
    return kind === 'item' && SPELL_ITEM.test(String(name).trim());
  }

  // ------------------------------------------------------------------------------
  // Cards

  key(kind, name) {
    return `${kind}:${name}`;
  }

  // The card for a key if it has arrived, asking for it if not. Read in a getter, so the reader redraws when it lands.
  cardNow(key) {
    if (!key) return null;
    if (this.cards.has(key)) return this.cards.get(key);
    this.fetchCard(key);
    return null;
  }

  fetchCard(key) {
    if (!this.pending.has(key)) {
      let request = this.gameApi.request('pf2Card', { key }).then((answer) => {
        let card = answer?.cards?.[0] || {
          key,
          missing: true,
          message: answer?.error || 'The game did not answer.',
        };
        this.cards.set(key, card);
        this.pending.delete(key);
        return card;
      });
      this.pending.set(key, request);
    }
    return this.pending.get(key);
  }

  // ------------------------------------------------------------------------------
  // Cards opened under the name that names them

  openFor(anchor) {
    return this.open.find((one) => one.anchor === anchor);
  }

  // Opens a name's card under its row, moves this table's card there, or closes it when it is already open.
  toggle(kind, name, anchor) {
    let key = this.key(kind, name);
    let group = this.groupOf(anchor);
    let existing = this.open.find((one) => one.group === group);

    if (existing && existing.anchor === anchor) {
      this.close(existing);
      return;
    }

    if (existing) {
      existing.host.closest('.pf2-card-row')?.remove();
      existing.host = this.makeHost(anchor, existing.id);
      existing.anchor = anchor;
      existing.key = key;
      existing.trail = [];
      this.open = [...this.open];
      return;
    }

    let id = `pf2-card-${++nextId}`;
    let opened = new OpenCard(
      id,
      group,
      this.makeHost(anchor, id),
      anchor,
      key,
    );
    this.listenForEscape(group);
    this.open = [...this.open, opened];
  }

  // A link inside a card replaces it, remembering the card it came from.
  follow(opened, key) {
    opened.trail = [...opened.trail, opened.key];
    opened.key = key;
  }

  back(opened) {
    let trail = [...opened.trail];
    opened.key = trail.pop();
    opened.trail = trail;
  }

  close(opened, focus = true) {
    opened.host.closest('.pf2-card-row')?.remove();
    this.open = this.open.filter((one) => one !== opened);
    if (focus && opened.anchor?.isConnected) opened.anchor.focus();
  }

  closeAll() {
    this.open.forEach((one) => this.close(one, false));
  }

  // The table or block that keeps one card open at a time. It contains the card's row, so Esc inside the card
  // reaches it.
  groupOf(anchor) {
    return (
      anchor.closest('table, .pf2-card-group') ||
      this.blockOf(anchor).parentElement
    );
  }

  blockOf(anchor) {
    return anchor.closest('.pf2-card-block, .pf2-chips, p, li') || anchor;
  }

  // A row under the row that names the card, or a block after the block, paragraph or list item that does, holding
  // the card's cell.
  makeHost(anchor, id) {
    let row = anchor.closest('tr');

    if (row) {
      let tr = document.createElement('tr');
      tr.className = 'pf2-card-row';
      let td = document.createElement('td');
      td.colSpan = this.columns(row);
      td.id = id;
      tr.appendChild(td);
      row.after(tr);
      return td;
    }

    let block = this.blockOf(anchor);
    let div = document.createElement('div');
    div.className = 'pf2-card-row';
    div.id = id;
    block.after(div);
    return div;
  }

  columns(row) {
    let widest = 0;
    row
      .closest('table')
      .querySelectorAll('tr')
      .forEach((one) => {
        let width = Array.from(one.cells).reduce(
          (sum, cell) => sum + (cell.colSpan || 1),
          0,
        );
        widest = Math.max(widest, width);
      });
    return widest || 1;
  }

  listenForEscape(group) {
    if (group.dataset.pf2Escape) return;
    group.dataset.pf2Escape = 'true';
    group.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      let opened = this.open.find((one) => one.group === group);
      if (!opened) return;
      event.preventDefault();
      this.close(opened);
    });
  }
}
