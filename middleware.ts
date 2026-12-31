import { NextRequest, NextResponse } from 'next/server'

// Recovery release: keep private routes inaccessible until replacement backend access controls,
// account roles, and secure auth have been independently verified.
export function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === '/api/catalog' && request.method === 'GET') return NextResponse.next()
  if (request.nextUrl.pathname === '/api/library/governance-status' && request.method === 'GET') return NextResponse.next()
  if (/^\/api\/library\/(session|login|logout|resources|saved|documents|upload|download|mfa-enroll|mfa-verify|mfa-cancel|workspace|activate|pilot-analytics|classroom-config)$/.test(request.nextUrl.pathname)) return NextResponse.next()
  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Library account services are temporarily unavailable' }, { status: 503 })
  }
  return NextResponse.redirect(new URL('/#collection', request.url))
}
export const config = { matcher: ['/admin/:path*','/user-admin/:path*','/login','/register/:path*','/profile/:path*','/api/:path*'] }

