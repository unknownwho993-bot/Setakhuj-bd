import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  INITIAL_ANNOUNCEMENTS,
  INITIAL_CATEGORIES,
  INITIAL_EXAMINATIONS,
  INITIAL_INDIVIDUAL_SEATS,
  INITIAL_RANGES,
} from './seedData';
import {
  AdminActivityLog,
  Announcement,
  Category,
  Examination,
  IndividualSeat,
  SearchResult,
  SeatPlanRange,
  UploadedDocument,
  ValidationIssue,
  ValidationReport,
} from '../types/seatkhoj';

export function buildDirectionsUrl(
  centerName: string,
  address: string,
  mapsUrl?: string,
  lat?: number,
  lng?: number
): string {
  if (mapsUrl && /^https?:\/\//i.test(mapsUrl)) {
    return mapsUrl;
  }
  if (typeof lat === 'number' && typeof lng === 'number' && !Number.isNaN(lat) && !Number.isNaN(lng)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }
  const queryText = [centerName, address].filter(Boolean).join(', ');
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(queryText)}`;
}

export function slugifyId(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}

// Track whether Firestore has been populated by admin
export async function checkFirestoreSeeded(): Promise<boolean> {
  try {
    const snap = await getDocs(query(collection(db, 'categories'), limit(1)));
    return !snap.empty;
  } catch {
    return false;
  }
}

export async function fetchCategories(): Promise<Category[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(50))
    );
    if (snap.empty) {
      return INITIAL_CATEGORIES;
    }
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }));
  } catch (error) {
    console.warn('Using verified fallback categories:', error);
    return INITIAL_CATEGORIES;
  }
}

function sortExaminationsPriority(list: Examination[]): Examination[] {
  const priorityOrder = new Map(INITIAL_EXAMINATIONS.map((e, idx) => [e.id, idx]));
  return [...list].sort((a, b) => {
    if (a.id === 'bsc-officer-general-26102') return -1;
    if (b.id === 'bsc-officer-general-26102') return 1;
    const pa = priorityOrder.get(a.id);
    const pb = priorityOrder.get(b.id);
    if (pa !== undefined && pb !== undefined) return pa - pb;
    if (pa !== undefined) return 1;
    if (pb !== undefined) return -1;
    return 0;
  });
}

export async function fetchPublishedExaminations(): Promise<Examination[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'examinations'), where('isPublished', '==', true), limit(100))
    );
    if (snap.empty) {
      return INITIAL_EXAMINATIONS;
    }
    const firestoreExams = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Examination, 'id'>),
    }));
    // Ensure newly added verified dataset exams remain accessible even before admin re-sync
    const existingIds = new Set(firestoreExams.map((e) => e.id));
    const newlyAdded = INITIAL_EXAMINATIONS.filter(
      (e) =>
        (e.id === 'bsc-officer-general-26102' || e.id === 'bpsc-51st-bcs-special-2026') &&
        !existingIds.has(e.id)
    );
    return sortExaminationsPriority([...newlyAdded, ...firestoreExams]);
  } catch (error) {
    console.warn('Using verified fallback examinations:', error);
    return INITIAL_EXAMINATIONS;
  }
}

export async function fetchAllExaminationsAdmin(): Promise<Examination[]> {
  const path = 'examinations';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Examination, 'id'>) }));
    return sortExaminationsPriority(list);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchExaminationBySlug(slug: string, isAdminUser = false): Promise<Examination | null> {
  try {
    if (isAdminUser) {
      const directSnap = await getDoc(doc(db, 'examinations', slug));
      if (directSnap.exists()) {
        return { id: directSnap.id, ...(directSnap.data() as Omit<Examination, 'id'>) };
      }
    } else {
      // Query published exams by slug or document ID safely without triggering rules on draft docs
      const slugSnap = await getDocs(
        query(
          collection(db, 'examinations'),
          where('slug', '==', slug),
          where('isPublished', '==', true),
          limit(1)
        )
      );
      if (!slugSnap.empty) {
        const docSnap = slugSnap.docs[0];
        return { id: docSnap.id, ...(docSnap.data() as Omit<Examination, 'id'>) };
      }
      if (/^[a-zA-Z0-9_-]+$/.test(slug)) {
        const directSnap = await getDoc(doc(db, 'examinations', slug));
        if (directSnap.exists()) {
          const data = directSnap.data() as Omit<Examination, 'id'>;
          if (data.isPublished) {
            return { id: directSnap.id, ...data };
          }
          return null;
        }
      }
    }
    return INITIAL_EXAMINATIONS.find((e) => e.slug === slug && e.isPublished) ?? null;
  } catch (error) {
    console.warn('Exam detail fetch fallback:', error);
    return INITIAL_EXAMINATIONS.find((e) => e.slug === slug && e.isPublished) ?? null;
  }
}

export async function fetchExamRanges(examId: string): Promise<SeatPlanRange[]> {
  const path = `examinations/${examId}/ranges`;
  try {
    // Check parent exam existence first so non-existent/unseeded exams cleanly use verified initial ranges
    const examSnap = await getDoc(doc(db, 'examinations', examId));
    if (!examSnap.exists()) {
      return INITIAL_RANGES.filter((r) => r.examId === examId);
    }
    const snap = await getDocs(
      query(collection(db, path), orderBy('rollStart', 'asc'), limit(500))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SeatPlanRange, 'id'>) }));
  } catch (error) {
    console.warn('Using fallback ranges for exam:', examId, error);
    return INITIAL_RANGES.filter((r) => r.examId === examId);
  }
}

export async function fetchExamIndividualSeats(examId: string): Promise<IndividualSeat[]> {
  const path = `examinations/${examId}/individual_seats`;
  try {
    const examSnap = await getDoc(doc(db, 'examinations', examId));
    if (!examSnap.exists()) {
      return INITIAL_INDIVIDUAL_SEATS.filter((s) => s.examId === examId);
    }
    const snap = await getDocs(query(collection(db, path), limit(500)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<IndividualSeat, 'id'>) }));
  } catch {
    return INITIAL_INDIVIDUAL_SEATS.filter((s) => s.examId === examId);
  }
}

export async function fetchExamDocuments(examId: string, isAdminUser = false): Promise<UploadedDocument[]> {
  const path = `examinations/${examId}/documents`;
  try {
    const examSnap = await getDoc(doc(db, 'examinations', examId));
    if (!examSnap.exists()) {
      return [];
    }
    const q = isAdminUser
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('verifiedByAdmin', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UploadedDocument, 'id'>) }));
  } catch {
    return [];
  }
}

export async function fetchAnnouncements(includeInactive = false): Promise<Announcement[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'announcements'), limit(50))
      : query(collection(db, 'announcements'), where('isActive', '==', true), limit(50));
    const snap = await getDocs(q);
    if (snap.empty && !includeInactive) {
      return INITIAL_ANNOUNCEMENTS;
    }
    const firestoreAnns = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Announcement, 'id'>),
    }));
    if (!includeInactive) {
      const ids = new Set(firestoreAnns.map((a) => a.id));
      const newVerified = INITIAL_ANNOUNCEMENTS.filter(
        (a) =>
          (a.id === 'bsc-officer-general-26102-notice' ||
            a.id === 'bpsc-51st-bcs-special-notice') &&
          !ids.has(a.id)
      );
      const combined = [...newVerified, ...firestoreAnns];
      return combined.sort((a, b) => {
        if (a.id === 'bsc-officer-general-26102-notice') return -1;
        if (b.id === 'bsc-officer-general-26102-notice') return 1;
        return 0;
      });
    }
    return firestoreAnns;
  } catch {
    return INITIAL_ANNOUNCEMENTS;
  }
}

/**
 * Smart Roll Number Matching Engine
 * Never downloads full seat plan datasets to the browser when querying Firestore:
 * 1. Direct O(1) lookup on individual_seats/{rollNumber}
 * 2. Single-document indexed range query: rollStart <= rollNumber ORDER BY rollStart DESC LIMIT 1
 * 3. Strict check rollEnd >= rollNumber; never guesses centers.
 */
export async function searchRollNumber(
  examination: Examination,
  rollNumber: number
): Promise<SearchResult> {
  const examId = examination.id;
  let result: SearchResult = {
    found: false,
    rollNumber,
    examination,
  };

  try {
    const examDoc = await getDoc(doc(db, 'examinations', examId));
    if (examDoc.exists()) {
      // 1. Direct O(1) individual seat assignment lookup
      const indDoc = await getDoc(doc(db, 'examinations', examId, 'individual_seats', String(rollNumber)));
      if (indDoc.exists()) {
        const seat = indDoc.data() as IndividualSeat;
        result = {
          found: true,
          rollNumber,
          examination,
          matchType: 'individual',
          centerName: seat.centerName,
          address: seat.address,
          roomNumber: seat.roomNumber,
          mapsUrl: buildDirectionsUrl(seat.centerName, seat.address, seat.mapsUrl),
          instructions: seat.instructions,
        };
      } else {
        // 2. Indexed range query: 1 document read
        const rangeQuery = query(
          collection(db, 'examinations', examId, 'ranges'),
          where('rollStart', '<=', rollNumber),
          orderBy('rollStart', 'desc'),
          limit(1)
        );
        const rangeSnap = await getDocs(rangeQuery);
        if (!rangeSnap.empty) {
          const matched = rangeSnap.docs[0].data() as SeatPlanRange;
          if (rollNumber >= matched.rollStart && rollNumber <= matched.rollEnd) {
            result = {
              found: true,
              rollNumber,
              examination,
              matchType: 'range',
              centerName: matched.centerName,
              address: matched.address,
              rollStart: matched.rollStart,
              rollEnd: matched.rollEnd,
              mapsUrl: buildDirectionsUrl(
                matched.centerName,
                matched.address,
                matched.mapsUrl,
                matched.lat,
                matched.lng
              ),
              lat: matched.lat,
              lng: matched.lng,
              instructions: matched.instructions,
            };
          }
        }
      }
    } else {
      // Verified initial dataset lookup (before admin seeds Firestore)
      const indMatch = INITIAL_INDIVIDUAL_SEATS.find(
        (s) => s.examId === examId && s.rollNumber === rollNumber
      );
      if (indMatch) {
        result = {
          found: true,
          rollNumber,
          examination,
          matchType: 'individual',
          centerName: indMatch.centerName,
          address: indMatch.address,
          roomNumber: indMatch.roomNumber,
          mapsUrl: buildDirectionsUrl(indMatch.centerName, indMatch.address, indMatch.mapsUrl),
          instructions: indMatch.instructions,
        };
      } else {
        const rangeMatch = INITIAL_RANGES.find(
          (r) => r.examId === examId && rollNumber >= r.rollStart && rollNumber <= r.rollEnd
        );
        if (rangeMatch) {
          result = {
            found: true,
            rollNumber,
            examination,
            matchType: 'range',
            centerName: rangeMatch.centerName,
            address: rangeMatch.address,
            rollStart: rangeMatch.rollStart,
            rollEnd: rangeMatch.rollEnd,
            mapsUrl: buildDirectionsUrl(
              rangeMatch.centerName,
              rangeMatch.address,
              rangeMatch.mapsUrl,
              rangeMatch.lat,
              rangeMatch.lng
            ),
            lat: rangeMatch.lat,
            lng: rangeMatch.lng,
            instructions: rangeMatch.instructions,
          };
        }
      }
    }
  } catch (error) {
    console.error('Roll search error:', error);
    // Fallback strictly against verified initial dataset only if that exam is from initial dataset
    const rangeMatch = INITIAL_RANGES.find(
      (r) => r.examId === examId && rollNumber >= r.rollStart && rollNumber <= r.rollEnd
    );
    if (rangeMatch) {
      result = {
        found: true,
        rollNumber,
        examination,
        matchType: 'range',
        centerName: rangeMatch.centerName,
        address: rangeMatch.address,
        rollStart: rangeMatch.rollStart,
        rollEnd: rangeMatch.rollEnd,
        mapsUrl: buildDirectionsUrl(
          rangeMatch.centerName,
          rangeMatch.address,
          rangeMatch.mapsUrl,
          rangeMatch.lat,
          rangeMatch.lng
        ),
        lat: rangeMatch.lat,
        lng: rangeMatch.lng,
        instructions: rangeMatch.instructions,
      };
    }
  }

  // Record anonymized search metric without PII or roll number
  fetch('/api/analytics/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      examId: examination.id,
      examTitle: examination.titleBn,
      found: result.found,
    }),
  }).catch(() => {});

  return result;
}

/**
 * Seat Plan Validation Engine
 * Checks missing fields, numeric validity, inverted ranges, overlapping ranges,
 * duplicate centers, roll gaps, and suspicious candidate counts.
 */
export function validateSeatPlanRanges(
  rows: Array<{
    centerName: string;
    address: string;
    rollStart: number;
    rollEnd: number;
    candidateCount: number;
  }>
): ValidationReport {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (rows.length === 0) {
    errors.push({
      severity: 'error',
      messageBn: 'কমপক্ষে একটি কেন্দ্রের তথ্য যোগ করুন।',
      messageEn: 'Add at least one examination center range.',
    });
    return { isValid: false, errors, warnings };
  }

  const centerCounts = new Map<string, number>();

  rows.forEach((row, index) => {
    const rowNum = index + 1;
    if (!row.centerName || row.centerName.trim().length < 2) {
      errors.push({
        severity: 'error',
        rowIndex: index,
        messageBn: `সারি #${rowNum}: কেন্দ্রের নাম খালি বা অসম্পূর্ণ।`,
        messageEn: `Row #${rowNum}: Center name is missing or too short.`,
      });
    }
    if (!row.address || row.address.trim().length < 2) {
      errors.push({
        severity: 'error',
        rowIndex: index,
        messageBn: `সারি #${rowNum}: কেন্দ্রের সম্পূর্ণ ঠিকানা দিন।`,
        messageEn: `Row #${rowNum}: Complete center address is required.`,
      });
    }
    if (!Number.isInteger(row.rollStart) || !Number.isInteger(row.rollEnd) || row.rollStart <= 0 || row.rollEnd <= 0) {
      errors.push({
        severity: 'error',
        rowIndex: index,
        messageBn: `সারি #${rowNum}: শুরুর রোল ও শেষ রোল অবশ্যই ধনাত্মক পূর্ণসংখ্যা হতে হবে।`,
        messageEn: `Row #${rowNum}: Roll Start and Roll End must be positive integers.`,
      });
    } else if (row.rollStart > row.rollEnd) {
      errors.push({
        severity: 'error',
        rowIndex: index,
        messageBn: `সারি #${rowNum}: শুরুর রোল (${row.rollStart}) শেষ রোল (${row.rollEnd})-এর চেয়ে বড় হতে পারবে না।`,
        messageEn: `Row #${rowNum}: Roll Start (${row.rollStart}) cannot exceed Roll End (${row.rollEnd}).`,
      });
    }

    const expectedSpan = row.rollEnd - row.rollStart + 1;
    if (Number.isInteger(row.rollStart) && Number.isInteger(row.rollEnd) && row.rollEnd >= row.rollStart) {
      if (row.candidateCount <= 0) {
        warnings.push({
          severity: 'warning',
          rowIndex: index,
          messageBn: `সারি #${rowNum} (${row.centerName}): পরীক্ষার্থীর সংখ্যা ০ বা তার কম।`,
          messageEn: `Row #${rowNum} (${row.centerName}): Candidate count is zero or negative.`,
        });
      } else if (Math.abs(row.candidateCount - expectedSpan) > Math.max(50, expectedSpan * 0.25)) {
        warnings.push({
          severity: 'warning',
          rowIndex: index,
          messageBn: `সারি #${rowNum} (${row.centerName}): রোল ব্যবধান (${expectedSpan}) ও পরীক্ষার্থী সংখ্যা (${row.candidateCount}) এর মধ্যে বড় পার্থক্য রয়েছে।`,
          messageEn: `Row #${rowNum} (${row.centerName}): Candidate count (${row.candidateCount}) differs from roll span (${expectedSpan}).`,
        });
      }
      if (row.candidateCount > 20000) {
        warnings.push({
          severity: 'warning',
          rowIndex: index,
          messageBn: `সারি #${rowNum} (${row.centerName}): একটি কেন্দ্রে অস্বাভাবিকভাবে বেশি পরীক্ষার্থী (${row.candidateCount})।`,
          messageEn: `Row #${rowNum} (${row.centerName}): Unusually high candidate count (${row.candidateCount}) for one center.`,
        });
      }
    }

    const key = row.centerName.trim().toLowerCase();
    if (key) {
      centerCounts.set(key, (centerCounts.get(key) ?? 0) + 1);
    }
  });

  centerCounts.forEach((count, name) => {
    if (count > 1) {
      warnings.push({
        severity: 'warning',
        messageBn: `সতর্কতা: "${name}" কেন্দ্রটি একাধিক সারিতে (${count} বার) পাওয়া গেছে।`,
        messageEn: `Duplicate center detected: "${name}" appears ${count} times.`,
      });
    }
  });

  // Sort valid numeric ranges to detect overlaps and gaps
  const sorted = rows
    .map((r, i) => ({ ...r, originalIndex: i }))
    .filter((r) => Number.isInteger(r.rollStart) && Number.isInteger(r.rollEnd) && r.rollStart <= r.rollEnd)
    .sort((a, b) => a.rollStart - b.rollStart);

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if (curr.rollStart <= prev.rollEnd) {
      errors.push({
        severity: 'error',
        rowIndex: curr.originalIndex,
        messageBn: `রোল ওভারল্যাপ ত্রুটি: ${prev.centerName} (${prev.rollStart}–${prev.rollEnd}) এবং ${curr.centerName} (${curr.rollStart}–${curr.rollEnd}) এর রোল পরিসীমা একে অপরের সাথে মিলে গেছে।`,
        messageEn: `Overlapping roll ranges between ${prev.centerName} (${prev.rollStart}–${prev.rollEnd}) and ${curr.centerName} (${curr.rollStart}–${curr.rollEnd}).`,
      });
    } else if (curr.rollStart > prev.rollEnd + 1) {
      const gapStart = prev.rollEnd + 1;
      const gapEnd = curr.rollStart - 1;
      warnings.push({
        severity: 'warning',
        rowIndex: curr.originalIndex,
        messageBn: `রোল গ্যাপ সতর্কতা: ${gapStart} থেকে ${gapEnd} রোল নম্বরের জন্য কোনো কেন্দ্র নির্ধারিত নেই।`,
        messageEn: `Roll gap detected: Rolls ${gapStart}–${gapEnd} are not assigned to any center.`,
      });
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

// Admin Activity Logger
export async function logAdminActivity(
  adminUid: string,
  adminEmail: string,
  action: string,
  targetType: string,
  targetId: string,
  summary: string
): Promise<void> {
  const path = 'admin_activity_logs';
  try {
    const logRef = doc(collection(db, path));
    await setDoc(logRef, {
      adminUid,
      adminEmail,
      action,
      targetType,
      targetId,
      summary: summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Activity log error:', error);
  }
}

export async function fetchAdminActivityLogs(): Promise<AdminActivityLog[]> {
  const path = 'admin_activity_logs';
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(25))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminActivityLog, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// Seed Initial Dataset to Firestore (Admin Explicit Action Only)
export async function seedFirestoreDatabase(adminUid: string, adminEmail: string): Promise<void> {
  try {
    // Batch 1: Categories + Announcements
    const batch1 = writeBatch(db);
    for (const cat of INITIAL_CATEGORIES) {
      batch1.set(doc(db, 'categories', cat.id), {
        slug: cat.slug,
        nameBn: cat.nameBn,
        nameEn: cat.nameEn,
        descriptionBn: cat.descriptionBn ?? '',
        descriptionEn: cat.descriptionEn ?? '',
        iconKey: cat.iconKey ?? 'layers',
        organizations: cat.organizations,
        sortOrder: cat.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const ann of INITIAL_ANNOUNCEMENTS) {
      batch1.set(doc(db, 'announcements', ann.id), {
        titleBn: ann.titleBn,
        titleEn: ann.titleEn,
        bodyBn: ann.bodyBn,
        bodyEn: ann.bodyEn ?? '',
        type: ann.type,
        examSlug: ann.examSlug ?? '',
        isActive: ann.isActive,
        publishedAt: ann.publishedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch1.commit();

    // Batch 2: Examinations
    const batch2 = writeBatch(db);
    for (const exam of INITIAL_EXAMINATIONS) {
      batch2.set(doc(db, 'examinations', exam.id), {
        slug: exam.slug,
        categoryId: exam.categoryId,
        categoryNameBn: exam.categoryNameBn,
        categoryNameEn: exam.categoryNameEn,
        organizationBn: exam.organizationBn,
        organizationEn: exam.organizationEn,
        titleBn: exam.titleBn,
        titleEn: exam.titleEn,
        jobId: exam.jobId ?? '',
        examType: exam.examType ?? '',
        examDate: exam.examDate ?? '',
        examTime: exam.examTime ?? '',
        seatPlanPublishedDate: exam.seatPlanPublishedDate ?? '',
        status: exam.status,
        isPublished: exam.isPublished,
        officialWebsiteUrl: exam.officialWebsiteUrl ?? '',
        circularUrl: exam.circularUrl ?? '',
        officialPdfName: exam.officialPdfName ?? '',
        officialNoticeImages: exam.officialNoticeImages ?? [],
        instructionsBn: exam.instructionsBn ?? '',
        instructionsEn: exam.instructionsEn ?? '',
        totalCenters: exam.totalCenters,
        totalCandidates: exam.totalCandidates,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch2.commit();

    // Batch 3: Ranges & Individual Seats
    const batch3 = writeBatch(db);
    for (const range of INITIAL_RANGES) {
      const rangePayload: Record<string, unknown> = {
        examId: range.examId,
        centerName: range.centerName,
        address: range.address,
        rollStart: range.rollStart,
        rollEnd: range.rollEnd,
        candidateCount: range.candidateCount,
        instructions: range.instructions ?? '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (typeof range.lat === 'number') rangePayload.lat = range.lat;
      if (typeof range.lng === 'number') rangePayload.lng = range.lng;
      batch3.set(doc(db, 'examinations', range.examId, 'ranges', range.id), rangePayload);
    }
    for (const seat of INITIAL_INDIVIDUAL_SEATS) {
      batch3.set(doc(db, 'examinations', seat.examId, 'individual_seats', seat.id), {
        examId: seat.examId,
        rollNumber: seat.rollNumber,
        centerName: seat.centerName,
        address: seat.address,
        roomNumber: seat.roomNumber ?? '',
        instructions: seat.instructions ?? '',
        createdAt: serverTimestamp(),
      });
    }
    await batch3.commit();

    await logAdminActivity(
      adminUid,
      adminEmail,
      'SEED_DATABASE',
      'system',
      'initial-dataset',
      'Initialized verified categories, examinations, Bangladesh Bank AD (ICT), 51st BCS (Special) 2026 seat plan, and announcements.'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_database');
  }
}

// Non-destructive sync for newly added verified exams when Firestore was seeded earlier
export async function syncNewVerifiedExamsToFirestore(
  adminUid: string,
  adminEmail: string
): Promise<void> {
  try {
    const syncPairs: Array<{ examId: string; announcementId: string }> = [
      {
        examId: 'bsc-officer-general-26102',
        announcementId: 'bsc-officer-general-26102-notice',
      },
      {
        examId: 'bpsc-51st-bcs-special-2026',
        announcementId: 'bpsc-51st-bcs-special-notice',
      },
    ];

    const batch = writeBatch(db);
    for (const pair of syncPairs) {
      const exam = INITIAL_EXAMINATIONS.find((e) => e.id === pair.examId);
      if (!exam) continue;

      batch.set(doc(db, 'examinations', exam.id), {
        slug: exam.slug,
        categoryId: exam.categoryId,
        categoryNameBn: exam.categoryNameBn,
        categoryNameEn: exam.categoryNameEn,
        organizationBn: exam.organizationBn,
        organizationEn: exam.organizationEn,
        titleBn: exam.titleBn,
        titleEn: exam.titleEn,
        jobId: exam.jobId ?? '',
        examType: exam.examType ?? '',
        examDate: exam.examDate ?? '',
        examTime: exam.examTime ?? '',
        seatPlanPublishedDate: exam.seatPlanPublishedDate ?? '',
        status: exam.status,
        isPublished: exam.isPublished,
        officialWebsiteUrl: exam.officialWebsiteUrl ?? '',
        circularUrl: exam.circularUrl ?? '',
        officialPdfName: exam.officialPdfName ?? '',
        officialNoticeImages: exam.officialNoticeImages ?? [],
        instructionsBn: exam.instructionsBn ?? '',
        instructionsEn: exam.instructionsEn ?? '',
        totalCenters: exam.totalCenters,
        totalCandidates: exam.totalCandidates,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const targetRanges = INITIAL_RANGES.filter((r) => r.examId === pair.examId);
      for (const range of targetRanges) {
        batch.set(doc(db, 'examinations', pair.examId, 'ranges', range.id), {
          examId: range.examId,
          centerName: range.centerName,
          address: range.address,
          rollStart: range.rollStart,
          rollEnd: range.rollEnd,
          candidateCount: range.candidateCount,
          instructions: range.instructions ?? '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const ann = INITIAL_ANNOUNCEMENTS.find((a) => a.id === pair.announcementId);
      if (ann) {
        batch.set(doc(db, 'announcements', ann.id), {
          titleBn: ann.titleBn,
          titleEn: ann.titleEn,
          bodyBn: ann.bodyBn,
          bodyEn: ann.bodyEn ?? '',
          type: ann.type,
          examSlug: ann.examSlug ?? '',
          isActive: ann.isActive,
          publishedAt: ann.publishedAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    await logAdminActivity(
      adminUid,
      adminEmail,
      'SYNC_VERIFIED_EXAM',
      'examination',
      'bsc-officer-general-26102',
      'Synced 7 Banks & 2 FIs Officer (General) Job ID-26102 (32 centers, 104,484 candidates) and 51st BCS (Special) 2026 to Firestore.'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'sync_verified_exam');
  }
}

export async function saveExamination(
  exam: Omit<Examination, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const path = `examinations/${exam.id}`;
  try {
    const ref = doc(db, 'examinations', exam.id);
    if (isNew) {
      await setDoc(ref, {
        slug: exam.slug,
        categoryId: exam.categoryId,
        categoryNameBn: exam.categoryNameBn,
        categoryNameEn: exam.categoryNameEn,
        organizationBn: exam.organizationBn,
        organizationEn: exam.organizationEn,
        titleBn: exam.titleBn,
        titleEn: exam.titleEn,
        jobId: exam.jobId ?? '',
        examType: exam.examType ?? '',
        examDate: exam.examDate ?? '',
        examTime: exam.examTime ?? '',
        seatPlanPublishedDate: exam.seatPlanPublishedDate ?? '',
        status: exam.status,
        isPublished: exam.isPublished,
        officialWebsiteUrl: exam.officialWebsiteUrl ?? '',
        circularUrl: exam.circularUrl ?? '',
        officialPdfUrl: exam.officialPdfUrl ?? '',
        officialPdfName: exam.officialPdfName ?? '',
        officialNoticeImages: exam.officialNoticeImages ?? [],
        instructionsBn: exam.instructionsBn ?? '',
        instructionsEn: exam.instructionsEn ?? '',
        totalCenters: exam.totalCenters,
        totalCandidates: exam.totalCandidates,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        slug: exam.slug,
        categoryId: exam.categoryId,
        categoryNameBn: exam.categoryNameBn,
        categoryNameEn: exam.categoryNameEn,
        organizationBn: exam.organizationBn,
        organizationEn: exam.organizationEn,
        titleBn: exam.titleBn,
        titleEn: exam.titleEn,
        jobId: exam.jobId ?? '',
        examType: exam.examType ?? '',
        examDate: exam.examDate ?? '',
        examTime: exam.examTime ?? '',
        seatPlanPublishedDate: exam.seatPlanPublishedDate ?? '',
        status: exam.status,
        isPublished: exam.isPublished,
        officialWebsiteUrl: exam.officialWebsiteUrl ?? '',
        circularUrl: exam.circularUrl ?? '',
        officialPdfUrl: exam.officialPdfUrl ?? '',
        officialPdfName: exam.officialPdfName ?? '',
        officialNoticeImages: exam.officialNoticeImages ?? [],
        instructionsBn: exam.instructionsBn ?? '',
        instructionsEn: exam.instructionsEn ?? '',
        totalCenters: exam.totalCenters,
        totalCandidates: exam.totalCandidates,
        updatedAt: serverTimestamp(),
      });
    }
    await logAdminActivity(
      adminUid,
      adminEmail,
      isNew ? 'CREATE_EXAM' : 'UPDATE_EXAM',
      'examination',
      exam.id,
      `${isNew ? 'Created' : 'Updated'} examination: ${exam.titleEn}`
    );
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteExamination(
  examId: string,
  title: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const path = `examinations/${examId}`;
  try {
    await deleteDoc(doc(db, 'examinations', examId));
    await logAdminActivity(
      adminUid,
      adminEmail,
      'DELETE_EXAM',
      'examination',
      examId,
      `Deleted examination: ${title}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recalculateExamStats(examId: string): Promise<void> {
  const rangesSnap = await getDocs(collection(db, 'examinations', examId, 'ranges'));
  const indSnap = await getDocs(collection(db, 'examinations', examId, 'individual_seats'));
  const uniqueCenters = new Set<string>();
  let totalCandidates = 0;

  rangesSnap.docs.forEach((d) => {
    const r = d.data() as SeatPlanRange;
    uniqueCenters.add(r.centerName.trim().toLowerCase());
    totalCandidates += r.candidateCount || 0;
  });
  indSnap.docs.forEach((d) => {
    const s = d.data() as IndividualSeat;
    uniqueCenters.add(s.centerName.trim().toLowerCase());
    totalCandidates += 1;
  });

  await updateDoc(doc(db, 'examinations', examId), {
    totalCenters: uniqueCenters.size,
    totalCandidates,
    updatedAt: serverTimestamp(),
  });
}

export async function saveSeatPlanRange(
  examId: string,
  range: Omit<SeatPlanRange, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const path = `examinations/${examId}/ranges/${range.id}`;
  try {
    const ref = doc(db, 'examinations', examId, 'ranges', range.id);
    const payload: Record<string, unknown> = {
      centerName: range.centerName.trim(),
      address: range.address.trim(),
      rollStart: Math.trunc(range.rollStart),
      rollEnd: Math.trunc(range.rollEnd),
      candidateCount: Math.trunc(range.candidateCount),
      mapsUrl: range.mapsUrl?.trim() ?? '',
      instructions: range.instructions?.trim() ?? '',
      updatedAt: serverTimestamp(),
    };
    if (typeof range.lat === 'number' && !Number.isNaN(range.lat)) payload.lat = range.lat;
    if (typeof range.lng === 'number' && !Number.isNaN(range.lng)) payload.lng = range.lng;

    if (isNew) {
      await setDoc(ref, {
        ...payload,
        examId,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
    await recalculateExamStats(examId);
    await logAdminActivity(
      adminUid,
      adminEmail,
      isNew ? 'ADD_RANGE' : 'UPDATE_RANGE',
      'seat_plan_range',
      range.id,
      `${range.centerName} (${range.rollStart}-${range.rollEnd}) for ${examId}`
    );
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function bulkImportSeatPlanRanges(
  examId: string,
  ranges: Array<{
    centerName: string;
    address: string;
    rollStart: number;
    rollEnd: number;
    candidateCount: number;
    mapsUrl?: string;
    instructions?: string;
  }>,
  replaceExisting: boolean,
  sourceMeta: {
    docType: 'csv_import' | 'seat_plan_pdf' | 'seat_plan_image';
    fileName: string;
    mimeType?: string;
  },
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const path = `examinations/${examId}/ranges`;
  try {
    if (replaceExisting) {
      const existingSnap = await getDocs(collection(db, path));
      const delBatch = writeBatch(db);
      existingSnap.docs.forEach((d) => delBatch.delete(d.ref));
      await delBatch.commit();
    }

    // Write in chunks of 400 to respect Firestore 500-write batch limit
    for (let i = 0; i < ranges.length; i += 400) {
      const chunk = ranges.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((r) => {
        const rangeRef = doc(collection(db, path));
        batch.set(rangeRef, {
          examId,
          centerName: r.centerName.trim(),
          address: r.address.trim(),
          rollStart: Math.trunc(r.rollStart),
          rollEnd: Math.trunc(r.rollEnd),
          candidateCount: Math.trunc(r.candidateCount),
          mapsUrl: r.mapsUrl?.trim() ?? '',
          instructions: r.instructions?.trim() ?? '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }

    const docRef = doc(collection(db, `examinations/${examId}/documents`));
    await setDoc(docRef, {
      examId,
      docType: sourceMeta.docType,
      fileName: sourceMeta.fileName.slice(0, 240),
      mimeType: sourceMeta.mimeType ?? '',
      ocrExtractedCount: ranges.length,
      verifiedByAdmin: true,
      uploadedBy: adminUid,
      createdAt: serverTimestamp(),
    });

    await recalculateExamStats(examId);
    await logAdminActivity(
      adminUid,
      adminEmail,
      'BULK_IMPORT_SEAT_PLAN',
      'examination',
      examId,
      `Imported ${ranges.length} verified seat plan ranges from ${sourceMeta.fileName}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSeatPlanRange(
  examId: string,
  rangeId: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const path = `examinations/${examId}/ranges/${rangeId}`;
  try {
    await deleteDoc(doc(db, 'examinations', examId, 'ranges', rangeId));
    await recalculateExamStats(examId);
    await logAdminActivity(
      adminUid,
      adminEmail,
      'DELETE_RANGE',
      'seat_plan_range',
      rangeId,
      `Deleted range ${rangeId} from ${examId}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveIndividualSeat(
  examId: string,
  seat: Omit<IndividualSeat, 'id' | 'createdAt'>,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const seatId = String(Math.trunc(seat.rollNumber));
  const path = `examinations/${examId}/individual_seats/${seatId}`;
  try {
    await setDoc(doc(db, 'examinations', examId, 'individual_seats', seatId), {
      examId,
      rollNumber: Math.trunc(seat.rollNumber),
      centerName: seat.centerName.trim(),
      address: seat.address.trim(),
      roomNumber: seat.roomNumber?.trim() ?? '',
      mapsUrl: seat.mapsUrl?.trim() ?? '',
      instructions: seat.instructions?.trim() ?? '',
      createdAt: serverTimestamp(),
    });
    await recalculateExamStats(examId);
    await logAdminActivity(
      adminUid,
      adminEmail,
      'UPSERT_INDIVIDUAL_SEAT',
      'individual_seat',
      seatId,
      `Assigned roll ${seatId} -> ${seat.centerName}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteIndividualSeat(
  examId: string,
  seatId: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const path = `examinations/${examId}/individual_seats/${seatId}`;
  try {
    await deleteDoc(doc(db, 'examinations', examId, 'individual_seats', seatId));
    await recalculateExamStats(examId);
    await logAdminActivity(
      adminUid,
      adminEmail,
      'DELETE_INDIVIDUAL_SEAT',
      'individual_seat',
      seatId,
      `Deleted individual roll ${seatId} from ${examId}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCategory(
  category: Omit<Category, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const path = `categories/${category.id}`;
  try {
    const ref = doc(db, 'categories', category.id);
    if (isNew) {
      await setDoc(ref, {
        slug: category.slug,
        nameBn: category.nameBn,
        nameEn: category.nameEn,
        descriptionBn: category.descriptionBn ?? '',
        descriptionEn: category.descriptionEn ?? '',
        iconKey: category.iconKey ?? 'layers',
        organizations: category.organizations.slice(0, 20),
        sortOrder: category.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        slug: category.slug,
        nameBn: category.nameBn,
        nameEn: category.nameEn,
        descriptionBn: category.descriptionBn ?? '',
        descriptionEn: category.descriptionEn ?? '',
        iconKey: category.iconKey ?? 'layers',
        organizations: category.organizations.slice(0, 20),
        sortOrder: category.sortOrder,
        updatedAt: serverTimestamp(),
      });
    }
    await logAdminActivity(
      adminUid,
      adminEmail,
      isNew ? 'CREATE_CATEGORY' : 'UPDATE_CATEGORY',
      'category',
      category.id,
      `${isNew ? 'Created' : 'Updated'} category: ${category.nameEn}`
    );
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveAnnouncement(
  announcement: Omit<Announcement, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const path = `announcements/${announcement.id}`;
  try {
    const ref = doc(db, 'announcements', announcement.id);
    if (isNew) {
      await setDoc(ref, {
        titleBn: announcement.titleBn,
        titleEn: announcement.titleEn,
        bodyBn: announcement.bodyBn,
        bodyEn: announcement.bodyEn ?? '',
        type: announcement.type,
        examSlug: announcement.examSlug ?? '',
        isActive: announcement.isActive,
        publishedAt: announcement.publishedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        titleBn: announcement.titleBn,
        titleEn: announcement.titleEn,
        bodyBn: announcement.bodyBn,
        bodyEn: announcement.bodyEn ?? '',
        type: announcement.type,
        examSlug: announcement.examSlug ?? '',
        isActive: announcement.isActive,
        publishedAt: announcement.publishedAt,
        updatedAt: serverTimestamp(),
      });
    }
    await logAdminActivity(
      adminUid,
      adminEmail,
      isNew ? 'CREATE_ANNOUNCEMENT' : 'UPDATE_ANNOUNCEMENT',
      'announcement',
      announcement.id,
      `${isNew ? 'Created' : 'Updated'} announcement: ${announcement.titleEn}`
    );
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteAnnouncement(
  announcementId: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const path = `announcements/${announcementId}`;
  try {
    await deleteDoc(doc(db, 'announcements', announcementId));
    await logAdminActivity(
      adminUid,
      adminEmail,
      'DELETE_ANNOUNCEMENT',
      'announcement',
      announcementId,
      `Deleted announcement ${announcementId}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const VISIT_SESSION_KEY = 'seatkhoj_visit_counted_v1';

export async function recordAndFetchSiteVisits(): Promise<number | null> {
  const ref = doc(db, 'site_metrics', 'visitors');

  let alreadyCounted = false;
  try {
    alreadyCounted = sessionStorage.getItem(VISIT_SESSION_KEY) === '1';
  } catch {
    alreadyCounted = false;
  }

  try {
    if (alreadyCounted) {
      const snap = await getDoc(ref);
      return snap.exists() ? Number(snap.data().totalVisits ?? 0) : null;
    }

    const updatedCount = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          totalVisits: 1,
          updatedAt: serverTimestamp(),
        });
        return 1;
      }
      const current = Number(snap.data().totalVisits ?? 0);
      const next = current + 1;
      tx.update(ref, {
        totalVisits: next,
        updatedAt: serverTimestamp(),
      });
      return next;
    });

    try {
      sessionStorage.setItem(VISIT_SESSION_KEY, '1');
    } catch {
      // Ignore storage failures
    }
    return updatedCount;
  } catch (error) {
    console.warn('Site visit counter fallback:', error);
    try {
      const snap = await getDoc(ref);
      return snap.exists() ? Number(snap.data().totalVisits ?? 0) : null;
    } catch {
      return null;
    }
  }
}

