import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { approvedArt, renderCanvas } from './lib/cover-art.mjs';
import { resolveOverlaySet } from './lib/overlay-catalog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configPath = path.join(root, 'config', 'social-images.json');
const manifestPath = path.join(root, '_data', 'jcem_social_images.json');
const outputDirectory = path.join(root, 'assets', 'images', 'social');
const planOnly = process.argv.includes('--plan');
const { widths } = JSON.parse(await readFile(path.join(root, 'config', 'responsive-images.json'), 'utf8'));
const catalog = JSON.parse(await readFile(path.join(root, 'config', 'cover-art.json'), 'utf8'));
const checkOnly = process.argv.includes('--check');

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const toPublic = (filePath) => `/${path.relative(root, filePath).split(path.sep).join('/')}`;
const stableJson = (value) => `${JSON.stringify(value, null, '\t')}\n`;
const canonicalSourceBytes = (sourcePath, bytes) => path.extname(sourcePath).toLowerCase() === '.svg'
	? Buffer.from(bytes.toString('utf8').replace(/\r\n?/g, '\n'), 'utf8')
	: bytes;
const publicSource = (value) => {
	const raw = String(value || '').trim().replace(/^['"]|['"]$/g, '');
	return /^\/[A-Za-z0-9_./ -]+\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(raw) ? raw : '';
};

const yamlScalar = (value) => {
	const raw = String(value || '').trim();
	if (!raw || raw === '|' || raw === '>') return '';
	if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) return raw.slice(1, -1);
	return raw.replace(/\s+#.*$/, '').trim();
};

const blockFor = (lines, key, parent = null) => {
	let parentBlock = { start: -1, end: lines.length, indent: -1 };
	if (parent) {
		parentBlock = blockFor(lines, parent);
		if (!parentBlock) return null;
	}
	for (let index = parentBlock.start + 1; index < parentBlock.end; index += 1) {
		const line = lines[index];
		if (!line.trim() || line.trimStart().startsWith('#')) continue;
		const indent = line.match(/^\s*/)[0].length;
		if (indent <= parentBlock.indent) break;
		const match = line.trim().match(new RegExp(`^${key}:\\s*(.*)$`));
		if (!match) continue;
		let end = index + 1;
		for (; end < parentBlock.end; end += 1) {
			const nested = lines[end];
			if (!nested.trim() || nested.trimStart().startsWith('#')) continue;
			if (nested.match(/^\s*/)[0].length <= indent) break;
		}
		return { start: index, end, indent, scalar: yamlScalar(match[1]) };
	}
	return null;
};

const nestedBlockFor = (lines, parents, key) => {
	let currentLines = lines;
	let offset = 0;
	for (const parent of parents) {
		const block = blockFor(currentLines, parent);
		if (!block) return null;
		offset += block.start + 1;
		currentLines = currentLines.slice(block.start + 1, block.end);
	}
	const block = blockFor(currentLines, key);
	return block ? { ...block, start: offset + block.start, end: offset + block.end } : null;
};

const valueFor = (lines, parents, key) => nestedBlockFor(lines, parents, key)?.scalar || '';
const listFor = (lines, key) => {
	const block = blockFor(lines, key);
	if (!block) return [];
	return lines.slice(block.start + 1, block.end)
		.map((line) => line.trim().match(/^-\s+(.+)$/)?.[1])
		.filter(Boolean)
		.map(yamlScalar);
};

const documentDescriptor = (frontMatter, document) => {
	const lines = frontMatter.split(/\r?\n/);
	const namespace = blockFor(lines, 'content_namespace')?.scalar || '';
	const subnamespaces = listFor(lines, 'content_subnamespaces');
	const featured = blockFor(lines, 'featured_image');
	const visible = publicSource(
		(featured?.scalar || valueFor(lines, ['featured_image'], 'path') || valueFor(lines, ['featured_image'], 'url') ||
		valueFor(lines, ['featured_image'], 'src') || valueFor(lines, ['featured_image'], 'image')) ||
		valueFor(lines, ['header'], 'image') || valueFor(lines, ['header'], 'overlay_image')
	);
	const wide = publicSource(valueFor(lines, ['cover', 'og'], 'wide_source'));
	const portrait = publicSource(
		valueFor(lines, ['cover', 'og'], 'portrait_source') || valueFor(lines, ['cover', 'og'], 'square_source')
	);
	return { document, namespace, subnamespaces, sources: [...new Set([visible, wide, portrait].filter(Boolean))] };
};

const discoverDocuments = async () => {
	const descriptors = [];
	const visit = async (directory) => {
		let entries = [];
		try { entries = await readdir(directory, { withFileTypes: true }); }
		catch (error) { if (error.code === 'ENOENT') return; throw error; }
		for (const entry of entries) {
			const target = path.join(directory, entry.name);
			if (entry.isDirectory()) await visit(target);
			else if (/\.md$/i.test(entry.name)) {
				const raw = await readFile(target, 'utf8');
				const frontMatter = raw.match(/^---\s*\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
				if (frontMatter) descriptors.push(documentDescriptor(frontMatter, path.relative(root, target).split(path.sep).join('/')));
			}
		}
	};
	for (const directory of ['_posts', '_pages', '_drafts']) await visit(path.join(root, directory));
	return descriptors;
};

const config = JSON.parse(await readFile(configPath, 'utf8'));
if (
	config.schema !== 3 || config.legacySquare?.width !== 400 || config.legacySquare?.height !== 400 ||
	config.wide?.width !== 1200 || config.wide?.height !== 630 ||
	config.portrait?.width !== 1080 || config.portrait?.height !== 1350 ||
	config.cover?.format !== 'webp' || !config.overlayRoot || !config.creator || !config.license
) throw new Error('SOCIAL_IMAGE_CONFIG_INVALIDA');

let previous = { schema: 3, parameters: {}, assets: {} };
let previousRaw = '';
try {
	previousRaw = await readFile(manifestPath, 'utf8');
	previous = JSON.parse(previousRaw);
} catch (error) {
	if (error.code !== 'ENOENT') throw error;
}

let publicationDomain = '';
try { publicationDomain = (await readFile(path.join(root, 'CNAME'), 'utf8')).trim(); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const rights = {
	license: config.license,
	licenseUrl: config.licenseUrl,
	creator: config.creator,
	publicationSite: publicationDomain ? `https://${publicationDomain}` : '',
};
const parameters = {
	wide: config.wide,
	portrait: config.portrait,
	cover: config.cover,
	jpegQuality: config.jpegQuality,
	pngCompressionLevel: config.pngCompressionLevel,
	composition: 'approved-full-bleed-v1',
	legacySquare: config.legacySquare,
	encoder: { sharp: sharp.versions.sharp, vips: sharp.versions.vips },
	rights,
};
const parametersSha256 = sha256(Buffer.from(JSON.stringify(parameters)));
const next = { schema: 3, parameters, assets: {} };
let changed = 0;

const descriptors = await discoverDocuments();
const definitions = new Map(config.assets.map((definition) => [definition.source, { ...definition, contexts: new Map() }]));
for (const descriptor of descriptors) {
	for (const source of descriptor.sources) {
		const relativeSource = source.replace(/^\/+/, '');
		if (!definitions.has(relativeSource)) {
			const basename = path.basename(relativeSource, path.extname(relativeSource)).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
			definitions.set(relativeSource, {
				id: `cover-${basename}-${sha256(Buffer.from(relativeSource)).slice(0, 8)}`,
				canonical: `/${relativeSource}`,
				source: relativeSource,
				contexts: new Map(),
			});
		}
		if (descriptor.namespace) {
			const key = [descriptor.namespace, ...descriptor.subnamespaces].join('/');
			definitions.get(relativeSource).contexts.set(key, descriptor);
		}
	}
}

const encodeSocial = async (canvas) => {
	const png = await sharp(canvas).png({ compressionLevel: config.pngCompressionLevel, adaptiveFiltering: true }).toBuffer();
	const jpeg = await sharp(canvas).flatten({ background: '#ffffff' }).jpeg({ quality: config.jpegQuality, mozjpeg: true }).toBuffer();
	return jpeg.length < png.length
		? { bytes: jpeg, extension: 'jpg', mediaType: 'image/jpeg' }
		: { bytes: png, extension: 'png', mediaType: 'image/png' };
};

const validVariant = async (variant, expected) => {
	if (!variant || Object.entries(expected).some(([key, value]) => variant[key] !== value) || !variant.target) return false;
	try {
		const targetBytes = await readFile(path.join(root, variant.target.replace(/^\//, '')));
		return targetBytes.length === variant.targetBytes && sha256(targetBytes) === variant.targetSha256;
	} catch (error) {
		if (error.code !== 'ENOENT') throw error;
		return false;
	}
};

const buildVariant = async ({ art, kind, id, source, sourceBytes, sourceStat, size, overlay, current, contextKey = '', cover = false }) => {
	const sourceSha256 = sha256(sourceBytes);
	const overlayBytes = overlay ? await readFile(overlay.path) : null;
	const overlaySha256 = overlayBytes ? sha256(overlayBytes) : '';
	const expected = {
		source,
		sourceSha256,
		artSha256: art.recipeSha256,
		matrix: art.entry.master || source,
		matrixSha256: art.entry.sha256 || sourceSha256,
		sourceBytes: sourceBytes.length,
		parametersSha256,
		overlaySource: overlay ? toPublic(overlay.path) : '',
		overlaySha256,
		width: size.width,
		height: size.height,
	};
	const contextSuffix = contextKey ? `-${sha256(Buffer.from(contextKey)).slice(0, 10)}` : '';
	const stem = `${id}${contextSuffix}-${cover ? 'cover' : `og-${kind}`}`;
	if (!/^[a-z0-9-]+$/.test(stem)) throw new Error('SOCIAL_IMAGE_ID_INVALIDO');
	const allowed = (cover ? ['webp'] : kind === 'square' ? ['jpg'] : ['jpg', 'png'])
		.map((extension) => toPublic(path.join(outputDirectory, `${stem}.${extension}`)));
	if (allowed.includes(current?.target) && await validVariant(current, expected)) return current;
	if (checkOnly) throw new Error(`SOCIAL_IMAGE_DESATUALIZADA:${id}:${kind}:${contextKey || 'base'}`);

	const canvas = await renderCanvas(art, size, overlayBytes);
	const selected = cover
		? { bytes: await sharp(canvas).webp({ quality: config.cover.quality, smartSubsample: true }).toBuffer(), extension: 'webp', mediaType: 'image/webp' }
		: kind === 'square'
			? { bytes: await sharp(canvas).jpeg({ quality: config.jpegQuality, mozjpeg: true }).toBuffer(), extension: 'jpg', mediaType: 'image/jpeg' }
			: await encodeSocial(canvas);
	const targetPath = path.join(outputDirectory, `${stem}.${selected.extension}`);
	await mkdir(outputDirectory, { recursive: true });
	await writeFile(targetPath, selected.bytes);
	if (allowed.includes(current?.target)) {
		const oldTarget = path.join(root, current.target.replace(/^\//, ''));
		if (oldTarget !== targetPath) {
			try { await unlink(oldTarget); } catch (error) { if (error.code !== 'ENOENT') throw error; }
		}
	}
	changed += 1;
	return {
		...expected,
		sourceMtimeUtc: sourceStat.mtime.toISOString(),
		creationDate: (sourceStat.birthtimeMs > 0 ? sourceStat.birthtime : sourceStat.mtime).toISOString(),
		...rights,
		target: toPublic(targetPath),
		targetSha256: sha256(selected.bytes),
		targetBytes: selected.bytes.length,
		mediaType: selected.mediaType,
		generatedAtUtc: new Date().toISOString(),
	};
};

const overlayFor = async (descriptor) => {
	const resolved = await resolveOverlaySet({
		root: path.join(root, config.overlayRoot),
		namespace: descriptor.namespace,
		subnamespaces: descriptor.subnamespaces,
		document: descriptor.document,
	});
	if (!resolved) return null;
	for (const [kind, expected] of [['wide', 40 / 21], ['portrait', 4 / 5]]) {
		const metadata = await sharp(resolved[kind]).metadata();
		if (!metadata.width || !metadata.height || Math.abs(metadata.width / metadata.height - expected) > 0.01) {
			throw new Error(`OVERLAY_PROPORCAO_INVALIDA:${descriptor.document}:${kind}:${resolved[kind]}`);
		}
	}
	return resolved;
};

const pending = new Set();
const plans = [];
for (const definition of [...definitions.values()].sort((left, right) => left.canonical.localeCompare(right.canonical))) {
	const wideSource = definition.source;
	if ([wideSource, definition.portraitSource, definition.squareSource].filter(Boolean).some((file) =>
		!/^assets\/images\/[a-z0-9_. /-]+$/i.test(file) || file.split('/').includes('..') || file.startsWith('assets/images/social/'))) {
		throw new Error(`SOCIAL_IMAGE_FONTE_INVALIDA:${wideSource}`);
	}
	const portraitSource = definition.portraitSource || definition.squareSource || definition.source;
	const widePath = path.join(root, wideSource);
	const portraitPath = path.join(root, portraitSource);
	const wideBytes = canonicalSourceBytes(widePath, await readFile(widePath));
	const portraitBytes = portraitPath === widePath ? wideBytes : canonicalSourceBytes(portraitPath, await readFile(portraitPath));
	const art = {};
	for (const [kind, source, bytes] of [['wide', wideSource, wideBytes], ['portrait', portraitSource, portraitBytes]]) {
		try { art[kind] = await approvedArt(root, catalog, source, bytes, kind, config[kind]); }
		catch (error) { pending.add(`${error.message} sha256=${sha256(bytes)}`); }
	}
	plans.push({ definition, art, widePath, portraitPath, wideSource, portraitSource, wideBytes, portraitBytes });
}
if (pending.size || planOnly) {
	for (const problem of pending) console.error(problem);
	console.log(`covers=${plans.length} pending=${pending.size}`);
	process.exit(pending.size ? 1 : 0);
}
for (const { definition, art, widePath, portraitPath, wideSource, portraitSource, wideBytes, portraitBytes } of plans) {
	const wideStat = await stat(widePath);
	const portraitStat = portraitPath === widePath ? wideStat : await stat(portraitPath);
	const current = previous.assets?.[definition.canonical] || {};
	const record = {
		wide: await buildVariant({ art: art.wide, kind: 'wide', id: definition.id, source: wideSource, sourceBytes: wideBytes, sourceStat: wideStat, size: config.wide, current: current.wide }),
		portrait: await buildVariant({ art: art.portrait, kind: 'portrait', id: definition.id, source: portraitSource, sourceBytes: portraitBytes, sourceStat: portraitStat, size: config.portrait, current: current.portrait || current.square }),
		contexts: {},
	};
	if (catalog.assets[wideSource]?.editorial) {
		// Maior quadro 40:21 que cabe na matriz, sem ampliação.
		const { width, height } = await sharp(art.wide.bytes).metadata();
		const scale = Math.floor(Math.min(width / 40, height / 21));
		if (!scale) throw new Error('CAPA_EDITORIAL_PEQUENA');
		record.cover = await buildVariant({ art: art.wide, kind: 'cover', id: definition.id, source: wideSource,
			sourceBytes: wideBytes, sourceStat: wideStat, size: { width: scale * 40, height: scale * 21 },
			current: current.cover, cover: true });
		if (!widths.every(width => Number.isSafeInteger(width) && width > 0 && width % 40 === 0)) {
			throw new Error('CAPA_LARGURA_RESPONSIVA_INVALIDA');
		}
		record.responsive = {};
		for (const width of widths.filter(width => width < record.cover.width)) {
			record.responsive[width] = await buildVariant({
				art: art.wide, kind: 'cover', id: `${definition.id}-${width}w`, source: wideSource,
				sourceBytes: wideBytes, sourceStat: wideStat, size: { width, height: width / 40 * 21 },
				current: current.responsive?.[width], cover: true,
			});
		}
	}
	if (catalog.assets[wideSource]?.legacySquare) {
		record.legacySquare = await buildVariant({ art: art.portrait, kind: 'square', id: definition.id, source: portraitSource,
			sourceBytes: portraitBytes, sourceStat: portraitStat, size: config.legacySquare, current: current.legacySquare });
	}
	for (const [contextKey, descriptor] of [...definition.contexts.entries()].sort()) {
		const overlay = await overlayFor(descriptor);
		if (!overlay) continue;
		const currentContext = current.contexts?.[contextKey] || {};
		record.contexts[contextKey] = {
			overlay: { year: overlay.year, directory: toPublic(overlay.directory), wide: toPublic(overlay.wide), portrait: toPublic(overlay.portrait) },
			wide: await buildVariant({ art: art.wide, kind: 'wide', id: definition.id, source: wideSource, sourceBytes: wideBytes, sourceStat: wideStat, size: config.wide, overlay: { path: overlay.wide }, current: currentContext.wide, contextKey }),
			portrait: await buildVariant({ art: art.portrait, kind: 'portrait', id: definition.id, source: portraitSource, sourceBytes: portraitBytes, sourceStat: portraitStat, size: config.portrait, overlay: { path: overlay.portrait }, current: currentContext.portrait, contextKey }),
			cover: await buildVariant({ art: art.wide, kind: 'cover', id: definition.id, source: wideSource, sourceBytes: wideBytes, sourceStat: wideStat, size: config.cover, overlay: { path: overlay.wide }, current: currentContext.cover, contextKey, cover: true }),
		};
	}
	next.assets[definition.canonical] = record;
}

if (Object.keys(next.assets).length !== definitions.size) throw new Error('SOCIAL_IMAGE_CARDINALIDADE_INVALIDA');
const expectedTargets = new Set();
for (const record of Object.values(next.assets)) {
	for (const variant of [record.wide, record.portrait, record.legacySquare, record.cover, ...Object.values(record.responsive || {})]) if (variant?.target) expectedTargets.add(path.basename(variant.target));
	for (const context of Object.values(record.contexts || {})) {
		for (const variant of [context.wide, context.portrait, context.cover]) if (variant?.target) expectedTargets.add(path.basename(variant.target));
	}
}
for (const entry of await readdir(outputDirectory)) {
	if (/-og-square\.jpg$/i.test(entry) && !expectedTargets.has(entry)) throw new Error(`SOCIAL_IMAGE_QUADRADA_NAO_MAPEADA:${entry}`);
	if (!/(?:-og-(?:wide|portrait)|-cover)\.(?:jpe?g|png|webp)$/i.test(entry) || expectedTargets.has(entry)) continue;
	if (checkOnly) throw new Error(`SOCIAL_IMAGE_LEGADA:${entry}`);
	await unlink(path.join(outputDirectory, entry));
	changed += 1;
}
const nextRaw = stableJson(next);
if (checkOnly && stableJson(previous) !== nextRaw) throw new Error('SOCIAL_IMAGE_MANIFESTO_DESATUALIZADO');
if (!checkOnly && nextRaw !== previousRaw) await writeFile(manifestPath, nextRaw, 'utf8');
const variants = Object.values(next.assets).reduce((count, record) => count + 2 + Number(Boolean(record.legacySquare)) + Number(Boolean(record.cover)) + Object.keys(record.responsive || {}).length + Object.keys(record.contexts || {}).length * 3, 0);
process.stdout.write(`social_images=ok assets=${Object.keys(next.assets).length} variants=${variants} changed=${changed}\n`);
