import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { AppLanguage, TRANSLATIONS, TranslationKey } from '../utils/i18n';
import { fastCache } from '../utils/cache';

interface LanguageContextType {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);
const LANG_CACHE_KEY = 'bingo_lang';

function detectDefaultLanguage(): AppLanguage {
  const saved = fastCache.get<string>(LANG_CACHE_KEY);
  if (saved === 'hi' || saved === 'en') {
    return saved;
  }
  try {
    if (typeof navigator !== 'undefined') {
      const langs = [navigator.language, ...(navigator.languages || [])].filter(Boolean);
      if (langs.some((l) => l.toLowerCase().startsWith('hi'))) {
        return 'hi';
      }
    }
  } catch {
    // Fallback cleanly
  }
  return 'en';
}

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => detectDefaultLanguage());

  const setLang = (next: AppLanguage) => {
    setLangState(next);
    fastCache.set(LANG_CACHE_KEY, next);
  };

  const toggleLang = () => {
    setLang(lang === 'en' ? 'hi' : 'en');
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const t = (key: TranslationKey): string => {
    return TRANSLATIONS[lang][key] || TRANSLATIONS.en[key];
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
};
