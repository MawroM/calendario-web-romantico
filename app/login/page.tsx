import type { Metadata } from 'next'
import { LoveCalendar } from '@/components/love-calendar'

export const metadata: Metadata = {
  title: 'Acceso · Nuestro pequeño universo',
  description: 'Inicia sesión o crea una cuenta para entrar al calendario compartido.',
  robots: { index: false, follow: false },
}

export default function LoginPage() {
  return <LoveCalendar requireAuth />
}
