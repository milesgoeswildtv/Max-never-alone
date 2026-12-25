import { getSignatures, postSignature } from "./signatures.js";
import { getVoice } from "./voice.js";
import { getGift, postGift } from "./gift.js";

const noStore = {"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
const bad = (message, status = 503) => Response.json({error:message},{status,headers:noStore});
const maxBody = 4*1024*1024+10000;
async function connectedBackend(request, url, env) {
  // Both the old and new card use the same live database and audio store during the
  // hosting transition. Forward only these two bounded application API endpoints.
  const target = new URL(url.pathname+url.search, env.BACKEND_ORIGIN);
  const h = new Headers();
  for(const name of ["content-type","accept","range"]) {
    if(request.headers.has(name)) h.set(name, request.headers.get(name));
  }
  if(Number(request.headers.get("content-length")||0)>maxBody)return bad("Voice notes must be under 4 MB.",413);
  try {
    const upstream=await fetch(target,{
      method:request.method,headers:h,
      body:request.method==="POST"?request.body:undefined,
      redirect:"error",
    });
    const out = new Headers(noStore);
    for(const name of ["content-type","content-range","accept-ranges","content-length"]) {
      if(upstream.headers.has(name))out.set(name,upstream.headers.get(name));
    }
    return new Response(upstream.body,{status:upstream.status,headers:out});
  } catch { return bad("The shared card is reconnecting. Please try again."); }
}
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  const sig=url.pathname==="/api/signatures";
  const voice=url.pathname==="/api/voice";
  const gift=url.pathname==="/api/gift";
  if(sig||voice||gift){
   if(((sig||gift)&&!["GET","POST"].includes(request.method))||(voice&&request.method!=="GET"))return bad("Method not allowed.",405);
   if(env.BACKEND_ORIGIN)return connectedBackend(request,url,env);
   if(gift)return env.DB?(request.method==="POST"?postGift(request,env):getGift(env)):bad("The gift storage is not configured yet.");
   if(!env.DB||!env.BUCKET)return bad("The card storage is not configured yet.");
   if(sig)return request.method==="POST"?postSignature(request,env):getSignatures(env);
   return getVoice(request,env);
  }
  if(url.pathname.startsWith("/api/"))return bad("Not found.",404);
  return env.ASSETS.fetch(request);
 }
};
