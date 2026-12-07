const {test,before,after,beforeEach}=require('node:test');
const {readFileSync}=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,setDoc,getDoc,updateDoc,collection,getDocs,query,where}=require('firebase/firestore');
let env;
const product=(overrides={})=>({title:'Catalog sample',price:25,stockQuantity:8,isPublished:true,catalogStatus:'AVAILABLE',...overrides});
const line=(id='available',quantity=1)=>({id:'line-'+id,productId:id,quantity,amountOfSeeds:6});
const owner=()=>env.authenticatedContext('owner',{email:'zakfalkenbach92@gmail.com',email_verified:true}).firestore();
const buyer=()=>env.authenticatedContext('buyer',{email:'buyer@example.com',email_verified:true}).firestore();
before(async()=>{env=await initializeTestEnvironment({projectId:'demo-mzbotanicals',firestore:{rules:readFileSync(require('node:path').join(__dirname,'../firestore.rules'),'utf8')}})});
after(async()=>{await env?.cleanup()});
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{
 const db=c.firestore();
 for(const [id,value] of Object.entries({available:product(),paused:product({catalogStatus:'PAUSED'}),inquiry:product({catalogStatus:'INQUIRY_ONLY'}),legacy:product({catalogStatus:undefined}),draft:product({isPublished:false,catalogStatus:'DRAFT'})})) {
  if(value.catalogStatus===undefined)delete value.catalogStatus;
  await setDoc(doc(db,'product',id),value);
 }
 for(let i=0;i<10;i++) await setDoc(doc(db,'product','available'+i),product());
 await setDoc(doc(db,'products','private'),product({isPublished:false,catalogStatus:'DRAFT'}));
 await setDoc(doc(db,'customer','buyer'),{id:'buyer',isAdmin:false,cart:[]});
 await setDoc(doc(db,'orders','other'),{userId:'other'});
})});
test('verified owner may set catalog states; customer and unverified email cannot',async()=>{
 await assertSucceeds(setDoc(doc(owner(),'product','new'),product({catalogStatus:'PAUSED'})));
 await assertFails(setDoc(doc(buyer(),'product','new'),product()));
 const unverified=env.authenticatedContext('fake',{email:'zakfalkenbach92@gmail.com',email_verified:false}).firestore();
 await assertFails(setDoc(doc(unverified,'product','new'),product()));
});
test('backend rejects invalid stock, prices, statuses and published drafts',async()=>{
 for(const invalid of [{stockQuantity:-1},{stockQuantity:1.5},{price:-1},{catalogStatus:'UNKNOWN'},{catalogStatus:'DRAFT'}])
  await assertFails(setDoc(doc(owner(),'product','invalid'),product(invalid)));
});
test('public queries retain published catalogs and cannot read private drafts in either collection',async()=>{
 const db=env.unauthenticatedContext().firestore();
 await assertSucceeds(getDocs(query(collection(db,'product'),where('isPublished','==',true))));
 await assertFails(getDoc(doc(db,'product','draft')));
 await assertFails(getDoc(doc(db,'products','private')));
 await assertSucceeds(getDoc(doc(owner(),'product','draft')));
});
test('direct client calls cannot put inquiry, paused, legacy or draft products in cart',async()=>{
 for(const id of ['paused','inquiry','legacy','draft','missing'])
  await assertFails(updateDoc(doc(buyer(),'customer','buyer'),{cart:[line(id)]}));
 await assertSucceeds(updateDoc(doc(buyer(),'customer','buyer'),{cart:[line()]}));
});
test('a product paused after selection blocks quantity increases but cart can be cleared',async()=>{
 await assertSucceeds(updateDoc(doc(buyer(),'customer','buyer'),{cart:[line()]}));
 await assertSucceeds(updateDoc(doc(owner(),'product','available'),{catalogStatus:'PAUSED'}));
 await assertFails(updateDoc(doc(buyer(),'customer','buyer'),{cart:[line('available',2)]}));
 await assertSucceeds(updateDoc(doc(buyer(),'customer','buyer'),{cart:[]}));
});
test('client stock/quantity and line limits are bounded',async()=>{
 for(const cart of [[line('available',9)],[line('available',0)],[line('available',1.5)],Array.from({length:11},()=>line())])
  await assertFails(updateDoc(doc(buyer(),'customer','buyer'),{cart}));
});
test('customers cannot self-promote, change another profile or create any order',async()=>{
 await assertFails(updateDoc(doc(buyer(),'customer','buyer'),{isAdmin:true}));
 await assertFails(setDoc(doc(buyer(),'customer','other'),{id:'other',cart:[]}));
 await assertFails(setDoc(doc(buyer(),'orders','new'),{userId:'buyer'}));
 await assertFails(setDoc(doc(buyer(),'order','new'),{customerId:'buyer'}));
 await assertFails(getDoc(doc(buyer(),'orders','other')));
 await assertFails(setDoc(doc(buyer(),'customer','new'),{id:'buyer',cart:[line()]}));
});

test('nine distinct selections leave room for the account-deletion guard',async()=>{
 await assertSucceeds(updateDoc(doc(buyer(),'customer','buyer'),{cart:Array.from({length:9},(_,i)=>line('available'+i))}));
});
test('existing paused selections can be removed without requiring the other paused items to become available',async()=>{
 await env.withSecurityRulesDisabled(async c=>setDoc(doc(c.firestore(),'customer','buyer'),{id:'buyer',isAdmin:false,cart:[line('paused'),line('inquiry')]}));
 await assertSucceeds(updateDoc(doc(buyer(),'customer','buyer'),{cart:[line('paused')]}));
 await assertSucceeds(updateDoc(doc(buyer(),'customer','buyer'),{firstName:'Updated profile'}));
});

test('account deletion guards survive catalog rollout',async()=>{
 await env.withSecurityRulesDisabled(async c=>setDoc(doc(c.firestore(),'account_deletion_request','buyer'),{customerId:'buyer',status:'PROCESSING'}));
 await assertFails(getDoc(doc(buyer(),'customer','buyer')));
 await assertFails(updateDoc(doc(buyer(),'customer','buyer'),{firstName:'Blocked'}));
});
test('private operational records remain server-only and owner-scoped',async()=>{
 await assertFails(setDoc(doc(buyer(),'customer_verification','buyer'),{status:'APPROVED'}));
 await assertFails(setDoc(doc(owner(),'customer_verification_audit','test'),{status:'APPROVED'}));
 await assertFails(setDoc(doc(owner(),'store_config','public'),{approved:true}));
 await assertFails(getDoc(doc(buyer(),'store_config','private')));
});
test('bounded owner customer listings and profile state updates survive rollout',async()=>{
 await assertSucceeds(getDocs(query(collection(owner(),'customer'),require('firebase/firestore').limit(100))));
 await assertFails(getDocs(collection(buyer(),'customer')));
 await assertSucceeds(updateDoc(doc(buyer(),'customer','buyer'),{state:'CA'}));
});
test('ten new selections are rejected with the account guard budget',async()=>{
 await assertFails(updateDoc(doc(buyer(),'customer','buyer'),{cart:Array.from({length:10},(_,i)=>line('available'+i))}));
});
