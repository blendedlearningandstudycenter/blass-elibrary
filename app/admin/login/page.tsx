import Link from 'next/link'
export default function AdminLogin() {
  return <main className="mx-auto max-w-lg p-8 py-20">
    <h1 className="text-2xl font-bold">Library administration</h1>
    <p className="mt-4">Administrator sign-in is temporarily unavailable while secure authentication is restored.</p>
    <Link className="mt-8 inline-block underline" href="/">Return to the library</Link>
  </main>
}
