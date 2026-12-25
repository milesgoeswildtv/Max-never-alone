const palette = ["rose","lavender","gold","mint","sky","peach"];
const headers = {"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
const maxBytes = 4*1024*1024;
function detectAudio(b){
 const ascii=(s,e)=>String.fromCharCode(...b.slice(s,e));
 if(b.length<12)return null;
 if(b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3)return "audio/webm";
 if(ascii(4,8)==="ftyp")return "audio/mp4";
 if(ascii(0,4)==="OggS")return "audio/ogg";
 if(ascii(0,4)==="RIFF"&&ascii(8,12)==="WAVE")return "audio/wav";
 if(ascii(0,3)==="ID3"||(b[0]===0xff&&(b[1]&0xe0)===0xe0))return "audio/mpeg";
 return null;
}
export async function getSignatures(env) {
 try{
  if(!env.DB)throw Error();
  const result=await env.DB.prepare("SELECT id,name,message,color,created_at AS createdAt,COALESCE(updated_at,created_at) AS updatedAt,CASE WHEN voice_key IS NULL THEN 0 ELSE 1 END AS hasVoice FROM signatures ORDER BY id DESC LIMIT 1000").all();
  return Response.json({signatures:result.results},{headers});
 }catch{return Response.json({error:"Could not load messages. Please try again."},{status:503,headers});}
}
export async function postSignature(req,env){
 let newVoice=null;
 try{
  if(!env.DB)throw Error();
  if(Number(req.headers.get("content-length")||0)>maxBytes+10000)return Response.json({error:"Voice notes must be under 4 MB."},{status:413,headers});
  const isForm=(req.headers.get("content-type")||"").includes("multipart/form-data");
  const form=isForm?await req.formData():null;
  const body=form?Object.fromEntries(form.entries()):await req.json();
  const name=typeof body.name==="string"?body.name.trim():"",message=typeof body.message==="string"?body.message.trim():"",clientKey=typeof body.clientKey==="string"?body.clientKey:"",color=typeof body.color==="string"&&palette.includes(body.color)?body.color:"rose";
  if(!name||name.length>50||message.length>700||!(/^[a-f0-9-]{36}$/).test(clientKey))return Response.json({error:"Please enter a name (up to 50 characters) and a message up to 700 characters."},{status:400,headers});
  const prior=await env.DB.prepare("SELECT voice_key AS voiceKey, voice_type AS voiceType FROM signatures WHERE client_key=?").bind(clientKey).first();
  let voiceKey=prior?.voiceKey??null,voiceType=prior?.voiceType??null;
  const file=form?.get("voice");
  if(file instanceof File&&file.size>0){
   if(!env.BUCKET)throw Error("Voice storage unavailable");
   if(file.size>maxBytes)return Response.json({error:"Voice notes must be under 4 MB."},{status:413,headers});
   const buf=await file.arrayBuffer();voiceType=detectAudio(new Uint8Array(buf));
   if(!voiceType)return Response.json({error:"Please use a supported audio recording (MP3, M4A, WAV, OGG or WebM). "},{status:400,headers});
   newVoice="voice/"+crypto.randomUUID();
   await env.BUCKET.put(newVoice,buf,{httpMetadata:{contentType:voiceType}});
   voiceKey=newVoice;
  }else if(body.voiceAction==="remove"){voiceKey=null;voiceType=null;}
  const now=Date.now();
  await env.DB.prepare("INSERT INTO signatures (client_key,name,message,color,created_at,updated_at,voice_key,voice_type) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(client_key) DO UPDATE SET name=excluded.name,message=excluded.message,color=excluded.color,updated_at=excluded.updated_at,voice_key=excluded.voice_key,voice_type=excluded.voice_type").bind(clientKey,name,message,color,now,now,voiceKey,voiceType).run();
  if(prior?.voiceKey&&prior.voiceKey!==voiceKey&&env.BUCKET){try{await env.BUCKET.delete(prior.voiceKey);}catch{}}
  return Response.json({ok:true,hasVoice:!!voiceKey},{headers,status:201});
 }catch{
  if(newVoice&&env.BUCKET){try{await env.BUCKET.delete(newVoice);}catch{}}
  return Response.json({error:"Your signature wasn't saved. Please try again."},{status:503,headers});
 }
}
