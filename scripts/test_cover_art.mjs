// JeanCarloEM • https://www.jeancarloem.com • https://github.com/sitiojeancarloem/www
// MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. Contrato em RCF.md.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import decode from './vendor/jsqr/1.4.0/jsQR.cjs';
import { approvedArt, renderCanvas } from './lib/cover-art.mjs';

const catalog = JSON.parse(await readFile('config/cover-art.json', 'utf8'));
const manifest = JSON.parse(await readFile('_data/jcem_social_images.json', 'utf8'));
const root = process.cwd();
const source = 'assets/images/doacoes/doacao-que-aquece-coracoes.png';
const original = await readFile(source);
const portrait = { width: 1080, height: 1350 };
const select = (data, bytes = original, size = portrait) => approvedArt(root, data, source, bytes, 'portrait', size);
await assert.rejects(select({ ...catalog, assets: {} }), /REVISAO_PENDENTE/);
await assert.rejects(select(catalog, Buffer.from('fonte divergente')), /ORIGINAL_ALTERADO/);
await assert.rejects(select(catalog, original, { width: 1200, height: 630 }), /PROPORCAO_INVALIDA/);
for (const [key, value, code] of [
	['review', '', /REVISAO_PENDENTE/], ['prompt', '', /PROVENIENCIA_AUSENTE/],
	['master', '', /MATRIZ_AUSENTE/], ['master', '../fora.png', /CAMINHO_INVALIDO/], ['sha256', '0'.repeat(64), /MATRIZ_ALTERADA/],
]) {
	const invalid = structuredClone(catalog);
	invalid.assets[source].portrait[key] = value;
	await assert.rejects(select(invalid), code);
}

// Referência independente, pixel a pixel, inclusive nas bordas que recebiam desfoque.
const art = await select(catalog);
for (const size of [portrait, { width: 400, height: 400 }]) {
	const expected = await sharp(art.bytes).resize(size.width, size.height, { fit: 'cover' }).raw().toBuffer();
	const actual = await sharp(await renderCanvas(art, size)).raw().toBuffer();
	assert.ok(expected.equals(actual));
}
async function qrPayload(file) {
	const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	return decode(new Uint8ClampedArray(data), info.width, info.height)?.data;
}
let squares = 0;
let codes = 0;
for (const record of Object.values(manifest.assets)) {
	const entry = catalog.assets[record.wide.source];
	assert.equal(Boolean(record.cover), Boolean(entry.editorial));
	if (record.cover) {
		const metadata = await sharp(record.cover.target.slice(1)).metadata();
		assert.equal(metadata.format, 'webp');
		assert.equal(metadata.width * 21, metadata.height * 40);
		assert.equal(record.cover.matrixSha256, record.wide.matrixSha256);
		const { widths } = JSON.parse(await readFile('config/responsive-images.json', 'utf8'));
		assert.deepEqual(Object.keys(record.responsive).map(Number), widths.filter(w => w < metadata.width));
		for (const [width, variant] of Object.entries(record.responsive)) {
			const file = await sharp(variant.target.slice(1)).metadata();
			assert.equal(file.width, Number(width));
			assert.equal(file.height * 40, file.width * 21);
			assert.equal(variant.matrixSha256, record.cover.matrixSha256);
		}
	}
	assert.equal(Boolean(record.legacySquare), Boolean(entry.legacySquare));
	if (record.legacySquare) {
		squares++;
		assert.equal(record.legacySquare.matrixSha256, record.portrait.matrixSha256);
		assert.match(record.legacySquare.target, /-og-square\.jpg$/);
	}
	for (const [variant, width, height] of [[record.wide, 1200, 630], [record.portrait, 1080, 1350], [record.legacySquare, 400, 400]]) {
		if (!variant) continue;
		const target = variant.target.slice(1);
		const info = await sharp(target).metadata();
		assert.deepEqual([info.width, info.height], [width, height]);
		if (entry.portrait.footer) {
			const link = await qrPayload(record.wide.source);
			assert.ok(link);
			assert.equal(await qrPayload(target), link, target);
			codes++;
		}
	}
}
assert.equal(squares, 15);
assert.equal(codes, 3);
console.log(`cover_art=ok legacy=${squares} qr=${codes}`);
