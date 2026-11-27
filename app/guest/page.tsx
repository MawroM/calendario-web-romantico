import type { Metadata } from 'next'
import { GuestLoveCalendar } from '@/components/love-calendar'

export const metadata: Metadata = {
  title: 'Nuestro pequeño universo · Calendario privado',
  description: 'Abre los recuerdos y regalos de vuestro calendario privado.',
  robots: { index: false, follow: false },
}

export default function GuestPage() {
  return <GuestLoveCalendar />
}
