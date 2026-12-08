import React, { useState } from 'react';
import { Menu, Shield, X } from 'lucide-react';
import { copy } from '../lib/i18n';
import { Language } from '../types/seatkhoj';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  lang: Language;
  isAdminSignedIn: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  currentPath,
  onNavigate,
  lang,
  isAdminSignedIn,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = copy[lang];

  const navItems = [
    { path: '/', label: t.navHome },
    { path: '/exams', label: t.navExams },
    { path: '/categories', label: t.navCategories },
    { path: '/info', label: t.navInfo },
    { path: '/about', label: t.navAbout },
  ];

  const handleNav = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 lg:h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single clean wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('/');
          }}
          className="text-lg sm:text-xl font-extrabold tracking-tight text-[#0B1F3A] dark:text-white whitespace-nowrap shrink-0"
        >
          {t.brand}
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
          {navItems.map((item) => {
            const active =
              item.path === '/'
                ? currentPath === '/'
                : currentPath.startsWith(item.path);
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  active
                    ? 'border-[#1D4ED8] text-[#0B1F3A] dark:text-white font-semibold'
                    : 'border-transparent hover:text-[#0B1F3A] dark:hover:text-white'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('/admin')}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] dark:bg-[#1D4ED8] rounded-lg hover:bg-[#132F54] dark:hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{isAdminSignedIn ? (lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Dashboard') : t.navAdmin}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close Menu' : 'Open Menu'}
            aria-expanded={mobileOpen}
            className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-3 space-y-1 shadow-lg">
          {navItems.map((item) => {
            const active =
              item.path === '/'
                ? currentPath === '/'
                : currentPath.startsWith(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`w-full text-left px-3.5 py-3 rounded-xl text-sm font-medium min-h-[44px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-100 dark:bg-slate-800 text-[#0B1F3A] dark:text-white font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => handleNav('/admin')}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-[#0B1F3A] dark:bg-[#1D4ED8] rounded-xl min-h-[44px] active:scale-[0.99] transition-transform cursor-pointer"
            >
              <Shield className="w-4 h-4" />
              <span>{isAdminSignedIn ? (lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Dashboard') : t.navAdmin}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
