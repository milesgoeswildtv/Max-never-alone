export async function getVoice(req,env){
 try{
  if(!env.DB||!env.BUCKET)throw Error();
  const id=new URL(req.url).searchParams.get("id");
  if(!id||!/^\d+$/.test(id))return new Response("Not found",{status:404});
  const row=await env.DB.prepare("SELECT voice_key AS voiceKey,voice_type AS voiceType FROM signatures WHERE id=?").bind(id).first();
  if(!row?.voiceKey||!row.voiceType)return new Response("Not found",{status:404});
  const header=req.headers.get("range");
  const obj=await env.BUCKET.get(row.voiceKey,header?{range:req.headers}:undefined);
  if(!obj)return new Response("Not found",{status:404});
  const h=new Headers({"Content-Type":row.voiceType,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Accept-Ranges":"bytes"});
  const range=obj.range;
  if(header&&range&&"offset" in range&&"length" in range&&typeof range.offset==="number"&&typeof range.length==="number"){
   h.set("Content-Range",`bytes ${range.offset}-${range.offset+range.length-1}/${obj.size}`);h.set("Content-Length",String(range.length));return new Response(obj.body,{status:206,headers:h});
  }
  h.set("Content-Length",String(obj.size));return new Response(obj.body,{headers:h});
 }catch{return new Response("Audio unavailable",{status:503});}
}
