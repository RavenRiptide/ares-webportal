export default function setupCustomRoutes(router) {
  // Define your own custom routes here, just as you would in router.js but using 'router' instead of 'this'.
  // For example:
  // router.route('yourroute');
router.route('pf2-encounter', { path: '/pf2/encounter/:id' });
router.route('pf2-actions', { path: '/pf2/actions' });
router.route('pf2-last-roll', { path: '/pf2/last-roll' });
router.route('pf2-creatures', { path: '/pf2/creatures' });
router.route('pf2-creature-new', { path: '/pf2/creatures/new' });
router.route('pf2-creature-queue', { path: '/pf2/creatures/queue' });
router.route('pf2-creature', { path: '/pf2/creature/:ref' });
router.route('pf2-creature-edit', { path: '/pf2/creature/:ref/edit' });
router.route('pf2-compendium', { path: '/pf2/compendium' });
router.route('pf2-compendium-card', { path: '/pf2/compendium/:kind/:name' });
router.route('alt-lookup', { path: '/alts' });
}
