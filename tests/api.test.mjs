import test from 'node:test';
import assert from 'node:assert/strict';
import {scryptSync} from 'node:crypto';
import {createHandler} from '../netlify/lib/handler.mjs';
import defaults from '../public/assets/default-content.json' with {type:'json'};

class MemoryStore{
 constructor(){this.items=new Map();this.serial=0}
 async get(key,opts={}){const item=this.items.get(key);if(!item)return null;return opts.type==='json'?JSON.parse(item.value):item.value}
 async getWithMetadata(key,opts={}){const item=this.items.get(key);return item?{data:opts.type==='json'?JSON.parse(item.value):item.value,etag:item.etag,metadata:{}}:null}
 async setJSON(key,value,opts={}){const item=this.items.get(key);if((opts.onlyIfNew&&item)||(opts.onlyIfMatch&&opts.onlyIfMatch!==item?.etag))return{modified:false};const etag=String(++this.serial);this.items.set(key,{value:JSON.stringify(value),etag});return{modified:true,etag}}
 async set(key,value){const bytes=Uint8Array.from(value);this.items.set(key,{value:bytes.buffer,etag:String(++this.serial)});return{modified:true}}
 async delete(key){this.items.delete(key)}
 async *list({prefix}){yield{blobs:[...this.items.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))}}
}
const salt='0123456789abcdef0123456789abcdef';
const env={ADMIN_USERNAME:'admin',ADMIN_PASSWORD_HASH:`scrypt:${salt}:${scryptSync('lorong37',salt,64).toString('hex')}`};
const store=new MemoryStore(),handler=createHandler({openStore:()=>store,defaults,env});
const call=(path,method='GET',body,more={})=>handler(new Request('https://test.example'+path,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...more},...(body?{body:JSON.stringify(body)}:{})}));
test('admin, content, suggestions and reviews use a protected persistent store',async()=>{
 let r=await call('/api/content');assert.equal(r.status,200);assert.equal((await r.json()).version,0);
 r=await call('/api/suggestions');assert.equal(r.status,401);
 r=await call('/api/admin/login','POST',{username:'admin',password:'wrongpass'});assert.equal(r.status,401);
 r=await call('/api/admin/login','POST',{username:'admin',password:'lorong37'});assert.equal(r.status,200);const session=r.headers.get('set-cookie').split(';')[0];assert.match(r.headers.get('set-cookie'),/HttpOnly/);
 r=await call('/api/content','PUT',{version:0,data:defaults},{cookie:session});assert.equal(r.status,200);
 r=await call('/api/content','PUT',{version:0,data:defaults},{cookie:session});assert.equal(r.status,409);
 r=await call('/api/suggestions','POST',{voterId:'e08a5c0d-9e2f-4b7a-bbdd-1a45bc2c0cd0',message:'Kegiatan membaca bersama'});assert.equal(r.status,200);
 r=await call('/api/suggestions','GET',undefined,{cookie:session});assert.equal((await r.json()).suggestions[0].message,'Kegiatan membaca bersama');
 r=await call('/api/testimonials','POST',{voterId:'e08a5c0d-9e2f-4b7a-bbdd-1a45bc2c0cd0',name:'Warga',rating:5,message:'Lingkungannya sangat bersih'});assert.equal(r.status,200);
 r=await call('/api/testimonials');const review=(await r.json()).reviews[0];assert.equal(review.name,'Warga');
 r=await call('/api/testimonials','PATCH',{id:review.id,visible:false},{cookie:session});assert.equal(r.status,200);
 r=await call('/api/testimonials');assert.equal((await r.json()).reviews.length,0);
 const img=new Uint8Array([0xff,0xd8,0xff,0x00,0x01]);
 r=await handler(new Request('https://test.example/api/uploads',{method:'POST',headers:{cookie:session,'Content-Type':'application/octet-stream','X-File-Name':'foto.jpg'},body:img}));assert.equal(r.status,201);const uploaded=await r.json();
 r=await call(uploaded.src,'GET',undefined,{Range:'bytes=0-2'});assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),'bytes 0-2/5');assert.equal((await r.arrayBuffer()).byteLength,3);
 const active=structuredClone(defaults);active.upcoming={id:'agenda-1',title:'Kerja bakti',description:'',date:'2026-12-01',location:'',poster:'',active:true};
 r=await call('/api/content','PUT',{version:1,data:active},{cookie:session});assert.equal(r.status,200);
 r=await call('/api/poll','POST',{eventId:'agenda-1',voterId:'e08a5c0d-9e2f-4b7a-bbdd-1a45bc2c0cd0',choice:'Siap datang'});assert.equal(r.status,200);
 r=await call('/api/poll','GET',undefined,{cookie:session});assert.deepEqual((await r.json()).counts,[{choice:'Siap datang',total:1}]);
 r=await call('/api/admin/logout','POST',undefined,{cookie:session});assert.equal(r.status,200);
 r=await call('/api/admin/session','GET',undefined,{cookie:session});assert.equal(r.status,401);
});
