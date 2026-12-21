// JeanCarloEM • https://www.jeancarloem.com • https://github.com/sitiojeancarloem/www
// MPL-2.0 • https://mozilla.org/MPL/2.0/ • Sem garantia. Contrato em RCF.md.
import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const digest = (data) => createHash('sha256').update(data).digest('hex');

export async function approvedArt(root, catalog, source, original, kind, size) {
	const record = catalog.assets[source];
	const entry = record?.[kind];
	const fail = (why) => { throw new Error(`CAPA_${why}:${source}:${kind}:${size.width}x${size.height}`); };
	if (catalog.schema !== 1 || !entry?.review?.trim()) fail('REVISAO_PENDENTE');
	if (record.originalSha256 !== digest(original)) fail('ORIGINAL_ALTERADO');
	if (!entry.master && (entry.sha256 || entry.prompt || entry.brand || entry.footer || entry.watermark)) fail('MATRIZ_AUSENTE');
	let bytes = original;
	if (entry.master) {
		if (!/^config\/cover-art\/[a-z0-9-]+\.(?:png|webp|jpg)$/.test(entry.master)) fail('CAMINHO_INVALIDO');
		const file = path.join(root, entry.master);
		if (await realpath(file) !== file) fail('CAMINHO_INVALIDO');
		bytes = await readFile(file);
		if (entry.sha256 !== digest(bytes)) fail('MATRIZ_ALTERADA');
		if (!catalog.tool || !entry.prompt?.trim()) fail('PROVENIENCIA_AUSENTE');
		const { width, height } = await sharp(bytes).metadata();
		// Aceitar somente o arredondamento da dimensão curta do raster.
		if (Math.abs(width * size.height - height * size.width) > Math.max(size.width, size.height)) fail('PROPORCAO_INVALIDA');
	}
	let watermark;
	if (entry.watermark) {
		const logo = catalog.assets[entry.watermark];
		if (!logo?.portrait?.brand || !/^assets\/images\/posts\/[a-z0-9-]+\/[a-z0-9-]+\.png$/.test(entry.watermark)) fail('MARCA_INVALIDA');
		const sourceBytes = await readFile(path.join(root, entry.watermark));
		if (digest(sourceBytes) !== logo.originalSha256) fail('MARCA_ALTERADA');
		watermark = await fragment(sourceBytes, logo.portrait.brand).extractChannel('blue').linear(0.35).png().toBuffer();
	}
	const recipe = { mark: watermark && digest(watermark), entry, size, original: record.originalSha256, tool: entry.master ? catalog.tool : '', transparent: catalog.transparentBackground };
	return { bytes, watermark, original, entry, recipeSha256: digest(JSON.stringify(recipe)) };
}

// Medidas de extração no raster original, vinculadas ao hash. Destinos relativos à imagem.
const fragment = (original, [left, top, width, height = width]) =>
	sharp(original).extract({ left, top, width, height });

async function layersFor({ entry, original, watermark }, width, height) {
	const side = Math.min(width, height);
	const edge = Math.round(side / 32);
	const layers = [];
	if (entry.brand) {
		const span = Math.round(side / 10);
		const input = await fragment(original, entry.brand).resize(span).png().toBuffer();
		layers.push({ input, left: width - span - edge, top: edge });
	}
	if (watermark) {
		const { width: length } = await sharp(watermark).metadata();
		const span = Math.round(side / 10);
		const mark = await sharp({ create: { width: length, height: length, channels: 3, background: '#67b4a9' } })
			.joinChannel(watermark).png().toBuffer();
		layers.push({ input: await sharp(mark).resize(span).png().toBuffer(), left: edge, top: height - edge - span });
	}
	if (entry.footer) {
		const span = Math.round(side / 6);
		const qr = await fragment(original, entry.footer.qr).resize(span).png().toBuffer();
		layers.push({ input: qr, left: edge, top: height - edge - span });
		const box = entry.footer.url;
		const alpha = await fragment(original, box).removeAlpha().extractChannel('blue').linear(2, -255).png().toBuffer();
		const url = await sharp({ create: { width: box[2], height: box[3], channels: 3, background: 'white' } })
			.joinChannel(alpha).png().toBuffer();
		const { data, info } = await sharp(url).resize(width - 3 * edge - span).png().toBuffer({ resolveWithObject: true });
		layers.push({ input: data, left: 2 * edge + span, top: height - edge - info.height });
	}
	return layers;
}

export async function renderCanvas(art, size, overlayBytes = null) {
	const { width, height } = size;
	const base = sharp(art.bytes, { density: 192 }).rotate().resize(width, height, { fit: 'cover', position: 'centre' });
	const layers = await layersFor(art, width, height);
	if (overlayBytes) {
		const input = await sharp(overlayBytes).rotate().resize(width, height, { fit: 'fill' }).png().toBuffer();
		layers.push({ input, left: 0, top: 0 });
	}
	return (layers.length ? base.composite(layers) : base).png().toBuffer();
}
