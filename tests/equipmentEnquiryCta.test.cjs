'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),cp=require('node:child_process');
require('../scripts/build-isolated.cjs');
const root=path.resolve(__dirname,'..'),jsx=(type,props)=>({type,props});
function load(file,mocks={},named=false){const m={exports:{}};const code=ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;vm.runInThisContext('(function(require,module,exports){'+code+'\n})')(id=>{if(id==='react/jsx-runtime')return {jsx,jsxs:jsx};if(Object.hasOwn(mocks,id))return mocks[id];if(id.startsWith('@/'))return load(id.slice(2)+'.ts',mocks,true);throw Error('Unexpected dependency: '+id)},m,m.exports);return named?m.exports:m.exports.default;}
function nodes(v){return Array.isArray(v)?v.flatMap(nodes):!v||typeof v!=='object'?[]:[v,...nodes(v.props?.children)];}
const button=()=>load('app/components/EnquiryButton.tsx',{'next/link':{default:'Link'}});
for(const id of ['123456789012345678901234','abcdef123456abcdef123456'])test('all Equipment enquiry entry points use the same asset-specific target: '+id,()=>{
 const props={equipmentId:id,equipmentTitle:'Synthetic Truck'};const cta=button()(props);
 const summary=load('app/components/EquipmentSummary.tsx',{'next/link':{default:'Link'}})({...props,status:'Available',price:'ZAR 100',hours:'100',year:'2020',manufacturer:'Synthetic',location:'Synthetic'});
 const mobile=load('app/components/MobileActionBar.tsx')(props);
 const expected='/contact?id='+id;
 assert.equal(cta.type,'Link');assert.equal(cta.props.href,expected);
 assert.ok(nodes(summary).some(n=>n.type==='Link'&&n.props.href===expected));
 assert.ok(nodes(mobile).some(n=>n.type==='a'&&n.props.href===expected));
 assert.equal(cta.props['aria-label'],'Send enquiry about Synthetic Truck');
});
test('corrected CTA preserves visible wording and all original branding classes',()=>{
 const old=cp.execFileSync('git',['show','311a32ae0e083b71b6d016f65e4f1d1916d8760e:app/components/EnquiryButton.tsx'],{cwd:root,encoding:'utf8'});
 const original=old.match(/className="([^"]+)"/)[1].split(' '),cta=button()({equipmentId:'123456789012345678901234',equipmentTitle:'Synthetic'});
 for(const token of original)assert.ok(cta.props.className.split(' ').includes(token),token);
 assert.equal(cta.props.children.trim(),'✉️ Send Enquiry');assert.ok(cta.props.className.includes('block'));assert.ok(cta.props.className.includes('text-center'));
});
test('CTA is navigation only and no longer renders the incomplete modal',()=>{
 const source=fs.readFileSync(path.join(root,'app/components/EnquiryButton.tsx'),'utf8');
 assert.ok(!/EnquiryModal|useState|fetch\(|onClick|onSubmit/.test(source));
 assert.equal(nodes(button()({equipmentId:'123456789012345678901234',equipmentTitle:'Synthetic'})).filter(n=>n.type==='button'||n.type==='form').length,0);
});
for(const category of ['Commercial Vehicles','Plant & Machinery'])test('existing contact route reloads original asset ID, title and reference: '+category,async()=>{
 const record={_id:{toString:()=> '123456789012345678901234'},title:'Synthetic '+category,referenceNumber:'SYNTHETIC-ONLY-0001',status:'Available',category};let queries=0,connections=0;
 const contact=load('app/contact/page.tsx',{'../components/Navbar':{default:'Navbar'},'../components/Footer':{default:'Footer'},'../components/EnquiryForm':{default:'EnquiryForm'},'@/lib/mongodb':{default:async()=>{connections++}},'@/models/Equipment':{default:{findById:id=>{assert.equal(id,record._id.toString());queries++;return {lean:async()=>record}}}}});
 const href=button()({equipmentId:record._id.toString(),equipmentTitle:record.title}).props.href;const id=new URL(href,'https://synthetic.invalid').searchParams.get('id');
 const tree=await contact({searchParams:Promise.resolve({id})});const form=nodes(tree).find(n=>n.type==='EnquiryForm');
 assert.deepEqual(form.props.equipment,{_id:id,title:record.title,referenceNumber:record.referenceNumber,status:'Available',category});assert.equal(queries,1);assert.equal(connections,1);
});
test('existing contact form still submits the original asset identity to the existing endpoint',()=>{
 const source=fs.readFileSync(path.join(root,'app/components/EnquiryForm.tsx'),'utf8');
 assert.ok(source.includes('fetch("/api/enquiries"'));for(const field of ['equipmentId: equipment?._id','equipmentTitle: equipment?.title','referenceNumber: equipment?.referenceNumber'])assert.ok(source.includes(field));
 assert.ok(source.includes('window.location.href = "/contact/success"'));
});
