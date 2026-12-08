import React from 'react';
import { Globe, Moon, Shield, Sun, Users } from 'lucide-react';
import { copy } from '../lib/i18n';
import { Language } from '../types/seatkhoj';

interface FooterProps {
  onNavigate: (path: string) => void;
  lang: Language;
  onToggleLang: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
  isAdminSignedIn: boolean;
  visitCount: number | null;
}

export const Footer: React.FC<FooterProps> = ({
  onNavigate,
  lang,
  onToggleLang,
  darkMode,
  onToggleDark,
  isAdminSignedIn,
  visitCount,
}) => {
  const t = copy[lang];

  return (
    <footer className="no-print border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] mt-12 sm:mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5 sm:gap-6 pb-6 sm:pb-8 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-1.5">
            <div className="text-lg font-extrabold text-[#0B1F3A] dark:text-white">
              {t.brand}
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">{t.footerText}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {visitCount !== null && (
              <div
                aria-label={lang === 'bn' ? 'মোট ভিজিটর সংখ্যা' : 'Total site visits'}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 min-h-[42px] whitespace-nowrap"
              >
                <Users className="w-4 h-4 text-[#0D9488]" />
                <span>{lang === 'bn' ? 'মোট ভিজিটর:' : 'Total Visits:'}</span>
                <span className="font-mono-num font-bold text-[#0B1F3A] dark:text-white">
                  {lang === 'bn' ? visitCount.toLocaleString('bn-BD') : visitCount.toLocaleString()}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[42px] cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-4 h-4" />
              <span>{lang === 'bn' ? 'English' : 'বাংলা'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleDark}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[42px] cursor-pointer whitespace-nowrap"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>
                {darkMode
                  ? lang === 'bn'
                    ? 'লাইট মোড'
                    : 'Light Mode'
                  : lang === 'bn'
                    ? 'ডার্ক মোড'
                    : 'Dark Mode'}
              </span>
            </button>
          </div>
        </div>

        <div className="pt-5 sm:pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <button
              type="button"
              onClick={() => onNavigate('/exams')}
              className="min-h-[38px] inline-flex items-center hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {t.navExams}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/categories')}
              className="min-h-[38px] inline-flex items-center hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {t.navCategories}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/info')}
              className="min-h-[38px] inline-flex items-center hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {t.navInfo}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/about')}
              className="min-h-[38px] inline-flex items-center hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {t.navAbout}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="min-h-[38px] inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-[#0B1F3A] dark:hover:text-white cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>
                {isAdminSignedIn
                  ? lang === 'bn'
                    ? 'অ্যাডমিন প্যানেল'
                    : 'Admin Panel'
                  : t.navAdmin}
              </span>
            </button>
          </div>
          <p>
            © {new Date().getFullYear()} SEATKHOJ BD.{' '}
            {lang === 'bn'
              ? 'শুধুমাত্র যাচাইকৃত সরকারি ও প্রাতিষ্ঠানিক সূত্র থেকে সংগৃহীত আসনবিন্যাস।'
              : 'All seat plans sourced from verified official examination notices.'}
          </p>
        </div>
      </div>
    </footer>
  );
};
