'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const cp = require('node:child_process');
const ts = require('typescript');
require('../scripts/build-isolated.cjs');
const root = path.resolve(__dirname, '..');
const jsx = (type, props) => ({ type, props });
const plain = value => JSON.parse(JSON.stringify(value));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const normalize = value => value.replace(/\r\n/g, '\n');
const baseline = file => normalize(cp.execFileSync('git', [
  'show', '8c75bb388af642fa85772d6983df99af465e5985:' + file,
], { cwd: root, encoding: 'utf8' }));
function nodes(value) {
  if (Array.isArray(value)) return value.flatMap(nodes);
  return value && typeof value === 'object' ? [value, ...nodes(value.props?.children)] : [];
}
function text(value) {
  if (Array.isArray(value)) return value.map(text).join(' ');
  if (value && typeof value === 'object') return text(value.props?.children);
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}
function load(file, mocks = {}, globals = {}) {
  const full = path.join(root, file);
  const module = { exports: {} };
  const code = ts.transpileModule(read(file), { compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText;
  const resolve = id => {
    if (Object.hasOwn(mocks, id)) return mocks[id];
    if (id === 'react/jsx-runtime') return { jsx, jsxs: jsx };
    if (id === 'next/link') return { default: 'Link' };
    if (id === 'next/image') return { default: 'Image' };
    if (id.startsWith('@/') || id.startsWith('.')) {
      const target = id.startsWith('@/') ? path.join(root, id.slice(2)) : path.resolve(path.dirname(full), id);
      for (const ext of ['.tsx', '.ts']) if (fs.existsSync(target + ext)) {
        return load(path.relative(root, target + ext), mocks, globals);
      }
    }
    throw Error('Unexpected dependency: ' + id);
  };
  vm.runInNewContext(code, {
    module, exports: module.exports, require: resolve, console, ...globals,
  }, { filename: file });
  return module.exports;
}
const classification = () => load('lib/enquiryClassification.ts');
const synthetic = {
  name: 'Synthetic Owner', phone: '0000000000', email: 'synthetic@example.invalid',
  equipmentId: '123456789012345678901234', equipmentTitle: 'Synthetic Truck',
  referenceNumber: 'SYNTHETIC-ONLY-0001', message: 'Synthetic validation only.',
};
function api() {
  const saved = [], emails = []; let connections = 0;
  const route = load('app/api/enquiries/route.ts', {
    'next/server': { NextResponse: { json: (body, init) => Response.json(body, init) } },
    '@/lib/requireEnquiryAdmin': { requireEnquiryAdmin: async () => null },
    '@/lib/mongodb': { default: async () => { connections++; } },
    '@/models/Enquiry': { default: { create: async value => { saved.push(value); return value; } } },
    resend: { Resend: class {
      constructor(key) { assert.equal(key, 'synthetic-test-key'); }
      emails = { send: async value => { emails.push(value); return { data: { id: 'synthetic-only' } }; } };
    } },
  }, { process: { env: {
    NEWTA_ENQUIRY_ADMIN_EMAIL: 'admin@example.invalid', RESEND_API_KEY: 'synthetic-test-key',
  } } });
  return { post: body => route.POST(new Request('https://synthetic.invalid/api/enquiries', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })), saved, emails, get connections() { return connections; } };
}
test('context defaults keep intent and channel separate', () => {
  const c = classification();
  assert.deepEqual(plain(c.enquiryDefaults(false)), { intent: 'general', preferredSalesChannel: 'not_sure' });
  assert.deepEqual(plain(c.enquiryDefaults(true)), { intent: 'buyer', preferredSalesChannel: 'private_treaty' });
  assert.deepEqual(plain(c.enquiryDefaults(false, 'seller', 'not_sure')), { intent: 'seller', preferredSalesChannel: 'not_sure' });
  assert.deepEqual(plain(c.enquiryDefaults(true, 'general', 'direct_sales')), { intent: 'general', preferredSalesChannel: 'direct_sales' });
});
test('invalid or repeated URL hints cannot become classifications', () => {
  const c = classification();
  for (const hint of [null, '', 'invalid', ['seller'], { value: 'seller' }]) {
    assert.deepEqual(plain(c.enquiryDefaults(false, hint, hint)), { intent: 'general', preferredSalesChannel: 'not_sure' });
    assert.deepEqual(plain(c.enquiryDefaults(true, hint, hint)), { intent: 'buyer', preferredSalesChannel: 'private_treaty' });
  }
});
for (const intent of ['buyer', 'seller', 'general']) {
  for (const channel of ['private_treaty', 'direct_sales', 'online_auctions', 'not_sure']) {
    test('mocked API saves and emails independent classifications: ' + intent + '/' + channel, async () => {
      const a = api(), c = classification();
      const result = await a.post({ ...synthetic, intent, preferredSalesChannel: channel });
      assert.equal(result.status, 200);
      assert.equal(a.connections, 1);
      assert.equal(a.saved.length, 1);
      assert.equal(a.saved[0].intent, intent);
      assert.equal(a.saved[0].preferredSalesChannel, channel);
      for (const field of ['equipmentId', 'equipmentTitle', 'referenceNumber']) {
        assert.equal(a.saved[0][field], synthetic[field]);
      }
      assert.equal(a.saved[0].status, 'New');
      assert.equal(a.emails.length, 1);
      const mail = a.emails[0];
      assert.equal(mail.from, 'NEWTA <enquiries@newtacommercialsales.com>');
      assert.equal(mail.to, 'admin@example.invalid');
      assert.equal(mail.subject, 'NEWTA - New Enquiry');
      assert.ok(mail.text.includes('Enquiry intent: ' + c.enquiryIntentLabel(intent)));
      assert.ok(mail.text.includes('Preferred sales channel: ' + c.preferredSalesChannelLabel(channel)));
      assert.ok(mail.text.includes('Please log in to the NEWTA Admin Portal.'));
    });
  }
}
test('older payloads retain absent fields and notifications say Not recorded', async () => {
  const a = api();
  assert.equal((await a.post(synthetic)).status, 200);
  assert.equal(Object.hasOwn(a.saved[0], 'intent'), false);
  assert.equal(Object.hasOwn(a.saved[0], 'preferredSalesChannel'), false);
  assert.equal((a.emails[0].text.match(/Not recorded/g) || []).length, 2);
});
for (const field of ['intent', 'preferredSalesChannel']) {
  for (const invalid of ['', 'BUYER', 'invalid', null, 42, [], {}, true]) {
    test('invalid ' + field + ' rejected before DB/email: ' + JSON.stringify(invalid), async () => {
      const a = api();
      assert.equal((await a.post({ ...synthetic, [field]: invalid })).status, 400);
      assert.equal(a.connections, 0);
      assert.equal(a.saved.length, 0);
      assert.equal(a.emails.length, 0);
    });
  }
}
for (const body of [null, [], 'invalid', 123]) test('invalid payload shape rejected: ' + JSON.stringify(body), async () => {
  const a = api(); assert.equal((await a.post(body)).status, 400); assert.equal(a.connections, 0);
});
test('one omitted classification remains omitted without inferring the other', async () => {
  const a = api(); await a.post({ ...synthetic, intent: 'seller' });
  assert.equal(a.saved[0].intent, 'seller');
  assert.equal(Object.hasOwn(a.saved[0], 'preferredSalesChannel'), false);
  const b = api(); await b.post({ ...synthetic, preferredSalesChannel: 'direct_sales' });
  assert.equal(Object.hasOwn(b.saved[0], 'intent'), false);
  assert.equal(b.saved[0].preferredSalesChannel, 'direct_sales');
});
function formHarness(props) {
  const values = []; let cursor = 0; const requests = [], window = { location: { href: '' } };
  const Form = load('app/components/EnquiryForm.tsx', {
    react: { useState(initial) {
      const slot = cursor++; if (!(slot in values)) values[slot] = initial;
      return [values[slot], value => { values[slot] = typeof value === 'function' ? value(values[slot]) : value; }];
    } },
  }, { window, fetch: async (url, options) => {
    requests.push({ url, ...options }); return { ok: true };
  }, alert: () => { throw Error('Unexpected form error'); } }).default;
  return {
    render() { cursor = 0; return Form(props); },
    requests, window,
  };
}
test('selectors are editable and submit current choices with original Equipment context', async () => {
  const c = classification(), equipment = { ...synthetic, _id: synthetic.equipmentId, title: synthetic.equipmentTitle, status: 'Available' };
  const h = formHarness({ equipment });
  let tree = h.render();
  const select = name => nodes(tree).find(n => n.type === 'select' && n.props.name === name);
  assert.equal(select('intent').props.value, 'buyer');
  assert.equal(select('preferredSalesChannel').props.value, 'private_treaty');
  for (const intent of c.enquiryIntents) {
    select('intent').props.onChange({ target: { name: 'intent', value: intent.value } }); tree = h.render();
    for (const channel of c.preferredSalesChannels) {
      select('preferredSalesChannel').props.onChange({ target: { name: 'preferredSalesChannel', value: channel.value } }); tree = h.render();
      assert.equal(select('intent').props.value, intent.value);
      assert.equal(select('preferredSalesChannel').props.value, channel.value);
      const guidance = nodes(tree).find(n => n.props?.id === 'seller-guidance');
      assert.equal(Boolean(guidance), intent.value === 'seller');
    }
  }
  await tree.props.onSubmit({ preventDefault() {} });
  const request = h.requests[0], body = JSON.parse(request.body);
  assert.equal(request.url, '/api/enquiries');
  assert.equal(request.method, 'POST');
  assert.equal(body.intent, 'general'); assert.equal(body.preferredSalesChannel, 'not_sure');
  for (const field of ['equipmentId', 'equipmentTitle', 'referenceNumber']) assert.equal(body[field], synthetic[field]);
  assert.equal(h.window.location.href, '/contact/success');
});
test('selectors have accessible labels, all channel choices and no added required fields', () => {
  const h = formHarness({ equipment: null }), tree = h.render(), all = nodes(tree);
  for (const id of ['enquiry-intent', 'enquiry-channel']) {
    assert.ok(all.some(n => n.type === 'label' && n.props.htmlFor === id));
    const select = all.find(n => n.type === 'select' && n.props.id === id);
    assert.equal(Boolean(select.props.required), false);
    assert.ok(select.props.className.includes('min-w-0'));
  }
  assert.deepEqual(all.filter(n => n.props?.required).map(n => n.props.name).sort(), ['email', 'name', 'phone']);
  const channels = all.find(n => n.type === 'select' && n.props.name === 'preferredSalesChannel');
  assert.deepEqual(nodes(channels).filter(n => n.type === 'option').map(n => text(n)), [
    'Private Treaty', 'Direct Sales', 'Online Auctions', 'Not sure — please advise me',
  ]);
  assert.ok(all.some(n => n.props?.className?.includes('sm:grid-cols-2')));
});
test('seller guidance reuses optional message, includes asset type/location and all channels', () => {
  const h = formHarness({ equipment: null, defaults: { intent: 'seller', preferredSalesChannel: 'not_sure' } });
  const all = nodes(h.render()), guidance = all.find(n => n.props?.id === 'seller-guidance');
  for (const wording of ['asset type', 'location', 'relevant details', 'Private Treaty', 'Direct Sales', 'Online Auctions']) {
    assert.ok(text(guidance).includes(wording));
  }
  const message = all.find(n => n.type === 'textarea');
  assert.equal(message.props['aria-describedby'], 'seller-guidance');
  assert.equal(Boolean(message.props.required), false);
});
for (const query of [
  {}, { intent: 'seller', channel: 'not_sure' }, { channel: 'direct_sales' },
  { intent: 'seller', channel: 'online_auctions' }, { intent: 'invalid', channel: ['direct_sales'] },
]) test('contact page applies safe URL defaults: ' + JSON.stringify(query), async () => {
  let connections = 0;
  const Page = load('app/contact/page.tsx', {
    '../components/Navbar': { default: 'Navbar' }, '../components/Footer': { default: 'Footer' },
    '../components/EnquiryForm': { default: 'EnquiryForm' },
    '@/lib/mongodb': { default: async () => { connections++; } },
    '@/models/Equipment': { default: {} },
  }).default;
  const tree = await Page({ searchParams: Promise.resolve(query) });
  const form = nodes(tree).find(n => n.type === 'EnquiryForm');
  assert.deepEqual(plain(form.props.defaults), plain(classification().enquiryDefaults(false, query.intent, query.channel)));
  assert.equal(connections, 0);
});
test('Equipment contact page preserves the DB asset snapshot and defaults Buyer/Private Treaty', async () => {
  const record = { _id: { toString: () => synthetic.equipmentId }, title: synthetic.equipmentTitle,
    referenceNumber: synthetic.referenceNumber, status: 'Available', category: 'Commercial Vehicles' };
  const Page = load('app/contact/page.tsx', {
    '../components/Navbar': { default: 'Navbar' }, '../components/Footer': { default: 'Footer' },
    '../components/EnquiryForm': { default: 'EnquiryForm' }, '@/lib/mongodb': { default: async () => {} },
    '@/models/Equipment': { default: { findById: id => {
      assert.equal(id, synthetic.equipmentId); return { lean: async () => record };
    } } },
  }).default;
  const form = nodes(await Page({ searchParams: Promise.resolve({ id: synthetic.equipmentId }) })).find(n => n.type === 'EnquiryForm');
  assert.deepEqual(plain(form.props.defaults), { intent: 'buyer', preferredSalesChannel: 'private_treaty' });
  assert.deepEqual(plain(form.props.equipment), { _id: synthetic.equipmentId, title: synthetic.equipmentTitle,
    referenceNumber: synthetic.referenceNumber, status: 'Available', category: 'Commercial Vehicles' });
});
test('Admin list and details show both classifications, leaving historical fields Not recorded', () => {
  const Drawer = load('app/admin/components/enquiries/EnquiryDrawer.tsx').default;
  const historical = { _id: synthetic.equipmentId, ...synthetic, status: 'New', createdAt: '2026-01-01' };
  const record = { ...historical, intent: 'seller', preferredSalesChannel: 'online_auctions' };
  assert.ok(text(Drawer({ open: true, enquiry: record })).includes('Seller'));
  assert.ok(text(Drawer({ open: true, enquiry: record })).includes('Online Auctions'));
  assert.equal((text(Drawer({ open: true, enquiry: historical })).match(/Not recorded/g) || []).length, 2);
  let cursor = 0;
  const Page = load('app/admin/(protected)/enquiries/page.tsx', {
    react: { useEffect() {}, useState(initial) { return [cursor++ === 1 ? [record, historical] : initial, () => {}]; } },
    '../../components/PageTitle': { default: 'PageTitle' }, '../../components/enquiries/EnquiryDrawer': { default: 'Drawer' },
  }).default;
  const tree = Page(), content = text(tree);
  assert.ok(content.includes('Seller')); assert.ok(content.includes('Online Auctions'));
  assert.equal((content.match(/Not recorded/g) || []).length, 2);
  assert.ok(nodes(tree).some(n => n.props?.className?.includes('overflow-x-auto')));
});
test('Mongoose fields are optional enums with no defaults, indexes or historical backfill', async () => {
  const mongoose = require('mongoose');
  const Model = load('models/Enquiry.ts', { mongoose }).default;
  const old = new Model({ name: synthetic.name, phone: synthetic.phone, email: synthetic.email });
  await old.validate();
  assert.equal(old.intent, undefined); assert.equal(old.preferredSalesChannel, undefined);
  for (const name of ['intent', 'preferredSalesChannel']) {
    const field = Model.schema.path(name);
    assert.equal(Boolean(field.options.required), false);
    assert.equal(field.options.default, undefined);
  }
  assert.equal(Model.schema.indexes().length, 0);
  await assert.rejects(new Model({ ...synthetic, intent: 'invalid' }).validate());
  await assert.rejects(new Model({ ...synthetic, preferredSalesChannel: 'invalid' }).validate());
  await new Model({ ...synthetic, intent: 'seller', preferredSalesChannel: 'direct_sales' }).validate();
});
test('home seller CTA and tagged auction links carry context without changing external auction URLs', () => {
  assert.ok(read('app/components/Hero.tsx').includes('href="/contact?intent=seller&channel=not_sure"'));
  for (const file of ['app/online-auctions-south-africa/page.tsx', 'app/online-truck-auctions-south-africa/page.tsx', 'app/online-machinery-auctions-south-africa/page.tsx']) {
    const current = normalize(read(file));
    assert.ok(current.includes('/contact?intent=seller&channel=online_auctions'));
    assert.ok(current.includes('/contact?channel=online_auctions'));
    // Phase 7D intentionally updates visible auction copy; preserve the SEO block and destinations.
    assert.equal(current.slice(0, current.indexOf('export default function')), baseline(file).slice(0, baseline(file).indexOf('export default function')));
    const external = value => [...value.matchAll(/https:\/\/[^"\s]+bidpro[^"\s]*|https:\/\/(?:www\.)?bidpro\.co\.za\/AuctionDetails\/\d+/g)].map(m => m[0]).sort();
    assert.deepEqual(external(current), external(baseline(file)));
    assert.ok(current.includes('<Footer contactChannel="online_auctions" />'));
  }
});
test('Direct Sales public-page diffs only tag existing footer contact links; offer/transaction logic unchanged', () => {
  for (const file of ['app/direct-sales/page.tsx', 'app/direct-sales/[slug]/page.tsx', 'app/direct-sales/portfolios/[portfolio-slug]/page.tsx']) {
    assert.equal(normalize(read(file)).replace('<Footer contactChannel="direct_sales" />', '<Footer />'), baseline(file));
  }
  for (const file of ['app/direct-sales/OfferForm.tsx', 'lib/directSalesAssetPortfolios.ts', 'app/api/direct-sales/offers/route.ts']) {
    let current = normalize(read(file));
    if (file === 'app/direct-sales/OfferForm.tsx') {
      const privacyAssurance = [
        '      <p className="rounded-lg border border-[#D4AF37]/50 bg-[#FAF8F2] p-4 text-sm leading-6 text-[#0B2F24]">',
        '        <strong>Your privacy matters to NEWTA.</strong><br />',
        '        Your personal information is treated confidentially and used to assist you with your enquiry, offer or business transaction. We take reasonable measures to protect your information.',
        '        {" "}<a href="/privacy-policy" className="font-semibold underline">Privacy &amp; Cookie Policy</a>',
        '      </p>', '', '',
      ].join('\n');
      // Permit exactly this approved notice, immediately before the existing button.
      assert.equal(current.split(privacyAssurance).length, 2);
      assert.ok(current.includes(privacyAssurance + '      <button disabled={busy}'));
      current = current.replace(privacyAssurance, '');
      const protectedOffer = normalize(cp.execFileSync('git', [
        'show', '1f555feb5c77cb25a642a241eeed1c3f96ab2035:' + file,
      ], { cwd: root, encoding: 'utf8' }));
      // Every other byte still protects handlers, validation, receipt/retry logic and UI.
      assert.equal(current, protectedOffer);
    } else {
      assert.equal(current, baseline(file));
    }
  }
  const Footer = load('app/components/Footer.tsx').default;
  for (const channel of ['private_treaty', 'direct_sales', 'online_auctions']) {
    assert.ok(nodes(Footer({ contactChannel: channel })).some(n => n.type === 'Link' && n.props.href === '/contact?channel=' + channel));
  }
  assert.ok(nodes(Footer()).some(n => n.type === 'Link' && n.props.href === '/contact'));
});
test('email configuration and existing identity field mappings remain unchanged', () => {
  const current = read('app/api/enquiries/route.ts'), previous = baseline('app/api/enquiries/route.ts');
  for (const fragment of [
    'process.env.NEWTA_ENQUIRY_ADMIN_EMAIL?.trim()', 'new Resend(process.env.RESEND_API_KEY)',
    'from: "NEWTA <enquiries@newtacommercialsales.com>"', 'to: recipient,', 'subject: "NEWTA - New Enquiry"',
    'equipmentId: body.equipmentId', 'equipmentTitle: body.equipmentTitle', 'referenceNumber: body.referenceNumber',
  ]) { assert.ok(previous.includes(fragment)); assert.ok(current.includes(fragment)); }
});

test('Contact hero reserves narrow, standard-mobile and original tablet spacing', () => {
  assert.ok(read('app/contact/page.tsx').includes('bg-[#0B2F24] pt-60 min-[390px]:pt-52 md:pt-44 pb-20 text-white'));
});

test('Contact spacing patch preserves the complete Phase 7C page and defaults', () => {
  const restored = normalize(read('app/contact/page.tsx')).replace('pt-60 min-[390px]:pt-52 md:pt-44', 'pt-44');
  assert.equal(require('node:crypto').createHash('sha256').update(restored).digest('hex'), 'a915e67fd7235a32dd70fccfca457f59950a21968a2e720a61e85d65029c892c');
});

test('Contact spacing does not modify global Navbar or Equipment detail', () => {
  for (const file of ['app/components/Navbar.tsx', 'app/equipment/[slug]/page.tsx']) assert.equal(normalize(read(file)), baseline(file));
});
