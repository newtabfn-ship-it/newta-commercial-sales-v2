'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), ts = require('typescript'), cp = require('node:child_process');
require('../scripts/build-isolated.cjs');
const root = path.resolve(__dirname, '..');
function load(p, mocks = {}, raw) {
  const m = { exports: {} }, source = raw ?? fs.readFileSync(path.join(root, p), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInThisContext('(function(require,module,exports){' + code + '\n})')(id => {
    if (Object.hasOwn(mocks, id)) return mocks[id];
    if (id.startsWith('@/')) return load(id.slice(2) + '.ts', mocks);
    throw Error('Unexpected dependency: ' + id);
  }, m, m.exports); return m.exports;
}
const jsx = (type, props) => ({ type, props });
function nodes(v) { if (Array.isArray(v)) return v.flatMap(nodes); return !v || typeof v !== 'object' ? [] : [v, ...nodes(v.props?.children)]; }
const text = v => Array.isArray(v) ? v.map(text).join('') : typeof v === 'string' ? v : v && typeof v === 'object' ? text(v.props?.children) : '';
const portfolio = (i, cover = true) => ({ id: String(i), slug: 'synthetic-portfolio-' + i, title: 'Synthetic Portfolio ' + i, description: 'Synthetic public description', sharingImageUrl: cover ? 'https://res.cloudinary.com/synthetic/image/upload/cover-' + i + '.jpg' : '' });
async function page(portfolios, assets = [], params = {}, raw) {
  let query, skip, limit;
  const chain = { select: () => chain, sort: () => chain, skip: n => { skip = n; return chain; }, limit: n => { limit = n; return chain; }, lean: async () => assets };
  const exports = load('app/direct-sales/page.tsx', {
    'react/jsx-runtime': { jsx, jsxs: jsx }, 'next/link': { default: 'Link' },
    '@/app/components/Navbar': { default: 'Navbar' }, '@/app/components/Footer': { default: 'Footer' },
    '@/lib/directSalesPublicPortfolios': { eligiblePublicPortfolios: async () => { if (portfolios instanceof Error) throw portfolios; return portfolios; }, portfolioPath: slug => '/direct-sales/portfolios/' + slug },
    '@/lib/mongodb': { default: async () => {} }, '@/models/DirectSaleAsset': { default: { find: q => { query = q; return chain; } } }, './AssetCard': { default: 'AssetCard' },
  }, raw);
  return { tree: await exports.default({ searchParams: Promise.resolve(params) }), query, skip, limit, metadata: exports.metadata };
}
test('featured hero precedes unchanged Direct Sales content and assets; other portfolios follow pagination', async () => {
  const first = portfolio(1); first.description = 'Complete description. '.repeat(30);
  const r = await page([first, portfolio(2)]), main = nodes(r.tree).find(n => n.type === 'main');
  const children = [].concat(main.props.children).filter(Boolean);
  assert.equal(children[0].props['aria-labelledby'], 'featured-sales-portfolio');
  assert.equal(children[1].type, 'header'); assert.equal(children[2].props['aria-labelledby'], 'direct-assets');
  assert.equal(children[3].props['aria-labelledby'], 'sales-portfolios');
  assert.ok(text(children[0]).includes(first.description)); assert.equal(nodes(r.tree).filter(n => n.type === 'h1').length, 1);
  assert.equal(nodes(children[1]).find(n => n.type === 'h2').props.children.trim(), 'SEE THE PRICE. MAKE YOUR OFFER.');
  const old = cp.execFileSync('git', ['show', '82c8d8b1a88e177869c131b1370ad3f264b02e24:app/direct-sales/page.tsx'], { cwd: root, encoding: 'utf8' });
  const before = await page([first], [], {}, old);
  assert.equal(text(children[1]), text(nodes(before.tree).find(n => n.type === 'header')));
  assert.deepEqual(children[2], nodes(before.tree).find(n => n.props?.['aria-labelledby'] === 'direct-assets'));
  assert.deepEqual(r.metadata, before.metadata);
  const dedicated = fs.readFileSync(path.join(root, 'app/direct-sales/portfolios/[portfolio-slug]/page.tsx'), 'utf8');
  const img = nodes(children[0]).find(n => n.type === 'img');
  assert.ok(dedicated.includes(img.props.className)); assert.equal(children[0].props.className, 'bg-[#0B2F24] px-6 py-7 text-white');
});
for (const count of [1, 2, 5]) test('first discovery result is featured once and remaining portfolios keep permanent links: ' + count, async () => {
  const p = Array.from({ length: count }, (_, i) => portfolio(i)); p[0].updatedAt = '2099-01-01';
  const { tree } = await page(p); const featured = nodes(tree).find(n => n.props?.['aria-labelledby'] === 'featured-sales-portfolio');
  const articles = nodes(tree).filter(n => n.type === 'article'); assert.equal(articles.length, count - 1);
  const links = nodes(featured).filter(n => n.type === 'Link'); assert.equal(links.length, 3);
  links.forEach(link => assert.equal(link.props.href, '/direct-sales/portfolios/' + p[0].slug));
  const image = nodes(featured).find(n => n.type === 'img'); assert.equal(image.props.src, p[0].sharingImageUrl);
  assert.ok(image.props.className.includes('object-contain')); assert.ok(!image.props.className.includes('object-cover'));
  assert.equal(image.props.referrerPolicy, 'no-referrer'); assert.equal(image.props.loading, undefined);
  assert.ok(links.find(n => text(n) === 'VIEW SALES PORTFOLIO').props.className.includes('bg-[#D4AF37]'));
  articles.forEach((article, i) => {
    const cardLinks = nodes(article).filter(n => n.type === 'Link'); assert.equal(cardLinks.length, 3);
    cardLinks.forEach(link => assert.equal(link.props.href, '/direct-sales/portfolios/' + p[i + 1].slug));
    assert.equal(nodes(article).find(n => n.type === 'img').props.src, p[i + 1].sharingImageUrl);
  });
  assert.equal(nodes(tree).filter(n => n.props?.['aria-labelledby'] === 'sales-portfolios').length, count > 1 ? 1 : 0);
});
test('editing an older portfolio does not override discovery creation order', async () => {
  const newest = portfolio(1), older = { ...portfolio(2), updatedAt: '2099-01-01' };
  const { tree } = await page([newest, older]);
  assert.ok(text(nodes(tree).find(n => n.props?.['aria-labelledby'] === 'featured-sales-portfolio')).includes(newest.title));
});
test('featured portfolio without a cover retains full content without a broken fallback request', async () => {
  const { tree } = await page([portfolio(1, false)]); const featured = nodes(tree).find(n => n.props?.['aria-labelledby'] === 'featured-sales-portfolio');
  assert.equal(nodes(featured).filter(n => n.type === 'img').length, 0);
  assert.ok(text(featured).includes(portfolio(1).title)); assert.equal(nodes(tree).filter(n => n.type === 'article').length, 0);
});
for (const p of [[], new Error('Synthetic discovery failure')]) test('no eligible portfolios or unavailable discovery keeps original hero first: ' + (p instanceof Error ? 'failure' : 'empty'), async () => {
  const { tree } = await page(p, [{ _id: 'synthetic' }]); const main = nodes(tree).find(n => n.type === 'main');
  assert.equal([].concat(main.props.children).filter(Boolean)[0].type, 'header');
  assert.equal(main.props.className, 'bg-[#FAF8F2]');
  assert.equal(nodes(tree).filter(n => n.type === 'h1').length, 1);
  assert.ok(!nodes(tree).some(n => n.props?.['aria-labelledby'] === 'sales-portfolios' || n.props?.['aria-labelledby'] === 'featured-sales-portfolio'));
  assert.equal(nodes(tree).filter(n => n.type === 'AssetCard').length, 1);
});
test('asset query, cards and both-filter pagination remain unchanged', async () => {
  const assets = Array.from({ length: 25 }, (_, i) => ({ _id: i, title: 'Synthetic', askingPriceCents: 10000 }));
  const r = await page([portfolio(1)], assets, { category: 'plant-machinery', subcategory: 'cranes', page: '2' });
  assert.equal(r.query.status, 'Published'); assert.equal(r.query.category, 'plant-machinery'); assert.equal(r.query.subcategory, 'cranes'); assert.ok(r.query.$or);
  assert.equal(r.skip, 24); assert.equal(r.limit, 25); assert.equal(nodes(r.tree).filter(n => n.type === 'AssetCard').length, 24);
  assert.ok(nodes(r.tree).some(n => n.type === 'Link' && n.props.href === '/direct-sales?category=plant-machinery&subcategory=cranes&page=3'));
});
test('real discovery pipeline still excludes Draft/Archived and requires an open Published assigned asset', async () => {
  let pipeline, options;
  const rawRows = [
    { _id: '123456789012345678901234', title: 'Synthetic published', slug: 'synthetic-published', status: 'Published', description: '', seoTitle: '', seoDescription: '', sharingImageUrl: 'https://res.cloudinary.com/synthetic/image/upload/cover.jpg', clientName: 'MUST NEVER LEAK' },
  ];
  const models = { assets: { collection: { name: 'directsaleassets' }, db: { db: { collection: name => { assert.equal(name, 'directsaleportfolios'); return { aggregate: (p, opts) => { pipeline = p; options = opts; return { toArray: async () => rawRows }; } }; } } } } };
  const lib = load('lib/directSalesPublicPortfolios.ts', { react: { cache: fn => fn }, mongoose: { mongo: {} }, '@/lib/directSalesSaveDb': { directSalesSaveModels: async () => models }, '@/models/DirectSalePortfolio': { default: { collection: { name: 'directsaleportfolios' } } } });
  const result = await lib.eligiblePublicPortfolios();
  assert.deepEqual(pipeline[0], { $match: { status: 'Published' } });
  assert.deepEqual(pipeline[1], { $sort: { createdAt: -1, _id: -1 } });
  assert.ok(!JSON.stringify(pipeline[1]).includes('updatedAt'));
  const lookup = pipeline.find(x => x.$lookup).$lookup, match = lookup.pipeline[0].$match;
  assert.equal(match.status, 'Published'); assert.deepEqual(match.$expr, { $eq: ['$portfolioId', '$$portfolio'] });
  assert.equal(match.$or[0].closesAt, null); assert.ok(match.$or[1].closesAt.$gt instanceof Date);
  assert.ok(pipeline.some(x => x.$match?.['eligibleAssets.0']?.$exists === true));
  assert.equal(options.maxTimeMS, 5000); assert.equal(options.allowDiskUse, false);
  assert.equal(result[0].sharingImageUrl, rawRows[0].sharingImageUrl); assert.equal('clientName' in result[0], false);
});
