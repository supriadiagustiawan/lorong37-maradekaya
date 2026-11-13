import {randomBytes,randomUUID,createHash,scryptSync,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {contentSchema} from './content-schema.mjs';

const uuid=z.string().uuid(), small=z.string().trim();
const hash=s=>createHash('sha256').update(s).digest('hex');
const json=(v,status=200,headers={})=>Response.json(v,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
class Bad extends Error{constructor(status,message){super(message);this.status=status}}
const cookie=(v,age)=>`lorong37_admin=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
const readJSON=async(req,max=160000)=>{const size=Number(req.headers.get('content-length')||0);if(size>max)throw new Bad(413,'Data terlalu besar');const body=await req.text();if(Buffer.byteLength(body)>max)throw new Bad(413,'Data terlalu besar');try{return JSON.parse(body)}catch{throw new Bad(400,'Data tidak dapat dibaca')}};
const checkOrigin=req=>{const origin=req.headers.get('origin');if((origin&&origin!==new URL(req.url).origin)||req.headers.get('sec-fetch-site')==='cross-site')throw new Bad(403,'Permintaan tidak diizinkan')};
const fmt=(req)=>{if(!req.headers.get('content-type')?.includes('application/json'))throw new Bad(415,'Format data tidak sesuai')};
const typeOf=b=>b[0]===0xff&&b[1]===0xd8&&b[2]===0xff?'image/jpeg':b[0]===0x89&&Buffer.from(b.subarray(1,4)).toString()==='PNG'?'image/png':Buffer.from(b.subarray(0,4)).toString()==='RIFF'&&Buffer.from(b.subarray(8,12)).toString()==='WEBP'?'image/webp':Buffer.from(b.subarray(4,8)).toString()==='ftyp'?'video/mp4':null;
const getJSON=(store,key)=>store.get(key,{type:'json',consistency:'strong'});
const isValidHash=h=>/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/.test(h||'');
const verify=(password,encoded)=>{if(!isValidHash(encoded))return false;const [,salt,digest]=encoded.split(':');return timingSafeEqual(scryptSync(password,salt,64),Buffer.from(digest,'hex'))};
const sessionToken=req=>{const cookieHeader=req.headers.get('cookie')||'';return cookieHeader.split(';').map(s=>s.trim()).find(s=>s.startsWith('lorong37_admin='))?.slice('lorong37_admin='.length)||''};
async function validSession(store,req){const token=sessionToken(req);if(!/^[a-f0-9]{64}$/.test(token))return false;const sess=await getJSON(store,`session/${hash(token)}`);return Boolean(sess&&sess.expires>Date.now())}
async function requireAdmin(store,req){if(!await validSession(store,req))throw new Bad(401,'Silakan masuk sebagai pengelola')}
async function listAll(store,prefix){const keys=[];for await(const page of store.list({prefix,paginate:true}))keys.push(...page.blobs.map(b=>b.key));return keys}
async function records(store,prefix){const keys=await listAll(store,prefix);return (await Promise.all(keys.map(k=>getJSON(store,k)))).filter(Boolean)}
async function readContent(store,defaults){const entry=await getJSON(store,'content/main');return entry||{version:0,data:defaults,updatedAt:null}}
function getClient(req){return hash(req.headers.get('x-nf-client-connection-ip')||req.headers.get('x-forwarded-for')?.split(',')[0]||'unknown')}

export function createHandler({openStore,defaults,env=process.env}){return async(req)=>{try{
 const store=openStore(),url=new URL(req.url),path=url.pathname,method=req.method;
 if(!['GET','HEAD'].includes(method))checkOrigin(req);
 if(path==='/api/admin/session'&&method==='GET')return await validSession(store,req)?json({ok:true}):json({error:'Belum masuk'},401);
 if(path==='/api/admin/login'&&method==='POST'){
  fmt(req);if(!isValidHash(env.ADMIN_PASSWORD_HASH)||!env.ADMIN_USERNAME)throw new Bad(503,'Akses admin belum dikonfigurasi');
  const input=z.object({username:small.min(1).max(100),password:z.string().min(1).max(200)}).parse(await readJSON(req,4096));
  const key=`attempt/${getClient(req)}`,now=Date.now(),prior=await getJSON(store,key),current=prior&&prior.until>now?prior:{count:0,until:now+900000};
  if(current.count>=8)throw new Bad(429,'Terlalu banyak percobaan. Coba lagi dalam 15 menit.');
  if(input.username!==env.ADMIN_USERNAME||!verify(input.password,env.ADMIN_PASSWORD_HASH)){await store.setJSON(key,{...current,count:current.count+1});throw new Bad(401,'Username atau password tidak sesuai')}
  await store.delete(key);const token=randomBytes(32).toString('hex');await store.setJSON(`session/${hash(token)}`,{expires:now+43200000});return json({ok:true},200,{'Set-Cookie':cookie(token,43200)});
 }
 if(path==='/api/admin/logout'&&method==='POST'){const token=sessionToken(req);if(/^[a-f0-9]{64}$/.test(token))await store.delete(`session/${hash(token)}`);return json({ok:true},200,{'Set-Cookie':cookie('',0)})}
 if(path==='/api/content'&&method==='GET')return json(await readContent(store,defaults));
 if(path==='/api/content'&&method==='PUT'){
  await requireAdmin(store,req);fmt(req);const input=await readJSON(req,2000000),version=z.number().int().min(0).parse(input.version),data=contentSchema.parse(input.data);
  const old=await store.getWithMetadata('content/main',{type:'json',consistency:'strong'}),existing=old?.data||{version:0};if(existing.version!==version)throw new Bad(409,'Konten sudah berubah. Muat ulang sebelum menyimpan.');
  const next={data,version:version+1,updatedAt:new Date().toISOString()},result=await store.setJSON('content/main',next,old?{onlyIfMatch:old.etag}:{onlyIfNew:true});if(!result.modified)throw new Bad(409,'Konten sudah berubah. Muat ulang sebelum menyimpan.');return json({ok:true,version:next.version,updatedAt:next.updatedAt});
 }
 if(path==='/api/suggestions'&&method==='POST'){
  fmt(req);const d=z.object({voterId:uuid,message:small.min(5).max(400)}).parse(await readJSON(req,4096)),c=await readContent(store,defaults);if(c.data.upcoming.active)throw new Bad(409,'Agenda sudah diumumkan. Silakan isi survei kehadiran.');await store.setJSON(`suggestion/${d.voterId}`,{message:d.message,updated_at:new Date().toISOString()});return json({ok:true});
 }
 if(path==='/api/suggestions'&&method==='GET'){await requireAdmin(store,req);const items=await records(store,'suggestion/');return json({suggestions:items.sort((a,b)=>b.updated_at.localeCompare(a.updated_at)).slice(0,200)})}
 if(path==='/api/poll'&&method==='POST'){
  fmt(req);const d=z.object({eventId:z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),voterId:uuid,choice:z.enum(['Siap datang','Masih melihat jadwal','Belum bisa'])}).parse(await readJSON(req,4096)),c=await readContent(store,defaults);if(!c.data.upcoming.active||c.data.upcoming.id!==d.eventId)throw new Bad(409,'Survei untuk agenda ini belum aktif');await store.setJSON(`poll/${d.eventId}/${d.voterId}`,{choice:d.choice});return json({ok:true});
 }
 if(path==='/api/poll'&&method==='GET'){await requireAdmin(store,req);const c=await readContent(store,defaults),votes=c.data.upcoming.id?await records(store,`poll/${c.data.upcoming.id}/`):[],counts={};for(const v of votes)counts[v.choice]=(counts[v.choice]||0)+1;return json({counts:Object.entries(counts).map(([choice,total])=>({choice,total}))})}
 if(path==='/api/testimonials'&&method==='GET'){
  const admin=url.searchParams.get('admin')==='1';if(admin)await requireAdmin(store,req);let reviews=await records(store,'review/');reviews=reviews.filter(v=>admin||v.visible).sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,100).map(({voterId,photo,...v})=>({...v,photoUrl:photo?`/api/testimonial-photo/${v.id}`:null}));return json({reviews});
 }
 if(path==='/api/testimonials'&&method==='POST'){
  fmt(req);const d=z.object({name:small.max(60),rating:z.number().int().min(1).max(5),message:small.min(10).max(1000),voterId:uuid,photo:z.string().max(140000).optional()}).parse(await readJSON(req,160000)),throttle=`review-throttle/${d.voterId}`,last=await getJSON(store,throttle);if(last&&Date.now()-last<60000)throw new Bad(429,'Tunggu sebentar sebelum mengirim ulasan lagi');
  const id=randomUUID();if(d.photo){if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.photo))throw new Bad(400,'Foto tidak valid');const bytes=Buffer.from(d.photo.split(',')[1],'base64');if(bytes.length>100000||typeOf(bytes)!=='image/jpeg')throw new Bad(400,'Foto tidak valid');await store.set(`review-photo/${id}`,bytes)}
  await store.setJSON(`review/${id}`,{id,name:d.name||'Pengunjung',rating:d.rating,message:d.message,voterId:d.voterId,photo:Boolean(d.photo),created_at:new Date().toISOString(),visible:1});await store.setJSON(throttle,Date.now());return json({ok:true});
 }
 if(path==='/api/testimonials'&&method==='PATCH'){await requireAdmin(store,req);fmt(req);const d=z.object({id:uuid,visible:z.boolean()}).parse(await readJSON(req,4096)),key=`review/${d.id}`,old=await store.getWithMetadata(key,{type:'json',consistency:'strong'});if(!old)throw new Bad(404,'Ulasan tidak ditemukan');const result=await store.setJSON(key,{...old.data,visible:d.visible?1:0},{onlyIfMatch:old.etag});if(!result.modified)throw new Bad(409,'Ulasan berubah, coba lagi');return json({ok:true})}
 const photo=path.match(/^\/api\/testimonial-photo\/([0-9a-f-]{36})$/i);if(photo&&method==='GET'){const review=await getJSON(store,`review/${photo[1]}`);if(!review?.visible||!review.photo)throw new Bad(404,'Foto tidak ditemukan');const data=await store.get(`review-photo/${photo[1]}`,{type:'arrayBuffer',consistency:'strong'});if(!data)throw new Bad(404,'Foto tidak ditemukan');return new Response(data,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})}
 if(path==='/api/uploads'&&method==='POST'){
  await requireAdmin(store,req);const length=Number(req.headers.get('content-length')||0);if(length>4000000)throw new Bad(413,'Ukuran unggahan maksimal 4 MB');const bytes=new Uint8Array(await req.arrayBuffer());if(!bytes.length||bytes.length>4000000)throw new Bad(413,'Ukuran unggahan maksimal 4 MB');const mime=typeOf(bytes);if(!mime)throw new Bad(400,'Gunakan JPG, PNG, WebP, atau MP4');const id=randomUUID(),name=decodeURIComponent(req.headers.get('x-file-name')||'media').slice(0,160),meta={id,name,mime,size:bytes.length,created_at:new Date().toISOString()};await store.set(`media/${id}`,bytes);await store.setJSON(`media-info/${id}`,meta);return json({...meta,src:`/api/media/${id}`},201);
 }
 if(path==='/api/uploads'&&method==='GET'){await requireAdmin(store,req);const items=await records(store,'media-info/');return json({items:items.sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,200)})}
 const media=path.match(/^\/api\/media\/([0-9a-f-]{36})$/i);if(media&&method==='GET'){
  const meta=await getJSON(store,`media-info/${media[1]}`);if(!meta)throw new Bad(404,'Media tidak ditemukan');const data=await store.get(`media/${media[1]}`,{type:'arrayBuffer',consistency:'strong'});if(!data)throw new Bad(404,'Media tidak ditemukan');let start=0,end=meta.size-1;const range=req.headers.get('range');if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m||(!m[1]&&!m[2]))return new Response(null,{status:416,headers:{'Content-Range':`bytes */${meta.size}`}});start=m[1]?Number(m[1]):Math.max(0,meta.size-Number(m[2]));end=m[1]&&m[2]?Math.min(Number(m[2]),meta.size-1):meta.size-1;if(start>end||start>=meta.size)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${meta.size}`}})}const headers={'Content-Type':meta.mime,'Cache-Control':'public, max-age=3600','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','Content-Length':String(end-start+1)};if(range)headers['Content-Range']=`bytes ${start}-${end}/${meta.size}`;return new Response(data.slice(start,end+1),{status:range?206:200,headers});
 }
 throw new Bad(404,'Halaman tidak ditemukan');
 }catch(e){if(e instanceof Bad)return json({error:e.message},e.status);if(e instanceof z.ZodError)return json({error:e.issues[0]?.message||'Periksa kembali data yang diisi'},400);console.error('Operasi gagal:',e instanceof Error?e.message:'unknown');return json({error:'Permintaan belum dapat diproses'},500)}}}
