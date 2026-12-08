import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  Cpu,
  GraduationCap,
  Landmark,
  Layers,
  Stethoscope,
} from 'lucide-react';
import { Category, Examination, Language } from '../types/seatkhoj';

interface CategoriesPageProps {
  categories: Category[];
  examinations: Examination[];
  lang: Language;
  onNavigate: (path: string) => void;
}

const iconMap: Record<string, React.FC<{ className?: string }>> = {
  landmark: Landmark,
  building: Building2,
  'graduation-cap': GraduationCap,
  stethoscope: Stethoscope,
  cpu: Cpu,
  'book-open': BookOpen,
  briefcase: Briefcase,
  layers: Layers,
};

export const CategoriesPage: React.FC<CategoriesPageProps> = ({
  categories,
  examinations,
  lang,
  onNavigate,
}) => {
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-6 sm:space-y-8">
      <div className="space-y-1.5 sm:space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          {lang === 'bn' ? 'পরীক্ষার ক্যাটাগরি সমূহ' : 'Examination Categories'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
          {lang === 'bn'
            ? 'সরকারি চাকরি, ব্যাংক, বিশ্ববিদ্যালয়, মেডিকেল ও অন্যান্য পরীক্ষার বিভাগসমূহ'
            : 'Browse seat plans organized across government, banking, university, medical, and engineering sectors.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {categories.map((cat) => {
          const Icon = iconMap[cat.iconKey || 'layers'] || Layers;
          const catExams = examinations.filter(
            (e) => e.isPublished && e.categoryId === cat.id
          );

          return (
            <div
              key={cat.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5 hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#0B1F3A] dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                        {lang === 'bn' ? cat.nameBn : cat.nameEn}
                      </h2>
                      <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                        {lang === 'bn'
                          ? `${catExams.length}টি প্রকাশিত পরীক্ষা`
                          : `${catExams.length} published exams`}
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {lang === 'bn' ? cat.descriptionBn : cat.descriptionEn}
                </p>

                {cat.organizations.length > 0 && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {lang === 'bn' ? 'অন্তর্ভুক্ত প্রতিষ্ঠান: ' : 'Organizations: '}
                    </span>
                    {cat.organizations.join(' · ')}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => onNavigate(`/categories/${cat.slug}`)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#1D4ED8] dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-100/70 dark:hover:bg-blue-950/50 rounded-xl transition-colors cursor-pointer min-h-[44px]"
                >
                  <span>
                    {lang === 'bn' ? 'সকল পরীক্ষা দেখুন' : 'View Examinations'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
};
