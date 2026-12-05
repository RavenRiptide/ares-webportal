import Controller from '@ember/controller';

// Emblem of Ea: Alt Lookup. ?search=<email or name> searches at once (the Banned page links here that way).
export default class AltLookupController extends Controller {
  queryParams = ['search']; // not 'target', which every controller already has (the router)
  search = null;
}
