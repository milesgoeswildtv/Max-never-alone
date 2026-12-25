const h={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
const reply=(data,status=200)=>Response.json(data,{status,headers:h});
const alphabet="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function validSolanaAddress(value){
 if(value.length<32||value.length>44||!(/^[1-9A-HJ-NP-Za-km-z]+$/).test(value)||/^1+$/.test(value))return false;
 let num=BigInt(0);for(const c of value){num=num*BigInt(58)+BigInt(alphabet.indexOf(c));}
 let count=0;while(num>BigInt(0)){num>>=BigInt(8);count++;}
 for(const c of value){if(c!=="1")break;count++;}
 return count===32;
}
async function digest(v){
 const result=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));
 return Array.from(new Uint8Array(result)).map(b=>b.toString(16).padStart(2,"0")).join("");
}
function equal(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
export async function getGift(env){
 try{
  if(!env.DB)throw Error();
  const row=await env.DB.prepare("SELECT wallet_address AS address FROM gift_settings WHERE id=1").first();
  return reply({address:row?.address??null,setupOpen:!row?.address});
 }catch{return reply({error:"The gift is temporarily unavailable. Try again soon."},503);}
}
export async function postGift(req,env){
 try{
  if(!env.DB||!env.GIFT_SETUP_HASH)return reply({error:"Gift setup is unavailable."},503);
  if(Number(req.headers.get("content-length")||0)>2048)return reply({error:"Invalid request."},413);
  const raw=await req.text();if(raw.length>2048)return reply({error:"Invalid request."},413);
  const data=JSON.parse(raw);
  const token=typeof data.token==="string"?data.token:"";
  const address=typeof data.address==="string"?data.address.trim():"";
  if(!/^[A-Za-z0-9_-]{43}$/.test(token)||!equal(await digest(token),env.GIFT_SETUP_HASH))return reply({error:"This private setup link is not valid."},403);
  if(data.confirm!==true||!validSolanaAddress(address))return reply({error:"Enter a valid Solana public receiving address and confirm that it may be shared."},400);
  const result=await env.DB.prepare("INSERT OR IGNORE INTO gift_settings (id,wallet_address,created_at) VALUES(1,?,?)").bind(address,Date.now()).run();
  if(!result.meta.changes)return reply({error:"The receiving address has already been set. Contact Travis if it needs to change."},409);
  return reply({ok:true,address},201);
 }catch{return reply({error:"The address was not saved. Please try again."},503);}
}
