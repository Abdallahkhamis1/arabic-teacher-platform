import {json} from './_lib.js';
import {sweep} from './_tg.js';
async function run({request,env}){
  if(!env.TG_RUN_KEY||request.headers.get('x-run-key')!==env.TG_RUN_KEY)return json({error:'forbidden'},403);
  return json({ok:true,...await sweep(env)});
}
export const onRequestPost=run;
