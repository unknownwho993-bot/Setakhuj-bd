import { Language } from '../types/seatkhoj';

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function normalizeRollInput(raw: string): string {
  let out = '';
  for (const ch of raw.trim()) {
    const bnIndex = BENGALI_DIGITS.indexOf(ch);
    if (bnIndex !== -1) {
      out += String(bnIndex);
    } else if (ch >= '0' && ch <= '9') {
      out += ch;
    }
  }
  return out;
}

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

export function formatRollDisplay(value: number, lang: Language): string {
  return lang === 'bn' ? String(value) : String(value);
}

export const copy = {
  bn: {
    brand: 'SEATKHOJ BD',
    tagline: 'আপনার পরীক্ষার কেন্দ্র, এক ক্লিকেই।',
    navHome: 'হোম',
    navExams: 'সকল পরীক্ষা',
    navCategories: 'ক্যাটাগরি',
    navInfo: 'গুরুত্বপূর্ণ তথ্য',
    navAbout: 'আমাদের সম্পর্কে',
    navAdmin: 'অ্যাডমিন',
    heroHeadline: 'আপনার পরীক্ষার কেন্দ্র কোথায়?',
    heroSubheadline:
      'রোল নম্বর দিয়ে সহজেই খুঁজে নিন আপনার পরীক্ষার কেন্দ্র, ঠিকানা ও প্রয়োজনীয় তথ্য।',
    selectExamLabel: 'পরীক্ষা নির্বাচন করুন',
    selectExamPlaceholder: 'একটি পরীক্ষা বাছাই করুন...',
    rollLabel: 'রোল নম্বর',
    rollPlaceholder: 'এখানে রোল নম্বর লিখুন',
    searchButton: 'কেন্দ্র খুঁজুন',
    searching: 'কেন্দ্র খোঁজা হচ্ছে...',
    selectExamError: 'অনুগ্রহ করে প্রথমে একটি পরীক্ষা নির্বাচন করুন।',
    invalidRollError: 'অনুগ্রহ করে সঠিক সংখ্যাসূচক রোল নম্বর লিখুন।',
    resultFoundTitle: 'আপনার পরীক্ষার কেন্দ্র পাওয়া গেছে!',
    resultNotFoundTitle:
      'দুঃখিত! এই রোল নম্বরের জন্য কোনো পরীক্ষাকেন্দ্র পাওয়া যায়নি। অনুগ্রহ করে রোল নম্বর এবং পরীক্ষার নাম যাচাই করুন।',
    latestSeatPlans: 'সর্বশেষ প্রকাশিত সিট প্ল্যান',
    browseCategories: 'ক্যাটাগরি অনুযায়ী পরীক্ষা খুঁজুন',
    upcomingExams: 'আসন্ন পরীক্ষাসমূহ',
    viewAllExams: 'সকল পরীক্ষা দেখুন',
    searchSeatPlanBtn: 'সিট প্ল্যান খুঁজুন',
    viewDetailsBtn: 'বিস্তারিত দেখুন',
    directionsBtn: 'কেন্দ্রে যাওয়ার দিকনির্দেশনা',
    copyAddressBtn: 'ঠিকানা কপি করুন',
    copiedAddress: 'ঠিকানা কপি হয়েছে',
    printResultBtn: 'প্রিন্ট করুন',
    downloadPdfBtn: 'PDF ডাউনলোড',
    shareResultBtn: 'শেয়ার করুন',
    copiedLink: 'লিঙ্ক কপি হয়েছে',
    footerText: 'SEATKHOJ BD — পরীক্ষার কেন্দ্র খুঁজুন সহজেই।',
    statusPublished: 'প্রকাশিত',
    statusUpcoming: 'আসন্ন',
    statusArchived: 'পূর্ববর্তী',
    statusDraft: 'খসড়া',
    verifiedDataBadge: 'যাচাইকৃত আসনবিন্যাস',
  },
  en: {
    brand: 'SEATKHOJ BD',
    tagline: 'Your exam center, in one click.',
    navHome: 'Home',
    navExams: 'All Exams',
    navCategories: 'Categories',
    navInfo: 'Important Info',
    navAbout: 'About Us',
    navAdmin: 'Admin',
    heroHeadline: 'Where Is Your Exam Center?',
    heroSubheadline:
      'Enter your roll number to instantly find your verified examination center, full address, schedule, and directions.',
    selectExamLabel: 'Select Examination',
    selectExamPlaceholder: 'Choose an examination...',
    rollLabel: 'Roll Number',
    rollPlaceholder: 'Enter your roll number here',
    searchButton: 'Find Center',
    searching: 'Searching center...',
    selectExamError: 'Please select an examination first.',
    invalidRollError: 'Please enter a valid numeric roll number.',
    resultFoundTitle: 'Your examination center has been found!',
    resultNotFoundTitle:
      'Sorry! No examination center was found for this roll number. Please verify your roll number and selected examination.',
    latestSeatPlans: 'Latest Published Seat Plans',
    browseCategories: 'Browse Examinations by Category',
    upcomingExams: 'Upcoming Examinations',
    viewAllExams: 'View All Exams',
    searchSeatPlanBtn: 'Search Seat Plan',
    viewDetailsBtn: 'View Details',
    directionsBtn: 'Get Directions to Center',
    copyAddressBtn: 'Copy Address',
    copiedAddress: 'Address Copied',
    printResultBtn: 'Print Result',
    downloadPdfBtn: 'Download PDF',
    shareResultBtn: 'Share Result',
    copiedLink: 'Link Copied',
    footerText: 'SEATKHOJ BD — Find your exam center effortlessly.',
    statusPublished: 'Published',
    statusUpcoming: 'Upcoming',
    statusArchived: 'Archived',
    statusDraft: 'Draft',
    verifiedDataBadge: 'Verified Seat Plan',
  },
} as const;
