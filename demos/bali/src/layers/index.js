// Order matters only for readability: every layer adds to the same tile.
import * as ground from './ground.js'; import * as water from './water.js'; import * as fields from './fields.js'; import * as buildings from './buildings.js'; import * as street from './street.js'; import * as temples from './temples.js'; import * as center from './landmarks_center.js'; import * as outer from './landmarks_outer.js'; import * as flora from './flora.js';
export const LAYERS = { ground, water, fields, buildings, street, temples, center, outer, flora };
