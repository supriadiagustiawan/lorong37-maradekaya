import { z } from 'zod';
const short = z.string().trim().max(200);
const body = z.string().trim().max(3000);
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const media = z.string().max(250).refine(v => !v || /^\/(assets|api\/media)\/[a-zA-Z0-9_./-]+$/.test(v), 'Gunakan media yang tersedia di website');
const web = z.string().max(2048).refine(v => !v || /^https?:\/\//i.test(v), 'Tautan harus diawali http atau https');
const date = z.string().regex(/^(|\d{4}-\d{2}-\d{2})$/);
export const contentSchema = z.object({
 hero:z.object({line1:short.min(1),line2:short.min(1),description:body,image:media}),
 stats:z.object({households:z.number().int().min(0).max(100000).nullable(),residents:z.number().int().min(0).max(100000).nullable(),award:short}),
 news:z.array(z.object({id,title:short.min(1),description:body,category:short,date,image:media,url:web})).max(200),
 albums:z.array(z.object({id,title:short.min(1),description:body,date,photos:z.array(media.refine(Boolean)).max(200)})).max(100),
 upcoming:z.object({id:z.string().max(80).regex(/^[a-zA-Z0-9_-]*$/),title:short,description:body,date,location:short,poster:media,active:z.boolean()}).refine(x=>!x.active||Boolean(x.id&&x.title&&x.date),{message:'Agenda aktif memerlukan judul dan tanggal'}),
 videos:z.array(z.object({id,title:short.min(1),src:media.refine(Boolean),poster:media})).max(100),
 about:z.object({title:short,description:body})
});
export type SiteContent = z.infer<typeof contentSchema>;
