// ========================================
// src/app/parametres/page.tsx - Page des paramètres COP
// ========================================

'use client'

import { useState } from 'react';
import { useRole } from '@/hooks/useRole';
import { useRouter } from 'next/navigation';
import GeneralSettingsModule from '@/components/GeneralSettingsModule';
import { LibererStockageCvTerminees } from '@/components/LibererStockageCvTerminees';
import { ViderCvConnect } from '@/components/ViderCvConnect';
import { UtilisateursConnexionsModule } from '@/components/UtilisateursConnexionsModule';
import { Settings, Mail, Users, CalendarDays } from 'lucide-react';

export default function ParametresPage() {
  const { isAdmin } = useRole();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'general' | 'notifications' | 'utilisateurs'>('general');

  if (!isAdmin) {
    return <div className="p-8 text-center text-red-600 font-bold">Accès réservé à l'administrateur</div>;
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Paramètres COP</h1>
      
      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="flex flex-wrap gap-4">
          <button
            onClick={() => setActiveTab('general')}
            className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${
              activeTab === 'general'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <Settings className="w-4 h-4" />
            Paramètres généraux
          </button>
          <button
            onClick={() => setActiveTab('notifications')}
            className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${
              activeTab === 'notifications'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <Mail className="w-4 h-4" />
            Notifications Email
          </button>
          <button
            onClick={() => setActiveTab('utilisateurs')}
            className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${
              activeTab === 'utilisateurs'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <Users className="w-4 h-4" />
            Utilisateurs
          </button>
        </nav>
      </div>

      {/* Content */}
      {activeTab === 'general' && (
        <div>
          <p className="text-gray-600 mb-4">Configuration des pôles et filières de formation</p>
          <div className="mt-8">
            <GeneralSettingsModule />
            <LibererStockageCvTerminees />
            <ViderCvConnect />
          </div>
        </div>
      )}

      {activeTab === 'notifications' && (
        <div>
          <p className="text-gray-600 mb-4">Configurez les notifications automatiques pour les demandes d&apos;entreprises, d&apos;assistance et les visites JPO</p>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Notifications demandes entreprises */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="text-center py-8">
                <Mail className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Demandes Entreprises</h3>
                <p className="text-gray-600 mb-6 text-sm">Configurez les emails de notification pour les nouvelles demandes d'entreprises</p>
                <button
                  onClick={() => router.push('/parametres/notifications-email')}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 mx-auto"
                >
                  <Mail className="w-5 h-5" />
                  Configurer
                </button>
              </div>
            </div>

            {/* Notifications demandes assistance */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="text-center py-8">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Demandes d'Assistance</h3>
                <p className="text-gray-600 mb-6 text-sm">Configurez les emails de notification pour les demandes d'assistance assignées aux conseillers</p>
                <button
                  onClick={() => router.push('/parametres/notifications-assistance')}
                  className="px-6 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 flex items-center gap-2 mx-auto"
                >
                  <Mail className="w-5 h-5" />
                  Configurer
                </button>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="text-center py-8">
                <CalendarDays className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Visites JPO</h3>
                <p className="text-gray-600 mb-6 text-sm">Configurez les emails envoyés aux conseillers pour les nouvelles demandes de visite JPO</p>
                <button
                  onClick={() => router.push('/parametres/notifications-jpo')}
                  className="px-6 py-3 bg-teal-700 text-white rounded-lg hover:bg-teal-800 flex items-center gap-2 mx-auto"
                >
                  <Mail className="w-5 h-5" />
                  Configurer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'utilisateurs' && <UtilisateursConnexionsModule />}
    </div>
  );
}