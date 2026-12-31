"use client"
import {useEffect,useState,type FormEvent} from "react"
import {classroomShareUrl,resourceBundleUrl} from "@/lib/classroom-share"
import ClassroomCoursework from "@/components/classroom-coursework"
import Link from "next/link"
type Kind="reading"|"research"|"assignment"|"acquisition"
type Item={id:string;kind:Kind;title:string;source:string;body:string;minutes:number;status:string;created_at:string}
type Resource={id:string;title:string;url:string;status:string}
type Mode="learning"|"teaching"|"acquisitions"
type Member={email:string;role:"learner"|"educator"|"librarian";aal:string}
const input="block w-full rounded-lg border border-[#c8d5bf] bg-white px-3 py-2 mt-1"
const primary="rounded-lg bg-[#405523] px-4 py-2 font-semibold text-white disabled:opacity-50"
const secondary="rounded-lg border border-[#c8d5bf] bg-white px-3 py-2 text-sm font-semibold disabled:opacity-50"
const stages={proposed:"Proposed",researching:"Researching rights",quote_requested:"Quote requested",review:"Internal review",deferred:"Deferred"}
async function workspace(data?:unknown){
 const r=await fetch("/api/library/workspace",data===undefined?{cache:"no-store"}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)})
 const v=await r.json();if(!r.ok)throw Error(v.error||"Workspace unavailable");return v
}
function draftResourceIds(item:Item,resources:Resource[]){const lines=item.body.split("\n");return resources.filter(r=>r.status==="published"&&lines.includes(r.title+" — "+r.url)).map(r=>r.id).slice(0,10)}
function download(name:string,body:string){const u=URL.createObjectURL(new Blob([body],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}
export default function Workspaces({mode,member,resources}:{mode:Mode;member:Member;resources:Resource[]}){
 const [items,setItems]=useState<Item[]>([]),[goal,setGoal]=useState(3),[goalInput,setGoalInput]=useState(3),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[failed,setFailed]=useState(false)
 const [chosen,setChosen]=useState<string[]>([]),[query,setQuery]=useState("")
 const [resourceId,setResourceId]=useState("")
 const currentResource=resources.find(r=>r.id===resourceId&&r.status==="published")
 async function reload(){const v=await workspace();setItems(v.items);setGoal(v.weekly_sessions);setGoalInput(v.weekly_sessions);setFailed(false)}
 useEffect(()=>{if(member.aal!=="aal2"){setLoading(false);return}let alive=true;workspace().then(v=>{if(alive){setItems(v.items);setGoal(v.weekly_sessions);setGoalInput(v.weekly_sessions);setFailed(false)}}).catch(e=>{if(alive){setFailed(true);setMessage(e.message)}}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false}},[member.aal])
 async function run(fn:()=>Promise<void>,success:string){setBusy(true);setMessage("");try{await fn();setMessage(success)}catch(e){setMessage(e instanceof Error?e.message:"Request failed")}finally{setBusy(false)}}
 if(member.aal!=="aal2")return <section className="bg-white rounded-xl border p-6"><h2 className="text-xl font-bold">Unlock your account workspace</h2><p className="mt-2">For cloud-saved learning and staff work, set up or verify your authenticator in Account security above. This keeps your account records protected by two-factor authentication.</p><p className="text-sm mt-3">You can still use the <Link className="underline text-[#006579]" href="/learning">device-only portfolio</Link> and the <Link className="underline text-[#006579]" href="/educators">public assignment planner</Link>.</p></section>
 if((mode==="teaching"&&member.role==="learner")||(mode==="acquisitions"&&member.role!=="librarian"))return null
 const relevant=items.filter(i=>mode==="learning"?i.kind==="reading"||i.kind==="research":mode==="teaching"?i.kind==="assignment":i.kind==="acquisition")
 const week=relevant.filter(x=>Date.now()-new Date(x.created_at).getTime()>=0&&Date.now()-new Date(x.created_at).getTime()<7*86400000)
 const reading=week.filter(x=>x.kind==="reading").length
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=e.currentTarget,d=new FormData(f);const kind:Kind=mode==="learning"?(d.get("kind")==="research"?"research":"reading"):mode==="teaching"?"assignment":"acquisition"
 const citations=resources.filter(r=>chosen.includes(r.id)&&r.status==="published").map(r=>r.title+" — "+r.url).join("\n")
 const body=String(d.get("body")||"")+(mode==="teaching"&&citations?"\n\nResources:\n"+citations:"")
 if(body.length>6000){setMessage("The draft is too long. Shorten the instructions or select fewer resources.");return}
 await run(async()=>{await workspace({operation:"create",item:{kind,title:String(d.get("title")||""),source:String(d.get("source")||""),body,minutes:mode==="learning"?Number(d.get("minutes")):0}});f.reset();setChosen([]);setResourceId("");await reload()},"Saved to your account.")
 }
 const heading=mode==="learning"?"My secure learning dashboard":mode==="teaching"?"Educator workspace":"Licensing and acquisition tracker"
 const description=mode==="learning"?"Log reading and research across devices. Only your own workspace is available to your account.":mode==="teaching"?"Create and save private assignment drafts, choose library resources, and share published resources to Google Classroom. Drafts remain private until you choose to share.":"Record proposed acquisitions, rights research and review stages. This does not purchase or license books."
 return <section className="space-y-5">
 <div className="rounded-xl bg-[#405523] p-5 text-white"><h2 className="text-2xl font-bold">{heading}</h2><p className="text-sm text-[#f1f0df] mt-2">{description}</p></div>
 {message&&<p role="status" className="bg-white border rounded-lg p-3">{message}</p>}
 {loading?<p role="status">Opening your secure workspace…</p>:failed?<button className={secondary} onClick={()=>run(reload,"Workspace refreshed.")}>Retry workspace</button>:<>
 {mode==="learning"&&<div className="grid gap-4 sm:grid-cols-3">
 <article className="bg-white rounded-xl border p-4"><h3 className="font-semibold">7-day reading goal</h3><p className="text-3xl font-bold text-[#405523] mt-2">{reading} / {goal}</p><progress className="w-full accent-[#627e36]" value={Math.min(reading,goal)} max={goal}/><form className="mt-2 flex gap-2 items-end" onSubmit={e=>{e.preventDefault();run(async()=>{await workspace({operation:"goal",weekly_sessions:goalInput});await reload()},"Weekly goal saved.")}}><label className="text-sm">Sessions<input className={input} type="number" min={1} max={20} value={goalInput} onChange={e=>setGoalInput(Number(e.target.value))} required/></label><button className={secondary} disabled={busy}>Save goal</button></form></article>
 <article className="bg-white rounded-xl border p-4"><h3 className="font-semibold">Learning minutes</h3><p className="text-3xl font-bold text-[#006579] mt-2">{week.reduce((n,x)=>n+x.minutes,0)}</p><p className="text-sm mt-2">Past seven days</p></article>
 <article className="bg-white rounded-xl border p-4"><h3 className="font-semibold">Portfolio entries</h3><p className="text-3xl font-bold mt-2">{relevant.length}</p><button disabled={!relevant.length} className={secondary+" mt-3"} onClick={()=>download("BLSC-account-portfolio.txt",relevant.map(x=>[x.title,x.kind+" · "+x.minutes+" min · "+new Date(x.created_at).toLocaleDateString(),x.source,x.body].join("\n")).join("\n\n"))}>Export portfolio</button></article></div>}
 {mode==="teaching"&&<ClassroomCoursework email={member.email} drafts={relevant.map(x=>({id:x.id,title:x.title,source:x.source,body:x.body,resourceIds:draftResourceIds(x,resources)}))}/>}
 <div className="grid lg:grid-cols-[1fr_1.2fr] gap-5">
 <form className="bg-white rounded-xl border p-5 space-y-3 self-start" onSubmit={submit}>
 <h3 className="text-xl font-bold">{mode==="learning"?"Record a session":mode==="teaching"?"Create an assignment draft":"Add a proposed title or provider"}</h3>
 <p className="text-sm text-[#56513e]">Do not enter names, student identifiers, grades, passwords or other sensitive information. Saving is intentional; device-only entries are not imported automatically.</p>
 {mode==="learning"&&<><label>Activity<select className={input} name="kind"><option value="reading">Reading</option><option value="research">Research</option></select></label><label>Choose a library title (optional)<select className={input} value={resourceId} onChange={e=>setResourceId(e.target.value)}><option value="">Enter your own title</option>{resources.filter(r=>r.status==="published").map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label></>}
 <label>{mode==="teaching"?"Assignment title":mode==="acquisitions"?"Title / provider":"Book or resource title"}<input name="title" className={input} required maxLength={240} key={"title:"+resourceId} defaultValue={currentResource?.title||""}/></label>
 <label>{mode==="acquisitions"?"Provider or licensing information":mode==="learning"?"Source or citation":"Course / subject (optional)"}<input name="source" className={input} maxLength={2048} key={"source:"+resourceId} defaultValue={currentResource?.url||""}/></label>
 {mode==="learning"&&<label>Minutes<input name="minutes" type="number" required min={1} max={600} defaultValue={20} className={input}/></label>}
 <label>{mode==="learning"?"Reflection":mode==="teaching"?"Learning objective, instructions and evidence of learning":"Rights, language, territory, access limits and next step"}<textarea name="body" className={input} rows={5} maxLength={mode==="teaching"?3500:6000} required={mode!=="learning"}/></label>
 {mode==="teaching"&&<div className="border rounded-lg p-3"><label className="font-semibold">Select resources ({chosen.length}/10)<input value={query} onChange={e=>setQuery(e.target.value)} className={input} placeholder="Search available titles"/></label><div className="max-h-52 overflow-y-auto mt-2 grid gap-2">{resources.filter(r=>r.status==="published"&&r.title.toLowerCase().includes(query.toLowerCase())).map(r=><label className="text-sm flex gap-2 items-start" key={r.id}><input type="checkbox" checked={chosen.includes(r.id)} disabled={!chosen.includes(r.id)&&chosen.length>=10} onChange={e=>setChosen(v=>e.target.checked?[...v,r.id]:v.filter(id=>id!==r.id))}/>{r.title}</label>)}</div><p className="text-xs mt-2">Selected links are included in the assignment export. Check rights, learner access and age suitability.</p></div>}
 <button disabled={busy} className={primary}>{busy?"Working…":"Save "+(mode==="learning"?"session":mode==="teaching"?"draft":"acquisition lead")}</button>
 {mode==="teaching"&&<p className="text-sm"><Link className="underline text-[#006579]" href="/educators">Open public resource planner</Link> · Copy draft instructions and share selected resources to Google Classroom. Choose a class and review before posting.</p>}
 </form>
 <div className="space-y-3"><h3 className="font-bold text-xl">{mode==="learning"?"Portfolio history":mode==="teaching"?"Saved assignment drafts":"Acquisition pipeline"}</h3>
 <p className="text-xs">Your own recent records, up to 500 across workspace categories.</p>
 {!relevant.length&&<p className="bg-white border rounded-xl p-5">No records yet. Create your first entry.</p>}
 {relevant.map(x=><article key={x.id} className="bg-white border rounded-xl p-4 break-words"><div className="flex gap-3 justify-between items-start"><h4 className="font-bold">{x.title}</h4><span className="text-xs text-[#56513e]">{new Date(x.created_at).toLocaleDateString()}</span></div>
 {mode==="learning"&&<p className="text-sm capitalize text-[#006579]">{x.kind} · {x.minutes} minutes</p>}{x.source&&<p className="text-sm mt-2 whitespace-pre-wrap">{x.source}</p>}{x.body&&<p className="mt-2 whitespace-pre-wrap text-sm">{x.body}</p>}
 {mode==="acquisitions"&&<label className="block mt-3 text-sm">Review stage<select disabled={busy} className={input} value={x.status} onChange={e=>run(async()=>{await workspace({operation:"stage",id:x.id,status:e.target.value});await reload()},"Review stage updated.")}>{Object.entries(stages).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label>}
 <div className="flex gap-2 flex-wrap mt-4">
 {mode==="teaching"&&<><button className={secondary} onClick={()=>run(async()=>{await navigator.clipboard.writeText([x.title,x.source,x.body,...(draftResourceIds(x,resources).length?[resourceBundleUrl(draftResourceIds(x,resources))]:[])].join("\n\n"))},"Assignment copied.")}>Copy for Google Classroom</button>{draftResourceIds(x,resources).length>0&&<a className={secondary} href={classroomShareUrl(draftResourceIds(x,resources))} target="_blank" rel="noopener noreferrer">Share resources to Classroom</a>}<button className={secondary} onClick={()=>download("BLSC-assignment.txt",[x.title,x.source,x.body].join("\n\n"))}>Download</button></>}
 <button className={secondary} disabled={busy} onClick={()=>{if(confirm("Permanently remove this account record?"))run(async()=>{await workspace({operation:"remove",id:x.id});await reload()},"Record removed.")}}>Remove</button></div></article>)}
 </div></div></>}
 </section>
}


