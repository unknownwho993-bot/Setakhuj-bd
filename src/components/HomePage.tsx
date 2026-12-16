import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Cpu,
  Globe,
  GraduationCap,
  History,
  Landmark,
  Layers,
  Loader2,
  Search,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { copy, normalizeRollInput } from '../lib/i18n';
import { searchRollNumber } from '../lib/seatPlanService';
import {
  Announcement,
  Category,
  Examination,
  Language,
  SearchResult,
} from '../types/seatkhoj';
import { ExamCard } from './ExamCard';
import { SearchResultCard } from './SearchResultCard';

interface RecentSearchItem {
  examId: string;
  examSlug: string;
  examTitle: string;
  rollNumber: number;
  centerName?: string;
  found: boolean;
  searchedAt: string;
}

const RECENT_SEARCHES_KEY = 'seatkhoj_recent_searches_v1';

interface HomePageProps {
  categories: Category[];
  examinations: Examination[];
  announcements: Announcement[];
  lang: Language;
  onToggleLang: () => void;
  onNavigate: (path: string) => void;
}

const categoryIconMap: Record<string, React.FC<{ className?: string }>> = {
  landmark: Landmark,
  building: Building2,
  'graduation-cap': GraduationCap,
  stethoscope: Stethoscope,
  cpu: Cpu,
  'book-open': BookOpen,
  briefcase: Briefcase,
  layers: Layers,
};

export const HomePage: React.FC<HomePageProps> = ({
  categories,
  examinations,
  announcements,
  lang,
  onToggleLang,
  onNavigate,
}) => {
  const t = copy[lang];
  const resultRef = useRef<HTMLElement | null>(null);

  const searchableExams = examinations.filter(
    (e) => e.isPublished && (e.status === 'published' || e.totalCenters > 0)
  );
  const latestPublished = examinations
    .filter((e) => e.isPublished && e.status === 'published')
    .slice(0, 6);
  const upcomingExams = examinations
    .filter((e) => e.isPublished && e.status === 'upcoming')
    .slice(0, 3);

  const totalCenters = examinations.reduce((sum, e) => sum + (e.totalCenters || 0), 0);
  const totalCandidates = examinations.reduce((sum, e) => sum + (e.totalCandidates || 0), 0);

  const [selectedExamId, setSelectedExamId] = useState<string>(
    searchableExams[0]?.id ?? 'bsc-officer-general-26102'
  );
  const [rollInput, setRollInput] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [searching, setSearching] = useState<boolean>(false);
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
  const [recentSearches, setRecentSearches] = useState<RecentSearchItem[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
      return raw ? (JSON.parse(raw) as RecentSearchItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!selectedExamId && searchableExams.length > 0) {
      setSelectedExamId(searchableExams[0].id);
    }
  }, [searchableExams, selectedExamId]);

  const executeSearch = async (examIdToUse: string, rawRoll: string) => {
    setFormError(null);
    if (!examIdToUse) {
      setFormError(t.selectExamError);
      return;
    }
    const normalized = normalizeRollInput(rawRoll);
    const rollNum = Number(normalized);
    if (!normalized || !Number.isInteger(rollNum) || rollNum <= 0) {
      setFormError(t.invalidRollError);
      return;
    }

    const exam = examinations.find((e) => e.id === examIdToUse);
    if (!exam) {
      setFormError(t.selectExamError);
      return;
    }

    setSearching(true);
    try {
      const res = await searchRollNumber(exam, rollNum);
      setSearchResult(res);

      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);

      // Save locally in browser only for user convenience
      const nextItem: RecentSearchItem = {
        examId: exam.id,
        examSlug: exam.slug,
        examTitle: lang === 'bn' ? exam.titleBn : exam.titleEn,
        rollNumber: rollNum,
        centerName: res.centerName,
        found: res.found,
        searchedAt: new Date().toLocaleTimeString(),
      };
      setRecentSearches((prev) => {
        const filtered = prev.filter(
          (item) => !(item.examId === nextItem.examId && item.rollNumber === nextItem.rollNumber)
        );
        const updated = [nextItem, ...filtered].slice(0, 4);
        try {
          localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
        } catch {
          // Ignore storage quota errors
        }
        return updated;
      });
    } finally {
      setSearching(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(selectedExamId, rollInput);
  };

  const handleQuickSample = (targetId: string, sampleRoll: string) => {
    const targetExam = examinations.find((e) => e.id === targetId) ?? searchableExams[0];
    if (!targetExam) return;
    setSelectedExamId(targetExam.id);
    setRollInput(sampleRoll);
    executeSearch(targetExam.id, sampleRoll);
  };

  const clearHistory = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // Ignore
    }
  };

  return (
    <main>
      {/* Hero Section with Prominent Mobile-First Search Interface */}
      <section className="no-print relative overflow-hidden bg-[#0B1F3A] text-white border-b border-slate-800">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(29,78,216,0.24),_transparent_65%)]"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 lg:py-16">
          <div className="max-w-4xl mx-auto space-y-5 sm:space-y-6">
            {/* Tagline & Language switcher */}
            <div className="flex items-center justify-between gap-3 text-xs text-slate-300">
              <span className="truncate font-medium">{t.tagline}</span>
              <button
                type="button"
                onClick={onToggleLang}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 active:scale-95 text-white font-medium transition-all cursor-pointer min-h-[36px] shrink-0 whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'English' : 'বাংলা'}</span>
              </button>
            </div>

            <div className="space-y-2.5 sm:space-y-3">
              <h1 className="text-[1.75rem] sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.2] text-balance">
                {t.heroHeadline}
              </h1>
              <p className="text-sm sm:text-lg text-slate-200 max-w-2xl leading-relaxed">
                {t.heroSubheadline}
              </p>
            </div>

            {/* Primary Search Card */}
            <form
              onSubmit={handleSubmit}
              className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl p-4 sm:p-6 border border-slate-200/90 dark:border-slate-800 shadow-xl shadow-slate-950/25 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 sm:gap-4 items-end">
                <div className="md:col-span-6 space-y-1.5">
                  <label
                    htmlFor="hero-exam-select"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.selectExamLabel}
                  </label>
                  <select
                    id="hero-exam-select"
                    value={selectedExamId}
                    onChange={(e) => {
                      setSelectedExamId(e.target.value);
                      setFormError(null);
                    }}
                    className="w-full h-12 sm:h-13 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  >
                    <option value="">{t.selectExamPlaceholder}</option>
                    {searchableExams.map((exam) => (
                      <option key={exam.id} value={exam.id}>
                        {lang === 'bn' ? exam.titleBn : exam.titleEn}
                        {exam.jobId ? ` (${exam.jobId})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3 space-y-1.5">
                  <label
                    htmlFor="hero-roll-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t.rollLabel}
                  </label>
                  <input
                    id="hero-roll-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={rollInput}
                    onChange={(e) => {
                      setRollInput(e.target.value);
                      setFormError(null);
                    }}
                    placeholder={t.rollPlaceholder}
                    className="w-full h-12 sm:h-13 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-lg font-mono-num font-semibold text-slate-900 dark:text-white placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                  />
                </div>

                <div className="md:col-span-3">
                  <button
                    type="submit"
                    disabled={searching}
                    className="w-full h-12 sm:h-13 px-5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] active:scale-[0.99] disabled:opacity-60 text-white font-bold text-base flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                  >
                    {searching ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Search className="w-5 h-5" />
                    )}
                    <span>{searching ? t.searching : t.searchButton}</span>
                  </button>
                </div>
              </div>

              {formError && (
                <div className="flex items-center gap-2 text-sm font-medium text-rose-700 dark:text-rose-400 pt-1">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {lang === 'bn'
                    ? 'বাংলা বা ইংরেজি সংখ্যায় রোল নম্বর লিখুন (যেমন: 102500 বা ৫১১০০৫০০)'
                    : 'Supports English & Bengali digits (e.g., 102500 or 51100500)'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickSample('bsc-officer-general-26102', '300500')}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'bn' ? 'অফিসার (২৬১০২): 300500' : 'Job ID 26102: 300500'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickSample('bangladesh-bank-ad-ict-328', '102500')}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'bn' ? 'BB AD: 102500' : 'Try BB: 102500'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickSample('bpsc-51st-bcs-special-2026', '51105000')}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {lang === 'bn' ? '৫১তম বিসিএস: 51105000' : '51st BCS: 51105000'}
                  </button>
                </div>
              </div>
            </form>

            {/* Clean Adjacent Proof Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-left">
              {[
                {
                  label: lang === 'bn' ? 'প্রকাশিত পরীক্ষা' : 'Active Exams',
                  value: String(searchableExams.length),
                },
                {
                  label: lang === 'bn' ? 'যাচাইকৃত কেন্দ্র' : 'Verified Centers',
                  value: totalCenters.toLocaleString(),
                },
                {
                  label: lang === 'bn' ? 'মোট পরীক্ষার্থী' : 'Candidates Indexed',
                  value: totalCandidates.toLocaleString(),
                },
                {
                  label: lang === 'bn' ? 'ক্যাটাগরি' : 'Categories',
                  value: String(categories.length),
                },
              ].map((stat, i) => (
                <div
                  key={i}
                  className="border-t border-white/15 pt-2.5 flex items-baseline justify-between sm:block gap-2"
                >
                  <div className="text-[11px] sm:text-xs text-slate-300">{stat.label}</div>
                  <div className="text-base sm:text-xl font-bold font-mono-num text-white mt-0.5">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Search Result Section */}
      {searchResult && (
        <section
          ref={resultRef}
          className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 scroll-mt-16"
        >
          <SearchResultCard
            result={searchResult}
            lang={lang}
            onViewExam={(slug) => onNavigate(`/exams/${slug}`)}
          />
        </section>
      )}

      {/* Recent Searches (Browser-local only) */}
      {recentSearches.length > 0 && (
        <section className="no-print max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-8">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <History className="w-4 h-4 text-slate-400" />
              <span>{lang === 'bn' ? 'সাম্প্রতিক অনুসন্ধান' : 'Recent Searches'}</span>
            </h2>
            <button
              type="button"
              onClick={clearHistory}
              className="text-xs text-slate-500 hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer min-h-[36px] px-2"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'মুছুন' : 'Clear'}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {recentSearches.map((item) => (
              <button
                key={`${item.examId}-${item.rollNumber}`}
                type="button"
                onClick={() => {
                  setSelectedExamId(item.examId);
                  setRollInput(String(item.rollNumber));
                  executeSearch(item.examId, String(item.rollNumber));
                }}
                className="text-left p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#1D4ED8]/50 active:scale-[0.99] transition-all cursor-pointer min-h-[60px]"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {item.examTitle}
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                    {item.rollNumber}
                  </span>
                  <span className="text-xs text-[#0D9488] truncate">
                    {item.found ? item.centerName : lang === 'bn' ? 'পাওয়া যায়নি' : 'Not found'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Latest Published Seat Plan Notifications Banner */}
      {announcements.length > 0 && (
        <section className="no-print max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-400 flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
                  {lang === 'bn' ? 'সর্বশেষ ঘোষণা' : 'Latest Notice'} · {announcements[0].publishedAt}
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white mt-0.5 leading-snug">
                  {lang === 'bn' ? announcements[0].titleBn : announcements[0].titleEn}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                announcements[0].examSlug
                  ? onNavigate(`/exams/${announcements[0].examSlug}`)
                  : onNavigate('/info')
              }
              className="w-full sm:w-auto inline-flex items-center justify-center sm:justify-start text-sm font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] sm:min-h-[40px] px-3 sm:px-0 rounded-xl sm:rounded-none bg-slate-50 sm:bg-transparent dark:bg-slate-800/60 sm:dark:bg-transparent"
            >
              {lang === 'bn' ? 'বিস্তারিত দেখুন →' : 'Read Notice →'}
            </button>
          </div>
        </section>
      )}

      {/* Latest Published Seat Plans */}
      <section className="no-print max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12">
        <div className="flex items-end justify-between gap-4 mb-5 sm:mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {t.latestSeatPlans}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              {lang === 'bn'
                ? 'সম্প্রতি প্রকাশিত ও যাচাইকৃত পরীক্ষার আসনবিন্যাসসমূহ'
                : 'Recently published and verified examination seat plans'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/exams')}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline min-h-[40px] cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{t.viewAllExams}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {latestPublished.map((exam) => (
            <ExamCard
              key={exam.id}
              exam={exam}
              lang={lang}
              onSelectExam={(slug) => onNavigate(`/exams/${slug}`)}
            />
          ))}
        </div>
      </section>

      {/* Examination Categories — 2-column compact grid on mobile, 4-column on desktop */}
      <section className="no-print max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-14">
        <div className="mb-5 sm:mb-6">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            {t.browseCategories}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            {lang === 'bn'
              ? 'পরীক্ষার ধরন অনুযায়ী আপনার কাঙ্ক্ষিত পরীক্ষা খুঁজে নিন'
              : 'Explore examinations organized by sector and institution type'}
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {categories.map((cat) => {
            const Icon = categoryIconMap[cat.iconKey || 'layers'] || Layers;
            const count = examinations.filter(
              (e) => e.isPublished && e.categoryId === cat.id
            ).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onNavigate(`/categories/${cat.slug}`)}
                className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 hover:border-[#1D4ED8]/60 dark:hover:border-blue-500/60 active:scale-[0.98] transition-all flex flex-col justify-between gap-3 sm:gap-4 cursor-pointer min-h-[116px] sm:min-h-[132px]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#0B1F3A] dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <span className="text-[11px] sm:text-xs font-mono-num text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {lang === 'bn' ? `${count}টি` : `${count}`}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                    {lang === 'bn' ? cat.nameBn : cat.nameEn}
                  </h3>
                  <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {lang === 'bn' ? cat.descriptionBn : cat.descriptionEn}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Upcoming Examinations */}
      {upcomingExams.length > 0 && (
        <section className="no-print max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-14">
          <div className="mb-5 sm:mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {t.upcomingExams}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              {lang === 'bn'
                ? 'শীঘ্রই অনুষ্ঠিতব্য পরীক্ষাগুলোর সময়সূচি ও আপডেট'
                : 'Schedules and upcoming seat plan announcements'}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {upcomingExams.map((exam) => (
              <ExamCard
                key={exam.id}
                exam={exam}
                lang={lang}
                onSelectExam={(slug) => onNavigate(`/exams/${slug}`)}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
};

