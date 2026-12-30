import MemberPortal from "@/components/library-member-portal"
import Link from "next/link"
export const dynamic="force-dynamic"
export default function Members(){
 if(process.env.LIBRARY_MEMBER_PORTAL!=="enabled")return <main className="min-h-screen bg-[#f8f7f1] text-[#292a24] p-6"><div className="max-w-xl mx-auto mt-12 rounded-xl bg-white border p-8"><Link href="/" className="text-sm underline">Return to library</Link><h1 className="text-3xl font-bold mt-6">Member portal</h1><p className="mt-3">The secure member pilot is being prepared. Public enrollment is not open yet.</p><p className="mt-3 text-sm">Continue using the public collection and device-local reading list while account enrollment is established.</p></div></main>
 return <MemberPortal/>
}
