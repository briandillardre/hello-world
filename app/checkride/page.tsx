import type { Metadata, Viewport } from 'next'
import { CheckrideApp } from '@/components/checkride/CheckrideApp'

export const metadata: Metadata = {
  title: 'Checkride Ready — Private Pilot prep',
  description:
    'Private Pilot checkride prep built on the current ACS: the checkride in order, oral and scenario questions with live FAR/AIM links, flight drills to the standard, a month-long plan and the whole certificate roadmap.',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Checkride Ready' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#020617',
}

export default function CheckridePage() {
  return <CheckrideApp />
}
