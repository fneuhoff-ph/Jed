// Single switch point: which implementation do the tests exercise?
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

 
export const Jed = require('../legacy/jed.cjs');
