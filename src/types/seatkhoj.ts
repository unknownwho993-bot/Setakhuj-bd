export type Language = 'bn' | 'en';

export type ExamStatus = 'published' | 'upcoming' | 'archived' | 'draft';

export interface Category {
  id: string;
  slug: string;
  nameBn: string;
  nameEn: string;
  descriptionBn?: string;
  descriptionEn?: string;
  iconKey?: string;
  organizations: string[];
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Examination {
  id: string;
  slug: string;
  categoryId: string;
  categoryNameBn: string;
  categoryNameEn: string;
  organizationBn: string;
  organizationEn: string;
  titleBn: string;
  titleEn: string;
  jobId?: string;
  examType?: string;
  examDate?: string;
  examTime?: string;
  seatPlanPublishedDate?: string;
  status: ExamStatus;
  isPublished: boolean;
  officialWebsiteUrl?: string;
  circularUrl?: string;
  officialPdfUrl?: string;
  officialPdfName?: string;
  officialNoticeImages?: string[];
  instructionsBn?: string;
  instructionsEn?: string;
  totalCenters: number;
  totalCandidates: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SeatPlanRange {
  id: string;
  examId: string;
  centerName: string;
  address: string;
  rollStart: number;
  rollEnd: number;
  candidateCount: number;
  mapsUrl?: string;
  lat?: number;
  lng?: number;
  instructions?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface IndividualSeat {
  id: string;
  examId: string;
  rollNumber: number;
  centerName: string;
  address: string;
  roomNumber?: string;
  mapsUrl?: string;
  instructions?: string;
  createdAt?: unknown;
}

export interface UploadedDocument {
  id: string;
  examId: string;
  docType: 'circular' | 'seat_plan_pdf' | 'seat_plan_image' | 'csv_import';
  fileName: string;
  mimeType?: string;
  sourceUrl?: string;
  ocrExtractedCount?: number;
  verifiedByAdmin: boolean;
  uploadedBy: string;
  createdAt?: unknown;
}

export interface Announcement {
  id: string;
  titleBn: string;
  titleEn: string;
  bodyBn: string;
  bodyEn?: string;
  type: 'alert' | 'notice' | 'update';
  examSlug?: string;
  isActive: boolean;
  publishedAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminActivityLog {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export interface SearchResult {
  found: boolean;
  rollNumber: number;
  examination: Examination;
  matchType?: 'range' | 'individual';
  centerName?: string;
  address?: string;
  rollStart?: number;
  rollEnd?: number;
  roomNumber?: string;
  mapsUrl?: string;
  lat?: number;
  lng?: number;
  instructions?: string;
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  rowIndex?: number;
  messageBn: string;
  messageEn: string;
}

export interface ValidationReport {
  isValid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface OcrExtractionResult {
  examInfo: {
    organization?: string;
    title?: string;
    jobId?: string;
    examDate?: string;
    examTime?: string;
    examType?: string;
  };
  ranges: Array<{
    centerName: string;
    address: string;
    rollStart: number;
    rollEnd: number;
    candidateCount: number;
    instructions?: string;
  }>;
  warnings: string[];
}
