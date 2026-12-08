import React from 'react';
import { Bell, FileSearch, Home, LayoutGrid } from 'lucide-react';
import { Language } from '../types/seatkhoj';

interface MobileBottomNavProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  lang: Language;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentPath,
  onNavigate,
  lang,
}) => {
  const tabs = [
    {
      path: '/',
      label: lang === 'bn' ? 'হোম' : 'Home',
      icon: Home,
      isActive: currentPath === '/' || currentPath === '',
    },
    {
      path: '/exams',
      label: lang === 'bn' ? 'পরীক্ষা' : 'Exams',
      icon: FileSearch,
      isActive: currentPath.startsWith('/exams'),
    },
    {
      path: '/categories',
      label: lang === 'bn' ? 'ক্যাটাগরি' : 'Categories',
      icon: LayoutGrid,
      isActive: currentPath.startsWith('/categories'),
    },
    {
      path: '/info',
      label: lang === 'bn' ? 'তথ্য' : 'Notices',
      icon: Bell,
      isActive: currentPath.startsWith('/info'),
    },
  ];

  return (
    <nav
      aria-label={lang === 'bn' ? 'মোবাইল নেভিগেশন' : 'Mobile navigation'}
      className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
    >
      <div className="grid grid-cols-4 h-[54px]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.path}
              type="button"
              onClick={() => onNavigate(tab.path)}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors active:scale-95 cursor-pointer ${
                tab.isActive
                  ? 'text-[#0B1F3A] dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Icon
                className={`w-5 h-5 ${
                  tab.isActive ? 'stroke-[2.3]' : 'stroke-[1.8]'
                }`}
              />
              <span className="text-[11px] leading-tight whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
