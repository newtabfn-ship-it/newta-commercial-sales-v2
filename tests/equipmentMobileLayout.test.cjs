'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path');
const normalize=s=>s.replace(/\r\n/g,'\n');
const root=path.resolve(__dirname,'..'),file='app/equipment/[slug]/page.tsx',source=normalize(fs.readFileSync(path.join(root,file),'utf8'));
const baseline=normalize(cp.execFileSync('git',['show','478884407d1b856117960804de897afac58a34b1:'+file],{cwd:root,encoding:'utf8'}));
test('mobile grid uses an explicit zero-minimum single track while desktop keeps three columns',()=>assert.ok(source.includes('grid grid-cols-1 lg:grid-cols-3 gap-12')));
test('gallery column may shrink below thumbnail intrinsic width',()=>assert.ok(source.includes('min-w-0 lg:col-span-2')));
test('summary column may shrink without changing desktop sticky positioning',()=>assert.ok(source.includes('min-w-0 lg:sticky lg:top-36 self-start')));
test('correction changes only the approved grid sizing and narrow hero spacing classes',()=>{assert.equal(source,baseline.replace('grid lg:grid-cols-3 gap-12','grid grid-cols-1 lg:grid-cols-3 gap-12').replace('className="lg:col-span-2"','className="min-w-0 lg:col-span-2"').replace('className="lg:sticky lg:top-36 self-start"','className="min-w-0 lg:sticky lg:top-36 self-start"').replace('text-white pt-52 pb-20','text-white pt-60 min-[390px]:pt-52 pb-20'));});
test('no page overflow hiding is introduced',()=>assert.equal((source.match(/overflow-(?:x-)?hidden/g)||[]).length,(baseline.match(/overflow-(?:x-)?hidden/g)||[]).length));
test('gallery photographs, navigation and Phase 7A enquiry component remain identical to approved baseline',()=>{for(const f of ['app/components/EquipmentGallery.tsx','app/components/EnquiryButton.tsx','app/components/MobileActionBar.tsx'])assert.equal(normalize(fs.readFileSync(path.join(root,f),'utf8')),normalize(cp.execFileSync('git',['show','478884407d1b856117960804de897afac58a34b1:'+f],{cwd:root,encoding:'utf8'})));});

test('narrow hero reserves 240px and restores existing 208px spacing from 390px',()=>{assert.ok(source.includes('text-white pt-60 min-[390px]:pt-52 pb-20'));assert.equal((source.match(/min-\[390px\]:pt-52/g)||[]).length,1);});
test('header component and branding remain byte-equivalent to released baseline',()=>{assert.equal(normalize(fs.readFileSync(path.join(root,'app/components/Navbar.tsx'),'utf8')),normalize(cp.execFileSync('git',['show','62f0cce2e8b57dec8e1f071cdfc18525caf11930:app/components/Navbar.tsx'],{cwd:root,encoding:'utf8'})));});
test('only approved hero spacing changes relative to current Production page',()=>{assert.equal(source,normalize(cp.execFileSync('git',['show','62f0cce2e8b57dec8e1f071cdfc18525caf11930:'+file],{cwd:root,encoding:'utf8'})).replace('text-white pt-52 pb-20','text-white pt-60 min-[390px]:pt-52 pb-20'));});
