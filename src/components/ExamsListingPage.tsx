import React, { useMemo, useState } from 'react';
import { Filter, Search } from 'lucide-react';
import { Category, ExamStatus, Examination, Language } from '../types/seatkhoj';
import { ExamCard } from './ExamCard';

interface ExamsListingPageProps {
  categories: Category[];
  examinations: Examination[];
  initialCategorySlug?: string;
  lang: Language;
  onNavigate: (path: string) => void;
}

export const ExamsListingPage: React.FC<ExamsListingPageProps> = ({
  categories,
  examinations,
  initialCategorySlug,
  lang,
  onNavigate,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>(
    initialCategorySlug || 'all'
  );
  const [selectedOrg, setSelectedOrg] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ExamStatus>('all');
  const [queryText, setQueryText] = useState<string>('');

  const activeCategoryObj = categories.find(
    (c) => c.slug === selectedCategory || c.id === selectedCategory
  );

  const organizations = useMemo(() => {
    const set = new Set<string>();
    examinations
      .filter((e) => e.isPublished)
      .forEach((e) => {
        set.add(lang === 'bn' ? e.organizationBn : e.organizationEn);
      });
    return Array.from(set).sort();
  }, [examinations, lang]);

  const filteredExams = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return examinations.filter((exam) => {
      if (!exam.isPublished) return false;
      if (
        selectedCategory !== 'all' &&
        exam.categoryId !== selectedCategory &&
        exam.categoryId !== activeCategoryObj?.id
      ) {
        return false;
      }
      if (
        selectedOrg !== 'all' &&
        exam.organizationBn !== selectedOrg &&
        exam.organizationEn !== selectedOrg
      ) {
        return false;
      }
      if (statusFilter !== 'all' && exam.status !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = [
          exam.titleBn,
          exam.titleEn,
          exam.organizationBn,
          exam.organizationEn,
          exam.jobId || '',
          exam.categoryNameBn,
          exam.categoryNameEn,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [examinations, selectedCategory, activeCategoryObj, selectedOrg, statusFilter, queryText]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          {activeCategoryObj
            ? lang === 'bn'
              ? activeCategoryObj.nameBn
              : activeCategoryObj.nameEn
            : lang === 'bn'
              ? 'সকল পরীক্ষা ও আসনবিন্যাস'
              : 'All Examinations & Seat Plans'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
          {activeCategoryObj
            ? lang === 'bn'
              ? activeCategoryObj.descriptionBn
              : activeCategoryObj.descriptionEn
            : lang === 'bn'
              ? 'ক্যাটাগরি, প্রতিষ্ঠান অথবা জব আইডি দিয়ে পরীক্ষা খুঁজুন এবং সরাসরি রোল নম্বর যাচাই করুন।'
              : 'Filter examinations by category, organization, or Job ID and search your roll number.'}
        </p>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'পরীক্ষার নাম, প্রতিষ্ঠান বা Job ID লিখুন...'
                  : 'Search by exam title, organization, or Job ID...'
              }
              className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
              }}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            >
              <option value="all">{lang === 'bn' ? 'সকল ক্যাটাগরি' : 'All Categories'}</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {lang === 'bn' ? cat.nameBn : cat.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedOrg}
              onChange={(e) => setSelectedOrg(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            >
              <option value="all">{lang === 'bn' ? 'সকল প্রতিষ্ঠান' : 'All Organizations'}</option>
              {organizations.map((org) => (
                <option key={org} value={org}>
                  {org}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Segmented status tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto no-scrollbar max-w-full">
            {(
              [
                ['all', lang === 'bn' ? 'সবগুলো' : 'All'],
                ['published', lang === 'bn' ? 'প্রকাশিত' : 'Published'],
                ['upcoming', lang === 'bn' ? 'আসন্ন' : 'Upcoming'],
                ['archived', lang === 'bn' ? 'পূর্ববর্তী' : 'Archived'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
                  statusFilter === val
                    ? 'bg-white dark:bg-slate-900 text-[#0B1F3A] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5" />
            <span>
              {lang === 'bn'
                ? `মোট ${filteredExams.length}টি পরীক্ষা`
                : `${filteredExams.length} examinations`}
            </span>
          </div>
        </div>
      </div>

      {filteredExams.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-3">
          <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
            {lang === 'bn'
              ? 'আপনার অনুসন্ধানের সাথে মিলে এমন কোনো পরীক্ষা পাওয়া যায়নি।'
              : 'No examinations matched your filter criteria.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSelectedOrg('all');
              setStatusFilter('all');
              setQueryText('');
            }}
            className="px-4 py-2 text-sm font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
          >
            {lang === 'bn' ? 'ফিল্টার রিসেট করুন' : 'Reset Filters'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredExams.map((exam) => (
            <ExamCard
              key={exam.id}
              exam={exam}
              lang={lang}
              onSelectExam={(slug) => onNavigate(`/exams/${slug}`)}
            />
          ))}
        </div>
      )}
    </main>
  );
};
