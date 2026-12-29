import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'BLSC Global Digital Library & Learning Resource Center',
  description: 'Global digital reading, curriculum, independent research, college preparation and workforce learning for BLASS College and participating educators.',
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
