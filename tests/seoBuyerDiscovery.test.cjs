'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process'),ts=require('typescript');
require('../scripts/build-isolated.cjs');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
const baseline=f=>cp.execFileSync('git',['show','795ae586705466a9bc3b7fd8b69268bc0b7465d5:'+f],{cwd:root,encoding:'utf8'}).replace(/\r\n/g,'\n');
const jsx=(type,props)=>({type,props}),nodes=v=>Array.isArray(v)?v.flatMap(nodes):v&&typeof v==='object'?[v,...nodes(v.props?.children)]:[],text=v=>Array.isArray(v)?v.map(text).join(' '):v&&typeof v==='object'?text(v.props?.children):typeof v==='string'?v:'';
const configs=[
 ['construction-equipment','plant-machinery','construction-equipment'],
 ['plant-machinery','plant-machinery',null],
 ['engineering-workshop-machinery','plant-machinery','engineering-workshop-machinery'],
 ['trailers','commercial-vehicles','trailers'],
 ['truck-tractors','commercial-vehicles','truck-tractors'],
 ['water-tank-trucks','commercial-vehicles','water-tank-trucks']];
function load(file,records=[],capture=[]){
 const m={exports:{}};
 const model={find(filter){capture.push(filter);let rows=records.filter(r=>!filter.status||r.status===filter.status).filter(r=>!filter.category||r.category===filter.category).filter(r=>!filter.subcategory||r.subcategory===filter.subcategory).filter(r=>!filter.$or||!r.closesAt||new Date(r.closesAt)>filter.$or[1].closesAt.$gt);const chain={select(){return chain},sort(){return chain},skip(n){rows=rows.slice(n);return chain},limit(n){rows=rows.slice(0,n);return chain},lean:async()=>rows};return chain}};
 const requireMock=id=>{
  if(id==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(id==='next/link')return{default:'Link'};
  if(id==='next/image')return{default:'Image'};
  if(id==='@/lib/mongodb')return{default:async()=>{}};
  if(id==='@/models/Equipment'||id==='@/models/DirectSaleAsset')return{default:model};
  if(id==='@/lib/directSalesPublicPortfolios')return{eligiblePublicPortfolios:async()=>[],portfolioPath:s=>'/direct-sales/portfolios/'+s};
  if(/Navbar|Footer|EquipmentCard|AssetCard/.test(id))return{default:id.includes('AssetCard')?'AssetCard':'SharedLayout'};
  if(id.startsWith('.')||id.startsWith('@/')){const target=id.startsWith('@/')?path.join(root,id.slice(2)):path.resolve(root,path.dirname(file),id);for(const ext of ['.tsx','.ts'])if(fs.existsSync(target+ext))return load(path.relative(root,target+ext),records,capture);}
  throw Error('Unexpected dependency '+id);
 };
 vm.runInNewContext(ts.transpileModule(read(file),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,{module:m,exports:m.exports,require:requireMock,URLSearchParams,Date});
 return m.exports;
}
for(const [slug,category,subcategory] of configs){
 const file='app/equipment/'+slug+'-for-sale-south-africa/page.tsx';
 test(slug+': visible cross-channel link survives empty Private Treaty inventory',async()=>{
  const tree=await load(file).default(),all=nodes(tree);
  const aside=all.find(n=>n.type==='aside'&&n.props['aria-label']==='Related Direct Sales listings');assert.ok(aside);
  const link=nodes(aside).find(n=>n.type==='Link');assert.ok(link.props.className.includes('bg-[#D4AF37]'));
  const url=new URL(link.props.href,'https://newtacommercialsales.com');
  assert.equal(url.pathname,'/direct-sales');assert.equal(url.searchParams.get('category'),category);assert.equal(url.searchParams.get('subcategory'),subcategory);assert.equal(url.hash,'#direct-assets');
  assert.ok(text(aside).includes('Private Treaty'));assert.ok(text(aside).includes('Availability varies'));
  const categories=load('app/data/categories.ts').equipmentCategories,cat=categories.find(c=>c.slug===category);assert.ok(cat);if(subcategory)assert.ok(cat.subcategories.some(c=>c.slug===subcategory));
  const queries=[];
  const catalogue=await load('app/direct-sales/page.tsx',[],queries).default({
   searchParams:Promise.resolve(Object.fromEntries(url.searchParams))
  });
  assert.equal(queries[0].category,category);
  assert.equal(queries[0].subcategory,subcategory ?? undefined);
  assert.equal(queries[0].status,'Published');
  assert.ok(nodes(catalogue).some(n=>n.props?.id===url.hash.slice(1)));
 });
 test(slug+': metadata, canonical, structured data and listing query remain unchanged',()=>{
  const before=baseline(file),after=read(file);
  // All edits must remain inside the returned JSX; the data/metadata definitions are protected.
  const prefix=s=>s.slice(0,s.search(/return\s*(?:\(|<>)/));
  assert.equal(prefix(after),prefix(before));
 });
}
test('empty machinery messages explicitly identify Private Treaty availability',async()=>{
 for(const slug of ['construction-equipment','plant-machinery','engineering-workshop-machinery']){
 const all=nodes(await load('app/equipment/'+slug+'-for-sale-south-africa/page.tsx').default());
 const empty=all.filter(n=>['p','h2'].includes(n.type)&&/^No .*currently available/.test(text(n)));
 assert.ok(empty.length);for(const node of empty)assert.ok(text(node).includes('Private Treaty'),text(node));
 }
});
test('trailer links resolve to existing type pages without replacing tipper guidance',async()=>{
 const tree=await load('app/equipment/trailers-for-sale-south-africa/page.tsx').default(),all=nodes(tree);
 for(const type of ['tautliner','lowbed','flatdeck','side-tipper','backend-tipper']){
  const route='/equipment/'+type+'-trailers-for-sale-south-africa';assert.ok(all.some(n=>n.props?.href===route));assert.ok(fs.existsSync(path.join(root,'app',route,'page.tsx')));
 }
 assert.ok(text(tree).includes('Compare trailer configuration'));
});
test('truck-tractor suitability prompt and trailer route are present',async()=>{
 const tree=await load('app/equipment/truck-tractors-for-sale-south-africa/page.tsx').default();
 assert.ok(text(tree).includes('Check axle configuration'));assert.ok(nodes(tree).some(n=>n.props?.href==='/equipment/trailers-for-sale-south-africa'));
});
test('water terminology appears naturally once without new synonym pages',async()=>{
 const tree=await load('app/equipment/water-tank-trucks-for-sale-south-africa/page.tsx').default(),s=text(tree).toLowerCase();
 for(const phrase of ['water tanker trucks','water bowser trucks','watertank trucks'])assert.equal(s.split(phrase).length-1,1);
 assert.ok(s.includes('water tank trucks'));
});
test('Asset Liquidations describes disposal without adding a fourth service link',()=>{
 const all=nodes(load('app/components/Services.tsx').default());
 assert.deepEqual(all.filter(n=>n.type==='Link').map(n=>n.props.href),
  ['/equipment','/direct-sales','/online-auctions-south-africa']);
 const card=all.find(n=>n.type==='div'&&nodes(n.props.children).some(c=>c.type==='h3'&&text(c)==='Asset Liquidations')&&nodes(n).filter(c=>c.type==='h3').length===1);
 assert.ok(card);
 assert.ok(!nodes(card).some(n=>['Link','a','button'].includes(n.type)));
 for(const phrase of ['Commercial and industrial asset disposal','surplus equipment','redundant machinery','fleet assets','Private Treaty','Direct Sales','Online Auctions'])assert.ok(text(card).includes(phrase),phrase);
 const defaults=load('lib/enquiryClassification.ts').enquiryDefaults(false,'seller','not_sure');assert.equal(defaults.intent,'seller');assert.equal(defaults.preferredSalesChannel,'not_sure');
});
test('existing Direct Sales filter actually excludes ineligible synthetic assets',async()=>{
 const future=new Date(Date.now()+86400000),past=new Date(Date.now()-86400000),records=[
 {_id:'open',slug:'synthetic-open',title:'Synthetic open',category:'plant-machinery',subcategory:'construction-equipment',status:'Published',closesAt:null},
 ...['Draft','Closed','Sold'].map(status=>({_id:status,status,category:'plant-machinery',subcategory:'construction-equipment'})),
 {_id:'expired',status:'Published',closesAt:past,category:'plant-machinery',subcategory:'construction-equipment'},
 {_id:'future',status:'Published',closesAt:future,category:'plant-machinery',subcategory:'construction-equipment'},
 {_id:'wrong',status:'Published',category:'commercial-vehicles',subcategory:'trailers'}];
 const captured=[],tree=await load('app/direct-sales/page.tsx',records,captured).default({searchParams:Promise.resolve({category:'plant-machinery',subcategory:'construction-equipment'})});
 const filter=captured[0];assert.equal(filter.status,'Published');assert.equal(filter.category,'plant-machinery');assert.equal(filter.subcategory,'construction-equipment');assert.ok(filter.$or[1].closesAt.$gt instanceof Date);
 const cards=nodes(tree).filter(n=>n.type==='AssetCard');assert.deepEqual(cards.map(c=>c.props.asset._id),['open','future']);
 assert.ok(nodes(tree).some(n=>n.props?.id==='direct-assets'));
});
test('mixer, Direct Sales, enquiry and offer business logic stay byte-equivalent to approved baseline',()=>{
 for(const file of ['app/equipment/cement-mixer-trucks-for-sale-south-africa/page.tsx','app/direct-sales/page.tsx','lib/directSales.ts','app/api/direct-sales/offers/route.ts','app/components/EnquiryForm.tsx','lib/enquiryClassification.ts']){
  assert.equal(read(file),baseline(file),file);
 }
});

