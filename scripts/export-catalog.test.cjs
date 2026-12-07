const {test} = require('node:test');
const assert = require('node:assert/strict');
const {collectCatalog} = require('./export-catalog.cjs');
const name = id => `projects/demo-mzbotanicals/databases/(default)/documents/product/${id}`;
const response = value => ({ok:true,json:async()=>value});
test('catalog backup follows pages, preserves unknown typed fields and includes both collections',async()=>{
 const calls=[];
 const document={name:name('a'),fields:{custom:{mapValue:{fields:{nested:{integerValue:'42'}}}}},updateTime:'2026-12-07T00:00:00Z'};
 const pages=[{documents:[document],nextPageToken:'next'},{documents:[{name:name('b'),fields:{}}]},{}];
 const result=await collectCatalog('demo-mzbotanicals','short-lived-token',async(url,options)=>{calls.push([url.href,options.headers.Authorization]);return response(pages.shift())});
 assert.deepEqual(result.collections.product[0],document);
 assert.equal(result.collections.product.length,2); assert.deepEqual(result.collections.products,[]);
 assert.match(calls[1][0],/pageToken=next/); assert.equal(calls[0][1],'Bearer short-lived-token');
 assert.equal(JSON.stringify(result).includes('short-lived-token'),false);
});
test('backup refuses denied reads, duplicate documents and repeated pagination',async()=>{
 await assert.rejects(collectCatalog('demo-mzbotanicals','token',async()=>({ok:false,status:403})),/403/);
 await assert.rejects(collectCatalog('demo-mzbotanicals','token',async()=>response({documents:[{name:name('a')},{name:name('a')}]})),/duplicate/);
 await assert.rejects(collectCatalog('demo-mzbotanicals','token',async()=>response({nextPageToken:'same'})),/pagination/);
});
test('backup validates project and token before making any network call',async()=>{
 const request=()=>{throw new Error('Unexpected network call')};
 await assert.rejects(collectCatalog('../other','token',request),/project/i);
 await assert.rejects(collectCatalog('demo-mzbotanicals','',request),/token/i);
});
