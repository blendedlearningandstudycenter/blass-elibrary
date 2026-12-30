import { NextResponse } from "next/server"
import { z } from "zod"

export const dynamic = "force-dynamic"
const resource = z.object({
  id: z.string(), title: z.string(), provider: z.string(),
  category: z.string(), level: z.array(z.string()), format: z.string(),
  description: z.string(), language: z.string(), curriculum_note: z.string(), accessibility_note: z.string(), rights_note: z.string(), url: z.string().url().refine(v => v.startsWith("https://"))
})
const catalog = z.array(resource)

export async function GET() {
  const url = process.env.LIBRARY_SUPABASE_URL
  const key = process.env.LIBRARY_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return NextResponse.json({ error: "Catalogue backend unavailable" }, {status: 503})
  try {
    const endpoint = new URL("/rest/v1/library_resources", url)
    endpoint.searchParams.set("select", "id,title,provider,category,level,format,description,url,language,curriculum_note,accessibility_note,rights_note")
    endpoint.searchParams.set("status", "eq.published")
    endpoint.searchParams.set("order", "title.asc,id.asc")
    const response = await fetch(endpoint, {headers: {apikey: key, Accept: "application/json"}, cache: "no-store"})
    if (!response.ok) throw new Error("Catalogue unavailable")
    const items = catalog.parse(await response.json())
    return NextResponse.json({ resources: items }, {headers: {"Cache-Control":"no-store"}})
  } catch {
    return NextResponse.json({error:"Catalogue temporarily unavailable"}, {status:503})
  }
}
