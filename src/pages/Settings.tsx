import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LanguageSettings from '../components/settings/LanguageSettings';
import FontSizeSettings from '../components/settings/FontSizeSettings';
import ThemeSettings from '../components/settings/ThemeSettings';
import AccountSettings from '../components/settings/AccountSettings';
import { useTranslation } from '../i18n/useTranslation';

type SettingsTab = 'models' | 'language' | 'fontSize' | 'theme' | 'account';

export default function Settings() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<SettingsTab>('models');
  const { t } = useTranslation();

  const tabs: { key: SettingsTab; label: string; icon: string }[] = [
    { key: 'language', label: t('settings.language'), icon: '🌐' },
    { key: 'fontSize', label: t('settings.fontSize'), icon: '🔤' },
    { key: 'theme', label: t('settings.theme'), icon: '🎨' },
    { key: 'account', label: t('settings.account'), icon: '👤' },
  ];

  return (
    <div className="min-h-screen bg-theme-bg text-theme-text">

      {/* Basit top bar */}
      <header className="h-11 flex items-center gap-3 px-4 border-b border-theme-border bg-theme-bg/95">
        <button
          onClick={() => navigate('/ide')}
          className="w-7 h-7 bg-purple-primary rounded-md flex items-center justify-center text-[10px] font-black text-white hover:bg-purple-primary/80 transition-colors"
        >VC</button>
        <span className="text-sm font-semibold">{t('settings.title')}</span>
      </header>

      <main className="px-8 pt-8 pb-16">
        <div className="flex gap-8">
          {/* Sol: Tab navigasyon */}
          <nav className="w-56 flex-shrink-0 space-y-1">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as SettingsTab)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-all ${
                  activeTab === tab.key
                    ? 'bg-purple-primary/20 border border-purple-primary/60 text-theme-text font-medium'
                    : 'text-theme-text-muted hover:bg-theme-surface hover:text-theme-text-secondary'
                }`}
              >
                <span>{tab.icon}</span>
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Sağ: İçerik */}
          <div className="flex-1 max-w-2xl bg-theme-panel border border-theme-border rounded-2xl p-8">
            {activeTab === 'language' && <LanguageSettings />}
            {activeTab === 'fontSize' && <FontSizeSettings />}
            {activeTab === 'theme'    && <ThemeSettings />}
            {activeTab === 'account'  && <AccountSettings />}
          </div>
        </div>
      </main>
    </div>
  );
}
