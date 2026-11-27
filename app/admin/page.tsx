import type { Metadata } from 'next'
import { LoveCalendar } from '@/components/love-calendar'

export const metadata: Metadata = {
  title: 'Panel privado · Nuestro pequeño universo',
  robots: { index: false, follow: false },
}

export default function OwnerPanelPage() {
  return <LoveCalendar adminOnly />
}
