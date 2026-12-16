'use client'
import { memo } from 'react'
import { Source_Sans_3 } from 'next/font/google'
import { UserProvider } from '@/contexts/UserContext'
import AuthGuard from '@/components/AuthGuard'
import PresenceTracker from '@/components/PresenceTracker'
import './globals.css'

const sourceSans = Source_Sans_3({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
})

// Mémoriser le layout pour éviter les re-renders inutiles
const RootLayout = memo(function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={sourceSans.className}>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <link rel="icon" href="/cop-space-logo.jpg" />
        <title>COP Space — Centre d&apos;Orientation Professionnelle</title>
      </head>
      <body>
        <UserProvider>
          <PresenceTracker />
          <AuthGuard>
            <main>
              {children}
            </main>
          </AuthGuard>
        </UserProvider>
      </body>
    </html>
  )
})

export default RootLayout