/**
 * Fonte: https://github.com/sitiojeancarloem/blog
 * Autor: Jean Carlo EM — https://www.jeancarloem.com
 * Licença: MPL-2.0 — https://mozilla.org/MPL/2.0/
 */
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(process.env.JCEM_SITE_ROOT || '_site');
const types = new Map([
	['.html', 'text/html; charset=utf-8'],
	['.js', 'text/javascript; charset=utf-8'],
	['.css', 'text/css; charset=utf-8'],
]);


const targetFor = (requestPath) => {
	const clean = decodeURIComponent(requestPath.split('?')[0]).replace(/^[/\\]+/, '');
	let target = path.join(root, clean || 'index.html');
	if (clean && requestPath.endsWith('/')) target = path.join(target, 'index.html');
	return path.relative(root, target).startsWith('..') ? null : target;
};

const server = createServer(async (request, response) => {
	const target = targetFor(request.url || '/');
	if (!target || !existsSync(target)) {
		response.writeHead(404);
		response.end('Not found');
		return;
	}
	response.writeHead(200, { 'content-type': types.get(path.extname(target)) || 'application/octet-stream' });
	response.end(await readFile(target));
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const executablePath = [
	'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
	'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find(existsSync);
const browser = await chromium.launch(executablePath ? { executablePath } : {});

const problems = [];
const assert = (ok, message) => { if (!ok) throw Error(message); };
const page = await browser.newPage({ reducedMotion: 'reduce' });
await page.addInitScript(() => {
		localStorage.setItem('silktideCookieBanner_InitialChoice', '1');
		localStorage.setItem('silktideCookieChoice_obrigat_rios', 'true');
		localStorage.setItem('silktideCookieChoice_estat_sticos', 'false');
		localStorage.setItem('silktideCookieChoice_publicit_rios', 'false');
});
await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:') ? route.continue() : route.abort());
try {
	const demoUrl = 'http://127.0.0.1:'+port+'/demo/';
	const modulePath = '**/assets/jcem/js/sitemath.js';
	await page.route(modulePath, route => route.abort());
	await page.goto(demoUrl);
	assert(await page.locator('pre[data-jcem-program]').first().isVisible(), 'O exemplo estático precisa sobreviver à falha de rede');
	assert(await page.locator('iframe[title*="SiteMath"]').count() === 0, 'Montagem sem o módulo');
	await page.unroute(modulePath);
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Network.enable');
	await cdp.send('Network.emulateNetworkConditions', {
		offline: false, latency: 120, downloadThroughput: 192 * 1024, uploadThroughput: 64 * 1024,
	});
	await cdp.send('Emulation.setCPUThrottlingRate', { rate: 3 });
	await page.goto(demoUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
	const demo = page.frameLocator('iframe[title*="SiteMath"]').first();
	const field = demo.getByLabel('Número');
	await field.fill('7', {timeout: 6000});
	await field.press('Tab');
	await demo.locator('output').filter({hasText: '14'}).waitFor({timeout:3000});
	assert(await page.locator('math').count() === 1 && await page.locator('.tok-kwd').count() > 0, 'Demo incompleta');
	assert(await page.locator('iframe[title*="SiteMath"]').getAttribute('sandbox') === 'allow-scripts', 'Isolamento');
	await page.evaluate(() => {
		const original = document.querySelector('pre[data-jcem-program]');
		for (const valid of [true,true,false]) {
			const block = original.cloneNode(true);
			block.hidden = false;
			if (!valid) block.dataset.jcemProgram = btoa('field alterado: number = {label:"X"};');
			original.after(block);
			block.dispatchEvent(new Event('jcem:content', {bubbles:true}));
		}
	});
	await page.waitForFunction(() => document.querySelectorAll('pre[data-jcem-program][hidden]').length === 3);
	assert(await page.locator('iframe[title*="SiteMath"]').count() === 3, 'Bloco não autorizado ou duplicado');
	const measurements = await page.evaluate(() => ({
		documentBytes: performance.getEntriesByType('navigation')[0].encodedBodySize,
		runtimeBytes: atob(document.querySelector('meta[name="jcem-runtime"]').content).length,
		moduleRequests: performance.getEntriesByType('resource').filter(entry => entry.name.endsWith('/sitemath.js')).length,
		readyMs: Math.round(performance.now()),
	}));
	assert(measurements.moduleRequests === 1 && measurements.runtimeBytes > 0, 'Runtime ausente ou repetido');
	console.log('sitemath_limited', JSON.stringify(measurements));
	await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
	await cdp.send('Network.emulateNetworkConditions', {
		offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1,
	});
	await cdp.detach();
	const resources = await page.evaluate(() => performance.getEntriesByType('resource')
		.filter(item => /\/(sitemath\.js|examples\.css|math\.css)/.test(item.name)).map(item => [item.name.split('/').pop(),item.encodedBodySize]));
	console.log('demo',resources);
	assert(resources.length === 3, 'Duplicação de recursos');
	for (const route of ['/', '/doe/', '/p/salvacao-importa-ser-perfeito/', '/p/como-identificar-falacias/', '/anuncie/uber/']) {
		await page.goto('http://127.0.0.1:'+port+route);
		assert(await page.locator('script[src*="sitemath.js"], meta[name="jcem-runtime"],link[href*="examples.css"]').count() === 0, 'Dependência global');
		if (route === '/') {
			const hero = page.locator('[data-showcase=hero]');
			const projects = page.locator('[data-showcase=projects]');
			if (await hero.locator('figure').count() !== 3 || await projects.locator('article').count() !== 6) throw Error('Catálogo incompleto');
			await hero.locator('[data-next]').click({timeout:3000});
			await hero.locator('[data-next]').press('ArrowRight');
			if (await hero.locator('output').innerText() !== '3 / 3') throw Error('Setas');
			const first = await projects.locator('article:visible h3').allTextContents();
			await projects.locator('[data-next]').click();
			if (new Set(first.concat(await projects.locator('article:visible h3').allTextContents())).size !== 6) throw Error('Rotação');
			await projects.locator('[data-prev]').click();
			if (!await page.locator('.jcem-bento .jcem-topic').count()) throw Error('Bento vazio');
			if (await page.locator('.masthead a:is([href*="/mapa"],[href*="feed.xml"],[href*="recent-posts.json"])').count()) throw Error('Feed no cabeçalho');
		}
		if (route === '/doe/') {
			const methods = page.locator('[data-jcem-donations] details');
			if (await methods.count() < 6) throw Error('Meios ausentes');
			for (const summary of await methods.locator('summary').all()) {
				await summary.focus();
				await summary.press('Enter');
			}
		}
		for (let theme = 0; theme < 2; theme++) {
			if (theme) await page.locator('[aria-label="Alternar tema"]').first().click();
			for (const [width,height,zoom=1] of [[280,675],[320,568],[371,830],[581,375],[733,915],[915,733],[1021,768],[1365,768],[1600,900,2],[2560,1080]]) {
				await page.setViewportSize({width:width/zoom,height:height/zoom});
				const issues = await page.evaluate(async () => {
					await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
					const root = document.documentElement;
					const result = [];
					if (root.scrollWidth > root.clientWidth + 1) result.push('document:'+root.scrollWidth);
					for (const node of document.querySelectorAll('.jcem-showcase__title,.jcem-topic,.jcem-project,.jcem-donation-method, .jcem-donation-method summary, .jcem-donations .btn,.jcem-post-header__deck,.jcem-post-header h1,.jcem-showcase__controls, .jcem-donation-steps li')) {
						if (!node.getClientRects().length) continue;
						const r = node.getBoundingClientRect();
						if (node.scrollWidth > node.clientWidth+2 || (!node.closest('[data-showcase=projects] .jcem-showcase__track') && (r.left < -1 || r.right > root.clientWidth + 1))) result.push(node.className + ':' + node.scrollWidth + '/' + node.clientWidth);
					}
					return [...new Set(result)];
				});
				if (issues.length) problems.push({route,theme,width,issues});
				if (width === 371 || width === 1365) await page.evaluate(() => window.scrollTo(0,0));
				if (width === 371 || width === 1365) await page.screenshot({path:'.tmp/ft121-'+route.replace(/\//g,'_')+'-'+theme+'-'+width+'.png'});
			}
		}
	}
	console.log(JSON.stringify(problems.slice(0,12)));
	if (problems.length) throw Error('Falhas responsivas: '+problems.length);
	console.log('responsivo=ok rotas=5 temas=2 cenarios=100');
} finally {
	await browser.close();
	server.close();
}
