/* JeanCarloEM • https://www.jeancarloem.com • https://github.com/sitiojeancarloem/www
MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. RCF.md */
const { spawnSync } = require('node:child_process');

module.exports = ({ rootDir, args }) => {
	// A opção explícita usa o fluxo oficial de Pages com SHA imutável e sem redes sociais.
	const pagesOnly = args.includes('--pages-only');
	const commit = args.find(arg => /^[a-f0-9]{40}$/.test(arg));
	if (pagesOnly && (!commit || args.length !== 2)) throw new Error('Informe somente --pages-only e o SHA completo.');
	const command = pagesOnly ? 'gh' : 'ruby';
	const parameters = pagesOnly
		? ['workflow', 'run', 'jekyll.yml', '--ref', 'main', '-f', 'commit=' + commit, '-f', 'pages_only=true']
		: ['scripts/publish.rb', ...args];
	const result = spawnSync(command, parameters, {
		cwd: rootDir, stdio: 'inherit', windowsHide: true,
	});
	if (result.error) throw result.error;
	return { ok: result.status === 0 };
};
