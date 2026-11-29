import Route from '@ember/routing/route';
import DefaultRoute from 'ares-webportal/mixins/default-route';

// One card of the Pathfinder Compendium as a page of its own, for sharing.
export default Route.extend(DefaultRoute, {
  model: function (params) {
    return {
      kind: params.kind,
      name: params.name,
      key: `${params.kind}:${params.name}`,
    };
  },
});
