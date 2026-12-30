import Link from "next/link"
import {parseClassroomIds, classroomShareUrl} from "@/lib/classroom-share"
import {GET as getCatalog} from "@/app/api/catalog/route"
export const dynamic = "force-dynamic"
export const metadata = {title:"Google Classroom | BLSC Global Digital Library",robots:{index:false,follow:true}}
type PublicResource={id:string;title:string;provider:string;description:string;url:string;language:string;level:string[];format:string;rights_note:string;accessibility_note:string}
export default async function Classroom({searchParams}:{searchParams:Promise<{resources?:string|string[]}>}){
 const {resources:raw}=await searchParams
 const ids=parseClassroomIds(raw)
 let records:PublicResource[]=[]
 let unavailable=false
 if(ids.length){
   try{
     const response=await getCatalog()
     if(!response.ok)throw Error()
     const data=await response.json() as {resources:PublicResource[]}
     records=ids.flatMap(id=>{const r=data.resources.find(x=>x.id===id);return r?[r]:[]})
   }catch{unavailable=true}
 }
 return <main className="min-h-screen bg-[#f8f7f1] text-[#292a24]">
  <section className="bg-[#405523] p-8 text-white"><div className="mx-auto max-w-5xl"><p className="text-sm font-semibold">BLSC Global Digital Library &amp; Learning Resource Center</p><h1 className="mt-2 text-3xl font-bold">{raw?"Classroom resource collection":"Google Classroom"}</h1><p className="mt-2 text-[#f1f0df]">{raw?"Explore the published resources selected for your learning activity. Follow your teacher’s instructions in Google Classroom.":"Share curated library resources with your BLASS College classes."}</p></div></section>
  <section className="mx-auto max-w-5xl space-y-5 p-5 md:py-10">
  {!raw&&<article className="rounded-xl border bg-white p-6"><h2 className="text-xl font-bold">Share resources with your class</h2><ol className="mt-3 list-decimal space-y-2 pl-5"><li>Choose a title in the library, or select up to ten resources in the educator planner.</li><li>Copy your instructions if you created an assignment.</li><li>Open Share to Google Classroom, sign in to your school Google account, choose your class and review before posting.</li></ol><p className="mt-4 text-sm">The library shares only published resource links. It does not access Google credentials, class lists, student records or grades.</p></article>}
  {raw&&!ids.length&&<p role="status" className="rounded-xl border bg-white p-5">This collection link is invalid. Ask your teacher for an updated link.</p>}
  {unavailable&&<p role="status" className="rounded-xl border bg-white p-5">The catalogue is temporarily unavailable. Please try again later.</p>}
  {!unavailable&&ids.length>records.length&&<p role="status" className="rounded-xl border bg-white p-5">Some selected resources are no longer available in the public catalogue.</p>}
  {records.map(r=><article className="rounded-xl border bg-white p-5" key={r.id}><p className="text-sm text-[#56513e]">{r.provider} · {r.format} · {r.language}</p><h2 className="mt-1 text-xl font-bold">{r.title}</h2><p className="mt-2">{r.description}</p><p className="mt-2 text-sm">{r.level.join(" · ")}</p><p className="mt-2 text-xs text-[#56513e]">{r.rights_note} {r.accessibility_note}</p><a href={r.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block rounded-lg bg-[#006579] px-4 py-3 font-semibold text-white">Open resource</a></article>)}
  <div className="flex flex-wrap gap-3"><Link href="/#collection" className="rounded-lg border bg-white px-4 py-3 font-semibold">Browse library</Link><Link href="/educators" className="rounded-lg bg-[#405523] px-4 py-3 font-semibold text-white">Educator planner</Link>{records.length>0&&<a className="rounded-lg border bg-white px-4 py-3 font-semibold text-[#006579]" href={classroomShareUrl(records.map(r=>r.id))} target="_blank" rel="noopener noreferrer">Share to Google Classroom</a>}</div>
  </section>
 </main>
}
