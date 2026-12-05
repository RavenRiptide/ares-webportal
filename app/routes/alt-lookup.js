import Route from '@ember/routing/route';
import DefaultRoute from 'ares-webportal/mixins/default-route';

// Emblem of Ea: Alt Lookup, for staff who manage alts. The page asks the game for nothing until staff search; the game
// refuses anyone without permission.
export default Route.extend(DefaultRoute, {
  queryParams: {
    search: { refreshModel: false },
  },
});
