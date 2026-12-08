import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  Navigation,
  Search,
} from 'lucide-react';
import { copy, normalizeRollInput } from '../lib/i18n';
import {
  buildDirectionsUrl,
  fetchExamDocuments,
  fetchExaminationBySlug,
  fetchExamRanges,
  searchRollNumber,
} from '../lib/seatPlanService';
import {
  Examination,
  Language,
  SearchResult,
  SeatPlanRange,
  UploadedDocument,
} from '../types/seatkhoj';
import { SearchResultCard } from './SearchResultCard';

interface ExamDetailPageProps {
  slug: string;
  initialRoll?: string;
  lang: Language;
  onNavigate: (path: string) => void;
}

export const ExamDetailPage: React.FC<ExamDetailPageProps> = ({
  slug,
  initialRoll,
  lang,
  onNavigate,
}) => {
  const t = copy[lang];
  const resultRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState<Examination | null>(null);
  const [ranges, setRanges] = useState<SeatPlanRange[]>([]);
  const [docs, setDocs] = useState<UploadedDocument[]>([]);
  const [rollInput, setRollInput] = useState(initialRoll || '');
  const [centerQuery, setCenterQuery] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);

  const filteredRanges = useMemo(() => {
    const q = centerQuery.trim().toLowerCase();
    if (!q) return ranges;
    return ranges.filter((r) => {
      const hay = `${r.centerName} ${r.address} ${r.instructions || ''} ${r.rollStart} ${r.rollEnd}`.toLowerCase();
      return hay.includes(q);
    });
  }, [ranges, centerQuery]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setResult(null);
    setFormError(null);
    setCenterQuery('');

    (async () => {
      const foundExam = await fetchExaminationBySlug(slug);
      if (!active) return;
      setExam(foundExam);

      if (foundExam) {
        document.title = `${foundExam.titleBn} | SEATKHOJ BD`;
        const [rList, dList] = await Promise.all([
          fetchExamRanges(foundExam.id),
          fetchExamDocuments(foundExam.id),
        ]);
        if (!active) return;
        setRanges(rList);
        setDocs(dList);

        if (initialRoll) {
          const norm = normalizeRollInput(initialRoll);
          const rollNum = Number(norm);
          if (norm && Number.isInteger(rollNum) && rollNum > 0) {
            setRollInput(norm);
            const res = await searchRollNumber(foundExam, rollNum);
            if (active) setResult(res);
          }
        }
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [slug, initialRoll]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam) return;
    setFormError(null);
    const normalized = normalizeRollInput(rollInput);
    const rollNum = Number(normalized);
    if (!normalized || !Number.isInteger(rollNum) || rollNum <= 0) {
      setFormError(t.invalidRollError);
      return;
    }

    setSearching(true);
    try {
      const res = await searchRollNumber(exam, rollNum);
      setResult(res);
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    } finally {
      setSearching(false);
    }
  };

  if (loading) {
    return (
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#1D4ED8]" />
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          {lang === 'bn' ? 'পরীক্ষার তথ্য লোড হচ্ছে...' : 'Loading examination details...'}
        </p>
      </main>
    );
  }

  if (!exam) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          {lang === 'bn' ? 'পরীক্ষাটি খুঁজে পাওয়া যায়নি' : 'Examination Not Found'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {lang === 'bn'
            ? 'এই পরীক্ষার লিঙ্কটি সঠিক নয় অথবা আসনবিন্যাস এখনো প্রকাশিত হয়নি।'
            : 'The requested examination link is invalid or not published yet.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/exams')}
          className="px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-semibold rounded-lg cursor-pointer"
        >
          {t.viewAllExams}
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
      <button
        type="button"
        onClick={() => onNavigate('/exams')}
        className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white min-h-[40px] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{lang === 'bn' ? 'সকল পরীক্ষায় ফিরে যান' : 'Back to All Examinations'}</span>
      </button>

      {/* Exam Overview Header */}
      <section className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-8 space-y-5 sm:space-y-6">
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{lang === 'bn' ? exam.categoryNameBn : exam.categoryNameEn}</span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'bn' ? exam.organizationBn : exam.organizationEn}</span>
            {exam.jobId && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num break-all">ID: {exam.jobId}</span>
              </>
            )}
            {exam.examType && (
              <>
                <span aria-hidden="true">·</span>
                <span>{exam.examType}</span>
              </>
            )}
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-snug">
            {lang === 'bn' ? exam.titleBn : exam.titleEn}
          </h1>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'পরীক্ষার তারিখ' : 'Exam Date'}</span>
            </div>
            <div className="font-semibold text-slate-900 dark:text-white">
              {exam.examDate || (lang === 'bn' ? 'শীঘ্রই' : 'TBA')}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1">
              <Clock className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'পরীক্ষার সময়' : 'Exam Time'}</span>
            </div>
            <div className="font-semibold text-slate-900 dark:text-white">
              {exam.examTime || (lang === 'bn' ? 'শীঘ্রই' : 'TBA')}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              {lang === 'bn' ? 'মোট কেন্দ্র' : 'Total Centers'}
            </div>
            <div className="font-bold font-mono-num text-slate-900 dark:text-white">
              {ranges.length || exam.totalCenters}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              {lang === 'bn' ? 'অফিসিয়াল ওয়েবসাইট' : 'Official Source'}
            </div>
            {exam.officialWebsiteUrl ? (
              <a
                href={exam.officialWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline truncate max-w-full"
              >
                <span className="truncate">{exam.officialWebsiteUrl.replace(/^https?:\/\//, '')}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            ) : (
              <span className="text-slate-500">N/A</span>
            )}
          </div>
        </div>

        {/* Direct Roll Search Box (No need to re-select exam) */}
        <form
          onSubmit={handleSearch}
          className="pt-5 border-t border-slate-100 dark:border-slate-800 space-y-3"
        >
          <label
            htmlFor="exam-detail-roll"
            className="block text-sm font-bold text-slate-800 dark:text-slate-200"
          >
            {lang === 'bn'
              ? 'এই পরীক্ষার জন্য সরাসরি রোল নম্বর অনুসন্ধান করুন'
              : 'Search Roll Number Directly for This Examination'}
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="exam-detail-roll"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={rollInput}
              onChange={(e) => {
                setRollInput(e.target.value);
                setFormError(null);
              }}
              placeholder={t.rollPlaceholder}
              className="flex-1 h-12 sm:h-13 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-lg font-mono-num font-semibold text-slate-900 dark:text-white placeholder:font-sans placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
            <button
              type="submit"
              disabled={searching}
              className="h-12 sm:h-13 px-7 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] active:scale-[0.99] text-white font-bold text-base inline-flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
            >
              {searching ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
              <span>{t.searchButton}</span>
            </button>
          </div>
          {formError && (
            <div className="flex items-center gap-2 text-sm text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
        </form>
      </section>

      {/* Search Result */}
      {result && (
        <div ref={resultRef} className="scroll-mt-16">
          <SearchResultCard result={result} lang={lang} />
        </div>
      )}

      {/* Official Instructions & PDF Reference */}
      {(exam.instructionsBn || exam.officialPdfName || exam.officialPdfUrl || docs.length > 0) && (
        <section className="no-print grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'পরীক্ষার্থীদের জন্য গুরুত্বপূর্ণ নির্দেশাবলি' : 'Important Candidate Instructions'}
            </h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {lang === 'bn'
                ? exam.instructionsBn || exam.instructionsEn
                : exam.instructionsEn || exam.instructionsBn}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#1D4ED8]" />
              <span>{lang === 'bn' ? 'অফিসিয়াল ডকুমেন্ট ও সূত্র' : 'Official Source & Documents'}</span>
            </h2>
            {exam.officialPdfName && (
              <div className="text-xs font-mono-num text-slate-600 dark:text-slate-400 break-all">
                {exam.officialPdfName}
              </div>
            )}
            {docs.map((docItem) => (
              <div key={docItem.id} className="text-xs text-slate-600 dark:text-slate-400 flex items-center justify-between gap-2">
                <span className="truncate">{docItem.fileName}</span>
                {docItem.sourceUrl && (
                  <a
                    href={docItem.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#1D4ED8] hover:underline shrink-0"
                  >
                    PDF
                  </a>
                )}
              </div>
            ))}
            {(exam.officialPdfUrl || exam.circularUrl || exam.officialWebsiteUrl) && (
              <a
                href={exam.officialPdfUrl || exam.circularUrl || exam.officialWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0B1F3A] dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors min-h-[40px]"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{lang === 'bn' ? 'অফিসিয়াল ওয়েবসাইট / বিজ্ঞপ্তি দেখুন' : 'View Official Circular / Portal'}</span>
              </a>
            )}
          </div>
        </section>
      )}

      {/* Official Notice Pages Gallery */}
      {exam.officialNoticeImages && exam.officialNoticeImages.length > 0 && (
        <section className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'অফিসিয়াল বিজ্ঞপ্তির মূল কপি' : 'Official Seat Plan Notice Pages'}
            </h2>
            <span className="text-xs font-mono-num text-slate-500">
              {exam.officialNoticeImages.length} {lang === 'bn' ? 'পৃষ্ঠা' : 'pages'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {exam.officialNoticeImages.map((imgSrc, idx) => (
              <a
                key={imgSrc}
                href={imgSrc}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-[#1D4ED8] transition-colors"
              >
                <img
                  src={imgSrc}
                  alt={`${exam.titleEn} Notice Page ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto object-contain"
                />
                <div className="px-4 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <span>
                    {lang === 'bn' ? `বিজ্ঞপ্তি পৃষ্ঠা ${idx + 1}` : `Notice Page ${idx + 1}`}
                  </span>
                  <span className="text-[#1D4ED8] dark:text-blue-400">
                    {lang === 'bn' ? 'বড় করে দেখুন ↗' : 'Open Full Size ↗'}
                  </span>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Full Center Directory — Responsive Cards on Mobile + Table on Desktop */}
      <section className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'পরীক্ষাকেন্দ্র ও রোল পরিসীমা তালিকা' : 'Examination Centers & Roll Ranges'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'bn'
                ? `${filteredRanges.length} / ${ranges.length} টি কেন্দ্র`
                : `${filteredRanges.length} of ${ranges.length} verified centers`}
            </p>
          </div>

          {ranges.length > 3 && (
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={centerQuery}
                onChange={(e) => setCenterQuery(e.target.value)}
                placeholder={lang === 'bn' ? 'কেন্দ্র বা এলাকা খুঁজুন...' : 'Filter centers or area...'}
                className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>
          )}
        </div>

        {ranges.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'এই পরীক্ষার কেন্দ্র তালিকা এখনো প্রকাশিত হয়নি।'
              : 'Seat plan centers have not been published for this examination yet.'}
          </div>
        ) : filteredRanges.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'খোঁজা নাম বা ঠিকানায় কোনো কেন্দ্র পাওয়া যায়নি।'
              : 'No centers matched your filter.'}
          </div>
        ) : (
          <>
            {/* Mobile Card List (No cramped horizontal scroll) */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRanges.map((r) => (
                <div key={r.id} className="p-4 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#0D9488] shrink-0 mt-1" />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {r.centerName}
                      </h3>
                      {r.instructions && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {r.instructions}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-slate-800/50 rounded-xl p-2.5 border border-slate-200/70 dark:border-slate-800">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">
                        {lang === 'bn' ? 'রোল পরিসীমা' : 'Roll Range'}
                      </span>
                      <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                        {r.rollStart} – {r.rollEnd}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">
                        {lang === 'bn' ? 'পরীক্ষার্থী' : 'Candidates'}
                      </span>
                      <span className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                        {r.candidateCount.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {r.address}
                  </p>

                  <a
                    href={buildDirectionsUrl(r.centerName, r.address, r.mapsUrl, r.lat, r.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0D9488] bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900 rounded-xl min-h-[42px] active:scale-[0.99] transition-transform"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>{t.directionsBtn}</span>
                  </a>
                </div>
              ))}
            </div>

            {/* Desktop Tabular Directory */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <th className="py-3.5 px-5">{lang === 'bn' ? 'কেন্দ্রের নাম' : 'Center Name'}</th>
                    <th className="py-3.5 px-4">{lang === 'bn' ? 'রোল শুরু' : 'Roll Start'}</th>
                    <th className="py-3.5 px-4">{lang === 'bn' ? 'রোল শেষ' : 'Roll End'}</th>
                    <th className="py-3.5 px-4">{lang === 'bn' ? 'পরীক্ষার্থী' : 'Candidates'}</th>
                    <th className="py-3.5 px-5">{lang === 'bn' ? 'ঠিকানা ও ম্যাপ' : 'Address & Map'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredRanges.map((r) => (
                    <tr
                      key={r.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-4 px-5 font-semibold text-slate-900 dark:text-white">
                        <div className="flex items-start gap-2">
                          <MapPin className="w-4 h-4 text-[#0D9488] shrink-0 mt-1" />
                          <div>
                            <div>{r.centerName}</div>
                            {r.instructions && (
                              <div className="text-xs font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                                {r.instructions}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 font-mono-num text-slate-700 dark:text-slate-200">
                        {r.rollStart}
                      </td>
                      <td className="py-4 px-4 font-mono-num text-slate-700 dark:text-slate-200">
                        {r.rollEnd}
                      </td>
                      <td className="py-4 px-4 font-mono-num text-slate-600 dark:text-slate-300">
                        {r.candidateCount.toLocaleString()}
                      </td>
                      <td className="py-4 px-5 text-slate-600 dark:text-slate-300">
                        <div className="space-y-1.5">
                          <div>{r.address}</div>
                          <a
                            href={buildDirectionsUrl(r.centerName, r.address, r.mapsUrl, r.lat, r.lng)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:underline"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            <span>{t.directionsBtn}</span>
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </main>
  );
};
