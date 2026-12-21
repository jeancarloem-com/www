/* JeanCarloEM • https://www.jeancarloem.com • https://github.com/sitiojeancarloem/www
MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. RCF.md */
const decode = value => new TextDecoder().decode(Uint8Array.from(atob(value), c => c.charCodeAt(0)));
const payload = document.querySelector('meta[name="jcem-runtime"]')?.content;
// Snapshot dos blocos do build. Nenhuma entrada do leitor vira programa.
const blocks = [...document.querySelectorAll('pre[data-jcem-program],code[data-jcem-program]')].slice(0, 8);
const approved = new Set(document.querySelector('meta[name="jcem-programs"]')?.content.split(' '));
const start = () => {
	const output = document.querySelector('output');
	const [app] = globalThis.SiteMath.mount(document, {
		maxIterations: 100,
		onNotify: event => { output.textContent = event.message.slice(0, 512); },
	});
	if (!app) return;
	for (const field of app.form.querySelectorAll('input, textarea')) {
		if (['text', 'textarea'].includes(field.type)) field.maxLength = 256;
	}
	if (app.ast.events.some(event => event.name === 'submit')) {
		const button = document.createElement('button');
		button.textContent = 'Calcular';
		app.form.append(button);
	}
	document.body.dataset.ready = 'true';
	parent.postMessage('jcem-mounted', '*');
};

async function mount() {
	if (!payload || !crypto.subtle) return;
	const script = decode(payload).replace(/\r\n?/g, '\n') + '\n;(' + start.toString() + ')();';
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(script));
	const policy = "default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'sha256-" +
		btoa(String.fromCharCode(...new Uint8Array(digest))) + "'";
	let remaining = 8;
	const mounted = new WeakSet();
	async function render(block) {
		if (!remaining || mounted.has(block) || !block.isConnected) return;
		try {
			const program = decode(block.dataset.jcemProgram);
			const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(program));
			const key = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
			if (!approved.has(key) || !remaining || mounted.has(block)) return;
			mounted.add(block);
			remaining--;
			if (/<\/script/i.test(program) || program.length > 4096) return;
			const frame = document.createElement('iframe');
			frame.title = 'Calculadora interativa SiteMath';
			frame.sandbox = 'allow-scripts';
			frame.width = '100%';
			frame.style.blockSize = 'clamp(10rem, 35svh, 32rem)';
			frame.style.maxInlineSize = '100%';
			frame.style.boxSizing = 'border-box';
			frame.srcdoc = '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' +
				policy + '"><body><script type="text/x-sitemath">' + program + '</script><output aria-live="polite"></output><script>' + script + '</script>';
			const expire = window.setTimeout(() => {
				window.removeEventListener('message', ready);
				frame.remove();
			}, 5000);
			function ready(event) {
				if (event.source !== frame.contentWindow || event.data !== 'jcem-mounted') return;
				window.clearTimeout(expire);
				window.removeEventListener('message', ready);
				block.hidden = true;
			}
			window.addEventListener('message', ready);
			block.after(frame);
		} catch { /* Mantém o exemplo estático. */ }
	}
	for (const block of blocks) await render(block);
	document.addEventListener('jcem:content', event => {
		if (event.target instanceof HTMLElement && event.target.matches('pre[data-jcem-program]')) render(event.target);
	});
}
mount().catch(() => {});
