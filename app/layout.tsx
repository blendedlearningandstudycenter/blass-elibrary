import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'BLASS College E-Library | BLSC',
  description: 'Discover learning resources for K–12, college preparation and workforce development.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
