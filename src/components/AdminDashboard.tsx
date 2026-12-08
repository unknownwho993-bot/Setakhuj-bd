import React, { useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { readSheet } from 'read-excel-file/browser';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Megaphone,
  Plus,
  RefreshCw,
  ScanText,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { auth, googleAuthProvider, PRIMARY_ADMIN_EMAIL } from '../lib/firebase';
import { normalizeRollInput } from '../lib/i18n';
import {
  bulkImportSeatPlanRanges,
  checkFirestoreSeeded,
  deleteAnnouncement,
  deleteExamination,
  deleteIndividualSeat,
  deleteSeatPlanRange,
  fetchAdminActivityLogs,
  fetchAllExaminationsAdmin,
  fetchAnnouncements,
  fetchCategories,
  fetchExamIndividualSeats,
  fetchExamRanges,
  saveAnnouncement,
  saveCategory,
  saveExamination,
  saveIndividualSeat,
  saveSeatPlanRange,
  seedFirestoreDatabase,
  slugifyId,
  syncNewVerifiedExamsToFirestore,
  validateSeatPlanRanges,
} from '../lib/seatPlanService';
import {
  AdminActivityLog,
  Announcement,
  Category,
  ExamStatus,
  Examination,
  IndividualSeat,
  Language,
  OcrExtractionResult,
  SeatPlanRange,
} from '../types/seatkhoj';

interface AdminDashboardProps {
  user: User | null;
  lang: Language;
  onDataChanged: () => void;
  onUserReloaded?: () => void;
}

type AdminTab = 'overview' | 'exams' | 'seat-plans' | 'categories' | 'announcements';
type UploadMethod = 'manual' | 'csv' | 'ocr' | 'individual';

interface DraftRangeRow {
  centerName: string;
  address: string;
  rollStart: number;
  rollEnd: number;
  candidateCount: number;
  mapsUrl?: string;
  instructions?: string;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  lang,
  onDataChanged,
  onUserReloaded,
}) => {
  const isAuthorizedAdmin =
    Boolean(user?.emailVerified) &&
    user?.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfoMsg, setAuthInfoMsg] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [verificationResending, setVerificationResending] = useState(false);
  const [verificationChecking, setVerificationChecking] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [isSeeded, setIsSeeded] = useState<boolean>(true);
  const [seeding, setSeeding] = useState(false);

  const [exams, setExams] = useState<Examination[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [searchStats, setSearchStats] = useState<{
    totalSearches: number;
    foundCount: number;
    notFoundCount: number;
  }>({ totalSearches: 0, foundCount: 0, notFoundCount: 0 });

  // Exam Form State
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [examFormOpen, setExamFormOpen] = useState(false);
  const [examForm, setExamForm] = useState({
    titleBn: '',
    titleEn: '',
    organizationBn: '',
    organizationEn: '',
    categoryId: 'govt-jobs',
    jobId: '',
    examType: 'Preliminary MCQ',
    examDate: '',
    examTime: '',
    seatPlanPublishedDate: '',
    status: 'published' as ExamStatus,
    isPublished: true,
    officialWebsiteUrl: '',
    circularUrl: '',
    officialPdfUrl: '',
    officialPdfName: '',
    instructionsBn: '',
    instructionsEn: '',
  });

  // Seat Plan Manager State
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [uploadMethod, setUploadMethod] = useState<UploadMethod>('manual');
  const [examRanges, setExamRanges] = useState<SeatPlanRange[]>([]);
  const [individualSeats, setIndividualSeats] = useState<IndividualSeat[]>([]);

  // Manual Range Form
  const [editingRangeId, setEditingRangeId] = useState<string | null>(null);
  const [rangeForm, setRangeForm] = useState({
    centerName: '',
    address: '',
    rollStart: '',
    rollEnd: '',
    candidateCount: '',
    mapsUrl: '',
    lat: '',
    lng: '',
    instructions: '',
  });

  // Individual Seat Form
  const [indForm, setIndForm] = useState({
    rollNumber: '',
    centerName: '',
    address: '',
    roomNumber: '',
    mapsUrl: '',
    instructions: '',
  });

  // CSV / OCR Draft Preview Table
  const [draftRows, setDraftRows] = useState<DraftRangeRow[]>([]);
  const [draftSourceMeta, setDraftSourceMeta] = useState<{
    docType: 'csv_import' | 'seat_plan_pdf' | 'seat_plan_image';
    fileName: string;
    mimeType?: string;
  } | null>(null);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [adminConfirmedDraft, setAdminConfirmedDraft] = useState(false);
  const [ocrWarnings, setOcrWarnings] = useState<string[]>([]);
  const [ocrExamInfo, setOcrExamInfo] = useState<OcrExtractionResult['examInfo'] | null>(null);
  const [ocrProcessing, setOcrProcessing] = useState(false);

  // Category Form State
  const [catForm, setCatForm] = useState({
    id: '',
    nameBn: '',
    nameEn: '',
    descriptionBn: '',
    descriptionEn: '',
    organizationsText: '',
    sortOrder: '9',
  });

  // Announcement Form State
  const [annForm, setAnnForm] = useState({
    id: '',
    titleBn: '',
    titleEn: '',
    bodyBn: '',
    bodyEn: '',
    type: 'notice' as 'alert' | 'notice' | 'update',
    examSlug: '',
    publishedAt: new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }),
    isActive: true,
  });

  const loadAdminData = async () => {
    if (!isAuthorizedAdmin) return;
    setLoading(true);
    try {
      const [seeded, catList, examList, annList, logList, statsRes] = await Promise.all([
        checkFirestoreSeeded(),
        fetchCategories(),
        fetchAllExaminationsAdmin(),
        fetchAnnouncements(true),
        fetchAdminActivityLogs(),
        fetch('/api/analytics/stats').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      setIsSeeded(seeded);
      setCategories(catList);
      setExams(examList);
      setAnnouncements(annList);
      setLogs(logList);
      if (statsRes) {
        setSearchStats({
          totalSearches: statsRes.totalSearches || 0,
          foundCount: statsRes.foundCount || 0,
          notFoundCount: statsRes.notFoundCount || 0,
        });
      }
      if (!selectedExamId && examList.length > 0) {
        setSelectedExamId(examList[0].id);
      }
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'অ্যাডমিন ডেটা লোড করতে ব্যর্থ হয়েছে।',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [isAuthorizedAdmin]);

  useEffect(() => {
    if (!isAuthorizedAdmin || !selectedExamId) return;
    Promise.all([
      fetchExamRanges(selectedExamId),
      fetchExamIndividualSeats(selectedExamId),
    ]).then(([rList, iList]) => {
      setExamRanges(rList);
      setIndividualSeats(iList);
    });
  }, [isAuthorizedAdmin, selectedExamId]);

  const mapAuthError = (err: unknown): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';

    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return lang === 'bn'
          ? 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। পাসওয়ার্ড জানা না থাকলে নিচের "পাসওয়ার্ড রিসেট" বাটন ব্যবহার করুন।'
          : 'Invalid email or password. Use "Forgot Password" below if you need to set or reset it.';
      case 'auth/invalid-email':
        return lang === 'bn'
          ? 'অনুগ্রহ করে একটি সঠিক ইমেইল ঠিকানা লিখুন।'
          : 'Please enter a valid email address.';
      case 'auth/email-already-in-use':
        return lang === 'bn'
          ? 'এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট রয়েছে। "লগইন" মোডে গিয়ে পাসওয়ার্ড দিন অথবা "পাসওয়ার্ড রিসেট" করুন।'
          : 'An account already exists with this email. Switch to Sign In or click Forgot Password.';
      case 'auth/weak-password':
        return lang === 'bn'
          ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
          : 'Password must be at least 6 characters long.';
      case 'auth/operation-not-allowed':
        return lang === 'bn'
          ? 'Firebase Console থেকে Email/Password সাইন-ইন পদ্ধতি এখনো চালু করা হয়নি। Authentication > Sign-in method থেকে Email/Password চালু করুন।'
          : 'Email/Password sign-in is not yet enabled in Firebase Console. Enable it under Authentication > Sign-in method.';
      case 'auth/too-many-requests':
        return lang === 'bn'
          ? 'অতিরিক্ত চেষ্টার কারণে সাময়িকভাবে অনুরোধ বন্ধ রয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।'
          : 'Too many attempts. Please wait a few minutes and try again.';
      case 'auth/popup-closed-by-user':
        return lang === 'bn' ? 'সাইন-ইন পপআপ বন্ধ করা হয়েছে।' : 'Sign-in popup was closed.';
      default:
        return err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'সাইন ইন ব্যর্থ হয়েছে।'
            : 'Sign-in failed.';
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthInfoMsg(null);
    setAuthSubmitting(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleEmailPasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfoMsg(null);

    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail || !loginPassword) {
      setAuthError(
        lang === 'bn'
          ? 'অনুগ্রহ করে ইমেইল ও পাসওয়ার্ড উভয়ই লিখুন।'
          : 'Please enter both email and password.'
      );
      return;
    }

    if (authMode === 'register' && loginPassword.length < 6) {
      setAuthError(
        lang === 'bn'
          ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
          : 'Password must be at least 6 characters.'
      );
      return;
    }

    setAuthSubmitting(true);
    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, trimmedEmail, loginPassword);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, loginPassword);
        await sendEmailVerification(cred.user);
        setAuthInfoMsg(
          lang === 'bn'
            ? 'অ্যাকাউন্ট তৈরি হয়েছে এবং আপনার ইমেইলে একটি ভেরিফিকেশন লিংক পাঠানো হয়েছে।'
            : 'Account created! A verification link has been sent to your email.'
        );
      }
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    setAuthError(null);
    setAuthInfoMsg(null);
    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail) {
      setAuthError(
        lang === 'bn'
          ? 'পাসওয়ার্ড রিসেট লিংক পেতে আগে উপরে আপনার অ্যাডমিন ইমেইল লিখুন।'
          : 'Enter your admin email address above before requesting a password reset link.'
      );
      return;
    }

    setAuthSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setAuthInfoMsg(
        lang === 'bn'
          ? `পাসওয়ার্ড সেট/রিসেট করার লিংক ${trimmedEmail} ইমেইলে পাঠানো হয়েছে (ইনবক্স বা স্প্যাম ফোল্ডার চেক করুন)।`
          : `Password reset link sent to ${trimmedEmail}. Check your inbox or spam folder.`
      );
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setAuthError(null);
    setAuthInfoMsg(null);
    setVerificationResending(true);
    try {
      await sendEmailVerification(user);
      setAuthInfoMsg(
        lang === 'bn'
          ? `${user.email} ঠিকানায় নতুন ভেরিফিকেশন ইমেইল পাঠানো হয়েছে।`
          : `Verification email resent to ${user.email}.`
      );
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setVerificationResending(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!user) return;
    setAuthError(null);
    setAuthInfoMsg(null);
    setVerificationChecking(true);
    try {
      await user.reload();
      await user.getIdToken(true);
      onUserReloaded?.();
      if (!user.emailVerified) {
        setAuthError(
          lang === 'bn'
            ? 'ইমেইল এখনো ভেরিফাই হয়নি। অনুগ্রহ করে ইনবক্স থেকে ভেরিফিকেশন লিংকে ক্লিক করে আবার চেষ্টা করুন।'
            : 'Email is not verified yet. Please click the verification link in your inbox first.'
        );
      }
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setVerificationChecking(false);
    }
  };

  const handleSeedDatabase = async () => {
    if (!user) return;
    setSeeding(true);
    setBannerMsg(null);
    try {
      await seedFirestoreDatabase(user.uid, user.email || PRIMARY_ADMIN_EMAIL);
      setBannerMsg({
        type: 'success',
        text: 'যাচাইকৃত নমুনা ডেটাসেট (৮টি ক্যাটাগরি, ৫১তম বিসিএস বিশেষ ও বাংলাদেশ ব্যাংক AD ICT জব আইডি ৩২৮ সহ) সফলভাবে ডাটাবেসে সংরক্ষিত হয়েছে।',
      });
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'ডেটাবেস সিড ব্যর্থ হয়েছে।',
      });
    } finally {
      setSeeding(false);
    }
  };

  const needsBcs51Sync =
    isSeeded && !exams.some((e) => e.id === 'bpsc-51st-bcs-special-2026');

  const handleSyncNewExams = async () => {
    if (!user) return;
    setSeeding(true);
    setBannerMsg(null);
    try {
      await syncNewVerifiedExamsToFirestore(user.uid, user.email || PRIMARY_ADMIN_EMAIL);
      setBannerMsg({
        type: 'success',
        text: '৫১তম বি.সি.এস. (বিশেষ) পরীক্ষা-২০২৬ (২৫টি কেন্দ্র ও ৪৪,৬৩৪ পরীক্ষার্থী) সফলভাবে Firestore ডাটাবেসে সিঙ্ক হয়েছে।',
      });
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'নতুন পরীক্ষা সিঙ্ক করা যায়নি।',
      });
    } finally {
      setSeeding(false);
    }
  };

  const draftValidation = useMemo(() => {
    if (draftRows.length === 0) return null;
    const combined = replaceExisting
      ? draftRows
      : [
          ...examRanges.map((r) => ({
            centerName: r.centerName,
            address: r.address,
            rollStart: r.rollStart,
            rollEnd: r.rollEnd,
            candidateCount: r.candidateCount,
          })),
          ...draftRows,
        ];
    return validateSeatPlanRanges(combined);
  }, [draftRows, replaceExisting, examRanges]);

  // Sign-In Gate
  if (!user) {
    return (
      <main className="max-w-md mx-auto px-4 py-10 sm:py-16">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-xl bg-[#0B1F3A] text-white flex items-center justify-center">
              <Shield className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'অ্যাডমিন লগইন' : 'Admin Dashboard Sign In'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {lang === 'bn'
                ? 'ইমেইল ও পাসওয়ার্ড অথবা অনুমোদিত Google অ্যাকাউন্ট দিয়ে ড্যাশবোর্ডে প্রবেশ করুন।'
                : 'Sign in with your administrator email & password or authorized Google account.'}
            </p>
          </div>

          {/* Mode Toggle: Login vs Create Account */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
                setAuthInfoMsg(null);
              }}
              className={`py-2 px-3 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer min-h-[40px] ${
                authMode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-[#0B1F3A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lang === 'bn' ? 'লগইন করুন' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError(null);
                setAuthInfoMsg(null);
              }}
              className={`py-2 px-3 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer min-h-[40px] ${
                authMode === 'register'
                  ? 'bg-white dark:bg-slate-900 text-[#0B1F3A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lang === 'bn' ? 'পাসওয়ার্ড সেট/নিবন্ধন' : 'Create Account'}
            </button>
          </div>

          {authError && (
            <div className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3 rounded-xl leading-relaxed">
              {authError}
            </div>
          )}

          {authInfoMsg && (
            <div className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3 rounded-xl leading-relaxed">
              {authInfoMsg}
            </div>
          )}

          <form onSubmit={handleEmailPasswordAuth} className="space-y-3.5 text-left">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {lang === 'bn' ? 'অ্যাডমিন ইমেইল' : 'Admin Email'}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="rofiqkhan333bd@gmail.com"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
                </label>
                {authMode === 'login' && (
                  <button
                    type="button"
                    onClick={handlePasswordReset}
                    disabled={authSubmitting}
                    className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {lang === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন / সেট করুন' : 'Forgot / Set Password?'}
                  </button>
                )}
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 pl-10 pr-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 px-4 bg-[#0B1F3A] hover:bg-[#132F54] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer min-h-[44px] flex items-center justify-center gap-2"
            >
              {authSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {authMode === 'login'
                  ? lang === 'bn'
                    ? 'ইমেইল ও পাসওয়ার্ড দিয়ে লগইন'
                    : 'Sign In with Email & Password'
                  : lang === 'bn'
                    ? 'অ্যাডমিন অ্যাকাউন্ট তৈরি করুন'
                    : 'Create Admin Account'}
              </span>
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            <span className="shrink mx-3 text-xs text-slate-400 font-medium">
              {lang === 'bn' ? 'অথবা' : 'OR'}
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={authSubmitting}
            className="w-full py-2.5 px-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold rounded-xl transition-colors cursor-pointer min-h-[44px]"
          >
            {lang === 'bn' ? 'Google অ্যাকাউন্ট দিয়ে সাইন ইন করুন' : 'Continue with Google'}
          </button>
        </div>
      </main>
    );
  }

  if (
    user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase() &&
    !user.emailVerified
  ) {
    return (
      <main className="max-w-lg mx-auto px-4 py-12 sm:py-16">
        <div className="bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900 rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] flex items-center justify-center">
            <Mail className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'ইমেইল ভেরিফিকেশন প্রয়োজন' : 'Verify Your Admin Email'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {lang === 'bn'
              ? `নিরাপত্তার স্বার্থে ড্যাশবোর্ডে প্রবেশের আগে আপনার ইমেইল (${user.email}) ভেরিফাই করতে হবে। অনুগ্রহ করে ইনবক্স বা স্প্যাম ফোল্ডার থেকে ভেরিফিকেশন লিংকে ক্লিক করুন।`
              : `Please verify your email (${user.email}) via the link sent to your inbox before accessing the Admin Dashboard.`}
          </p>

          {authError && (
            <div className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 p-3 rounded-xl">
              {authError}
            </div>
          )}
          {authInfoMsg && (
            <div className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 p-3 rounded-xl">
              {authInfoMsg}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleRefreshVerification}
              disabled={verificationChecking}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0B1F3A] hover:bg-[#132F54] text-white text-sm font-semibold rounded-xl cursor-pointer min-h-[44px]"
            >
              {verificationChecking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>{lang === 'bn' ? 'ভেরিফাই করেছি — রিফ্রেশ' : "I've Verified — Refresh"}</span>
            </button>
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={verificationResending}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold rounded-xl cursor-pointer min-h-[44px]"
            >
              {verificationResending && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{lang === 'bn' ? 'আবার ইমেইল পাঠান' : 'Resend Link'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => signOut(auth)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer pt-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}</span>
          </button>
        </div>
      </main>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <main className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-2xl p-8 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-amber-600 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'অ্যাডমিন অনুমোদন নেই' : 'Administrator Access Restricted'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? `আপনি (${user.email}) অনুমোদিত অ্যাডমিন হিসেবে নিবন্ধিত নন। অনুগ্রহ করে অনুমোদিত অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।`
              : `Your account (${user.email}) is not authorized for admin access.`}
          </p>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-semibold rounded-xl cursor-pointer min-h-[44px]"
          >
            <LogOut className="w-4 h-4" />
            <span>{lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}</span>
          </button>
        </div>
      </main>
    );
  }

  // Computed Admin KPIs
  const publishedCount = exams.filter((e) => e.isPublished && e.status === 'published').length;
  const upcomingCount = exams.filter((e) => e.status === 'upcoming').length;
  const totalCenters = exams.reduce((sum, e) => sum + (e.totalCenters || 0), 0);
  const totalCandidates = exams.reduce((sum, e) => sum + (e.totalCandidates || 0), 0);

  const manualValidation = validateSeatPlanRanges(
    examRanges.map((r) => ({
      centerName: r.centerName,
      address: r.address,
      rollStart: r.rollStart,
      rollEnd: r.rollEnd,
      candidateCount: r.candidateCount,
    }))
  );

  // Handlers: Examination CRUD
  const openCreateExam = () => {
    setEditingExamId(null);
    setExamForm({
      titleBn: '',
      titleEn: '',
      organizationBn: '',
      organizationEn: '',
      categoryId: categories[0]?.id || 'govt-jobs',
      jobId: '',
      examType: 'Preliminary MCQ',
      examDate: '',
      examTime: '',
      seatPlanPublishedDate: new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
      status: 'published',
      isPublished: true,
      officialWebsiteUrl: '',
      circularUrl: '',
      officialPdfUrl: '',
      officialPdfName: '',
      instructionsBn: '',
      instructionsEn: '',
    });
    setExamFormOpen(true);
  };

  const openEditExam = (exam: Examination) => {
    setEditingExamId(exam.id);
    setExamForm({
      titleBn: exam.titleBn,
      titleEn: exam.titleEn,
      organizationBn: exam.organizationBn,
      organizationEn: exam.organizationEn,
      categoryId: exam.categoryId,
      jobId: exam.jobId || '',
      examType: exam.examType || '',
      examDate: exam.examDate || '',
      examTime: exam.examTime || '',
      seatPlanPublishedDate: exam.seatPlanPublishedDate || '',
      status: exam.status,
      isPublished: exam.isPublished,
      officialWebsiteUrl: exam.officialWebsiteUrl || '',
      circularUrl: exam.circularUrl || '',
      officialPdfUrl: exam.officialPdfUrl || '',
      officialPdfName: exam.officialPdfName || '',
      instructionsBn: exam.instructionsBn || '',
      instructionsEn: exam.instructionsEn || '',
    });
    setExamFormOpen(true);
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const cat = categories.find((c) => c.id === examForm.categoryId);
    if (!cat) return;

    const baseSlug = slugifyId(
      `${examForm.titleEn || examForm.titleBn}${examForm.jobId ? `-${examForm.jobId}` : ''}`
    );
    const id = editingExamId || baseSlug || `exam-${Date.now()}`;
    const existingExam = exams.find((x) => x.id === id);

    try {
      await saveExamination(
        {
          id,
          slug: existingExam?.slug || id,
          categoryId: cat.id,
          categoryNameBn: cat.nameBn,
          categoryNameEn: cat.nameEn,
          organizationBn: examForm.organizationBn.trim(),
          organizationEn: (examForm.organizationEn || examForm.organizationBn).trim(),
          titleBn: examForm.titleBn.trim(),
          titleEn: (examForm.titleEn || examForm.titleBn).trim(),
          jobId: examForm.jobId.trim(),
          examType: examForm.examType.trim(),
          examDate: examForm.examDate.trim(),
          examTime: examForm.examTime.trim(),
          seatPlanPublishedDate: examForm.seatPlanPublishedDate.trim(),
          status: examForm.status,
          isPublished: examForm.isPublished,
          officialWebsiteUrl: examForm.officialWebsiteUrl.trim(),
          circularUrl: examForm.circularUrl.trim(),
          officialPdfUrl: examForm.officialPdfUrl.trim(),
          officialPdfName: examForm.officialPdfName.trim(),
          officialNoticeImages: existingExam?.officialNoticeImages ?? [],
          instructionsBn: examForm.instructionsBn.trim(),
          instructionsEn: examForm.instructionsEn.trim(),
          totalCenters: existingExam?.totalCenters ?? 0,
          totalCandidates: existingExam?.totalCandidates ?? 0,
          createdBy: existingExam?.createdBy || user.uid,
        },
        !editingExamId,
        user.uid,
        user.email || PRIMARY_ADMIN_EMAIL
      );
      setExamFormOpen(false);
      setBannerMsg({ type: 'success', text: 'পরীক্ষার তথ্য সফলভাবে সংরক্ষিত হয়েছে।' });
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'পরীক্ষা সংরক্ষণ করা যায়নি।',
      });
    }
  };

  const handleTogglePublish = async (exam: Examination) => {
    try {
      await saveExamination(
        {
          ...exam,
          isPublished: !exam.isPublished,
          status: !exam.isPublished ? 'published' : 'draft',
        },
        false,
        user.uid,
        user.email || PRIMARY_ADMIN_EMAIL
      );
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'স্ট্যাটাস পরিবর্তন করা যায়নি।',
      });
    }
  };

  const handleDeleteExam = async (exam: Examination) => {
    try {
      await deleteExamination(exam.id, exam.titleEn, user.uid, user.email || PRIMARY_ADMIN_EMAIL);
      setBannerMsg({ type: 'success', text: `পরীক্ষা মুছে ফেলা হয়েছে: ${exam.titleBn}` });
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'পরীক্ষা মুছা যায়নি।',
      });
    }
  };

  // Handlers: Manual Range Entry
  const handleSaveManualRange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamId) return;
    const rollStart = Number(normalizeRollInput(rangeForm.rollStart));
    const rollEnd = Number(normalizeRollInput(rangeForm.rollEnd));
    const countRaw = Number(normalizeRollInput(rangeForm.candidateCount));
    const candidateCount = countRaw > 0 ? countRaw : Math.max(0, rollEnd - rollStart + 1);

    const candidateList = [
      ...examRanges
        .filter((r) => r.id !== editingRangeId)
        .map((r) => ({
          centerName: r.centerName,
          address: r.address,
          rollStart: r.rollStart,
          rollEnd: r.rollEnd,
          candidateCount: r.candidateCount,
        })),
      {
        centerName: rangeForm.centerName,
        address: rangeForm.address,
        rollStart,
        rollEnd,
        candidateCount,
      },
    ];
    const check = validateSeatPlanRanges(candidateList);
    if (!check.isValid) {
      setBannerMsg({
        type: 'error',
        text: check.errors.map((er) => er.messageBn).join(' '),
      });
      return;
    }

    const rangeId = editingRangeId || `range-${Date.now()}`;
    try {
      await saveSeatPlanRange(
        selectedExamId,
        {
          id: rangeId,
          examId: selectedExamId,
          centerName: rangeForm.centerName,
          address: rangeForm.address,
          rollStart,
          rollEnd,
          candidateCount,
          mapsUrl: rangeForm.mapsUrl,
          lat: rangeForm.lat ? Number(rangeForm.lat) : undefined,
          lng: rangeForm.lng ? Number(rangeForm.lng) : undefined,
          instructions: rangeForm.instructions,
        },
        !editingRangeId,
        user.uid,
        user.email || PRIMARY_ADMIN_EMAIL
      );
      setEditingRangeId(null);
      setRangeForm({
        centerName: '',
        address: '',
        rollStart: '',
        rollEnd: '',
        candidateCount: '',
        mapsUrl: '',
        lat: '',
        lng: '',
        instructions: '',
      });
      setBannerMsg({ type: 'success', text: 'কেন্দ্রের রোল পরিসীমা সংরক্ষিত হয়েছে।' });
      const updatedRanges = await fetchExamRanges(selectedExamId);
      setExamRanges(updatedRanges);
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'রোল পরিসীমা সংরক্ষণ করা যায়নি।',
      });
    }
  };

  // Handler: Individual Seat Assignment
  const handleSaveIndividualSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamId) return;
    const rollNum = Number(normalizeRollInput(indForm.rollNumber));
    if (!Number.isInteger(rollNum) || rollNum <= 0) {
      setBannerMsg({ type: 'error', text: 'সঠিক রোল নম্বর দিন।' });
      return;
    }
    try {
      await saveIndividualSeat(
        selectedExamId,
        {
          examId: selectedExamId,
          rollNumber: rollNum,
          centerName: indForm.centerName,
          address: indForm.address,
          roomNumber: indForm.roomNumber,
          mapsUrl: indForm.mapsUrl,
          instructions: indForm.instructions,
        },
        user.uid,
        user.email || PRIMARY_ADMIN_EMAIL
      );
      setIndForm({
        rollNumber: '',
        centerName: '',
        address: '',
        roomNumber: '',
        mapsUrl: '',
        instructions: '',
      });
      setBannerMsg({ type: 'success', text: `রোল ${rollNum} সফলভাবে সংরক্ষিত হয়েছে।` });
      const updatedInd = await fetchExamIndividualSeats(selectedExamId);
      setIndividualSeats(updatedInd);
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'ব্যক্তিগত রোল সংরক্ষণ ব্যর্থ।',
      });
    }
  };

  // Handler: Method 2 Excel/CSV Upload
  const handleExcelCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBannerMsg(null);
    setAdminConfirmedDraft(false);
    setOcrWarnings([]);
    setOcrExamInfo(null);

    try {
      let matrix: string[][] = [];
      if (file.name.toLowerCase().endsWith('.csv')) {
        const text = await file.text();
        // Parse RFC-4180 CSV lines safely
        const lines: string[] = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < text.length; i++) {
          const ch = text[i];
          if (ch === '"') {
            if (inQuotes && text[i + 1] === '"') {
              cur += '"';
              i++;
            } else {
              inQuotes = !inQuotes;
            }
          } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
            if (cur.length > 0) lines.push(cur);
            cur = '';
          } else {
            cur += ch;
          }
        }
        if (cur.length > 0) lines.push(cur);
        matrix = lines.map((line) => {
          const cells: string[] = [];
          let cell = '';
          let q = false;
          for (let i = 0; i < line.length; i++) {
            const c = line[i];
            if (c === '"') {
              if (q && line[i + 1] === '"') {
                cell += '"';
                i++;
              } else {
                q = !q;
              }
            } else if (c === ',' && !q) {
              cells.push(cell.trim());
              cell = '';
            } else {
              cell += c;
            }
          }
          cells.push(cell.trim());
          return cells;
        });
      } else {
        const rawRows = await readSheet(file);
        matrix = rawRows.map((row) => row.map((cell) => String(cell ?? '').trim()));
      }

      if (matrix.length < 2) {
        throw new Error('Empty spreadsheet');
      }

      const headers = matrix[0].map((h) => h.toLowerCase().replace(/[^a-z]/g, ''));
      const dataRows = matrix.slice(1).filter((r) => r.some((cell) => cell.length > 0));

      const parsed: DraftRangeRow[] = dataRows.map((row) => {
        const getCol = (keys: string[]) => {
          const idx = headers.findIndex((h) => keys.includes(h));
          return idx >= 0 ? (row[idx] ?? '').trim() : '';
        };
        const centerName = getCol(['centername', 'center', 'institution', 'school', 'college']);
        const address = getCol(['address', 'location', 'centeraddress']);
        const rollStart = Number(normalizeRollInput(getCol(['rollstart', 'startroll', 'from', 'start'])));
        const rollEnd = Number(normalizeRollInput(getCol(['rollend', 'endroll', 'to', 'end'])));
        const countNum = Number(normalizeRollInput(getCol(['candidatecount', 'candidates', 'count', 'total'])));
        const mapsUrl = getCol(['mapslink', 'mapsurl', 'googlemaps', 'maplink']);

        return {
          centerName,
          address,
          rollStart: Number.isFinite(rollStart) ? rollStart : 0,
          rollEnd: Number.isFinite(rollEnd) ? rollEnd : 0,
          candidateCount:
            countNum > 0
              ? countNum
              : rollEnd >= rollStart && rollStart > 0
                ? rollEnd - rollStart + 1
                : 0,
          mapsUrl,
          instructions: '',
        };
      });

      setDraftRows(parsed);
      setDraftSourceMeta({
        docType: 'csv_import',
        fileName: file.name,
        mimeType: file.type,
      });
    } catch {
      setBannerMsg({
        type: 'error',
        text: 'Excel বা CSV ফাইল পড়া যায়নি। অনুগ্রহ করে সঠিক কলাম ফরম্যাট ব্যবহার করুন।',
      });
    }
    e.target.value = '';
  };

  const handleDownloadSampleCsv = () => {
    const csvContent = [
      'Center Name,Address,Roll Start,Roll End,Candidate Count,Maps Link',
      '"Siddheswari Girls\' High School","30, New Bailey Road, Ramna, Dhaka-1217",100001,102400,2400,',
      '"Ideal College","65, Central Road, Dhanmondi, Dhaka-1205",102401,104800,2400,',
    ].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'seatkhoj-sample-seat-plan.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Handler: Method 3 PDF/Image Gemini OCR Upload (Never Auto-Publishes!)
  const handleOcrFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setBannerMsg(null);
    setAdminConfirmedDraft(false);
    setOcrWarnings([]);
    setOcrExamInfo(null);

    if (file.size > 10 * 1024 * 1024) {
      setBannerMsg({ type: 'error', text: 'ফাইলের আকার ১০ মেগাবাইটের কম হতে হবে।' });
      return;
    }

    setOcrProcessing(true);
    try {
      const idToken = await user.getIdToken();
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || '');
          const comma = res.indexOf(',');
          resolve(comma >= 0 ? res.slice(comma + 1) : res);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const resp = await fetch('/api/ocr/extract-seat-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          fileBase64: base64,
          mimeType: file.type || 'application/pdf',
          fileName: file.name,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'OCR বিশ্লেষণ ব্যর্থ হয়েছে।');
      }

      const extracted = data as OcrExtractionResult;
      setOcrExamInfo(extracted.examInfo || null);
      setOcrWarnings(extracted.warnings || []);
      setDraftRows(
        (extracted.ranges || []).map((r) => ({
          centerName: r.centerName || '',
          address: r.address || '',
          rollStart: Number(r.rollStart) || 0,
          rollEnd: Number(r.rollEnd) || 0,
          candidateCount: Number(r.candidateCount) || 0,
          instructions: r.instructions || '',
        }))
      );
      setDraftSourceMeta({
        docType: file.type === 'application/pdf' ? 'seat_plan_pdf' : 'seat_plan_image',
        fileName: file.name,
        mimeType: file.type,
      });
      setBannerMsg({
        type: 'success',
        text: `OCR থেকে ${extracted.ranges?.length ?? 0}টি সারি শনাক্ত হয়েছে। প্রকাশের আগে প্রতিটি সারি যাচাই করুন।`,
      });
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'OCR প্রসেসিং ব্যর্থ হয়েছে।',
      });
    } finally {
      setOcrProcessing(false);
      e.target.value = '';
    }
  };

  const handleConfirmImportDraft = async () => {
    if (!selectedExamId || !draftSourceMeta || draftRows.length === 0) return;
    if (!draftValidation?.isValid) {
      setBannerMsg({
        type: 'error',
        text: 'ভ্যালিডেশন ত্রুটি রয়েছে। ইমপোর্ট করার আগে লাল চিহ্নিত ত্রুটিগুলো ঠিক করুন।',
      });
      return;
    }
    if (!adminConfirmedDraft) {
      setBannerMsg({
        type: 'error',
        text: 'অনুগ্রহ করে যাচাই নিশ্চিতকরণ বক্সে টিক দিন।',
      });
      return;
    }

    try {
      await bulkImportSeatPlanRanges(
        selectedExamId,
        draftRows,
        replaceExisting,
        draftSourceMeta,
        user.uid,
        user.email || PRIMARY_ADMIN_EMAIL
      );
      setDraftRows([]);
      setDraftSourceMeta(null);
      setOcrWarnings([]);
      setOcrExamInfo(null);
      setAdminConfirmedDraft(false);
      setBannerMsg({
        type: 'success',
        text: 'যাচাইকৃত আসনবিন্যাস সফলভাবে ডাটাবেসে সংরক্ষিত হয়েছে!',
      });
      const updatedRanges = await fetchExamRanges(selectedExamId);
      setExamRanges(updatedRanges);
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'ইমপোর্ট ব্যর্থ হয়েছে।',
      });
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = catForm.id || slugifyId(catForm.nameEn) || `cat-${Date.now()}`;
    const isNew = !categories.some((c) => c.id === id);
    const orgs = catForm.organizationsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20);

    try {
      await saveCategory(
        {
          id,
          slug: id,
          nameBn: catForm.nameBn.trim(),
          nameEn: catForm.nameEn.trim(),
          descriptionBn: catForm.descriptionBn.trim(),
          descriptionEn: catForm.descriptionEn.trim(),
          iconKey: 'layers',
          organizations: orgs,
          sortOrder: Number(catForm.sortOrder) || categories.length + 1,
        },
        isNew,
        user.uid,
        user.email || PRIMARY_ADMIN_EMAIL
      );
      setCatForm({
        id: '',
        nameBn: '',
        nameEn: '',
        descriptionBn: '',
        descriptionEn: '',
        organizationsText: '',
        sortOrder: String(categories.length + 2),
      });
      setBannerMsg({ type: 'success', text: 'ক্যাটাগরি সংরক্ষিত হয়েছে।' });
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'ক্যাটাগরি সংরক্ষণ ব্যর্থ।',
      });
    }
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = annForm.id || slugifyId(annForm.titleEn) || `notice-${Date.now()}`;
    const isNew = !announcements.some((a) => a.id === id);
    try {
      await saveAnnouncement(
        {
          id,
          titleBn: annForm.titleBn.trim(),
          titleEn: (annForm.titleEn || annForm.titleBn).trim(),
          bodyBn: annForm.bodyBn.trim(),
          bodyEn: annForm.bodyEn.trim(),
          type: annForm.type,
          examSlug: annForm.examSlug.trim(),
          publishedAt: annForm.publishedAt,
          isActive: annForm.isActive,
        },
        isNew,
        user.uid,
        user.email || PRIMARY_ADMIN_EMAIL
      );
      setAnnForm({
        id: '',
        titleBn: '',
        titleEn: '',
        bodyBn: '',
        bodyEn: '',
        type: 'notice',
        examSlug: '',
        publishedAt: new Date().toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        }),
        isActive: true,
      });
      setBannerMsg({ type: 'success', text: 'নোটিশ সংরক্ষিত হয়েছে।' });
      await loadAdminData();
      onDataChanged();
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'নোটিশ সংরক্ষণ ব্যর্থ।',
      });
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Admin Top Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'অ্যাডমিন ড্যাশবোর্ড' : 'Admin Control Dashboard'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {user.email} · {lang === 'bn' ? 'যাচাইকৃত অ্যাডমিন' : 'Verified Administrator'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isSeeded && (
            <button
              type="button"
              onClick={handleSeedDatabase}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-lg transition-colors cursor-pointer min-h-[40px]"
            >
              {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
              <span>
                {lang === 'bn'
                  ? 'নমুনা ডেটাবেস ইনিশিয়ালাইজ করুন'
                  : 'Initialize Sample Dataset'}
              </span>
            </button>
          )}
          {needsBcs51Sync && (
            <button
              type="button"
              onClick={handleSyncNewExams}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-lg transition-colors cursor-pointer min-h-[40px]"
            >
              {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
              <span>
                {lang === 'bn'
                  ? '৫১তম বিসিএস (বিশেষ) সিঙ্ক করুন'
                  : 'Sync 51st BCS (Special) to Firestore'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
          >
            <LogOut className="w-4 h-4" />
            <span>{lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl w-full sm:w-fit overflow-x-auto no-scrollbar">
        {(
          [
            ['overview', lang === 'bn' ? 'ওভারভিউ' : 'Overview'],
            ['exams', lang === 'bn' ? 'পরীক্ষা ব্যবস্থাপনা' : 'Examinations'],
            ['seat-plans', lang === 'bn' ? 'সিট প্ল্যান আপলোড' : 'Seat Plans & OCR'],
            ['categories', lang === 'bn' ? 'ক্যাটাগরি' : 'Categories'],
            ['announcements', lang === 'bn' ? 'নোটিশ' : 'Announcements'],
          ] as const
        ).map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            onClick={() => setActiveTab(tabId)}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap min-h-[40px] ${
              activeTab === tabId
                ? 'bg-white dark:bg-slate-900 text-[#0B1F3A] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {bannerMsg && (
        <div
          className={`p-4 rounded-xl border text-sm font-medium flex items-center justify-between gap-3 ${
            bannerMsg.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300'
          }`}
        >
          <span>{bannerMsg.text}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="text-xs underline cursor-pointer shrink-0"
          >
            {lang === 'bn' ? 'বন্ধ করুন' : 'Dismiss'}
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center">
          <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#1D4ED8]" />
        </div>
      ) : (
        <>
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                {[
                  { label: lang === 'bn' ? 'মোট পরীক্ষা' : 'Total Exams', val: exams.length },
                  { label: lang === 'bn' ? 'প্রকাশিত' : 'Published', val: publishedCount },
                  { label: lang === 'bn' ? 'আসন্ন' : 'Upcoming', val: upcomingCount },
                  { label: lang === 'bn' ? 'মোট কেন্দ্র' : 'Total Centers', val: totalCenters },
                  {
                    label: lang === 'bn' ? 'নিবন্ধিত পরীক্ষার্থী' : 'Candidates',
                    val: totalCandidates.toLocaleString(),
                  },
                  {
                    label: lang === 'bn' ? 'মোট সার্চ' : 'Search Requests',
                    val: searchStats.totalSearches.toLocaleString(),
                  },
                ].map((kpi, idx) => (
                  <div
                    key={idx}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</div>
                    <div className="text-2xl font-extrabold font-mono-num text-[#0B1F3A] dark:text-white mt-1">
                      {kpi.val}
                    </div>
                  </div>
                ))}
              </div>

              {!isSeeded && (
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="text-sm font-bold text-amber-900 dark:text-amber-300">
                      Firestore ডাটাবেস এখনো খালি রয়েছে
                    </h2>
                    <p className="text-xs text-amber-800 dark:text-amber-400">
                      ৫১তম বিসিএস (বিশেষ) ২০২৬, বাংলাদেশ ব্যাংক AD (ICT) Job ID 328 এবং ৮টি ক্যাটাগরি লাইভ Firestore ডাটাবেসে সংরক্ষণ করতে বাটনে ক্লিক করুন।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSeedDatabase}
                    disabled={seeding}
                    className="px-4 py-2.5 bg-[#0B1F3A] text-white text-xs font-semibold rounded-lg shrink-0 cursor-pointer"
                  >
                    {seeding ? 'ইনিশিয়ালাইজ হচ্ছে...' : 'এখনই ইনিশিয়ালাইজ করুন'}
                  </button>
                </div>
              )}

              {needsBcs51Sync && (
                <div className="bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="text-sm font-bold text-teal-900 dark:text-teal-300">
                      নতুন যাচাইকৃত পরীক্ষা সিঙ্ক করার জন্য প্রস্তুত: ৫১তম বি.সি.এস. (বিশেষ) পরীক্ষা-২০২৬
                    </h2>
                    <p className="text-xs text-teal-800 dark:text-teal-400">
                      বিদ্যমান ডাটাবেস অপরিবর্তিত রেখে ডেন্টাল ও মেডিকেল সায়েন্সের ২৫টি কেন্দ্র (৪৪,৬৩৪ পরীক্ষার্থী) ও বিজ্ঞপ্তি Firestore-এ যোগ করুন।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSyncNewExams}
                    disabled={seeding}
                    className="px-4 py-2.5 bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold rounded-lg shrink-0 cursor-pointer"
                  >
                    {seeding ? 'সিঙ্ক হচ্ছে...' : 'এখনই সিঙ্ক করুন'}
                  </button>
                </div>
              )}

              {/* Activity Logs */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? 'সাম্প্রতিক অ্যাডমিন কার্যক্রম' : 'Recent Admin Activity Logs'}
                  </h2>
                  <span className="text-xs font-mono-num text-slate-500">
                    {logs.length} {lang === 'bn' ? 'টি লগ' : 'entries'}
                  </span>
                </div>
                {logs.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    {lang === 'bn' ? 'এখনো কোনো কার্যক্রম লগ হয়নি।' : 'No activity logs recorded yet.'}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {logs.map((log) => (
                      <div key={log.id} className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div>
                          <span className="font-mono-num text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 mr-2">
                            {log.action}
                          </span>
                          <span className="text-slate-800 dark:text-slate-200">{log.summary}</span>
                        </div>
                        <span className="text-xs text-slate-500">{log.adminEmail}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: EXAMINATIONS MANAGEMENT */}
          {activeTab === 'exams' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'সকল পরীক্ষা তালিকা' : 'Manage Examinations'}
                </h2>
                <button
                  type="button"
                  onClick={openCreateExam}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0B1F3A] text-white text-sm font-semibold rounded-lg hover:bg-[#132F54] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'নতুন পরীক্ষা যোগ করুন' : 'Create Examination'}</span>
                </button>
              </div>

              {examFormOpen && (
                <form
                  onSubmit={handleSaveExam}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {editingExamId ? 'পরীক্ষা সম্পাদনা করুন' : 'নতুন পরীক্ষা তৈরি করুন'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setExamFormOpen(false)}
                      className="text-xs text-slate-500 hover:underline cursor-pointer"
                    >
                      বাতিল
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <label className="block text-xs font-semibold mb-1">পরীক্ষার শিরোনাম (বাংলা)*</label>
                      <input
                        required
                        value={examForm.titleBn}
                        onChange={(e) => setExamForm({ ...examForm, titleBn: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Examination Title (English)*</label>
                      <input
                        required
                        value={examForm.titleEn}
                        onChange={(e) => setExamForm({ ...examForm, titleEn: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">প্রতিষ্ঠান (বাংলা)*</label>
                      <input
                        required
                        value={examForm.organizationBn}
                        onChange={(e) => setExamForm({ ...examForm, organizationBn: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Organization (English)</label>
                      <input
                        value={examForm.organizationEn}
                        onChange={(e) => setExamForm({ ...examForm, organizationEn: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">ক্যাটাগরি*</label>
                      <select
                        value={examForm.categoryId}
                        onChange={(e) => setExamForm({ ...examForm, categoryId: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nameBn} ({c.nameEn})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Job ID / Circular No.</label>
                      <input
                        value={examForm.jobId}
                        onChange={(e) => setExamForm({ ...examForm, jobId: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">পরীক্ষার তারিখ</label>
                      <input
                        value={examForm.examDate}
                        onChange={(e) => setExamForm({ ...examForm, examDate: e.target.value })}
                        placeholder="e.g. 11 December 2026"
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">পরীক্ষার সময়</label>
                      <input
                        value={examForm.examTime}
                        onChange={(e) => setExamForm({ ...examForm, examTime: e.target.value })}
                        placeholder="e.g. 4:00 PM – 5:00 PM"
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">পরীক্ষার ধরন</label>
                      <input
                        value={examForm.examType}
                        onChange={(e) => setExamForm({ ...examForm, examType: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">স্ট্যাটাস</label>
                      <select
                        value={examForm.status}
                        onChange={(e) =>
                          setExamForm({
                            ...examForm,
                            status: e.target.value as ExamStatus,
                            isPublished: e.target.value !== 'draft',
                          })
                        }
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      >
                        <option value="published">Published</option>
                        <option value="upcoming">Upcoming</option>
                        <option value="archived">Archived</option>
                        <option value="draft">Draft (Unpublished)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">অফিসিয়াল ওয়েবসাইট URL</label>
                      <input
                        value={examForm.officialWebsiteUrl}
                        onChange={(e) =>
                          setExamForm({ ...examForm, officialWebsiteUrl: e.target.value })
                        }
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">অফিসিয়াল সিট প্ল্যান PDF লিংক / নাম</label>
                      <input
                        value={examForm.officialPdfUrl}
                        onChange={(e) => setExamForm({ ...examForm, officialPdfUrl: e.target.value })}
                        placeholder="https://..."
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <label className="block text-xs font-semibold mb-1">নির্দেশাবলি (বাংলা)</label>
                      <textarea
                        rows={3}
                        value={examForm.instructionsBn}
                        onChange={(e) => setExamForm({ ...examForm, instructionsBn: e.target.value })}
                        className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Instructions (English)</label>
                      <textarea
                        rows={3}
                        value={examForm.instructionsEn}
                        onChange={(e) => setExamForm({ ...examForm, instructionsEn: e.target.value })}
                        className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={examForm.isPublished}
                        onChange={(e) => setExamForm({ ...examForm, isPublished: e.target.checked })}
                      />
                      <span>পাবলিক সার্চে প্রকাশ করুন (Published)</span>
                    </label>
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      সংরক্ষণ করুন
                    </button>
                  </div>
                </form>
              )}

              {/* Exams Table */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <th className="py-3 px-4">পরীক্ষা</th>
                      <th className="py-3 px-4">ক্যাটাগরি</th>
                      <th className="py-3 px-4">তারিখ</th>
                      <th className="py-3 px-4">কেন্দ্র / রোল</th>
                      <th className="py-3 px-4">স্ট্যাটাস</th>
                      <th className="py-3 px-4 text-right">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {exams.map((exam) => (
                      <tr key={exam.id}>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {exam.titleBn}
                          </div>
                          <div className="text-xs text-slate-500">
                            {exam.organizationBn} {exam.jobId ? `· Job ID: ${exam.jobId}` : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                          {exam.categoryNameBn}
                        </td>
                        <td className="py-3.5 px-4 text-xs">{exam.examDate || 'TBA'}</td>
                        <td className="py-3.5 px-4 font-mono-num text-xs">
                          {exam.totalCenters} / {exam.totalCandidates}
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <button
                            type="button"
                            onClick={() => handleTogglePublish(exam)}
                            className={`font-semibold hover:underline cursor-pointer ${
                              exam.isPublished ? 'text-emerald-600' : 'text-amber-600'
                            }`}
                          >
                            {exam.isPublished ? 'Published' : 'Unpublished'}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedExamId(exam.id);
                              setActiveTab('seat-plans');
                            }}
                            className="text-xs font-semibold text-[#0D9488] hover:underline cursor-pointer"
                          >
                            সিট প্ল্যান
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditExam(exam)}
                            className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                          >
                            এডিট
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteExam(exam)}
                            className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                          >
                            মুছুন
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: SEAT PLAN UPLOAD & OCR MANAGER */}
          {activeTab === 'seat-plans' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex-1 max-w-xl">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                    {lang === 'bn' ? 'পরীক্ষা নির্বাচন করুন' : 'Select Target Examination'}
                  </label>
                  <select
                    value={selectedExamId}
                    onChange={(e) => {
                      setSelectedExamId(e.target.value);
                      setDraftRows([]);
                      setDraftSourceMeta(null);
                    }}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium"
                  >
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.titleBn} {ex.jobId ? `(Job ID: ${ex.jobId})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Upload Method Selector */}
                <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  {(
                    [
                      ['manual', '১. ম্যানুয়াল এন্ট্রি', Edit3],
                      ['csv', '২. Excel / CSV আপলোড', FileSpreadsheet],
                      ['ocr', '৩. PDF / ছবি OCR', ScanText],
                      ['individual', 'একক রোল অ্যাসাইন', FileText],
                    ] as const
                  ).map(([m, label, Icon]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setUploadMethod(m)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                        uploadMethod === m
                          ? 'bg-white dark:bg-slate-900 text-[#0B1F3A] dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Validation Report Banner for Existing Ranges */}
              {examRanges.length > 0 && (manualValidation.errors.length > 0 || manualValidation.warnings.length > 0) && (
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-4 space-y-1.5 text-xs">
                  <div className="font-bold text-amber-900 dark:text-amber-300">
                    আসনবিন্যাস ভ্যালিডেশন সতর্কতা:
                  </div>
                  {manualValidation.errors.map((er, i) => (
                    <div key={`e-${i}`} className="text-rose-700 dark:text-rose-400">
                      • {er.messageBn}
                    </div>
                  ))}
                  {manualValidation.warnings.map((w, i) => (
                    <div key={`w-${i}`} className="text-amber-800 dark:text-amber-300">
                      • {w.messageBn}
                    </div>
                  ))}
                </div>
              )}

              {/* METHOD 1: MANUAL ENTRY */}
              {uploadMethod === 'manual' && (
                <form
                  onSubmit={handleSaveManualRange}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
                >
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {editingRangeId ? 'কেন্দ্রের রোল পরিসীমা সম্পাদনা' : 'নতুন কেন্দ্র ও রোল পরিসীমা যোগ করুন'}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold mb-1">কেন্দ্রের নাম*</label>
                      <input
                        required
                        value={rangeForm.centerName}
                        onChange={(e) => setRangeForm({ ...rangeForm, centerName: e.target.value })}
                        placeholder="e.g. Ideal College"
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">পরীক্ষার্থীর সংখ্যা</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={rangeForm.candidateCount}
                        onChange={(e) =>
                          setRangeForm({ ...rangeForm, candidateCount: e.target.value })
                        }
                        placeholder="স্বয়ংক্রিয়ভাবে হিসাব হবে"
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-num"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block text-xs font-semibold mb-1">সম্পূর্ণ ঠিকানা*</label>
                      <input
                        required
                        value={rangeForm.address}
                        onChange={(e) => setRangeForm({ ...rangeForm, address: e.target.value })}
                        placeholder="e.g. 65, Central Road, Dhanmondi, Dhaka-1205"
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">রোল শুরু*</label>
                      <input
                        required
                        type="text"
                        inputMode="numeric"
                        value={rangeForm.rollStart}
                        onChange={(e) => setRangeForm({ ...rangeForm, rollStart: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">রোল শেষ*</label>
                      <input
                        required
                        type="text"
                        inputMode="numeric"
                        value={rangeForm.rollEnd}
                        onChange={(e) => setRangeForm({ ...rangeForm, rollEnd: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Google Maps লিংক (ঐচ্ছিক)</label>
                      <input
                        value={rangeForm.mapsUrl}
                        onChange={(e) => setRangeForm({ ...rangeForm, mapsUrl: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block text-xs font-semibold mb-1">অতিরিক্ত নির্দেশনা (ঐচ্ছিক)</label>
                      <input
                        value={rangeForm.instructions}
                        onChange={(e) => setRangeForm({ ...rangeForm, instructions: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      {editingRangeId ? 'আপডেট করুন' : 'কেন্দ্র যোগ করুন'}
                    </button>
                    {editingRangeId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRangeId(null);
                          setRangeForm({
                            centerName: '',
                            address: '',
                            rollStart: '',
                            rollEnd: '',
                            candidateCount: '',
                            mapsUrl: '',
                            lat: '',
                            lng: '',
                            instructions: '',
                          });
                        }}
                        className="text-xs text-slate-500 hover:underline cursor-pointer"
                      >
                        বাতিল
                      </button>
                    )}
                  </div>
                </form>
              )}

              {/* METHOD 2: EXCEL / CSV UPLOAD */}
              {uploadMethod === 'csv' && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        Excel (.xlsx) বা CSV ফাইল থেকে বাল্ক আসনবিন্যাস আপলোড
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        প্রয়োজনীয় কলাম: Center Name, Address, Roll Start, Roll End, Candidate Count, Maps Link
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadSampleCsv}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>স্যাম্পল CSV ডাউনলোড</span>
                    </button>
                  </div>

                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 cursor-pointer hover:border-[#1D4ED8] transition-colors">
                    <Upload className="w-8 h-8 text-[#1D4ED8] mb-2" />
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Excel (.xlsx, .xls) অথবা CSV ফাইল নির্বাচন করুন
                    </span>
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls"
                      onChange={handleExcelCsvFile}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {/* METHOD 3: PDF / IMAGE OCR WITH MANDATORY ADMIN REVIEW */}
              {uploadMethod === 'ocr' && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      অফিসিয়াল PDF বা ছবি থেকে স্মার্ট OCR এক্সট্র্যাকশন
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      OCR থেকে প্রাপ্ত তথ্য কখনোই স্বয়ংক্রিয়ভাবে প্রকাশিত হয় না। নিচের এডিটেবল প্রিভিউ টেবিলে যাচাই ও সংশোধনের পর অ্যাডমিন অনুমোদন সাপেক্ষে সংরক্ষণ করা যাবে।
                    </p>
                  </div>

                  <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 cursor-pointer hover:border-[#0D9488] transition-colors">
                    {ocrProcessing ? (
                      <>
                        <Loader2 className="w-8 h-8 animate-spin text-[#0D9488] mb-2" />
                        <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                          ডকুমেন্ট বিশ্লেষণ ও আসনবিন্যাস টেবিল তৈরি হচ্ছে...
                        </span>
                      </>
                    ) : (
                      <>
                        <ScanText className="w-8 h-8 text-[#0D9488] mb-2" />
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                          সিট প্ল্যান PDF, PNG অথবা JPG ফাইল আপলোড করুন (সর্বোচ্চ 10MB)
                        </span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="application/pdf,image/png,image/jpeg,image/webp"
                      disabled={ocrProcessing}
                      onChange={handleOcrFileUpload}
                      className="hidden"
                    />
                  </label>

                  {ocrExamInfo && (ocrExamInfo.title || ocrExamInfo.organization) && (
                    <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        শনাক্তকৃত পরীক্ষার তথ্য (রেফারেন্স):
                      </div>
                      <div>
                        {ocrExamInfo.organization} · {ocrExamInfo.title}{' '}
                        {ocrExamInfo.jobId ? `· Job ID: ${ocrExamInfo.jobId}` : ''}{' '}
                        {ocrExamInfo.examDate ? `· ${ocrExamInfo.examDate}` : ''}{' '}
                        {ocrExamInfo.examTime ? `· ${ocrExamInfo.examTime}` : ''}
                      </div>
                    </div>
                  )}

                  {ocrWarnings.length > 0 && (
                    <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs space-y-1">
                      <div className="font-bold text-amber-800 dark:text-amber-300">OCR সতর্কতা:</div>
                      {ocrWarnings.map((w, i) => (
                        <div key={i}>• {w}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* INDIVIDUAL SEAT ASSIGNMENT */}
              {uploadMethod === 'individual' && (
                <form
                  onSubmit={handleSaveIndividualSeat}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
                >
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    একক রোল নম্বর সিট অ্যাসাইনমেন্ট
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div>
                      <label className="block text-xs font-semibold mb-1">রোল নম্বর*</label>
                      <input
                        required
                        type="text"
                        inputMode="numeric"
                        value={indForm.rollNumber}
                        onChange={(e) => setIndForm({ ...indForm, rollNumber: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">কেন্দ্রের নাম*</label>
                      <input
                        required
                        value={indForm.centerName}
                        onChange={(e) => setIndForm({ ...indForm, centerName: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">কক্ষ / ভবন নম্বর</label>
                      <input
                        value={indForm.roomNumber}
                        onChange={(e) => setIndForm({ ...indForm, roomNumber: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold mb-1">সম্পূর্ণ ঠিকানা*</label>
                      <input
                        required
                        value={indForm.address}
                        onChange={(e) => setIndForm({ ...indForm, address: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">নির্দেশনা</label>
                      <input
                        value={indForm.instructions}
                        onChange={(e) => setIndForm({ ...indForm, instructions: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#0D9488] text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    একক রোল সংরক্ষণ করুন
                  </button>
                </form>
              )}

              {/* EDITABLE PREVIEW TABLE FOR CSV / OCR DRAFTS */}
              {draftRows.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border-2 border-[#1D4ED8]/40 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        যাচাইযোগ্য প্রিভিউ টেবিল ({draftRows.length}টি সারি — {draftSourceMeta?.fileName})
                      </h3>
                      <p className="text-xs text-slate-500">
                        সংরক্ষণ করার আগে যেকোনো ঘর সরাসরি সম্পাদনা করুন।
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftRows([]);
                        setDraftSourceMeta(null);
                      }}
                      className="text-xs text-rose-600 hover:underline cursor-pointer"
                    >
                      খসড়া বাতিল করুন
                    </button>
                  </div>

                  {draftValidation && (draftValidation.errors.length > 0 || draftValidation.warnings.length > 0) && (
                    <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                      {draftValidation.errors.map((er, idx) => (
                        <div key={`de-${idx}`} className="text-rose-600 dark:text-rose-400 font-semibold">
                          ত্রুটি: {er.messageBn}
                        </div>
                      ))}
                      {draftValidation.warnings.map((w, idx) => (
                        <div key={`dw-${idx}`} className="text-amber-700 dark:text-amber-400">
                          সতর্কতা: {w.messageBn}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                          <th className="p-2.5">কেন্দ্রের নাম</th>
                          <th className="p-2.5">ঠিকানা</th>
                          <th className="p-2.5">রোল শুরু</th>
                          <th className="p-2.5">রোল শেষ</th>
                          <th className="p-2.5">সংখ্যা</th>
                          <th className="p-2.5"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {draftRows.map((row, idx) => (
                          <tr key={idx}>
                            <td className="p-2">
                              <input
                                value={row.centerName}
                                onChange={(e) => {
                                  const next = [...draftRows];
                                  next[idx] = { ...row, centerName: e.target.value };
                                  setDraftRows(next);
                                }}
                                className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                value={row.address}
                                onChange={(e) => {
                                  const next = [...draftRows];
                                  next[idx] = { ...row, address: e.target.value };
                                  setDraftRows(next);
                                }}
                                className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                              />
                            </td>
                            <td className="p-2 w-28">
                              <input
                                type="number"
                                value={row.rollStart}
                                onChange={(e) => {
                                  const next = [...draftRows];
                                  next[idx] = { ...row, rollStart: Number(e.target.value) };
                                  setDraftRows(next);
                                }}
                                className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono-num"
                              />
                            </td>
                            <td className="p-2 w-28">
                              <input
                                type="number"
                                value={row.rollEnd}
                                onChange={(e) => {
                                  const next = [...draftRows];
                                  next[idx] = { ...row, rollEnd: Number(e.target.value) };
                                  setDraftRows(next);
                                }}
                                className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono-num"
                              />
                            </td>
                            <td className="p-2 w-24">
                              <input
                                type="number"
                                value={row.candidateCount}
                                onChange={(e) => {
                                  const next = [...draftRows];
                                  next[idx] = { ...row, candidateCount: Number(e.target.value) };
                                  setDraftRows(next);
                                }}
                                className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono-num"
                              />
                            </td>
                            <td className="p-2">
                              <button
                                type="button"
                                onClick={() => setDraftRows(draftRows.filter((_, i) => i !== idx))}
                                className="text-rose-600 p-1 cursor-pointer"
                                title="Remove row"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-2 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={replaceExisting}
                          onChange={(e) => setReplaceExisting(e.target.checked)}
                        />
                        <span>এই পরীক্ষার পূর্বের সব রোল রেঞ্জ প্রতিস্থাপন করুন</span>
                      </label>
                      <label className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={adminConfirmedDraft}
                          onChange={(e) => setAdminConfirmedDraft(e.target.checked)}
                        />
                        <span>আমি মূল ডকুমেন্টের সাথে মিলিয়ে সকল রোল ও কেন্দ্র যাচাই করেছি</span>
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={!draftValidation?.isValid || !adminConfirmedDraft}
                      onClick={handleConfirmImportDraft}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>যাচাইকৃত আসনবিন্যাস সংরক্ষণ করুন</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Existing Ranges & Individual Seats List */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    সংরক্ষিত রোল রেঞ্জসমূহ ({examRanges.length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
                        <th className="py-3 px-4">কেন্দ্র</th>
                        <th className="py-3 px-4">রোল শুরু</th>
                        <th className="py-3 px-4">রোল শেষ</th>
                        <th className="py-3 px-4">পরীক্ষার্থী</th>
                        <th className="py-3 px-4 text-right">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {examRanges.map((r) => (
                        <tr key={r.id}>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900 dark:text-white">{r.centerName}</div>
                            <div className="text-xs text-slate-500">{r.address}</div>
                          </td>
                          <td className="py-3 px-4 font-mono-num">{r.rollStart}</td>
                          <td className="py-3 px-4 font-mono-num">{r.rollEnd}</td>
                          <td className="py-3 px-4 font-mono-num">{r.candidateCount}</td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setUploadMethod('manual');
                                setEditingRangeId(r.id);
                                setRangeForm({
                                  centerName: r.centerName,
                                  address: r.address,
                                  rollStart: String(r.rollStart),
                                  rollEnd: String(r.rollEnd),
                                  candidateCount: String(r.candidateCount),
                                  mapsUrl: r.mapsUrl || '',
                                  lat: r.lat !== undefined ? String(r.lat) : '',
                                  lng: r.lng !== undefined ? String(r.lng) : '',
                                  instructions: r.instructions || '',
                                });
                              }}
                              className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                            >
                              এডিট
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteSeatPlanRange(
                                  selectedExamId,
                                  r.id,
                                  user.uid,
                                  user.email || PRIMARY_ADMIN_EMAIL
                                );
                                setExamRanges(await fetchExamRanges(selectedExamId));
                                await loadAdminData();
                                onDataChanged();
                              }}
                              className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                            >
                              মুছুন
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {individualSeats.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
                  <h3 className="text-sm font-bold">একক রোল অ্যাসাইনমেন্ট ({individualSeats.length})</h3>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {individualSeats.map((s) => (
                      <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <span className="font-mono-num font-bold mr-2">{s.rollNumber}</span>
                          <span>{s.centerName} ({s.roomNumber || 'Room N/A'}) — {s.address}</span>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteIndividualSeat(
                              selectedExamId,
                              s.id,
                              user.uid,
                              user.email || PRIMARY_ADMIN_EMAIL
                            );
                            setIndividualSeats(await fetchExamIndividualSeats(selectedExamId));
                            onDataChanged();
                          }}
                          className="text-rose-600 hover:underline cursor-pointer"
                        >
                          মুছুন
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: CATEGORIES MANAGEMENT */}
          {activeTab === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form
                onSubmit={handleSaveCategory}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 h-fit"
              >
                <h2 className="text-base font-bold flex items-center gap-2">
                  <FolderKanban className="w-4 h-4 text-[#1D4ED8]" />
                  <span>{catForm.id ? 'ক্যাটাগরি সম্পাদনা' : 'নতুন ক্যাটাগরি যোগ করুন'}</span>
                </h2>
                <div className="space-y-3 text-sm">
                  <div>
                    <label className="block text-xs font-semibold mb-1">নাম (বাংলা)*</label>
                    <input
                      required
                      value={catForm.nameBn}
                      onChange={(e) => setCatForm({ ...catForm, nameBn: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Name (English)*</label>
                    <input
                      required
                      value={catForm.nameEn}
                      onChange={(e) => setCatForm({ ...catForm, nameEn: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">প্রতিষ্ঠানসমূহ (কমা দিয়ে আলাদা করুন)</label>
                    <input
                      value={catForm.organizationsText}
                      onChange={(e) => setCatForm({ ...catForm, organizationsText: e.target.value })}
                      placeholder="BPSC, মন্ত্রণালয়, অধিদপ্তর"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">বিবরণ (বাংলা)</label>
                    <textarea
                      rows={2}
                      value={catForm.descriptionBn}
                      onChange={(e) => setCatForm({ ...catForm, descriptionBn: e.target.value })}
                      className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">ক্রম (Sort Order)</label>
                    <input
                      type="number"
                      value={catForm.sortOrder}
                      onChange={(e) => setCatForm({ ...catForm, sortOrder: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-num"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#0B1F3A] text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  সংরক্ষণ করুন
                </button>
              </form>

              <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                {categories.map((c) => (
                  <div key={c.id} className="p-4 flex items-start justify-between gap-4">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {c.sortOrder}. {c.nameBn} ({c.nameEn})
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {c.organizations.join(' · ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCatForm({
                          id: c.id,
                          nameBn: c.nameBn,
                          nameEn: c.nameEn,
                          descriptionBn: c.descriptionBn || '',
                          descriptionEn: c.descriptionEn || '',
                          organizationsText: c.organizations.join(', '),
                          sortOrder: String(c.sortOrder),
                        })
                      }
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline shrink-0 cursor-pointer"
                    >
                      এডিট
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: ANNOUNCEMENTS */}
          {activeTab === 'announcements' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form
                onSubmit={handleSaveAnnouncement}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 h-fit"
              >
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[#0D9488]" />
                  <span>নতুন নোটিশ প্রকাশ করুন</span>
                </h2>
                <div className="space-y-3 text-sm">
                  <div>
                    <label className="block text-xs font-semibold mb-1">শিরোনাম (বাংলা)*</label>
                    <input
                      required
                      value={annForm.titleBn}
                      onChange={(e) => setAnnForm({ ...annForm, titleBn: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Title (English)*</label>
                    <input
                      required
                      value={annForm.titleEn}
                      onChange={(e) => setAnnForm({ ...annForm, titleEn: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">বিস্তারিত (বাংলা)*</label>
                    <textarea
                      required
                      rows={3}
                      value={annForm.bodyBn}
                      onChange={(e) => setAnnForm({ ...annForm, bodyBn: e.target.value })}
                      className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">সংশ্লিষ্ট পরীক্ষার Slug (ঐচ্ছিক)</label>
                    <input
                      value={annForm.examSlug}
                      onChange={(e) => setAnnForm({ ...annForm, examSlug: e.target.value })}
                      placeholder="bangladesh-bank-ad-ict-328"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#0D9488] text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  প্রকাশ করুন
                </button>
              </form>

              <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                {announcements.map((a) => (
                  <div key={a.id} className="p-5 flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500">{a.publishedAt}</div>
                      <div className="font-bold text-slate-900 dark:text-white">{a.titleBn}</div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">{a.bodyBn}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteAnnouncement(
                          a.id,
                          user.uid,
                          user.email || PRIMARY_ADMIN_EMAIL
                        );
                        await loadAdminData();
                        onDataChanged();
                      }}
                      className="text-xs font-semibold text-rose-600 hover:underline shrink-0 cursor-pointer"
                    >
                      মুছুন
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
};
