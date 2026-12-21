/* JeanCarloEM • https://www.jeancarloem.com • https://github.com/sitiojeancarloem/www
MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. RCF.md */
const { spawnSync } = require('node:child_process');

module.exports = ({ rootDir, args }) => {
	const result = spawnSync('ruby', ['scripts/publish.rb', ...args], {
		cwd: rootDir, stdio: 'inherit', windowsHide: true,
	});
	if (result.error) throw result.error;
	return { ok: result.status === 0 };
};
