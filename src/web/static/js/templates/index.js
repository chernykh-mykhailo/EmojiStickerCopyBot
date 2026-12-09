import { BADGES } from './badges.js';
import { OBJECTS } from './objects.js';

export const TEMPLATES = [...BADGES, ...OBJECTS];

export const findTemplate = (id) => TEMPLATES.find((template) => template.id === id) || TEMPLATES[0];
