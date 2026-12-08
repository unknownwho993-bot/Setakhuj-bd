import React from 'react';
import { Bell, CheckCircle2, FileCheck2, Lock, MapPin, ShieldCheck } from 'lucide-react';
import { Announcement, Language } from '../types/seatkhoj';

export const ImportantInfoPage: React.FC<{
  announcements: Announcement[];
  lang: Language;
  onNavigate: (path: string) => void;
}> = ({ announcements, lang, onNavigate }) => {
  const checklistBn = [
    'পরীক্ষার দিন মূল প্রবেশপত্র (Admit Card) এবং জাতীয় পরিচয়পত্র (NID) সঙ্গে রাখুন।',
    'পরীক্ষা শুরুর অন্তত ৩০–৪৫ মিনিট পূর্বে নির্ধারিত কেন্দ্রে পৌঁছান।',
    'অনেক কেন্দ্রে একই নামের একাধিক শাখা থাকতে পারে — ম্যাপ ও পূর্ণ ঠিকানা মিলিয়ে নিন।',
    'মোবাইল ফোন, স্মার্টওয়াচ, ইলেকট্রনিক ডিভাইস বা ক্যালকুলেটর (অনুমোদিত না হলে) সাথে নেবেন না।',
  ];
  const checklistEn = [
    'Carry your printed Admit Card and original National ID (NID) on exam day.',
    'Arrive at your assigned examination center at least 30–45 minutes early.',
    'Verify the complete postal address and branch name using the Directions link.',
    'Leave mobile phones, smartwatches, and unauthorized electronics outside the hall.',
  ];

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-8 sm:space-y-10">
      <div className="space-y-1.5 sm:space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          {lang === 'bn' ? 'গুরুত্বপূর্ণ তথ্য ও সর্বশেষ নোটিশ' : 'Important Information & Notices'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
          {lang === 'bn'
            ? 'সাম্প্রতিক আসনবিন্যাস বিজ্ঞপ্তি এবং পরীক্ষার্থীদের করণীয় নির্দেশিকা।'
            : 'Latest seat plan notifications and exam-day preparation guidelines.'}
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#1D4ED8]" />
          <span>{lang === 'bn' ? 'প্রকাশিত বিজ্ঞপ্তিসমূহ' : 'Published Announcements'}</span>
        </h2>

        <div className="space-y-4">
          {announcements.map((item) => (
            <article
              key={item.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-2.5"
            >
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span>{item.publishedAt}</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#1D4ED8] dark:text-blue-400">
                  {item.type === 'alert'
                    ? lang === 'bn'
                      ? 'জরুরি বিজ্ঞপ্তি'
                      : 'Alert'
                    : lang === 'bn'
                      ? 'আপডেট'
                      : 'Update'}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? item.titleBn : item.titleEn}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'bn' ? item.bodyBn : item.bodyEn || item.bodyBn}
              </p>
              {item.examSlug && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/exams/${item.examSlug}`)}
                    className="inline-flex items-center min-h-[40px] text-sm font-semibold text-[#0D9488] hover:underline cursor-pointer"
                  >
                    {lang === 'bn' ? 'এই পরীক্ষার সিট প্ল্যান খুঁজুন →' : 'Search Seat Plan for This Exam →'}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8 space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {lang === 'bn' ? 'পরীক্ষার দিনের প্রস্তুতি তালিকা' : 'Exam-Day Checklist'}
        </h2>
        <ul className="space-y-3">
          {(lang === 'bn' ? checklistBn : checklistEn).map((line, i) => (
            <li key={i} className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
              <CheckCircle2 className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
};

export const AboutPage: React.FC<{ lang: Language; onNavigate: (path: string) => void }> = ({
  lang,
  onNavigate,
}) => {
  const pillars = [
    {
      icon: FileCheck2,
      titleBn: 'যাচাইকৃত আসনবিন্যাস',
      titleEn: 'Verified Seat Plans Only',
      bodyBn:
        'দীর্ঘ PDF ফাইল ডাউনলোড বা স্ক্রল করার ঝামেলা ছাড়াই শুধুমাত্র যাচাইকৃত সরকারি ও প্রাতিষ্ঠানিক সিট প্ল্যান থেকে সঠিক কেন্দ্র প্রদর্শন করা হয়।',
      bodyEn:
        'Every search result is matched strictly against administrator-verified official examination datasets — never guessed.',
    },
    {
      icon: MapPin,
      titleBn: 'সঠিক ঠিকানা ও দিকনির্দেশনা',
      titleEn: 'Accurate Addresses & Maps',
      bodyBn:
        'প্রতিটি কেন্দ্রের সম্পূর্ণ ঠিকানা ও এক ক্লিকে Google Maps দিকনির্দেশনার মাধ্যমে পরীক্ষার্থীরা সহজেই গন্তব্যে পৌঁছাতে পারেন।',
      bodyEn:
        'Full postal addresses and one-click Google Maps navigation help candidates reach the right campus on time.',
    },
    {
      icon: Lock,
      titleBn: 'গোপনীয়তা ও সুরক্ষা',
      titleEn: 'Privacy-First Architecture',
      bodyBn:
        'পরীক্ষার্থীর কোনো ব্যক্তিগত তথ্য বা রোল নম্বর পাবলিকভাবে সংরক্ষণ বা প্রদর্শন করা হয় না।',
      bodyEn:
        'We never collect or expose private candidate personal details or publicize individual roll searches.',
    },
    {
      icon: ShieldCheck,
      titleBn: 'আধুনিক ও মোবাইল-বান্ধব',
      titleEn: 'Mobile-First & Instant',
      bodyBn:
        'যেকোনো স্মার্টফোন বা কম্পিউটার থেকে দ্রুত ও নির্ভুলভাবে রোল নম্বর সার্চ করার জন্য অপ্টিমাইজড।',
      bodyEn:
        'Built for rapid lookup on mobile networks across Bangladesh with indexed roll-range queries.',
    },
  ];

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-8 sm:space-y-10">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-10 space-y-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          {lang === 'bn' ? 'SEATKHOJ BD সম্পর্কে' : 'About SEATKHOJ BD'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
          {lang === 'bn'
            ? 'SEATKHOJ BD (সিটখোঁজ বিডি) হলো বাংলাদেশের সকল সরকারি চাকরি, ব্যাংক, বিশ্ববিদ্যালয়, মেডিকেল, ইঞ্জিনিয়ারিং এবং শিক্ষক নিয়োগ পরীক্ষার কেন্দ্রীয় স্মার্ট সিট প্ল্যান সার্চ প্ল্যাটফর্ম। আমাদের লক্ষ্য পরীক্ষার্থীদের সময় বাঁচানো এবং এক ক্লিকেই সঠিক পরীক্ষাকেন্দ্র খুঁজে পেতে সহায়তা করা।'
            : 'SEATKHOJ BD is a centralized examination seat plan search platform for Bangladesh covering government jobs, banking, university admissions, medical, engineering, and teacher recruitment exams.'}
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="w-full sm:w-auto px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-semibold rounded-xl hover:bg-[#132F54] transition-colors cursor-pointer min-h-[44px]"
          >
            {lang === 'bn' ? 'সিট প্ল্যান খুঁজুন' : 'Search Seat Plan'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {pillars.map((p, idx) => {
          const Icon = p.icon;
          return (
            <div
              key={idx}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-3"
            >
              <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0D9488] flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? p.titleBn : p.titleEn}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {lang === 'bn' ? p.bodyBn : p.bodyEn}
              </p>
            </div>
          );
        })}
      </div>
    </main>
  );
};
