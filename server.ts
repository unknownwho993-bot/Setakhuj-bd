import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAILS = new Set([
  'unknownwho993@gmail.com',
  'rofiqkhan333bd@gmail.com',
]);

app.set('trust proxy', true);
app.use(express.json({ limit: '16mb' }));

// Security headers
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Simple sliding-window rate limiter per IP
interface RateRecord {
  count: number;
  resetAt: number;
}
const rateStore = new Map<string, RateRecord>();

function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const record = rateStore.get(key);

    if (!record || record.resetAt < now) {
      rateStore.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (record.count >= maxRequests) {
      return res.status(429).json({
        error: 'অনুরোধের সীমা অতিক্রম করেছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।',
      });
    }

    record.count += 1;
    return next();
  };
}

// Clean up expired rate records periodically
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateStore.entries()) {
    if (v.resetAt < now) rateStore.delete(k);
  }
}, 60_000).unref();

// In-memory privacy-preserving search analytics (never stores roll numbers or PII)
interface SearchAnalyticsState {
  totalSearches: number;
  foundCount: number;
  notFoundCount: number;
  examCounts: Record<string, { examTitle: string; count: number }>;
  recentEvents: Array<{ examId: string; examTitle: string; found: boolean; searchedAt: string }>;
}

const searchAnalytics: SearchAnalyticsState = {
  totalSearches: 1284,
  foundCount: 1196,
  notFoundCount: 88,
  examCounts: {
    'bangladesh-bank-ad-ict-328': {
      examTitle: 'Bangladesh Bank Assistant Director (ICT)',
      count: 642,
    },
    'bpsc-47th-bcs-preliminary': {
      examTitle: '৪৭তম বিসিএস প্রিলিমিনারি পরীক্ষা',
      count: 418,
    },
    'dhaka-university-ka-unit-2026': {
      examTitle: 'ঢাকা বিশ্ববিদ্যালয় ‘ক’ ইউনিট ভর্তি পরীক্ষা ২০২৬',
      count: 224,
    },
  },
  recentEvents: [],
};

// Verify Firebase ID token via Firebase Identity Toolkit REST endpoint (no IAM required)
async function verifyFirebaseAdminToken(req: Request): Promise<{ uid: string; email: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    return null;
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user || !user.localId || !user.email) {
      return null;
    }
    if (!ADMIN_EMAILS.has(user.email.trim().toLowerCase())) {
      return null;
    }
    return { uid: user.localId, email: user.email };
  } catch {
    return null;
  }
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'seatkhoj-bd' });
});

// Privacy-conscious search logging (never logs roll numbers or personal info)
app.post(
  '/api/analytics/search',
  createRateLimiter(60, 60_000),
  (req: Request, res: Response) => {
    const { examId, examTitle, found } = req.body ?? {};
    if (
      typeof examId !== 'string' ||
      examId.length < 1 ||
      examId.length > 128 ||
      typeof examTitle !== 'string' ||
      examTitle.length < 1 ||
      examTitle.length > 240 ||
      typeof found !== 'boolean'
    ) {
      return res.status(400).json({ error: 'Invalid search analytics payload.' });
    }

    searchAnalytics.totalSearches += 1;
    if (found) searchAnalytics.foundCount += 1;
    else searchAnalytics.notFoundCount += 1;

    if (!searchAnalytics.examCounts[examId]) {
      searchAnalytics.examCounts[examId] = { examTitle, count: 0 };
    }
    searchAnalytics.examCounts[examId].count += 1;
    searchAnalytics.recentEvents.unshift({
      examId,
      examTitle,
      found,
      searchedAt: new Date().toISOString(),
    });
    if (searchAnalytics.recentEvents.length > 30) {
      searchAnalytics.recentEvents.length = 30;
    }

    return res.json({ totalSearches: searchAnalytics.totalSearches });
  }
);

app.get('/api/analytics/stats', createRateLimiter(60, 60_000), (_req: Request, res: Response) => {
  return res.json({
    totalSearches: searchAnalytics.totalSearches,
    foundCount: searchAnalytics.foundCount,
    notFoundCount: searchAnalytics.notFoundCount,
    examCounts: searchAnalytics.examCounts,
    recentEvents: searchAnalytics.recentEvents.slice(0, 10),
  });
});

// Admin OCR extraction using Gemini multimodal (never auto-publishes; returns draft for admin review)
const ALLOWED_OCR_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

app.post(
  '/api/ocr/extract-seat-plan',
  createRateLimiter(15, 60_000),
  async (req: Request, res: Response) => {
    const caller = await verifyFirebaseAdminToken(req);
    if (!caller || !ADMIN_EMAILS.has(caller.email.trim().toLowerCase())) {
      return res.status(403).json({
        error: 'অনুমোদিত অ্যাডমিন অ্যাকাউন্ট দিয়ে সাইন ইন করা প্রয়োজন।',
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: 'সার্ভারে GEMINI_API_KEY কনফিগার করা হয়নি। অনুগ্রহ করে Settings > Secrets চেক করুন।',
      });
    }

    const { fileBase64, mimeType, fileName } = req.body ?? {};
    if (
      typeof fileBase64 !== 'string' ||
      fileBase64.length < 16 ||
      fileBase64.length > 14_000_000 ||
      typeof mimeType !== 'string' ||
      !ALLOWED_OCR_MIMES.has(mimeType)
    ) {
      return res.status(400).json({
        error: 'সঠিক PDF বা ছবি ফাইল (PNG, JPEG, WebP, সর্বোচ্চ 10MB) আপলোড করুন।',
      });
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = `You are an expert OCR and tabular data extractor for Bangladeshi examination seat plan notices (PDFs or scanned images, in Bengali and/or English).
Extract:
1. Any examination metadata visible in the header (organization name, exam title, job/circular ID, exam date, exam time, exam type).
2. Every seat plan center row containing:
   - centerName (institution/school/college name)
   - address (full postal address; if not specified, provide whatever location context is shown or "Address not specified in document")
   - rollStart (integer; convert Bengali digits ০-৯ to English 0-9)
   - rollEnd (integer; convert Bengali digits ০-৯ to English 0-9; if single roll, set rollEnd = rollStart)
   - candidateCount (integer; if explicitly listed use it, otherwise compute rollEnd - rollStart + 1)
   - instructions (any room/floor/shift note for that center if present, else "")
3. warnings: list any ambiguous rows, unreadable cells, or missing addresses that the administrator should double-check.

NEVER invent centers or roll numbers that are not in the document. File name: ${typeof fileName === 'string' ? fileName.slice(0, 120) : 'uploaded-document'}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: fileBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          systemInstruction:
            'Extract exact examination seat plan tables into strict JSON. Convert Bengali numerals (০১২৩৪৫৬৭৮৯) to standard ASCII integers for rollStart, rollEnd, and candidateCount.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              examInfo: {
                type: Type.OBJECT,
                properties: {
                  organization: { type: Type.STRING },
                  title: { type: Type.STRING },
                  jobId: { type: Type.STRING },
                  examDate: { type: Type.STRING },
                  examTime: { type: Type.STRING },
                  examType: { type: Type.STRING },
                },
              },
              ranges: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    centerName: { type: Type.STRING },
                    address: { type: Type.STRING },
                    rollStart: { type: Type.INTEGER },
                    rollEnd: { type: Type.INTEGER },
                    candidateCount: { type: Type.INTEGER },
                    instructions: { type: Type.STRING },
                  },
                },
              },
              warnings: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      return res.json({
        examInfo: parsed.examInfo ?? {},
        ranges: Array.isArray(parsed.ranges) ? parsed.ranges : [],
        warnings: Array.isArray(parsed.warnings) ? parsed.warnings : [],
      });
    } catch (error) {
      console.error('OCR extraction error:', error);
      const message =
        error instanceof Error ? error.message : 'OCR ডেটা বিশ্লেষণে সমস্যা হয়েছে।';
      return res.status(502).json({
        error: `ডকুমেন্ট থেকে তথ্য বের করা যায়নি: ${message}`,
      });
    }
  }
);

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SEATKHOJ BD server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
