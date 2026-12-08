import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { CategoriesPage } from './components/CategoriesPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExamDetailPage } from './components/ExamDetailPage';
import { ExamsListingPage } from './components/ExamsListingPage';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { AboutPage, ImportantInfoPage } from './components/InfoAndAboutPages';
import { MobileBottomNav } from './components/MobileBottomNav';
import { auth, PRIMARY_ADMIN_EMAIL } from './lib/firebase';
import {
  fetchAnnouncements,
  fetchCategories,
  fetchPublishedExaminations,
  recordAndFetchSiteVisits,
} from './lib/seatPlanService';
import { Announcement, Category, Examination, Language } from './types/seatkhoj';

function getCurrentLocation() {
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  };
}

export default function App() {
  const [location, setLocation] = useState(getCurrentLocation);
  const [lang, setLang] = useState<Language>(() => {
    try {
      return localStorage.getItem('seatkhoj_lang') === 'en' ? 'en' : 'bn';
    } catch {
      return 'bn';
    }
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('seatkhoj_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [user, setUser] = useState<User | null>(null);
  const [, setAuthTick] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [visitCount, setVisitCount] = useState<number | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const visitTrackedRef = useRef(false);

  const loadPublicCatalog = useCallback(async () => {
    try {
      const [cats, exams, anns] = await Promise.all([
        fetchCategories(),
        fetchPublishedExaminations(),
        fetchAnnouncements(false),
      ]);
      setCategories(cats);
      setExaminations(exams);
      setAnnouncements(anns);
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPublicCatalog();
  }, [loadPublicCatalog]);

  useEffect(() => {
    if (visitTrackedRef.current) return;
    visitTrackedRef.current = true;
    recordAndFetchSiteVisits().then((count) => {
      if (count !== null) {
        setVisitCount(count);
      }
    });
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const handlePop = () => setLocation(getCurrentLocation());
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('seatkhoj_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [darkMode]);

  const handleToggleLang = () => {
    const next: Language = lang === 'bn' ? 'en' : 'bn';
    setLang(next);
    try {
      localStorage.setItem('seatkhoj_lang', next);
    } catch {
      // Ignore
    }
  };

  const navigate = useCallback((path: string) => {
    if (path !== window.location.pathname + window.location.search) {
      window.history.pushState({}, '', path);
      setLocation(getCurrentLocation());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const isAdminSignedIn =
    Boolean(user?.emailVerified) &&
    user?.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();

  const renderPage = () => {
    if (initialLoading) {
      return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#1D4ED8]" />
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn' ? 'SEATKHOJ BD লোড হচ্ছে...' : 'Loading SEATKHOJ BD...'}
          </p>
        </div>
      );
    }

    const { pathname, search } = location;

    if (pathname === '/' || pathname === '') {
      document.title = 'SEATKHOJ BD (সিটখোঁজ বিডি) — আপনার পরীক্ষার কেন্দ্র, এক ক্লিকেই';
      return (
        <HomePage
          categories={categories}
          examinations={examinations}
          announcements={announcements}
          lang={lang}
          onToggleLang={handleToggleLang}
          onNavigate={navigate}
        />
      );
    }

    if (pathname === '/exams') {
      document.title = 'সকল পরীক্ষা | SEATKHOJ BD';
      return (
        <ExamsListingPage
          categories={categories}
          examinations={examinations}
          lang={lang}
          onNavigate={navigate}
        />
      );
    }

    if (pathname.startsWith('/exams/')) {
      const slug = pathname.replace('/exams/', '').split('/')[0];
      const params = new URLSearchParams(search);
      const rollParam = params.get('roll') || undefined;
      return (
        <ExamDetailPage
          slug={slug}
          initialRoll={rollParam}
          lang={lang}
          onNavigate={navigate}
        />
      );
    }

    if (pathname === '/categories') {
      document.title = 'পরীক্ষার ক্যাটাগরি | SEATKHOJ BD';
      return (
        <CategoriesPage
          categories={categories}
          examinations={examinations}
          lang={lang}
          onNavigate={navigate}
        />
      );
    }

    if (pathname.startsWith('/categories/')) {
      const catSlug = pathname.replace('/categories/', '').split('/')[0];
      document.title = 'ক্যাটাগরি ভিত্তিক পরীক্ষা | SEATKHOJ BD';
      return (
        <ExamsListingPage
          categories={categories}
          examinations={examinations}
          initialCategorySlug={catSlug}
          lang={lang}
          onNavigate={navigate}
        />
      );
    }

    if (pathname === '/info') {
      document.title = 'গুরুত্বপূর্ণ তথ্য | SEATKHOJ BD';
      return (
        <ImportantInfoPage
          announcements={announcements}
          lang={lang}
          onNavigate={navigate}
        />
      );
    }

    if (pathname === '/about') {
      document.title = 'আমাদের সম্পর্কে | SEATKHOJ BD';
      return <AboutPage lang={lang} onNavigate={navigate} />;
    }

    if (pathname === '/admin') {
      document.title = 'অ্যাডমিন ড্যাশবোর্ড | SEATKHOJ BD';
      return (
        <AdminDashboard
          user={user}
          lang={lang}
          onDataChanged={loadPublicCatalog}
          onUserReloaded={() => setAuthTick((t) => t + 1)}
        />
      );
    }

    return (
      <HomePage
        categories={categories}
        examinations={examinations}
        announcements={announcements}
        lang={lang}
        onToggleLang={handleToggleLang}
        onNavigate={navigate}
      />
    );
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] pb-16 lg:pb-0">
        <Header
          currentPath={location.pathname}
          onNavigate={navigate}
          lang={lang}
        />
        <div className="flex-1">{renderPage()}</div>
        <Footer
          onNavigate={navigate}
          lang={lang}
          onToggleLang={handleToggleLang}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((prev) => !prev)}
          isAdminSignedIn={isAdminSignedIn}
          visitCount={visitCount}
        />
        <MobileBottomNav
          currentPath={location.pathname}
          onNavigate={navigate}
          lang={lang}
        />
      </div>
    </ErrorBoundary>
  );
}
