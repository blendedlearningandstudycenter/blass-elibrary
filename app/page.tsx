"use client"
import {classroomShareUrl} from "@/lib/classroom-share"
import { useEffect, useMemo, useState } from "react"
import { BookOpen, Search, Bookmark, ExternalLink, GraduationCap, FlaskConical, Globe2, BriefcaseBusiness, BookMarked, LibraryBig, Code2, ArrowRight } from "lucide-react"

import { resources, levels, gradeBands, searchCatalog, type Resource } from "@/lib/resource-catalog"
const tracks=[{label:"K–12 learning",detail:"Discover, read and practice",level:"All levels",icon:BookOpen},{label:"College preparation",detail:"Build academic confidence",level:"College prep",icon:GraduationCap},{label:"Workforce skills",detail:"Explore career pathways",level:"Workforce",icon:BriefcaseBusiness}]
const icons:Record<string,typeof BookOpen>={"Literature":BookOpen,"Languages & culture":Globe2,"College prep":GraduationCap,"STEM":FlaskConical,"Computing & robotics":Code2,"Research & history":LibraryBig,"Workforce skills":BriefcaseBusiness}
export default function ELibrary() {
  const [catalog,setCatalog]=useState<Resource[]>([])
  const [catalogStatus,setCatalogStatus]=useState<"loading"|"live"|"offline">("loading")
  const [query,setQuery]=useState("")
  const [level,setLevel]=useState("All levels")
  const [category,setCategory]=useState("All subjects")
  const [format,setFormat]=useState("All formats")
  const [saved,setSaved]=useState<string[]>([])
  const [savedOnly,setSavedOnly]=useState(false)
  const [ready,setReady]=useState(false)
  useEffect(()=>{try{const value=JSON.parse(localStorage.getItem("blass-library-saved-v1")||"[]");if(Array.isArray(value))setSaved(value.filter((x:unknown)=>typeof x==="string"))}catch{}setReady(true)},[])
  useEffect(()=>{if(ready){try{localStorage.setItem("blass-library-saved-v1",JSON.stringify(saved))}catch{}}},[saved,ready])
  useEffect(()=>{let cancelled=false; fetch("/api/catalog",{cache:"no-store"}).then(async r=>{if(!r.ok)throw new Error("Catalogue unavailable");return r.json()}).then(data=>{if(!cancelled){setCatalog(data.resources);setCatalogStatus("live")}}).catch(()=>{if(!cancelled){setCatalog(resources);setCatalogStatus("offline")}});return()=>{cancelled=true}},[])
  const categories=useMemo(()=>["All subjects",...Array.from(new Set(catalog.map(r=>r.category)))],[catalog])
  const formats=useMemo(()=>["All formats",...Array.from(new Set(catalog.map(r=>r.format)))],[catalog])
  const filtered=useMemo(()=>searchCatalog(query,level,category,format,catalog).filter(r=>!savedOnly||saved.includes(r.id)),[query,level,category,format,saved,savedOnly,catalog])
  const reset=()=>{setQuery("");setLevel("All levels");setCategory("All subjects");setFormat("All formats");setSavedOnly(false)}
  return <main className="min-h-screen bg-[#f8f7f1] text-[#292a24]">
    
    <section className="bg-[#405523] text-white px-5 py-12 md:px-10 md:py-16">
      <div className="mx-auto max-w-7xl grid gap-8 md:grid-cols-[1.4fr_1fr] items-center">
        <div><p className="text-[#f8d778] font-semibold text-sm">Learn anywhere. Grow everywhere.</p><h1 className="mt-3 text-4xl md:text-6xl font-bold tracking-tight">Global Digital Library & Learning Resource Center</h1><p className="mt-5 text-lg text-[#f1f0df] max-w-xl">A BLSC initiative for BLASS College learners and educators worldwide. Access reading, research, curriculum, college preparation and workforce-learning resources.</p><a href="#collection" className="mt-7 inline-flex items-center gap-2 rounded-lg bg-[#ddb02c] px-5 py-3 font-bold text-[#253628]">Explore the collection <ArrowRight size={19}/></a></div>
        <div className="rounded-2xl bg-white/10 border border-white/20 p-6"><LibraryBig size={40} className="text-[#f8d778]"/><p className="mt-4 text-2xl font-semibold">Open learning collection</p><p className="mt-2 text-[#f1f0df]">Curated external resources, available for exploration without a BLASS account. Provider access, age requirements and licensing may vary.</p></div>
      </div>
    </section>
    <div className="mx-auto max-w-7xl px-5 md:px-10">
      <section aria-label="Learning pathways" className="grid gap-4 py-8 md:grid-cols-3">{tracks.map(t=><button key={t.label} onClick={()=>{reset();setLevel(t.level);document.getElementById("collection")?.scrollIntoView()}} className="flex items-center gap-4 rounded-xl border border-[#ddd9ca] bg-white p-5 text-left hover:border-[#73953e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#006579]"><t.icon size={28} className="shrink-0 text-[#587333]"/><div><div className="font-bold">{t.label}</div><div className="text-sm text-[#56513e]">{t.detail}</div></div><ArrowRight size={18} className="ml-auto shrink-0"/></button>)}</section>
      <section aria-label="Grade pathways" className="pb-7"><h2 className="text-xl font-bold mb-3">Browse by learning stage</h2><div className="flex flex-wrap gap-2">{gradeBands.map(b=><button key={b.level} onClick={()=>{reset();setLevel(b.level);document.getElementById("collection")?.scrollIntoView()}} className={"rounded-full border px-4 py-2 text-sm font-semibold "+(level===b.level?"bg-[#405523] text-white":"bg-white")}>{b.label}</button>)}</div></section><section id="collection" className="scroll-mt-4 pb-12">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-3xl font-bold">Explore resources</h2><p className="text-[#56513e] mt-1">Curated links, grouped by suggested grade band and subject. Suggested curriculum connections are shown where available; educators verify standards and age suitability.</p></div><span className="text-sm font-medium text-[#56513e]">{filtered.length} of {catalog.length} resources · {saved.length} saved on this device</span></div>
        {catalogStatus==="loading"&&<p role="status" className="mt-3 text-sm">Connecting to library catalogue…</p>}
        {catalogStatus==="offline"&&<p role="status" className="mt-3 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm">Live catalogue unavailable. Showing an earlier resource snapshot; check provider terms.</p>}
        <div className="mt-5 grid gap-3 rounded-xl border border-[#ddd9ca] bg-white p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          <label className="relative flex items-center gap-2 border rounded-lg px-3"><Search size={18} className="text-[#56513e]"/><input aria-label="Search resources" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search titles, subjects, providers…" className="min-w-0 w-full bg-transparent py-3 outline-none focus-visible:ring-2 focus-visible:ring-[#587333]"/></label>
          <select aria-label="Learning level" value={level} onChange={e=>setLevel(e.target.value)} className="rounded-lg border px-3 py-3 bg-white">{levels.map(l=><option key={l}>{l}</option>)}</select>
          <select aria-label="Subject" value={category} onChange={e=>setCategory(e.target.value)} className="rounded-lg border px-3 py-3 bg-white">{categories.map(c=><option key={c}>{c}</option>)}</select>
          <select aria-label="Resource format" value={format} onChange={e=>setFormat(e.target.value)} className="rounded-lg border px-3 py-3 bg-white">{formats.map(f=><option key={f}>{f}</option>)}</select><button onClick={()=>setSavedOnly(v=>!v)} aria-pressed={savedOnly} className={"rounded-lg px-4 py-3 border font-semibold "+(savedOnly?"bg-[#405523] text-white":"bg-white")}>{savedOnly?"Saved only":"Show saved"}</button>
        </div>
        {catalogStatus==="loading"?null:filtered.length===0?<div className="mt-7 rounded-xl bg-white border p-10 text-center"><BookMarked className="mx-auto text-[#587333]"/><p className="mt-3 font-semibold">No matching resources</p><button onClick={reset} className="mt-3 underline">Clear filters</button></div>:<div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{filtered.map(r=>{const Icon=icons[r.category]||BookOpen;const isSaved=saved.includes(r.id);return <article key={r.id} className="flex flex-col rounded-xl border border-[#ddd9ca] bg-white overflow-hidden shadow-sm"><div className="flex items-center justify-between bg-[#eff2e5] p-4"><Icon size={30} className="text-[#587333]"/><span className="rounded-full bg-white px-3 py-1 text-xs font-semibold">{r.category}</span></div><div className="flex flex-1 flex-col p-5"><div className="flex justify-between gap-3"><h3 className="text-xl font-bold">{r.title}</h3><button aria-label={isSaved?"Remove "+r.title+" from reading list":"Save "+r.title} aria-pressed={isSaved} onClick={()=>setSaved(prev=>isSaved?prev.filter(x=>x!==r.id):[...prev,r.id])} className="h-10 w-10 shrink-0 flex items-center justify-center rounded-lg border hover:bg-[#eff2e5]"><Bookmark size={19} fill={isSaved?"#587333":"none"} className="text-[#587333]"/></button></div><p className="text-sm text-[#56513e] mt-1">{r.provider} · {r.format}</p><p className="mt-3 text-sm leading-relaxed text-[#38463a] flex-1">{r.description}</p>{r.curriculum_note&&<p className="mt-3 text-xs text-[#56513e]">{r.curriculum_note}</p>}{r.language&&<p className="mt-2 text-xs">Language: {r.language}</p>}<div className="flex flex-wrap gap-1 mt-4">{r.level.map(l=><span key={l} className="text-xs border rounded px-2 py-1">{l}</span>)}</div><a href={r.url} target="_blank" rel="noopener noreferrer" className="mt-5 flex items-center justify-between rounded-lg bg-[#006579] px-4 py-3 text-white font-semibold hover:bg-[#004b5b]">Open resource <ExternalLink size={17}/></a>{catalogStatus==="live"&&<a href={classroomShareUrl([r.id])} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold text-[#006579]">Share to Google Classroom <ExternalLink size={14}/></a>}</div></article>})}</div>}
      </section>
      <aside className="mb-10 rounded-xl border border-[#ddd9ca] bg-white p-5"><h2 className="font-bold">Library accounts</h2><p className="mt-2 text-sm text-[#56513e]">The new library catalogue is separate from the legacy Firebase project. Member sign-in is available to approved accounts; self-registration remains closed. Public reading lists are saved only on this device. No learner account data is collected by this collection browser.</p></aside>
    </div>
    
  </main>
}

