/* JeanCarloEM • https://www.jeancarloem.com • https://github.com/sitiojeancarloem/www
MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. RCF.md */
import { createRequire } from 'node:module';
import { cpSync, existsSync, lstatSync } from 'node:fs';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const portal = require('../.ia.rules/scenarios/content-publication/scripts/documentation-portal.js');
const root = process.cwd();
const target = resolve(root, '_site/docs');
if (!existsSync('_site/index.html') || !existsSync('_site/demo/index.html') ||
	lstatSync('_site').isSymbolicLink() || (existsSync(target) && lstatSync(target).isSymbolicLink())) {
	throw new Error('Destino do portal ou demo inválido');
}
const result = portal.buildPublishedPortal(root);
cpSync(result.output, target, { recursive: true });
console.log(JSON.stringify({ latest: result.latest, releases: result.releases.length }));
