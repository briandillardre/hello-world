import type { Metadata, Viewport } from 'next'
import { CheckrideApp } from '@/components/checkride/CheckrideApp'

const TITLE = 'Checkride Ready — Private Pilot prep'
const DESCRIPTION =
    'Private Pilot checkride prep built on the current ACS: the checkride in order, oral and scenario questions with live FAR/AIM links, flight drills to the standard, a month-long plan and the airplane certificate roadmap.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  // Its own share card and no install manifest: the root layout's are HammerTrack's (start_url /map).
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: 'Checkride Ready', type: 'website' },
  twitter: { card: 'summary', title: TITLE, description: DESCRIPTION },
  manifest: null,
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
