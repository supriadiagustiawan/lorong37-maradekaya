import {getStore} from '@netlify/blobs';
import {createHandler} from '../lib/handler.mjs';
import defaults from '../../public/assets/default-content.json' with {type:'json'};

export default createHandler({openStore:()=>getStore({name:'lorong37',consistency:'strong'}),defaults});
export const config={path:'/api/*'};
