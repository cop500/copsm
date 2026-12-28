'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/** Ancien module Admission retiré de la navigation : les anciens liens vont au tableau de bord. */
export default function AdmissionPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/dashboard')
  }, [router])
  return null
}
