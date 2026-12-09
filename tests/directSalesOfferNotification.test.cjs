'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),cp=require('node:child_process');
require('../scripts/build-isolated.cjs');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
function load(file,mocks,globals={}){const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(file),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,{module:m,exports:m.exports,require:id=>{if(Object.hasOwn(mocks,id))return mocks[id];throw Error('Unmocked dependency '+id)},Date,Intl,AbortController,setTimeout,clearTimeout,console,...globals});return m.exports;}
const offer={_id:'123456789012345678901234',assetTitle:'Synthetic excavator',assetReference:'SYNTHETIC-1',askingPriceCents:59500000,amountCents:50000000,buyerName:'Synthetic Buyer',phone:'0000000000',email:'synthetic@example.invalid',createdAt:new Date('2026-12-09T10:15:30Z')};
function mailFixture(mode='ok',env={NEWTA_ENQUIRY_ADMIN_EMAIL:' newtabfn@gmail.com ',RESEND_API_KEY:'synthetic-only'}){
 const calls=[],logs=[];let timer,cleared=false;
 const api=load('lib/directSalesOfferNotification.ts',{resend:{Resend:class{constructor(key){assert.equal(key,'synthetic-only')}emails={send:async(payload,options)=>{calls.push({payload,options});if(mode==='throw')throw Error('PRIVATE_SECRET');if(mode==='hang')return new Promise(()=>{});return mode==='error'?{error:{message:'PRIVATE_SECRET'}}:mode==='empty'?{data:null}:{data:{id:'synthetic-email'}}}}}}},
 {process:{env},console:{warn:(...args)=>logs.push(args)},setTimeout:(fn,ms)=>{assert.equal(ms,5000);timer=fn;return 1},clearTimeout:()=>{cleared=true}});
 return{...api,calls,logs,timeout:()=>timer(),cleared:()=>cleared};
}
test('notification uses approved configuration, all saved fields, SAST, fixed Admin link and deterministic identity',async()=>{
 const f=mailFixture();await f.notifyDirectSaleOffer(offer);assert.equal(f.calls.length,1);const{payload,options}=f.calls[0];
 assert.equal(payload.to,'newtabfn@gmail.com');assert.equal(payload.from,'NEWTA <enquiries@newtacommercialsales.com>');assert.equal(payload.subject,'NEWTA - New Direct Sales Offer');
 for(const v of ['Synthetic excavator','SYNTHETIC-1','ZAR 595000.00','ZAR 500000.00','Synthetic Buyer','0000000000','synthetic@example.invalid','12:15:30','SAST (UTC+02:00)','https://newtacommercialsales.com/admin/direct-sales/offers'])assert.ok(payload.text.includes(v),v);
 assert.equal(options.idempotencyKey,'direct-sale-offer/'+offer._id);assert.ok(options.signal instanceof AbortSignal);assert.equal(f.logs.length,0);assert.ok(f.cleared());
});
test('POA asking price is preserved',async()=>{const f=mailFixture();await f.notifyDirectSaleOffer({...offer,askingPriceCents:null});assert.ok(f.calls[0].payload.text.includes('Asking price: POA'))});
for(const mode of ['throw','error','empty'])test('sanitized, nonthrowing notification failure: '+mode,async()=>{const f=mailFixture(mode);await f.notifyDirectSaleOffer(offer);assert.equal(f.logs.length,1);assert.ok(!JSON.stringify(f.logs).includes('PRIVATE_SECRET'));assert.ok(!JSON.stringify(f.logs).includes(offer.email));});
test('timeout is bounded and aborts underlying provider request',async()=>{const f=mailFixture('hang');const pending=f.notifyDirectSaleOffer(offer);f.timeout();await pending;assert.ok(f.calls[0].options.signal.aborted);assert.equal(f.logs[0][1].reason,'timeout');assert.ok(f.cleared())});
for(const env of [{},{NEWTA_ENQUIRY_ADMIN_EMAIL:'invalid',RESEND_API_KEY:'synthetic-only'},{NEWTA_ENQUIRY_ADMIN_EMAIL:'newtabfn@gmail.com'}])test('invalid/missing configuration never sends',async()=>{const f=mailFixture('ok',env);await f.notifyDirectSaleOffer(offer);assert.equal(f.calls.length,0);assert.equal(f.logs[0][1].reason,'configuration')});
function routeFixture({replay=null,result={created:offer},failure=false,notify,submit}={}){
 let committed=false;const calls={notify:0,submit:0};
 const api=load('app/api/direct-sales/offers/route.ts',{
 'node:crypto':require('node:crypto'),'node:net':require('node:net'),'next/server':{NextResponse:{json:(data,opts)=>({data,status:opts.status})}},
 '@/lib/directSales':{randToCents:()=>50000000},'@/lib/directSalesApi':{boundedText:v=>v,isDuplicateKey:()=>false,isObjectId:()=>true,readJson:async()=>({assetId:'a'.repeat(24),submissionId:'12345678-1234-4123-8123-123456789012',buyerName:'Synthetic Buyer',phone:'0000000000',email:'synthetic@example.invalid',amount:'500000',message:''}),privateJson:(data,status)=>({data,status})},
 '@/lib/directSalesPortfolioAdmin':{PortfolioApiError:class extends Error{}},
 '@/lib/directSalesOfferStore':{offerStore:async()=>({limits:{updateOne:async()=>{}}}),replayOffer:async()=>replay,requireOfferStorage:async()=>{},submitPortfolioOffer:async()=>{calls.submit++;if(failure)throw Error('failed');committed=true;return submit?submit():result}},
 '@/lib/directSalesOfferNotification':{notifyDirectSaleOffer:async value=>{assert.ok(committed);calls.notify++;if(notify)await notify(value)}},
 },{process:{env:{}}});return{...api,calls};
}
test('successful new committed offer notifies and returns receipt',async()=>{const f=routeFixture();const r=await f.POST({headers:new Headers()});assert.equal(r.status,201);assert.equal(f.calls.notify,1)});
test('failed creation never notifies',async()=>{const f=routeFixture({failure:true});assert.equal((await f.POST({headers:new Headers()})).status,503);assert.equal(f.calls.notify,0)});
test('existing receipt replay never submits or notifies',async()=>{const f=routeFixture({replay:'received'});assert.equal((await f.POST({headers:new Headers()})).status,201);assert.equal(f.calls.submit,0);assert.equal(f.calls.notify,0)});
test('concurrent transaction receipt replay does not notify',async()=>{const f=routeFixture({result:'received'});assert.equal((await f.POST({headers:new Headers()})).status,201);assert.equal(f.calls.notify,0)});
test('simultaneous duplicate submissions notify only the transaction winner',async()=>{
 let winner=false;const f=routeFixture({submit:()=>{if(winner)return 'received';winner=true;return{created:offer}}});
 const results=await Promise.all([f.POST({headers:new Headers()}),f.POST({headers:new Headers()})]);assert.ok(results.every(r=>r.status===201));assert.equal(f.calls.submit,2);assert.equal(f.calls.notify,1);
});
for(const mode of ['error','throw','hang'])test('saved API receipt remains successful after actual notification helper '+mode,async()=>{
 const mail=mailFixture(mode),route=routeFixture({notify:mail.notifyDirectSaleOffer});const pending=route.POST({headers:new Headers()});
 if(mode==='hang'){await new Promise(resolve=>setImmediate(resolve));assert.equal(mail.calls.length,1);mail.timeout()}
 const response=await pending;assert.equal(response.status,201);assert.equal(response.data.received,true);assert.equal(mail.logs.length,1);
});
test('installed Resend SDK forwards abort signal and idempotency header without external delivery',async()=>{
 const original=global.fetch;let captured;
 try{global.fetch=async(url,options)=>{captured={url,options};return new Response(JSON.stringify({id:'synthetic-only'}),{status:200,headers:{'Content-Type':'application/json'}})};
 const {Resend}=require('resend'),controller=new AbortController();await new Resend('synthetic-only').emails.send({from:'synthetic@example.invalid',to:'synthetic@example.invalid',subject:'Synthetic',text:'Synthetic'},{idempotencyKey:'synthetic/1',signal:controller.signal});
 assert.equal(captured.url,'https://api.resend.com/emails');assert.equal(captured.options.signal,controller.signal);assert.equal(captured.options.headers.get('Idempotency-Key'),'synthetic/1');
 }finally{global.fetch=original}
});
test('transaction callback retries return only final committed snapshot; no email inside transaction',async()=>{
 let stored=false,attempts=0;const store={offers:{findOne:async()=>stored?{...offer,assetId:'a'.repeat(24),message:''}:null,insertOne:async()=>{}},assets:{findOneAndUpdate:()=>({select:()=>({lean:async()=>({status:'Published',title:'Synthetic excavator',referenceNumber:'SYNTHETIC-1',askingPriceCents:59500000,portfolioId:null,_id:'a'.repeat(24)})})})}};
 class ObjectId{constructor(v){this.v=v}toString(){return this.v}}
 const api=load('lib/directSalesOfferStore.ts',{'mongoose':{mongo:{ObjectId}},'@/lib/directSales':{acceptsOffers:()=>true},'@/lib/directSalesApi':{isObjectId:()=>true},'@/lib/directSalesPortfolioAdmin':{PortfolioApiError:class extends Error{}},'@/lib/directSalesPortfolioDb':{portfolioDatabase:()=>{},lockPortfolios:async()=>{},withPortfolioTransaction:async(_,fn)=>{await fn({});attempts++;return fn({})}}});
 const input={id:offer._id,assetId:'a'.repeat(24),buyerName:offer.buyerName,phone:offer.phone,email:offer.email,message:'',amountCents:offer.amountCents};
 const result=await api.submitPortfolioOffer(store,input);assert.ok(result.created);assert.equal(attempts,1);stored=true;assert.equal(await api.submitPortfolioOffer(store,input),'received');assert.ok(!read('lib/directSalesOfferStore.ts').includes('notifyDirectSaleOffer'));
});
test('approved route and store changes leave every other baseline byte unchanged',()=>{
 const baseline=f=>cp.execFileSync('git',['show','522cbd10a8c15c7351ad895eabc3e69a995f60fc:'+f],{cwd:root,encoding:'utf8'}).replace(/\r\n/g,'\n');
 const route=read('app/api/direct-sales/offers/route.ts').replace('import { notifyDirectSaleOffer } from "@/lib/directSalesOfferNotification";\n','').replace('      // The transaction has committed. Never send from its retryable callback.\n      if (typeof result === "object") {\n        await notifyDirectSaleOffer(result.created);\n        return receipt();\n      }\n','');assert.equal(route,baseline('app/api/direct-sales/offers/route.ts'));
 const store=read('lib/directSalesOfferStore.ts').replace('    const offer: OfferRow = {','    await store.offers.insertOne({').replace('    };\n    await store.offers.insertOne(offer, { session });\n    return { created: offer };','    }, { session });\n    return "received" as const;');assert.equal(store,baseline('lib/directSalesOfferStore.ts'));
 for(const f of ['app/api/enquiries/route.ts','app/direct-sales/OfferForm.tsx','models/DirectSaleOffer.ts']){
  let current=read(f);
  if(f==='models/DirectSaleOffer.ts')current=current.replace('  archivedAt: { type: Date, default: undefined },\n  archivedBy: { type: Schema.Types.ObjectId, ref: "User", default: undefined },\n','');
  assert.equal(current,baseline(f));
 }
});
