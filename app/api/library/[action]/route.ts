import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { randomUUID } from "crypto"
export const dynamic = "force-dynamic"
const cookieName = "__Host-blsc-library-session"
const url = process.env.LIBRARY_SUPABASE_URL
const key = process.env.LIBRARY_SUPABASE_PUBLISHABLE_KEY
const ok = (data: unknown, status=200) => NextResponse.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}})
const error = (message:string,status=400) => ok({error:message},status)
function upstream(path:string,token?:string,init:RequestInit={}) {
  if(!url||!key) throw Error("Unavailable")
  const headers=new Headers(init.headers)
  headers.set("apikey",key)
  if(token) headers.set("Authorization","Bearer "+token)
  return fetch(new URL(path,url),{...init,headers,cache:"no-store",redirect:"error"})
}
async function json(path:string,token?:string,init:RequestInit={}) {
  const r=await upstream(path,token,init)
  if(!r.ok) throw Error("Request not authorized or unavailable")
  if(r.status===204) return null
  return r.json()
}
const jsonBody=(value:unknown,method="POST"):RequestInit=>({method,headers:{"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify(value)})
type Factor={id:string;status:string;factor_type:string;friendly_name?:string}
type Member={id:string;email:string;role:"learner"|"educator"|"librarian";token:string;aal:string;factors:Factor[]}
function sessionLevel(token:string){try{return JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString("utf8")).aal==="aal2"?"aal2":"aal1"}catch{return "aal1"}}
function memberView(m:Member){return {email:m.email,role:m.role,aal:m.aal,mfaRequired:m.factors.some(f=>f.factor_type==="totp"&&f.status==="verified")&&m.aal!=="aal2",factors:m.factors.filter(f=>f.factor_type==="totp").map(f=>({id:f.id,status:f.status,name:f.friendly_name||"BLSC Library authenticator"}))}}

// Auth REST returns SVG (the JS SDK may return a data URL). Encode it once,
// using an image-only data URL; never interpolate the SVG into page markup.
function enrollmentQr(value:unknown):string {
  if(typeof value!=="string"||value.length>250000)return ""
  let svg=value.trim().replace(/^\uFEFF/,"").trim()
  const data=/^data:image\/(svg\+xml|png)(?:;[^,]*)?,([\s\S]*)$/i.exec(svg)
  if(data){
    const header=svg.slice(0,svg.indexOf(","))
    if(data[1].toLowerCase()==="png")return /;base64$/i.test(header)&&/^[A-Za-z0-9+/=\s]+$/.test(data[2])?"data:image/png;base64,"+data[2].replace(/\s/g,""):""
    try{svg=/;base64$/i.test(header)?Buffer.from(data[2],"base64").toString("utf8"):data[2].trim().startsWith("<")?data[2]:decodeURIComponent(data[2])}catch{return ""}
  }else if(/^[A-Za-z0-9+/=\s]+$/.test(svg)){svg=Buffer.from(svg,"base64").toString("utf8")}
  else if(svg.startsWith("%3C")||svg.startsWith("%3c")){try{svg=decodeURIComponent(svg)}catch{return ""}}
  svg=svg.trim().replace(/^\uFEFF/,"").trim()
  if(!/^(?:<\?xml[\s\S]*?\?>\s*)?<svg(?:\s|>)/i.test(svg))return ""
  return "data:image/svg+xml;base64,"+Buffer.from(svg,"utf8").toString("base64")
}
function needsMfa(m:Member){return memberView(m).mfaRequired}
function sessionCookie(m:Member,expires:number){const res=ok(memberView(m));res.cookies.set(cookieName,m.token,{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:Math.min(1800,expires||1800)});return res}
async function member(token?:string):Promise<Member|null> {
  if(!token)return null
  try{
    const user=await json("/auth/v1/user",token)
    if(!user?.id||!user?.email_confirmed_at)return null
    const roles=await json("/rest/v1/library_memberships?select=role,enabled&user_id=eq."+encodeURIComponent(user.id),token)
    if(roles.length!==1||!roles[0].enabled||!["learner","educator","librarian"].includes(roles[0].role))return null
    return {id:user.id,email:user.email,role:roles[0].role,token,aal:sessionLevel(token),factors:Array.isArray(user.factors)?user.factors.filter((f:Factor)=>typeof f.id==="string"):[]}
  }catch{return null}
}
const slug=z.string().regex(/^[a-z0-9][a-z0-9_-]{0,79}$/)
const resource=z.object({id:slug,title:z.string().min(1).max(240),provider:z.string().min(1).max(180),category:z.string().min(1).max(100),level:z.array(z.enum(["Elementary","Middle school","High school","College prep","Workforce"])).min(1).max(5),format:z.string().min(1).max(100),description:z.string().min(1).max(2000),url:z.string().url().max(2048).refine(s=>s.startsWith("https://")),language:z.string().min(1).max(100),rights_note:z.string().min(15).max(2000),curriculum_note:z.string().max(500),accessibility_note:z.string().max(500),status:z.enum(["draft","published","retired"])})
const fields="id,title,provider,category,level,format,description,url,language,rights_note,curriculum_note,accessibility_note,status"
const workspaceFields="id,kind,title,source,body,minutes,status,created_at"
const workspaceItem=z.object({kind:z.enum(["reading","research","assignment","acquisition"]),title:z.string().trim().min(1).max(240),source:z.string().max(2048),body:z.string().max(6000),minutes:z.number().int().min(0).max(600)})
const workspaceRequest=z.discriminatedUnion("operation",[
 z.object({operation:z.literal("create"),item:workspaceItem}),
 z.object({operation:z.literal("remove"),id:z.string().uuid()}),
 z.object({operation:z.literal("stage"),id:z.string().uuid(),status:z.enum(["proposed","researching","quote_requested","review","deferred"])}),
 z.object({operation:z.literal("goal"),weekly_sessions:z.number().int().min(1).max(20)})
])
const documentFields="id,title,rights_note,status,created_at"
type Context={params:Promise<{action:string}>}
export async function GET(req:NextRequest,{params}:Context) {
  const {action}=await params
  if(process.env.LIBRARY_MEMBER_PORTAL!=="enabled")return error("Member pilot not open",503)
  const m=await member(req.cookies.get(cookieName)?.value)
  if(!m)return error("Sign in with an approved library account",401)
  try{
    if(action==="session")return ok(memberView(m))
    if(needsMfa(m))return error("Verify your authenticator code first",403)
    if(action==="governance-status"){
      if(m.role!=="librarian"||m.aal!=="aal2")return error("Librarian and verified authenticator required",403)
      const r=await json("/rest/v1/rpc/library_governance_status",m.token,{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"})
      if(r.status!=="available")return error("Governance status unavailable",403)
      return ok(r)
    }
    if(action==="pilot-analytics"||action==="classroom-config"){
      if(m.aal!=="aal2"||m.role==="learner")return error("Approved educator and verified authenticator required",403)
      if(action==="classroom-config"){
        const id=process.env.GOOGLE_CLASSROOM_CLIENT_ID||""
        return ok({clientId:/^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id)?id:""})
      }
      const r=await json("/rest/v1/rpc/library_pilot_analytics",m.token,{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"})
      return ok(r)
    }
    if(action==="workspace"){
      if(m.aal!=="aal2")return error("Verify your authenticator to open the secure cloud workspace",403)
      const [items,goals]=await Promise.all([
        json("/rest/v1/library_workspace_items?select="+workspaceFields+"&user_id=eq."+m.id+"&order=created_at.desc&limit=500",m.token),
        json("/rest/v1/library_workspace_goals?select=weekly_sessions&user_id=eq."+m.id,m.token)
      ])
      return ok({items,weekly_sessions:goals[0]?.weekly_sessions??3,limit:500})
    }
    if(action==="resources")return ok({resources:await json("/rest/v1/library_resources?select="+fields+"&order=title.asc",m.token)})
    if(action==="saved")return ok({saved:await json("/rest/v1/library_reading_lists?select=resource_id&user_id=eq."+m.id,m.token)})
    if(action==="documents"&&m.role==="librarian")return ok({documents:await json("/rest/v1/library_documents?select="+documentFields+"&order=created_at.desc",m.token)})
    if(action==="download"&&m.role==="librarian"){
      const id=z.string().uuid().parse(req.nextUrl.searchParams.get("id"))
      const rows=await json("/rest/v1/library_documents?select=storage_path&id=eq."+id,m.token)
      if(rows.length!==1)return error("File not found",404)
      const object=await upstream("/storage/v1/object/authenticated/library-private-pdfs/"+rows[0].storage_path,m.token)
      if(!object.ok)return error("File not available",404)
      return new NextResponse(object.body,{headers:{"Content-Type":"application/pdf","Content-Disposition":"attachment; filename=library-document.pdf","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"sandbox"}})
    }
    return error("Not authorized",403)
  }catch{return error("Library request unavailable",503)}
}
export async function POST(req:NextRequest,{params}:Context){
  const {action}=await params
  if(req.headers.get("origin")!==req.nextUrl.origin)return error("Invalid request origin",403)
  if(process.env.LIBRARY_MEMBER_PORTAL!=="enabled")return error("Member pilot not open",503)
  try{
    if(action==="activate"){
      const body=z.object({token:z.string().min(50).max(8192),password:z.string().min(12).max(128)}).parse(await req.json())
      const m=await member(body.token)
      if(!m)return error("Invitation expired or account approval is not yet complete. Contact the library administrator.",401)
      if(needsMfa(m))return error("Contact the library administrator for account recovery when an authenticator is registered.",403)
      const r=await upstream("/auth/v1/user",m.token,jsonBody({password:body.password},"PUT"))
      if(!r.ok)return error("Password could not be saved. Choose a strong password or request a new invitation.",400)
      const logout=await upstream("/auth/v1/logout",m.token,{method:"POST"}).catch(()=>null)
      const response=ok({activated:true})
      response.cookies.set(cookieName,"",{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:0})
      return response
    }
    if(action==="login"){
      const body=z.object({email:z.string().email().max(254),password:z.string().min(1).max(256)}).parse(await req.json())
      const login=await upstream("/auth/v1/token?grant_type=password",undefined,jsonBody(body))
      if(!login.ok)return error("Unable to sign in. Check your approved account.",401)
      const session=await login.json()
      const m=await member(session.access_token)
      if(!m){if(session.access_token)await upstream("/auth/v1/logout",session.access_token,{method:"POST"}).catch(()=>{});return error("Unable to sign in. Check your approved account.",401)}
      return sessionCookie(m,Number(session.expires_in))
    }
    if(action==="logout"){
      const token=req.cookies.get(cookieName)?.value
      if(token)await upstream("/auth/v1/logout",token,{method:"POST"}).catch(()=>{})
      const res=ok({signedOut:true});res.cookies.set(cookieName,"",{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:0});return res
    }
    const m=await member(req.cookies.get(cookieName)?.value)
    if(!m)return error("Sign in with an approved library account",401)
    if(action==="mfa-enroll"){
      if(needsMfa(m))return error("Verify your existing authenticator first",403)
      const factors=m.factors.filter(f=>f.factor_type==="totp")
      if(factors.some(f=>f.status==="unverified"))return error("Finish or cancel the incomplete setup first",409)
      if(factors.length>=2)return error("Two authenticators are already registered",409)
      if(factors.length&&m.aal!=="aal2")return error("Verify your existing authenticator first",403)
      const name=factors.length?"BLSC Library backup":"BLSC Library primary"
      const issuer=factors.length?"BLSC Library Backup":"BLSC Library"
      const f=await json("/auth/v1/factors",m.token,jsonBody({factor_type:"totp",friendly_name:name,issuer}))
      if(!f?.id||typeof f?.totp?.secret!=="string")return error("Authenticator setup unavailable",503)
      // Use the authoritative enrollment secret, not a separately formatted upstream URI.
      // A unique account label prevents authenticator apps from reusing an older enrollment.
      const secret=f.totp.secret.trim().toUpperCase().replace(/\s+/g,"").replace(/=+$/,"")
      if(!/^[A-Z2-7]{16,128}$/.test(secret))return error("Authenticator enrollment key unavailable. Cancel incomplete setup and try again.",503)
      const label=m.email+" ("+f.id.slice(-6)+")"
      const uri="otpauth://totp/"+encodeURIComponent(issuer)+":"+encodeURIComponent(label)+"?"+new URLSearchParams({secret,issuer,algorithm:"SHA1",digits:"6",period:"30"}).toString()
      return ok({id:f.id,secret,uri,label})
    }
    if(action==="mfa-cancel"){
      if(needsMfa(m))return error("Verify your existing authenticator first",403)
      const body=z.object({id:z.string().uuid()}).parse(await req.json())
      if(!m.factors.some(f=>f.id===body.id&&f.status==="unverified"&&f.factor_type==="totp"))return error("Not authorized",403)
      const r=await upstream("/auth/v1/factors/"+body.id,m.token,{method:"DELETE"})
      if(!r.ok)return error("Unable to cancel setup",503)
      return ok({cancelled:true})
    }
    if(action==="mfa-verify"){
      const body=z.object({id:z.string().uuid(),code:z.string().regex(/^\d{6}$/)}).parse(await req.json())
      const factor=m.factors.find(f=>f.id===body.id&&f.factor_type==="totp")
      if(!factor||(needsMfa(m)&&factor.status!=="verified"))return error("Not authorized",403)
      const c=await json("/auth/v1/factors/"+body.id+"/challenge",m.token,jsonBody({}))
      const r=await upstream("/auth/v1/factors/"+body.id+"/verify",m.token,jsonBody({challenge_id:c.id,code:body.code}))
      if(!r.ok){
        const failure=await r.json().catch(()=>null)
        if(r.status===429)return error("Too many attempts. Wait a minute before trying again.",429)
        if(failure?.error_code==="mfa_verification_failed"||r.status===422||r.status===401)return error("Code not accepted. Use the newest code from the matching BLSC Library entry, and check that your device has automatic date and time enabled.",422)
        return error("Verification service unavailable. Please try again.",503)
      }
      const verified=await r.json()
      const upgraded=await member(verified.access_token)
      if(!upgraded||upgraded.id!==m.id||upgraded.aal!=="aal2")return error("The code was accepted, but your secure session could not be refreshed. Sign out and sign back in with your authenticator.",503)
      return sessionCookie(upgraded,Number(verified.expires_in))
    }
    if(needsMfa(m))return error("Verify your authenticator code first",403)
    if(action==="workspace"){
      if(m.aal!=="aal2")return error("Verify your authenticator to open the secure cloud workspace",403)
      const body=workspaceRequest.parse(await req.json())
      if(body.operation==="create"){
        const item=body.item
        if(item.kind==="assignment"&&m.role==="learner"||item.kind==="acquisition"&&m.role!=="librarian")return error("Not authorized",403)
        const activity=item.kind==="reading"||item.kind==="research"
        if(activity&&item.minutes<1||!activity&&item.minutes!==0)return error("Check activity duration",400)
        const status=activity?"recorded":item.kind==="assignment"?"draft":"proposed"
        const rows=await json("/rest/v1/library_workspace_items?select="+workspaceFields,m.token,{...jsonBody({...item,user_id:m.id,status}),headers:{"Content-Type":"application/json","Prefer":"return=representation"}})
        if(rows.length!==1)return error("Unable to save entry",503)
        return ok({item:rows[0]},201)
      }
      if(body.operation==="goal"){
        const rows=await json("/rest/v1/library_workspace_goals?on_conflict=user_id",m.token,{...jsonBody({user_id:m.id,weekly_sessions:body.weekly_sessions}),headers:{"Content-Type":"application/json","Prefer":"resolution=merge-duplicates,return=representation"}})
        if(rows.length!==1)return error("Goal could not be saved",503)
        return ok({weekly_sessions:rows[0].weekly_sessions})
      }
      const filter="?id=eq."+body.id+"&user_id=eq."+m.id
      if(body.operation==="stage"){
        if(m.role!=="librarian")return error("Not authorized",403)
        const rows=await json("/rest/v1/library_workspace_items"+filter+"&kind=eq.acquisition",m.token,{...jsonBody({status:body.status},"PATCH"),headers:{"Content-Type":"application/json","Prefer":"return=representation"}})
        if(rows.length!==1)return error("Acquisition not found",404)
        return ok({updated:true})
      }
      const rows=await json("/rest/v1/library_workspace_items"+filter,m.token,{method:"DELETE",headers:{"Prefer":"return=representation"}})
      if(rows.length!==1)return error("Entry not found",404)
      return ok({removed:true})
    }
    if(action==="saved"){
      const body=z.object({resource_id:slug,saved:z.boolean()}).parse(await req.json())
      if(body.saved){const r=await upstream("/rest/v1/library_reading_lists?on_conflict=user_id,resource_id",m.token,{...jsonBody({user_id:m.id,resource_id:body.resource_id}),headers:{"Content-Type":"application/json","Prefer":"resolution=ignore-duplicates,return=minimal"}});if(!r.ok)throw Error("Unavailable")}
      else{const r=await upstream("/rest/v1/library_reading_lists?user_id=eq."+m.id+"&resource_id=eq."+body.resource_id,m.token,{method:"DELETE"});if(!r.ok)throw Error("Unavailable")}
      return ok({saved:body.saved})
    }
    if(m.role!=="librarian")return error("Not authorized",403)
    if(action==="resources"){
      const body=z.object({resource,edit:z.boolean()}).parse(await req.json())
      if(body.edit){const r=await upstream("/rest/v1/library_resources?id=eq."+body.resource.id,m.token,jsonBody(body.resource,"PATCH"));if(!r.ok)throw Error("Unavailable")}
      else {const r=await upstream("/rest/v1/library_resources",m.token,jsonBody(body.resource));if(!r.ok)throw Error("Unavailable")}
      return ok({saved:true})
    }
    if(action==="documents"){
      const body=z.object({id:z.string().uuid(),status:z.enum(["in_review","approved","retired"])}).parse(await req.json())
      const r=await upstream("/rest/v1/library_documents?id=eq."+body.id,m.token,jsonBody({status:body.status},"PATCH"));if(!r.ok)throw Error("Unavailable")
      return ok({saved:true})
    }
    if(action==="upload"){
      const form=await req.formData()
      const title=z.string().min(1).max(240).parse(form.get("title"))
      const rights_note=z.string().min(15).max(2000).parse(form.get("rights_note"))
      if(form.get("attested")!=="yes")return error("Confirm documented upload rights")
      const file=form.get("file")
      if(!(file instanceof File)||file.type!=="application/pdf"||file.size>3145728||file.size<5)return error("Select a PDF of up to 3 MB")
      if(await file.slice(0,5).text()!=="%PDF-")return error("Not a PDF")
      const path=m.id+"/"+randomUUID()+".pdf"
      const objectUrl="/storage/v1/object/library-private-pdfs/"+path
      const saved=await upstream(objectUrl,m.token,{method:"POST",headers:{"Content-Type":"application/pdf","x-upsert":"false"},body:await file.arrayBuffer()})
      if(!saved.ok)return error("Upload failed",503)
      const meta=await upstream("/rest/v1/library_documents",m.token,jsonBody({title,rights_note,storage_path:path,owner_id:m.id,status:"in_review"}))
      if(!meta.ok){await upstream("/storage/v1/object/library-private-pdfs",m.token,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({prefixes:[path]})}).catch(()=>{});return error("Could not save document record",503)}
      return ok({uploaded:true})
    }
    return error("Not found",404)
  }catch(e){return error(e instanceof z.ZodError?"Check required fields":"Library request failed",e instanceof z.ZodError?400:503)}
}

