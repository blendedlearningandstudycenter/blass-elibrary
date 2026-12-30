"use client"
import {useEffect,useRef,useState,type FormEvent} from "react"
import Link from "next/link"
export default function AcceptInvite(){
 const token=useRef("")
 const [ready,setReady]=useState(false),[working,setWorking]=useState(false),[message,setMessage]=useState("Checking your invitation…"),[done,setDone]=useState(false)
 useEffect(()=>{
   const hash=new URLSearchParams(window.location.hash.slice(1))
   const incoming=hash.get("access_token"),kind=hash.get("type")
   // Remove all auth fragments immediately; never put an access token in a query, local storage or logs.
   if(window.location.hash)window.history.replaceState(null,"",window.location.pathname)
   if(incoming&&(kind==="invite"||kind==="recovery")){token.current=incoming;setReady(true);setMessage("Choose a new password for your approved library account.")}
   else if(!token.current){setMessage("Open your valid account invitation or password recovery link. If it has expired, contact the library administrator.")}
 },[])
 async function submit(e:FormEvent<HTMLFormElement>){
 e.preventDefault();const f=e.currentTarget,d=new FormData(f),password=String(d.get("password")||"")
 if(password!==d.get("confirm")){setMessage("Passwords do not match.");return}
 if(!token.current){setMessage("The invitation is no longer available. Request a new link.");return}
 setWorking(true);setMessage("")
 try{const r=await fetch("/api/library/activate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token:token.current,password})})
 const v=await r.json();if(!r.ok)throw Error(v.error||"Could not activate the account.")
 token.current="";f.reset();setDone(true);setReady(false);setMessage("Password saved. Sign in to your approved library account, then configure your authenticator.")
 }catch(e){setMessage(e instanceof Error?e.message:"Account activation unavailable.")}finally{setWorking(false)}
 }
 return <main className="min-h-[65vh] bg-[#f8f7f1] px-5 py-10 text-[#292a24]"><section className="max-w-md mx-auto rounded-xl bg-white border p-6"><h1 className="text-2xl font-bold text-[#405523]">Activate your library account</h1><p className="mt-3 text-sm" role="status">{message}</p>{ready&&!done&&<form onSubmit={submit} className="space-y-4 mt-5"><label className="block text-sm">New password<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required className="block w-full mt-1 border rounded p-2"/></label><label className="block text-sm">Confirm password<input name="confirm" type="password" autoComplete="new-password" minLength={12} maxLength={128} required className="block w-full mt-1 border rounded p-2"/></label><p className="text-xs">Choose at least 12 characters and never share passwords, invitation links, or authentication codes.</p><button className="rounded bg-[#405523] text-white px-4 py-2 font-semibold disabled:opacity-50" disabled={working}>{working?"Saving…":"Set password"}</button></form>}<Link className="mt-5 inline-block text-sm underline text-[#006579]" href="/members">Go to member portal</Link></section></main>
}
