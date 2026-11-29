import Route from '@ember/routing/route';
import { inject as service } from '@ember/service';
import DefaultRoute from 'ares-webportal/mixins/default-route';

// The Pathfinder Compendium: every spell, feat, item and action, filtered in the page from the index the
// `pf2-lookup` service keeps, so changing a filter asks the game nothing.
export default Route.extend(DefaultRoute, {
  pf2Lookup: service(),

  queryParams: {
    q: { replace: true },
  },

  model: function () {
    return this.pf2Lookup.loadIndex();
  },
});
