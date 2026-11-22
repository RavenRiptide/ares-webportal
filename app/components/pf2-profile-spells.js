import Pf2ProfileTab from '../utils/pf2-profile-tab';

// Emblem of Ea: the Spells tab of the profile's Pathfinder 2e section - one block per source the character casts from,
// then their focus, innate and adapted spells.
const KEEPS = {
  repertoire: { word: 'repertoire', column: 'Repertoire' },
  spellbook: { word: 'spellbook', column: 'Also in the spellbook' },
  familiar: {
    word: 'spells kept in the familiar',
    column: 'Also in the familiar',
  },
};

export default class Pf2ProfileSpells extends Pf2ProfileTab {
  get request() {
    return 'pf2ProfileSpells';
  }

  get sources() {
    return (this.data?.sources || []).map((source) => {
      let keeps = KEEPS[source.keeps];
      let prepared = source.category === 'prepared';
      return {
        ...source,
        prepared,
        // "Arcane · prepared · spells kept in the familiar"
        about: [source.tradition, source.category, keeps?.word]
          .filter((part) => part)
          .map((part, index) =>
            index === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part,
          )
          .join(' · '),
        column: keeps?.column,
        ranks: source.ranks.map((rank) => {
          let chosen = rank.prepared.map((spell) => spell.name.toLowerCase());
          let signatures = rank.signature.map((spell) =>
            spell.name.toLowerCase(),
          );
          return {
            ...rank,
            // A prepared caster's other known spells sit beside what they prepared; a spontaneous one's are the list.
            others: prepared
              ? rank.known.filter(
                  (spell) => !chosen.includes(spell.name.toLowerCase()),
                )
              : [],
            listed: rank.known.map((spell) => ({
              ...spell,
              signature: signatures.includes(spell.name.toLowerCase()),
            })),
          };
        }),
      };
    });
  }

  get hasInnate() {
    return (
      (this.data?.innate || []).length || (this.data?.adapted || []).length
    );
  }
}
