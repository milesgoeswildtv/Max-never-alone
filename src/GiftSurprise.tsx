"use client";
import {useEffect,useRef,useState} from "react";
export default function GiftSurprise(){
 const [revealed,setRevealed]=useState(false),[setupToken,setSetupToken]=useState(""),[address,setAddress]=useState<string|null>(null),[loaded,setLoaded]=useState(false),[failed,setFailed]=useState(false),[value,setValue]=useState(""),[confirmValue,setConfirmValue]=useState(""),[agree,setAgree]=useState(false),[saving,setSaving]=useState(false),[notice,setNotice]=useState(""),[copied,setCopied]=useState(false);
 const section=useRef<HTMLDivElement|null>(null);
 async function refresh(){
  try{const r=await fetch("/api/gift",{cache:"no-store"});if(!r.ok)throw Error();const d=await r.json() as {address:string|null};setAddress(d.address);setLoaded(true);setFailed(false);}catch{setFailed(true);}
 }
 useEffect(()=>{
  let token="";
  try{
   const h=new URLSearchParams(location.hash.slice(1));token=h.get("gift-setup")||sessionStorage.getItem("max-gift-setup")||"";
   if(h.has("gift-setup")){history.replaceState(null,"",location.pathname+location.search);if(token)sessionStorage.setItem("max-gift-setup",token);}
  }catch{}
  if(/^[A-Za-z0-9_-]{43}$/.test(token)){setSetupToken(token);setRevealed(true);setTimeout(()=>section.current?.scrollIntoView({behavior:"smooth",block:"center"}),220);}
 },[]);
 useEffect(()=>{if(!revealed)return;refresh();const t=setInterval(refresh,6000);return()=>clearInterval(t);},[revealed]);
 async function save(e:React.FormEvent){
  e.preventDefault();setNotice("");
  if(value.trim()!==confirmValue.trim()){setNotice("The two receiving addresses don't match. Please check them.");return;}
  if(!agree){setNotice("Confirm that this public address can be shared.");return;}
  if(!window.confirm("Publish this Solana receiving address for everyone who can view this card? Double-check the address before continuing."))return;
  setSaving(true);
  try{
   const r=await fetch("/api/gift",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token:setupToken,address:value.trim(),confirm:true})});
   const d=await r.json() as {address?:string;error?:string};if(!r.ok||!d.address)throw Error(d.error||"The address wasn't saved.");
   setAddress(d.address);setSetupToken("");setNotice("Your address is now visible on the card. ♡");
   try{sessionStorage.removeItem("max-gift-setup");}catch{}
  }catch(err){setNotice(err instanceof Error?err.message:"Could not save. Try again.");}finally{setSaving(false);}
 }
 async function copy(){
  if(!address)return;try{await navigator.clipboard.writeText(address);setCopied(true);setTimeout(()=>setCopied(false),2000);}catch{setNotice("Select and copy the address shown above.");}
 }
 return <div ref={section} className="gift-reveal">
  {!revealed?<button type="button" className="gift-open" onClick={()=>{setRevealed(true);setTimeout(()=>section.current?.scrollIntoView({behavior:"smooth",block:"center"}),100);}}><span aria-hidden="true">♡</span> From Us to You <span aria-hidden="true">✦</span></button>:
  <div className="gift-panel">
   <div className="gift-symbol" aria-hidden="true">✧　♡　✧</div>
   <h3>From Us to You</h3>
   <p>Max, your friends have come together to send you a little something for dinner, groceries, and whatever helps make the next few days a little easier.</p>
   <p>There is no obligation, no need to apologize, and no need to pay anyone back. Just accept a little love from the people who care about you.</p>
   <a className="kroger-gift-card" href="https://www.kroger.com/" target="_blank" rel="noopener noreferrer" aria-label="Open Kroger's website — $25 grocery gift">
    <span className="kroger-gift-brand">Kroger <span>GIFT CARD</span></span>
    <span className="kroger-gift-bow" aria-hidden="true">✦</span>
    <strong>$25</strong>
    <span className="kroger-gift-message">For a few groceries &amp; a little peace of mind.</span>
    <span className="kroger-gift-link">Visit Kroger <span aria-hidden="true">↗</span></span>
   </a>
   <p className="kroger-delivery">Your actual gift card will arrive separately by text or email. Keep the redemption details private. ♡</p>
   <div className="gift-support">
    <h4>A little extra love</h4>
    <p>If Max chooses to share a Solana (SOL) receiving address, anyone who would like to send additional support can use it. Completely optional.</p>
    {failed?<p className="gift-status">Reconnecting…</p>:!loaded?<p className="gift-status">Loading…</p>:address?<div className="gift-address">
      <label>Max’s public SOL receiving address</label>
      <code tabIndex={0}>{address}</code>
      <button type="button" className="gift-copy" onClick={copy}>{copied?"Copied!":"Copy SOL address"}</button>
      <p className="gift-caution">Only use the Solana network. Verify the address directly with Max before sending anything. Transfers cannot generally be reversed.</p>
     </div>:setupToken?<form className="gift-setup" onSubmit={save}>
      <h4>For Max only ♡</h4>
      <p>If you'd like to accept extra support, you can publish your SOL receiving address once. You can also leave this blank.</p>
      <label htmlFor="gift-value">Public Solana receiving address</label>
      <input id="gift-value" autoComplete="off" spellCheck={false} value={value} onChange={e=>setValue(e.target.value)} maxLength={44} placeholder="Paste your public receiving address" required/>
      <label htmlFor="gift-confirm-value">Confirm the same address</label>
      <input id="gift-confirm-value" autoComplete="off" spellCheck={false} value={confirmValue} onChange={e=>setConfirmValue(e.target.value)} maxLength={44} placeholder="Paste it again" required/>
      <label className="gift-check"><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)} required/> I am comfortable having this receiving address visible to anyone with this card link.</label>
      <p className="gift-caution">Only enter your public receiving address. Never share a recovery phrase, private key, password, or wallet credentials. Nothing will be connected to your wallet.</p>
      <button className="gift-copy" disabled={saving}>{saving?"Publishing…":"Publish my SOL address"}</button>
     </form>:<p className="gift-status">No receiving address has been shared yet. Max can choose whether to add one.</p>}
    {notice&&<p className="gift-status" role="status">{notice}</p>}
   </div>
  </div>}
 </div>;
}
