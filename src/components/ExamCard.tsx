import React from 'react';
import { ArrowRight, Calendar, CheckCircle2, Clock, Archive } from 'lucide-react';
import { copy } from '../lib/i18n';
import { Examination, Language } from '../types/seatkhoj';

interface ExamCardProps {
  exam: Examination;
  lang: Language;
  onSelectExam: (slug: string) => void;
}

export const ExamCard: React.FC<ExamCardProps> = ({ exam, lang, onSelectExam }) => {
  const t = copy[lang];

  const statusMeta = {
    published: {
      label: t.statusPublished,
      icon: CheckCircle2,
      textClass: 'text-emerald-700 dark:text-emerald-400',
    },
    upcoming: {
      label: t.statusUpcoming,
      icon: Clock,
      textClass: 'text-amber-700 dark:text-amber-400',
    },
    archived: {
      label: t.statusArchived,
      icon: Archive,
      textClass: 'text-slate-500 dark:text-slate-400',
    },
    draft: {
      label: t.statusDraft,
      icon: Clock,
      textClass: 'text-slate-500 dark:text-slate-400',
    },
  }[exam.status];

  const StatusIcon = statusMeta.icon;

  return (
    <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5 hover:border-[#1D4ED8]/50 dark:hover:border-blue-500/50 transition-colors">
      <div className="space-y-2.5 sm:space-y-3">
        {/* Clean unboxed 1-line metadata kicker */}
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
            {lang === 'bn' ? exam.organizationBn : exam.organizationEn}
          </span>
          <span className={`inline-flex items-center gap-1 font-semibold ${statusMeta.textClass} shrink-0 whitespace-nowrap`}>
            <StatusIcon className="w-3.5 h-3.5" />
            <span>{statusMeta.label}</span>
          </span>
        </div>

        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
          <a
            href={`/exams/${exam.slug}`}
            onClick={(e) => {
              e.preventDefault();
              onSelectExam(exam.slug);
            }}
            className="hover:text-[#1D4ED8] dark:hover:text-blue-400 transition-colors"
          >
            {lang === 'bn' ? exam.titleBn : exam.titleEn}
          </a>
        </h3>

        {/* Unboxed typographic metadata row */}
        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>{lang === 'bn' ? exam.categoryNameBn : exam.categoryNameEn}</span>
          {exam.jobId && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num break-all">ID: {exam.jobId}</span>
            </>
          )}
          {exam.seatPlanPublishedDate && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {lang === 'bn' ? 'প্রকাশ:' : 'Published:'} {exam.seatPlanPublishedDate}
              </span>
            </>
          )}
        </div>

        {/* Date & Time line */}
        <div className="pt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
          {exam.examDate && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
              <span>{exam.examDate}</span>
            </span>
          )}
          {exam.examTime && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
              <span>{exam.examTime}</span>
            </span>
          )}
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
          {exam.totalCenters > 0
            ? lang === 'bn'
              ? `${exam.totalCenters}টি কেন্দ্র · ${exam.totalCandidates.toLocaleString()} জন`
              : `${exam.totalCenters} Centers · ${exam.totalCandidates.toLocaleString()}`
            : lang === 'bn'
              ? 'কেন্দ্র প্রকাশিতব্য'
              : 'Centers TBA'}
        </span>

        <button
          type="button"
          onClick={() => onSelectExam(exam.slug)}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0B1F3A] dark:bg-[#1D4ED8] hover:bg-[#132F54] dark:hover:bg-[#1E40AF] active:scale-[0.99] rounded-xl transition-all min-h-[44px] cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{exam.status === 'published' ? t.searchSeatPlanBtn : t.viewDetailsBtn}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </article>
  );
};
