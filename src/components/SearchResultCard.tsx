import React, { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  MapPin,
  Navigation,
  Printer,
  Share2,
} from 'lucide-react';
import { copy } from '../lib/i18n';
import { downloadSeatPlanPdf } from '../lib/pdfExport';
import { buildDirectionsUrl } from '../lib/seatPlanService';
import { Language, SearchResult } from '../types/seatkhoj';

interface SearchResultCardProps {
  result: SearchResult;
  lang: Language;
  onViewExam?: (slug: string) => void;
}

export const SearchResultCard: React.FC<SearchResultCardProps> = ({
  result,
  lang,
  onViewExam,
}) => {
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const t = copy[lang];

  if (!result.found) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-xl p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <p className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
              {t.resultNotFoundTitle}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {lang === 'bn'
                ? `পরীক্ষা: ${result.examination.titleBn} · অনুসন্ধানকৃত রোল: ${result.rollNumber}`
                : `Exam: ${result.examination.titleEn} · Searched Roll: ${result.rollNumber}`}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const directionsUrl = buildDirectionsUrl(
    result.centerName || '',
    result.address || '',
    result.mapsUrl,
    result.lat,
    result.lng
  );

  const handleCopyAddress = async () => {
    const text = `${result.centerName}\n${result.address}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAddr(true);
      setTimeout(() => setCopiedAddr(false), 2000);
    } catch {
      // Clipboard blocked in some contexts
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/exams/${result.examination.slug}?roll=${result.rollNumber}`;
    const shareText = `${result.examination.titleBn} — Roll: ${result.rollNumber}\nCenter: ${result.centerName}, ${result.address}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'SEATKHOJ BD Seat Plan',
          text: shareText,
          url,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${url}`);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore
    }
  };

  const hasVerifiedCoords =
    typeof result.lat === 'number' &&
    typeof result.lng === 'number' &&
    !Number.isNaN(result.lat) &&
    !Number.isNaN(result.lng);

  return (
    <div className="print-only-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
      {/* Verified Success Strip */}
      <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-emerald-50 dark:bg-emerald-950/50 border-b border-emerald-200 dark:border-emerald-900 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span className="font-bold text-sm sm:text-lg">{t.resultFoundTitle}</span>
        </div>
        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
          {t.verifiedDataBadge}
        </span>
      </div>

      <div className="p-4 sm:p-8 space-y-5 sm:space-y-6">
        {/* Candidate Roll & Examination Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
              <span>{lang === 'bn' ? result.examination.organizationBn : result.examination.organizationEn}</span>
              {result.examination.jobId && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">Job ID: {result.examination.jobId}</span>
                </>
              )}
              {result.examination.examType && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{result.examination.examType}</span>
                </>
              )}
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
              {lang === 'bn' ? result.examination.titleBn : result.examination.titleEn}
            </h3>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-5 py-3.5 shrink-0">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'প্রার্থীর রোল নম্বর' : 'Candidate Roll Number'}
            </div>
            <div className="text-2xl sm:text-3xl font-bold font-mono-num text-[#0B1F3A] dark:text-white">
              {result.rollNumber}
            </div>
          </div>
        </div>

        {/* Center & Schedule Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                {lang === 'bn' ? 'পরীক্ষাকেন্দ্রের নাম' : 'Examination Center'}
              </div>
              <div className="text-xl sm:text-2xl font-bold text-[#0B1F3A] dark:text-white flex items-start gap-2.5">
                <MapPin className="w-6 h-6 text-[#0D9488] shrink-0 mt-0.5" />
                <span>{result.centerName}</span>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                {lang === 'bn' ? 'সম্পূর্ণ ঠিকানা' : 'Complete Address'}
              </div>
              <p className="text-base text-slate-700 dark:text-slate-200 leading-relaxed">
                {result.address}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'পরীক্ষার তারিখ' : 'Exam Date'}</span>
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {result.examination.examDate || (lang === 'bn' ? 'নির্ধারিত নয়' : 'TBA')}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'পরীক্ষার সময়' : 'Exam Time'}</span>
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {result.examination.examTime || (lang === 'bn' ? 'নির্ধারিত নয়' : 'TBA')}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1">
                  <FileText className="w-3.5 h-3.5" />
                  <span>
                    {result.matchType === 'individual'
                      ? lang === 'bn'
                        ? 'কক্ষ নম্বর'
                        : 'Room Assignment'
                      : lang === 'bn'
                        ? 'রোল পরিসীমা'
                        : 'Roll Range'}
                  </span>
                </div>
                <div className="text-sm font-semibold font-mono-num text-slate-900 dark:text-slate-100">
                  {result.matchType === 'individual'
                    ? result.roomNumber || String(result.rollNumber)
                    : `${result.rollStart} – ${result.rollEnd}`}
                </div>
              </div>
            </div>

            {(result.instructions || result.examination.instructionsBn) && (
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {lang === 'bn' ? 'প্রার্থীদের জন্য নির্দেশাবলি' : 'Candidate Instructions'}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {result.instructions && (
                    <span className="block font-medium text-slate-800 dark:text-slate-200 mb-1">
                      {result.instructions}
                    </span>
                  )}
                  {lang === 'bn'
                    ? result.examination.instructionsBn
                    : result.examination.instructionsEn || result.examination.instructionsBn}
                </p>
              </div>
            )}
          </div>

          {/* Map Preview (only rendered when verified coordinates exist) + Directions CTA */}
          <div className="flex flex-col justify-between gap-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            {hasVerifiedCoords ? (
              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'কেন্দ্রের অবস্থান মানচিত্র' : 'Center Location Map'}
                </div>
                <div className="w-full h-44 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-200 dark:bg-slate-800">
                  <iframe
                    title={`Map for ${result.centerName}`}
                    className="w-full h-full border-0"
                    loading="lazy"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${(result.lng! - 0.008).toFixed(5)},${(result.lat! - 0.006).toFixed(5)},${(result.lng! + 0.008).toFixed(5)},${(result.lat! + 0.006).toFixed(5)}&layer=mapnik&marker=${result.lat},${result.lng}`}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2 py-4">
                <div className="w-10 h-10 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-[#0D9488] flex items-center justify-center">
                  <MapPin className="w-5 h-5" />
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {result.centerName}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {result.address}
                </p>
              </div>
            )}

            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="no-print w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold rounded-lg transition-colors min-h-[44px]"
            >
              <Navigation className="w-4 h-4 shrink-0" />
              <span>{t.directionsBtn}</span>
            </a>
          </div>
        </div>

        {/* Action Buttons — 2x2 grid on mobile, inline flex on desktop */}
        <div className="no-print pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={handleCopyAddress}
              className="inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-[0.98] rounded-xl transition-all min-h-[44px] cursor-pointer whitespace-nowrap"
            >
              {copiedAddr ? <Check className="w-4 h-4 text-emerald-600 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
              <span className="truncate">{copiedAddr ? t.copiedAddress : t.copyAddressBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-[0.98] rounded-xl transition-all min-h-[44px] cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.printResultBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => downloadSeatPlanPdf(result)}
              className="inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] active:scale-[0.98] rounded-xl transition-all min-h-[44px] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.downloadPdfBtn}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-[0.98] rounded-xl transition-all min-h-[44px] cursor-pointer whitespace-nowrap"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-600 shrink-0" /> : <Share2 className="w-4 h-4 shrink-0" />}
              <span className="truncate">{copiedLink ? t.copiedLink : t.shareResultBtn}</span>
            </button>
          </div>

          {onViewExam && (
            <button
              type="button"
              onClick={() => onViewExam(result.examination.slug)}
              className="w-full sm:w-auto sm:ml-auto text-center text-sm font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline min-h-[44px] px-2 cursor-pointer whitespace-nowrap"
            >
              {lang === 'bn' ? 'সকল কেন্দ্রের তালিকা দেখুন →' : 'View Full Center List →'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
