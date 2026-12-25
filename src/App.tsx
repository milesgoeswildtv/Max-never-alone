"use client";
import {useEffect,useRef,useState} from "react";
import GiftSurprise from "./GiftSurprise";
type Signature = {id:number; name:string; message:string; color:string; createdAt:number; updatedAt:number; hasVoice:number};
const palette = [{id:"rose",hex:"#f4c6cf"},{id:"lavender",hex:"#cbb7ed"},{id:"gold",hex:"#f1d49b"},{id:"mint",hex:"#b8dccb"},{id:"sky",hex:"#b8d4ec"},{id:"peach",hex:"#f3c6a9"}];
const quotes = [
  "You don't have to be strong every minute. Sometimes, simply making it through the day is enough.",
  "A terrible chapter is not the end of your story.",
  "Even when the world feels cold, there are people holding a light for you.",
  "The road ahead doesn't have to be figured out today. One small step is enough.",
  "You are loved on the easy days, the hard days, and all the days in between.",
];
export default function Home(){
 const [opened,setOpened]=useState(false),[playing,setPlaying]=useState(false),[soundAvailable,setSoundAvailable]=useState(true);
 const [signatures,setSignatures]=useState<Signature[]>([]),[status,setStatus]=useState("Loading signatures…"),[name,setName]=useState(""),[message,setMessage]=useState(""),[color,setColor]=useState("rose"),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[signed,setSigned]=useState(false),[copyText,setCopyText]=useState("Share card");
 const audio=useRef<HTMLAudioElement|null>(null),chime=useRef<HTMLAudioElement|null>(null),key=useRef(""),card=useRef<HTMLElement|null>(null),form=useRef<HTMLFormElement|null>(null);
 const soundOn=useRef(false),voiceActive=useRef<HTMLAudioElement|null>(null),seen=useRef<Map<number,number>|null>(null),refreshing=useRef(false);
 const [newIds,setNewIds]=useState<number[]>([]),[arrival,setArrival]=useState(0);
 const [voice,setVoice]=useState<Blob|null>(null),[previewUrl,setPreviewUrl]=useState(""),[hasSavedVoice,setHasSavedVoice]=useState(false),[removeVoice,setRemoveVoice]=useState(false),[recording,setRecording]=useState(false),[requesting,setRequesting]=useState(false),[elapsed,setElapsed]=useState(0),[recordNotice,setRecordNotice]=useState("");
 const recorder=useRef<MediaRecorder|null>(null),stream=useRef<MediaStream|null>(null),timer=useRef<ReturnType<typeof setInterval>|null>(null),recordingRef=useRef(false),fileInput=useRef<HTMLInputElement|null>(null);
 function ring(){if(soundOn.current&&!voiceActive.current&&!recordingRef.current&&chime.current){chime.current.volume=.38;chime.current.currentTime=0;chime.current.play().catch(()=>{});}}
 async function refresh(){
  if(refreshing.current)return;refreshing.current=true;
  try{
   const res=await fetch("/api/signatures",{cache:"no-store"});const data=await res.json() as {signatures:Signature[]};if(!res.ok)throw Error();
   const next=new Map(data.signatures.map(s=>[s.id,s.updatedAt||s.createdAt]));
   if(seen.current){
    const changed=data.signatures.filter(s=>seen.current!.get(s.id)!==(s.updatedAt||s.createdAt)).map(s=>s.id);
    if(changed.length){setNewIds(changed);setArrival(a=>a+1);ring();setTimeout(()=>setNewIds([]),5500);}
   }
   seen.current=next;setSignatures(data.signatures);setStatus("Updating live");
  }catch{setStatus("Reconnecting…");}finally{refreshing.current=false;}
 }
 useEffect(()=>{
  try{if(new URLSearchParams(location.hash.slice(1)).has("gift-setup")||sessionStorage.getItem("max-gift-setup"))setOpened(true);}catch{}
  refresh();const t=setInterval(refresh,4000);
  const onFocus=()=>refresh();window.addEventListener("focus",onFocus);
  try{
    key.current=localStorage.getItem("max-card-key")||crypto.randomUUID();localStorage.setItem("max-card-key",key.current);
    const saved=localStorage.getItem("max-card-signature");if(saved){const old=JSON.parse(saved);setName(old.name||"");setMessage(old.message||"");setColor(old.color||"rose");setHasSavedVoice(!!old.hasVoice);setSigned(true);}
  }catch{key.current=crypto.randomUUID();}
  return()=>{clearInterval(t);window.removeEventListener("focus",onFocus);if(timer.current)clearInterval(timer.current);stream.current?.getTracks().forEach(t=>t.stop());};
 },[]);
 useEffect(()=>{
  if(!voice){setPreviewUrl("");return;}const url=URL.createObjectURL(voice);setPreviewUrl(url);return()=>URL.revokeObjectURL(url);
 },[voice]);
 function startSound(){
  if(!audio.current||!soundAvailable)return;
  soundOn.current=true;audio.current.volume=recordingRef.current?0:(voiceActive.current?.paused === false ? .08 : .35);
  audio.current.play().then(()=>setPlaying(true)).catch(()=>{soundOn.current=false;setPlaying(false);});ring();
 }
 function openCard(){setOpened(true);startSound();setTimeout(()=>card.current?.scrollIntoView({behavior:"smooth",block:"start"}),100);}
 function toggleSound(){if(!audio.current)return;if(playing){soundOn.current=false;audio.current.pause();chime.current?.pause();setPlaying(false);}else startSound();}
 function duckVoice(e:React.SyntheticEvent<HTMLAudioElement>,start:boolean){
  if(start){if(voiceActive.current&&voiceActive.current!==e.currentTarget)voiceActive.current.pause();voiceActive.current=e.currentTarget;if(audio.current)audio.current.volume=.04;}
  else if(voiceActive.current===e.currentTarget){voiceActive.current=null;if(audio.current)audio.current.volume=recordingRef.current?0:.35;}
 }
 function chooseFile(file:File|undefined){if(!file)return;setRecordNotice("");if(file.size>4*1024*1024){setRecordNotice("Please choose an audio file smaller than 4 MB.");return;}setVoice(file);setRemoveVoice(false);setRecordNotice("Audio attached. Listen before sending.");}
 async function startRecording(){
  if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined"){setRecordNotice("Recording is unavailable in this browser. You can attach an audio file instead.");return;}
  setRequesting(true);setRecordNotice("");try{
   stream.current=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
   const type=["audio/mp4","audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus"].find(t=>MediaRecorder.isTypeSupported(t));
   const rec=new MediaRecorder(stream.current,type?{mimeType:type,audioBitsPerSecond:64000}:undefined);
   recorder.current=rec;const chunks:Blob[]=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
   rec.onstop=()=>{if(timer.current)clearInterval(timer.current);stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;recordingRef.current=false;setRecording(false);if(audio.current)audio.current.volume=.35;
    const blob=new Blob(chunks,{type:rec.mimeType||chunks[0]?.type||"audio/webm"});
    if(blob.size&&blob.size<=4*1024*1024){setVoice(blob);setRemoveVoice(false);setRecordNotice("Voice note ready. Listen to it before sending.");}else setRecordNotice("The recording was empty or too large. Please try again.");
   };
   rec.onerror=()=>{if(rec.state!=="inactive")rec.stop();setRecordNotice("There was a recording problem. Try an audio file instead.");};
   if(audio.current)audio.current.volume=0;voiceActive.current?.pause();recordingRef.current=true;
   rec.start(250);setElapsed(0);setRecording(true);const start=Date.now();
   timer.current=setInterval(()=>{const secs=Math.floor((Date.now()-start)/1000);setElapsed(Math.min(secs,60));if(secs>=60&&rec.state==="recording")rec.stop();},150);
  }catch{stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;recordingRef.current=false;setRecording(false);if(audio.current)audio.current.volume=.35;setRecordNotice("Microphone access wasn't available. You can still attach a recording.");}finally{setRequesting(false);}
 }
 function stopRecording(){if(recorder.current?.state==="recording")recorder.current.stop();}
 function discardVoice(){setVoice(null);setRecordNotice("");if(fileInput.current)fileInput.current.value="";}
 async function share(){
  try{if(navigator.share){await navigator.share({title:"For Max • You Are Not Alone",url:location.href});return;}await navigator.clipboard.writeText(location.href);setCopyText("Link copied!");setTimeout(()=>setCopyText("Share card"),2000);}catch{setCopyText("Copy the address");}
 }
 async function submit(e:React.FormEvent){
  e.preventDefault();setBusy(true);setNotice("");
  try{
   const payload=new FormData();payload.set("name",name);payload.set("message",message);payload.set("color",color);payload.set("clientKey",key.current);payload.set("voiceAction",removeVoice?"remove":"keep");if(voice)payload.set("voice",voice,"voice-note");
   const res=await fetch("/api/signatures",{method:"POST",body:payload});
   const data=await res.json() as {error?:string;hasVoice?:boolean};if(!res.ok)throw Error(data.error||"Could not save.");
   setSigned(true);setHasSavedVoice(!!data.hasVoice);setRemoveVoice(false);discardVoice();setNotice("Your love is on the card. Thank you! ♡");
   try{localStorage.setItem("max-card-signature",JSON.stringify({name,message,color,hasVoice:!!data.hasVoice}));}catch{}
   await refresh();
  }catch(err){setNotice(err instanceof Error?err.message:"Couldn't save. Please try again.");}finally{setBusy(false);}
 }
 return <>
  <div className="night" aria-hidden="true">{Array.from({length:72},(_,i)=><i key={i} className={i%7===0?"big-star":""} style={{left:`${((i*37.13+7)%100).toFixed(2)}%`,top:`${((i*23.71+3)%100).toFixed(2)}%`,animationDelay:`${(i%19)*-.47}s`,animationDuration:`${3.4+(i%8)*.64}s`}} />)}<div className="aurora"/><div className="shooting-star"/><div className="shooting-star second"/></div>
  {arrival>0&&<div key={arrival} className="arrival-glow" aria-hidden="true">{Array.from({length:12},(_,i)=><span key={i} style={{left:`${7+i*7.5}%`,animationDelay:`${i*.065}s`}}>{i%2?"♡":"✦"}</span>)}</div>}
  <header className="topbar"><a className="brand" href="#top"><span>✦</span> For Max</a><div className="top-actions"><button className="quiet" onClick={toggleSound} disabled={!soundAvailable} aria-label={playing?"Mute sound":"Play sound"}>{playing?"♪ Sound on":"♪ Sound off"}</button><button className="quiet" onClick={share}>{copyText}</button></div></header>
  <audio ref={audio} src="/winter-light.mp3" loop preload="none" onError={()=>{setSoundAvailable(false);setPlaying(false);}} />
  <audio ref={chime} src="/signature-chime.mp3" preload="auto"/>
  <main id="top">
   <section className="hero">
    <div className="ornament" aria-hidden="true">✧　♡　✧</div>
    <p className="eyebrow">A LITTLE CHRISTMAS LIGHT</p>
    <h1>Max, <em>you are<br/>not alone.</em></h1>
    <p className="intro">When the world feels a little too heavy, let the people who love you help carry some of it.</p>
    {!opened?<div className="envelope-area">
     <button className="envelope-button" onClick={openCard} aria-label="Open your Christmas card">
      <span className="envelope"><span className="envelope-inner"/><span className="envelope-fold"/><span className="wax">♡</span></span>
      <span className="open-label">Open your card <span>✦</span></span>
     </button>
     <p className="small">With love, from your friends</p>
    </div>:<p className="opened-note">✧ A little love, wherever you are ✧</p>}
    <button className="text-button" onClick={()=>{setOpened(true);setTimeout(()=>form.current?.scrollIntoView({behavior:"smooth",block:"center"}),120);}}>Here to sign? Add your love.</button>
   </section>
   {opened&&<section ref={card} className="card-section" aria-label="Your Christmas card">
    <div className="card-paper">
     <div className="paper-stars">✧　♡　✧</div>
     <h2>Dear Max,</h2>
     <p>Christmas was supposed to be a day of warmth, comfort, and being surrounded by the people you love. Instead, you’ve had to face something incredibly difficult.</p>
     <p>We can't undo what happened, but we can remind you that you don't have to face what comes next by yourself.</p>
     <p>Across different houses, different cities, and different screens, there are people thinking about you. People who are so glad you're here. People who want you to have a warm meal, a peaceful moment, and a reason to smile again.</p>
     <p>You don't owe anyone a brave face. Take it one day, one hour, even one breath at a time. You deserve rest, kindness, and all the love coming your way.</p>
     <p className="promise">We may be miles apart,<br/>but you are never far from our hearts.</p>
     <p className="signoff">Merry Christmas, Max.<br/><em>With so much love,<br/>Your friends ♡</em></p>
     <GiftSurprise/>
    </div>
    <div className="quotes"><p className="eyebrow">A FEW THINGS TO HOLD ON TO</p>{quotes.map((q,i)=><blockquote key={i}><span aria-hidden="true">{["✦","♡","✧","❋","✦"][i]}</span><p>“{q}”</p></blockquote>)}</div>
   </section>}
   <section className="wall" id="signatures">
    <div className="wall-heading"><p className="eyebrow">LOVE FROM NEAR AND FAR</p><h2>Every heart counts.</h2><p>Little pieces of love from your people, all in one place.</p></div>
    <div className="status-line"><span className="count">♡ {signatures.length} {signatures.length===1?"signature":"signatures"}</span><span className="live"><i className={status==="Updating live"?"connected":""}/>{status}</span></div>
    {signatures.length>0?<div className="notes">{signatures.map(s=><article key={s.id} className={"note "+s.color+(newIds.includes(s.id)?" fresh-note":"")}><span className="note-heart" aria-hidden="true">♡</span><h3>{s.name}</h3>{s.message&&<p>{s.message}</p>}{!!s.hasVoice&&<div className="voice-note"><span>♥ A voice message</span><audio controls preload="none" aria-label={`Voice message from ${s.name}`} src={`/api/voice?id=${s.id}&v=${s.updatedAt}`} onPlay={e=>duckVoice(e,true)} onPause={e=>duckVoice(e,false)} onEnded={e=>duckVoice(e,false)}/></div>}</article>)}</div>:<div className="empty"><span>♡</span><p>There's room for every heart here.</p><p className="small">Be the first to sign the card.</p></div>}
    <form ref={form} className="sign-form" onSubmit={submit}>
     <h2>{signed?"Your signature":"Sign with love"}</h2><p>Your name is enough, but if you have a few words for Max, leave them here.</p>
     <label htmlFor="name">Your name or Discord nickname</label><input id="name" value={name} onChange={e=>setName(e.target.value)} maxLength={50} placeholder="Your name" required/>
     <label htmlFor="message">Your message <span>(optional)</span></label><textarea id="message" value={message} onChange={e=>setMessage(e.target.value)} maxLength={700} rows={4} placeholder="Something you want Max to know…"/><span className="char-count">{message.length}/700</span>
     <div className="voice-box">
      <div className="voice-title"><span className="mic-mark" aria-hidden="true">♪</span><div><strong>Let Max hear your voice</strong><p>Optional voice note · 60 seconds max when recording</p></div></div>
      {recording?<div className="record-row"><span className="record-dot"/><span>Recording… {Math.floor(elapsed/60)}:{String(elapsed%60).padStart(2,"0")}</span><button type="button" onClick={stopRecording} className="stop-record">Stop</button></div>:<div className="record-actions"><button type="button" onClick={startRecording} disabled={requesting||busy} className="record-button">{requesting?"Waiting for microphone…":voice?"Record again":"Record voice note"}</button><button type="button" className="attach-button" onClick={()=>fileInput.current?.click()} disabled={busy||requesting}>Attach audio</button></div>}
      <input ref={fileInput} type="file" accept="audio/*,.m4a,.mp3,.wav,.ogg,.webm" className="hidden-file" onChange={e=>chooseFile(e.target.files?.[0])}/>
      {previewUrl&&<div className="record-preview"><audio controls src={previewUrl} onPlay={e=>duckVoice(e,true)} onPause={e=>duckVoice(e,false)} onEnded={e=>duckVoice(e,false)}/><button type="button" onClick={discardVoice}>Discard</button></div>}
      {!voice&&hasSavedVoice&&!removeVoice&&<p className="voice-existing">Your posted voice note will stay. <button type="button" onClick={()=>setRemoveVoice(true)}>Remove it</button></p>}
      {removeVoice&&!voice&&<p className="voice-existing">Voice note will be removed on update. <button type="button" onClick={()=>setRemoveVoice(false)}>Undo</button></p>}
      {recordNotice&&<p className="record-feedback" role="status">{recordNotice}</p>}
      <p className="voice-consent">Only send audio you're comfortable sharing with everyone who has this link.</p>
     </div>
     <fieldset><legend>Choose a heart color</legend><div className="swatches">{palette.map(p=><button type="button" aria-label={p.id} aria-pressed={color===p.id} key={p.id} onClick={()=>setColor(p.id)} className={color===p.id?"chosen":""} style={{background:p.hex}}>♡</button>)}</div></fieldset>
     <p className="privacy">Your signature will be visible to anyone with this card's link. Please keep it kind, and leave out private details.</p>
     <button className="primary" disabled={busy||recording||requesting}>{busy?"Sending your love…":signed?"Update my signature ♡":"Send my love ♡"}</button>
     <p className="feedback" role="status">{notice}</p>
    </form>
   </section>
   <footer><p>Distance doesn't make us any less family.</p><span>Made with love • Christmas 2026</span><button className="quiet" onClick={share}>{copyText}</button></footer>
  </main>
 </>;
}
