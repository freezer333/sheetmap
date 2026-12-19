// Picks an adapter by name. Add Jev here later; it must return the same shape.
import { createOpenRouterAdapter } from './openrouter.js';

const factories = {
  openrouter: createOpenRouterAdapter,
};

export function getAdapter(name, opts) {
  const make = factories[name];
  if (!make) throw new Error(`Unknown adapter "${name}". Known: ${Object.keys(factories).join(', ')}`);
  return make(opts);
}
