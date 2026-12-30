import type { Metadata } from 'next'
import './globals.css'
import {BrandHeader,BrandFooter} from '@/components/library-brand'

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
      <body><BrandHeader/>{children}<BrandFooter/></body>
    </html>
  )
}
