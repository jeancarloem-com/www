/* JeanCarloEM • https://www.jeancarloem.com • https://github.com/sitiojeancarloem/www
MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. RCF.md */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const supported = new Set('asm bash bf c css csv diff docker git go html http ini java js jsdoc json log lua make md pl py regex rs sql toml ts uri xml yaml'.split(' '));
const aliases = new Map(Object.entries({ javascript: 'js', typescript: 'ts', python: 'py', rust: 'rs', sh: 'bash', markdown: 'md', yml: 'yaml' }));

function approvedProgram(source, approved) {
	if (source.length > 4096 || !approved.includes(createHash('sha256').update(source).digest('hex'))) return false;
	const lib = require('@jeancarloem/sitemath');
	const result = lib.createNodeAdapter().detectHtml('<script type="text/x-sitemath">' + source + '</script>');
	if (result.found !== 1 || result.valid !== 1 || /<\/script/i.test(source)) return false;
	const ast = lib.parse(source);
	// Limite estrutural adicional ao orçamento de execução da biblioteca.
	let remaining = 160;
	function bounded(value, depth = 0) {
		if (!value || typeof value !== 'object') return true;
		if (--remaining < 0 || depth > 14 || ['for', 'forOf'].includes(value.kind)) return false;
		if (value.kind === 'call') {
			const callee = value.callee;
			if (!(callee.kind === 'identifier' && ['min','max','sum','limit'].includes(callee.name)) &&
				!(callee.kind === 'member' && callee.object.name === 'notify' &&
					['info','success','error','debug'].includes(callee.property))) return false;
		}
		return Object.entries(value).every(([key, item]) =>
			!['__proto__', 'constructor', 'prototype'].includes(key) &&
			!['__proto__', 'constructor', 'prototype'].includes(item) && bounded(item, depth + 1));
	}
	return ast.fields.length > 0 && ast.fields.length <= 16 && bounded(ast);
}

async function render({ language, source, approved }) {
	try {
		if (language === 'sitemath') return approvedProgram(source, approved) ? { program: true } : null;
		const lang = aliases.get(language) || language;
		if (!supported.has(lang) || source.length > 65536) return null;
		const tokens = [];
		await require('@speed-highlight/core').tokenize(source, lang, (text, kind) => {
			if (text) tokens.push([text, kind]);
		});
		return tokens.map(([text]) => text).join('') === source ? { tokens } : null;
	} catch {
		return null;
	}
}

const items = JSON.parse(readFileSync(0, 'utf8'));
process.stdout.write(JSON.stringify(await Promise.all(items.map(render))));
