import express from 'express';
import type { Request, Response } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import dotenv from 'dotenv';
import {
  buildAnnaUniversitySearchQuery,
  buildCollegeSearchQuery,
  extractJsonObject,
  formatWebSourceEntry,
  getLastFiveYearWindow,
  isSafeHttpUrl,
  shouldTriggerAnnaFallback,
} from './src/utils/webPaperSearch.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '4mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 12 * 1024 * 1024, // 12 MB
    files: 1,
  },
});

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'text/markdown',
  'text/csv',
]);

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiKey = '';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  if (!cachedGeminiClient || cachedGeminiKey !== apiKey) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedGeminiKey = apiKey;
  }
  return cachedGeminiClient;
}

const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
const SEARCH_CACHE_MAX_ENTRIES = 50;
const searchCache = new Map<string, { expiresAt: number; payload: unknown }>();

function getCachedSearch<T>(key: string): T | null {
  const entry = searchCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    searchCache.delete(key);
    return null;
  }
  return entry.payload as T;
}

function setCachedSearch(key: string, payload: unknown): void {
  if (searchCache.size >= SEARCH_CACHE_MAX_ENTRIES) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey) searchCache.delete(oldestKey);
  }
  searchCache.set(key, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, payload });
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY_MISSING')) {
    return {
      status: 503,
      message:
        'AI analysis is not configured yet. Please ensure GEMINI_API_KEY is set in Settings > Secrets.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message:
        'The configured Gemini API key could not access this request. Please verify it in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'AI usage limit reached temporarily. Please wait a moment and try again, or upgrade your API quota in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    message: `AI service error: ${raw.slice(0, 240)}`,
  };
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// Extract text & OCR from uploaded PDFs, scanned notes, or plain text files
app.post('/api/extract', upload.single('file'), async (req: Request, res: Response) => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: 'No file uploaded. Please attach a PDF, image, or text document.' });
    return;
  }

  const lowerName = file.originalname.toLowerCase();
  const isTextFile =
    file.mimetype === 'text/plain' ||
    file.mimetype === 'text/markdown' ||
    file.mimetype === 'text/csv' ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.md') ||
    lowerName.endsWith('.csv');

  const isPdf = file.mimetype === 'application/pdf' || lowerName.endsWith('.pdf');
  const isImage =
    file.mimetype === 'image/png' ||
    file.mimetype === 'image/jpeg' ||
    file.mimetype === 'image/webp' ||
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.webp');

  if (!ALLOWED_MIME_TYPES.has(file.mimetype) && !isTextFile && !isPdf && !isImage) {
    res.status(400).json({
      error: `Unsupported file type for "${file.originalname}". Upload PDF, PNG, JPG, WEBP, TXT, MD, or CSV.`,
    });
    return;
  }

  try {
    if (isTextFile) {
      const text = file.buffer.toString('utf-8').trim();
      res.json({
        fileName: file.originalname,
        mimeType: file.mimetype || 'text/plain',
        sizeBytes: file.size,
        extractedText: text.slice(0, 48000),
        pageCount: Math.max(1, Math.ceil(text.length / 2600)),
        extractionStatus: text.length > 0 ? 'Ready' : 'Failed',
        extractionMethod: 'Direct text read',
      });
      return;
    }

    const ai = getGeminiClient();
    const base64Data = file.buffer.toString('base64');
    const resolvedMime = isPdf
      ? 'application/pdf'
      : file.mimetype.startsWith('image/')
        ? file.mimetype
        : lowerName.endsWith('.png')
          ? 'image/png'
          : lowerName.endsWith('.webp')
            ? 'image/webp'
            : 'image/jpeg';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a careful academic document OCR and text extractor. Extract all readable text faithfully from the provided exam paper, syllabus, or study notes. Preserve question numbers, marks allocations (e.g., 2 marks, 5 marks, 13 marks, 16 marks), unit headings, equations, and page breaks using [Page N] markers. Never invent questions or content that is not visible in the document. If a section is illegible, write [illegible].',
      input: [
        isPdf
          ? { type: 'document', mime_type: 'application/pdf', data: base64Data }
          : { type: 'image', mime_type: resolvedMime, data: base64Data },
        {
          type: 'text',
          text: `Extract the full text of "${file.originalname}" with [Page N] markers where distinguishable. At the very end, on a new line, output PAGE_COUNT:<number>.`,
        },
      ],
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const rawText = (interaction.output_text ?? '').trim();
    const pageMatch = rawText.match(/PAGE_COUNT:\s*(\d+)/i);
    const pageCount = pageMatch ? Math.max(1, Math.min(200, Number(pageMatch[1]))) : 1;
    const cleanedText = rawText.replace(/PAGE_COUNT:\s*\d+\s*$/i, '').trim().slice(0, 48000);

    res.json({
      fileName: file.originalname,
      mimeType: resolvedMime,
      sizeBytes: file.size,
      extractedText: cleanedText,
      pageCount,
      extractionStatus: cleanedText.length > 0 ? 'Ready' : 'Needs OCR',
      extractionMethod: isPdf ? 'PDF extraction & OCR' : 'Image OCR',
    });
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const SubjectSchema = z.object({
  collegeName: z.string().min(1).max(200),
  universityName: z.string().max(200).default(''),
  department: z.string().min(1).max(120),
  degree: z.string().max(100).default(''),
  yearOfStudy: z.string().max(40).default(''),
  semester: z.string().min(1).max(40),
  subjectName: z.string().min(1).max(180),
  subjectCode: z.string().min(1).max(40),
  examType: z.enum(['Internal Assessment', 'Model Exam', 'Semester Exam']),
  examPattern: z.string().max(200).default(''),
  totalMarks: z.number().min(10).max(300),
  syllabusUnits: z.array(z.string().max(500)).max(12),
});

const MaterialSchema = z.object({
  fileName: z.string().min(1).max(240),
  category: z.string().min(1).max(80),
  examYear: z.string().max(40).default(''),
  pageCount: z.number().min(0).max(500).default(1),
  extractedText: z.string().max(50000),
});

const AnalyzeRequestSchema = z.object({
  subject: SubjectSchema,
  materials: z.array(MaterialSchema).min(1).max(12),
});

app.post('/api/analyze', async (req: Request, res: Response) => {
  const parsed = AnalyzeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please provide complete subject details and at least one uploaded document.',
      details: parsed.error.issues.slice(0, 3),
    });
    return;
  }

  const { subject, materials } = parsed.data;
  const usableMaterials = materials.filter((m) => m.extractedText.trim().length > 0);
  if (usableMaterials.length === 0) {
    res.status(400).json({
      error: 'Uploaded documents do not contain extracted text yet. Please retry text extraction first.',
    });
    return;
  }

  const paperCount = usableMaterials.filter(
    (m) => m.category === 'Previous-Year Paper' || m.category === 'Model Exam Paper'
  ).length;

  const maxTotalChars = 48000;
  const perDocCap = Math.min(
    12000,
    Math.max(3500, Math.floor(maxTotalChars / Math.max(1, usableMaterials.length)))
  );
  const docsBlock = usableMaterials
    .map(
      (m, idx) =>
        `=== DOCUMENT ${idx + 1}: ${m.fileName} | Category: ${m.category} | Year: ${
          m.examYear || 'Not specified'
        } | Pages: ${m.pageCount} ===\n${m.extractedText.slice(0, perDocCap)}`
    )
    .join('\n\n');

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are StudyMate AI, an evidence-based college exam question analyst.
Strict honesty and transparency rules:
1. Analyze ONLY the uploaded study materials and syllabus provided by the student.
2. NEVER invent previous-year questions, repetition counts, college-specific trends, page numbers, or source filenames.
3. Only set appearancesVerified=true and appearances>=1 when the question (or a clearly equivalent rephrased version) genuinely appears in the provided document text.
4. Only set sourcePage when a [Page N] marker or page reference supports it; otherwise return "Not verified".
5. Only set marksSupported=true when the marks value is grounded in the provided exam pattern or uploaded paper text.
6. Give higher priorityScore (0-100) to questions repeated across recent papers, emphasized in lecturer-provided notes, and covering core syllabus units.
7. Clearly label evidenceKind as "Verified Pattern" (appears in uploaded papers), "Lecturer Emphasis" (highlighted in lecturer notes/important questions), or "AI Estimate" (syllabus/notes inference).
8. Always remind students in disclaimer that predictions are estimates, not guaranteed exam questions.
9. Produce 10 to 14 crisp high-value ranked questions covering all available units and a mix of Long Answer, Short Answer, Numerical, Derivation, Diagram, and Definition types where supported by the materials. Keep reason and relevantNotes concise (1-2 short sentences each).`,
      input: `Student Academic Context:
College: ${subject.collegeName}
University: ${subject.universityName || 'Not specified'}
Department: ${subject.department}
Degree / Year: ${subject.degree} ${subject.yearOfStudy}
Semester: ${subject.semester}
Subject: ${subject.subjectName} (${subject.subjectCode})
Exam Type: ${subject.examType}
Exam Pattern: ${subject.examPattern || 'Not specified'}
Total Marks: ${subject.totalMarks}
Syllabus Units:
${subject.syllabusUnits.map((u, i) => `${i + 1}. ${u}`).join('\n')}

Uploaded Documents (${usableMaterials.length} total, ${paperCount} previous-year/model papers):
${docsBlock}`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            confidenceLevel: { type: 'string', enum: ['High', 'Moderate', 'Low'] },
            confidenceReason: { type: 'string' },
            patternSummary: { type: 'string' },
            disclaimer: { type: 'string' },
            unitSummaries: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  unitNumber: { type: 'integer' },
                  unitTitle: { type: 'string' },
                  questionCount: { type: 'integer' },
                  highPriorityCount: { type: 'integer' },
                  repeatedCount: { type: 'integer' },
                  weightageNote: { type: 'string' },
                },
                required: [
                  'unitNumber',
                  'unitTitle',
                  'questionCount',
                  'highPriorityCount',
                  'repeatedCount',
                  'weightageNote',
                ],
              },
            },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  questionNumber: { type: 'integer' },
                  questionText: { type: 'string' },
                  unitNumber: { type: 'integer' },
                  unitTitle: { type: 'string' },
                  expectedMarks: { type: 'integer' },
                  marksSupported: { type: 'boolean' },
                  priority: { type: 'string', enum: ['High', 'Medium', 'Low'] },
                  priorityScore: { type: 'integer' },
                  questionType: {
                    type: 'string',
                    enum: ['Long Answer', 'Short Answer', 'Numerical', 'Derivation', 'Diagram', 'Definition'],
                  },
                  reason: { type: 'string' },
                  appearances: { type: 'integer' },
                  appearancesVerified: { type: 'boolean' },
                  sourceDocument: { type: 'string' },
                  sourcePage: { type: 'string' },
                  relevantNotes: { type: 'string' },
                  evidenceKind: {
                    type: 'string',
                    enum: ['Verified Pattern', 'Lecturer Emphasis', 'AI Estimate'],
                  },
                  isRepeated: { type: 'boolean' },
                },
                required: [
                  'questionNumber',
                  'questionText',
                  'unitNumber',
                  'unitTitle',
                  'expectedMarks',
                  'marksSupported',
                  'priority',
                  'priorityScore',
                  'questionType',
                  'reason',
                  'appearances',
                  'appearancesVerified',
                  'sourceDocument',
                  'sourcePage',
                  'relevantNotes',
                  'evidenceKind',
                  'isRepeated',
                ],
              },
            },
          },
          required: [
            'title',
            'confidenceLevel',
            'confidenceReason',
            'patternSummary',
            'disclaimer',
            'unitSummaries',
            'questions',
          ],
        },
      },
    });

    const jsonText = interaction.output_text?.trim() || '';
    if (!jsonText) {
      res.status(502).json({ error: 'AI returned an empty analysis. Please try again.' });
      return;
    }

    const reportData = extractJsonObject(jsonText);
    res.json({
      ...reportData,
      sourceType: 'ai_verified',
      paperCount,
      materialNames: usableMaterials.map((m) => m.fileName),
    });
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const AnswerRequestSchema = z.object({
  mode: z.enum(['simple', 'exam_ready', 'step_by_step', 'revision_notes', 'quick_summary']),
  subject: z.object({
    subjectName: z.string().max(180),
    subjectCode: z.string().max(40).default(''),
    examPattern: z.string().max(200).default(''),
  }),
  question: z.object({
    questionText: z.string().min(1).max(1800),
    unitNumber: z.number().min(0).max(12),
    expectedMarks: z.number().min(0).max(100),
    questionType: z.string().max(60),
    sourceDocument: z.string().max(260).default(''),
  }),
  materials: z.array(MaterialSchema).max(6).default([]),
});

app.post('/api/answer', async (req: Request, res: Response) => {
  const parsed = AnswerRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid answer request payload.' });
    return;
  }

  const { mode, subject, question, materials } = parsed.data;
  const excerpts = materials
    .filter((m) => m.extractedText.trim().length > 0)
    .map((m) => `[${m.fileName}]\n${m.extractedText.slice(0, 4500)}`)
    .join('\n\n');

  const modeInstructions: Record<string, string> = {
    simple: 'Give a crystal-clear, beginner-friendly explanation with an everyday analogy where useful.',
    exam_ready: `Write a structured exam-ready answer sized for ${question.expectedMarks || 13} marks with headings, crisp definitions, formulas, and a short conclusion.`,
    step_by_step:
      'Provide a rigorous step-by-step mathematical derivation or numerical solution, showing every intermediate substitution and unit.',
    revision_notes: 'Create compact bulleted revision notes covering formulas, theorems, and common exam traps for this topic.',
    quick_summary: 'Write a rapid 5-line last-minute memory summary suitable for 2-minute revision before entering the exam hall.',
  };

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are StudyMate AI, a college exam tutor. Strictly separate facts found verbatim or directly in the uploaded documents ("extractedFromSources") from your own AI-written explanation ("aiExplanation"). If no direct matching text appears in the uploaded documents, write exactly: "No direct matching excerpt found in the uploaded documents. The explanation below is AI-generated."',
      input: `Subject: ${subject.subjectName} (${subject.subjectCode})
Question (Unit ${question.unitNumber}, ${question.expectedMarks} marks, ${question.questionType}):
${question.questionText}

Requested format: ${modeInstructions[mode]}

Uploaded Reference Excerpts:
${excerpts || '(None provided)'}`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            extractedFromSources: { type: 'string' },
            aiExplanation: { type: 'string' },
            keyPoints: { type: 'array', items: { type: 'string' } },
            diagramTip: { type: 'string' },
          },
          required: ['extractedFromSources', 'aiExplanation', 'keyPoints', 'diagramTip'],
        },
      },
    });

    const jsonText = interaction.output_text?.trim() || '{}';
    res.json({ ...extractJsonObject(jsonText), mode });
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const ChatRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      })
    )
    .max(12)
    .default([]),
  subject: z
    .object({
      subjectName: z.string().max(180),
      subjectCode: z.string().max(40).default(''),
      collegeName: z.string().max(200).default(''),
      examType: z.string().max(60).default(''),
    })
    .nullable()
    .default(null),
  questionsSummary: z.string().max(12000).default(''),
  savedSummary: z.string().max(6000).default(''),
  materialsSummary: z.string().max(10000).default(''),
});

app.post('/api/chat', async (req: Request, res: Response) => {
  const parsed = ChatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid message.' });
    return;
  }

  const { message, history, subject, questionsSummary, savedSummary, materialsSummary } =
    parsed.data;

  const historyText = history
    .slice(-8)
    .map((h) => `${h.role === 'user' ? 'Student' : 'StudyMate AI'}: ${h.content}`)
    .join('\n');

  try {
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are StudyMate AI, a calm, clear college exam preparation assistant.
Ground every recommendation in the student's active subject, ranked analysis questions, uploaded material excerpts, and saved study list.
Never guarantee that a question will appear on an exam. Clearly note when information is missing from the uploaded documents instead of inventing counts or sources.
Use clean structured Markdown headings and short bullet points so students can scan answers quickly.`,
      input: `Active Subject: ${
        subject ? `${subject.subjectName} (${subject.subjectCode}) - ${subject.collegeName} - ${subject.examType}` : 'None selected'
      }

Ranked Analysis Questions:
${questionsSummary || '(No analysis available yet)'}

Saved / Prepared Status:
${savedSummary || '(No questions saved yet)'}

Uploaded Material Excerpts:
${materialsSummary || '(No uploaded materials yet)'}

Recent Conversation:
${historyText || '(Start of chat)'}

Student Question: ${message}`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    res.json({ reply: (interaction.output_text ?? '').trim() });
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

function extractGroundedCitations(interaction: unknown): Array<{ title: string; url: string }> {
  const seen = new Set<string>();
  const citations: Array<{ title: string; url: string }> = [];
  const steps = (interaction as { steps?: Array<Record<string, unknown>> })?.steps ?? [];
  for (const step of steps) {
    if (step.type !== 'model_output' || !Array.isArray(step.content)) continue;
    for (const block of step.content as Array<Record<string, unknown>>) {
      if (block.type !== 'text' || !Array.isArray(block.annotations)) continue;
      for (const ann of block.annotations as Array<Record<string, unknown>>) {
        if (ann.type !== 'url_citation' || typeof ann.url !== 'string') continue;
        const url = ann.url.trim();
        if (!isSafeHttpUrl(url) || seen.has(url)) continue;
        seen.add(url);
        let host = 'Web Source';
        try {
          host = new URL(url).hostname.replace(/^www\./, '');
        } catch {
          // ignore invalid host
        }
        const title =
          typeof ann.title === 'string' && ann.title.trim() ? ann.title.trim() : host;
        citations.push({ title: title.slice(0, 90), url });
      }
    }
  }
  return citations;
}

const LookupSubjectSchema = z.object({
  collegeName: z.string().min(1).max(200),
  universityName: z.string().max(200).default(''),
  department: z.string().min(1).max(120),
  degree: z.string().max(100).default('B.E.'),
  semester: z.string().min(1).max(40),
  subjectHint: z.string().max(180).default(''),
});

// Automatically discover subjects & syllabus units from Google Search based on college details
app.post('/api/lookup-subject', async (req: Request, res: Response) => {
  const parsed = LookupSubjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide college name, department, and semester.' });
    return;
  }

  const { collegeName, universityName, department, degree, semester, subjectHint } = parsed.data;
  const uniTarget = universityName.trim() || 'Anna University';

  const lookupCacheKey = `lookup:${[
    collegeName,
    uniTarget,
    department,
    degree,
    semester,
    subjectHint,
  ]
    .map((v) => v.trim().toLowerCase())
    .join('|')}`;
  const cachedLookup = getCachedSearch<Record<string, unknown>>(lookupCacheKey);
  if (cachedLookup) {
    res.json(cachedLookup);
    return;
  }

  try {
    const ai = getGeminiClient();
    const searchInteraction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are an academic curriculum researcher.
Use Google Search to identify the real subjects and syllabus units for the given college, department, and semester.
If exact autonomous college syllabus details are not publicly available, fall back clearly to ${uniTarget} (e.g., Regulation 2021 / 2017) and set usedFallback=true.
NEVER invent fake subject codes or claim certainty when uncertain.
Return ONLY valid JSON matching this structure:
{
  "usedFallback": boolean,
  "curriculumSource": "string explaining whether college-specific or university fallback was found",
  "subjects": [
    {
      "subjectCode": "string",
      "subjectName": "string",
      "examPattern": "string",
      "totalMarks": 100,
      "syllabusUnits": ["Unit 1: ...", "Unit 2: ...", "Unit 3: ...", "Unit 4: ...", "Unit 5: ..."]
    }
  ]
}
Include 4 to 5 relevant core subjects with concise unit titles (if subjectHint is provided, put the matching subject first).`,
      input: `College: ${collegeName}
University: ${uniTarget}
Degree: ${degree}
Department: ${department}
Semester: ${semester}
Subject hint (optional): ${subjectHint || 'None — list core subjects for this semester'}`,
      tools: [{ type: 'google_search' }],
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const citations = extractGroundedCitations(searchInteraction);
    const raw = (searchInteraction.output_text ?? '').trim();
    const payload = extractJsonObject(raw);
    const rawSubjects = Array.isArray(payload.subjects) ? payload.subjects : [];
    const subjects = rawSubjects.slice(0, 8).map((item) => {
      const s = item as Record<string, unknown>;
      return {
        subjectCode: String(s.subjectCode || '').trim().toUpperCase(),
        subjectName: String(s.subjectName || '').trim(),
        examPattern: String(
          s.examPattern || 'Part A: 10 x 2 = 20; Part B: 5 x 13 = 65; Part C: 1 x 15 = 15'
        ).trim(),
        totalMarks: Math.min(300, Math.max(10, Number(s.totalMarks || 100))),
        syllabusUnits: Array.isArray(s.syllabusUnits)
          ? s.syllabusUnits.map((u) => String(u).trim()).filter(Boolean).slice(0, 8)
          : ['Unit 1: ', 'Unit 2: ', 'Unit 3: ', 'Unit 4: ', 'Unit 5: '],
      };
    }).filter((s) => s.subjectName.length > 0);

    const responseBody = {
      usedFallback: Boolean(payload.usedFallback),
      curriculumSource: String(payload.curriculumSource || ''),
      subjects,
      webSources: citations.slice(0, 10),
    };
    setCachedSearch(lookupCacheKey, responseBody);
    res.json(responseBody);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

const AutoSearchPapersSchema = z.object({
  subject: SubjectSchema,
  includeAnnaFallback: z.boolean().default(true),
});

// Search Google for last 5 years of college question papers, fall back to Anna University if not found,
// and return common/repeated questions formatted as an AnalysisReport payload.
app.post('/api/auto-search-papers', async (req: Request, res: Response) => {
  const parsed = AutoSearchPapersSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please fill in College Name, Department, Semester, Subject Name, and Subject Code first.',
      details: parsed.error.issues.slice(0, 3),
    });
    return;
  }

  const { subject, includeAnnaFallback } = parsed.data;
  const years = getLastFiveYearWindow();
  const yearRange = `${years[0]}-${years[years.length - 1]}`;
  const collegeQuery = buildCollegeSearchQuery(subject, years);
  const annaQuery = buildAnnaUniversitySearchQuery(subject, years);

  const papersCacheKey = `papers:${[
    subject.collegeName,
    subject.universityName,
    subject.department,
    subject.semester,
    subject.subjectCode,
    subject.subjectName,
    subject.examType,
    String(includeAnnaFallback),
  ]
    .map((v) => v.trim().toLowerCase())
    .join('|')}`;
  const cachedPapers = getCachedSearch<Record<string, unknown>>(papersCacheKey);
  if (cachedPapers) {
    res.json(cachedPapers);
    return;
  }

  try {
    const ai = getGeminiClient();
    const isAlreadyAnna = subject.collegeName.toLowerCase().includes('anna university');
    const unitListText = subject.syllabusUnits.map((u, i) => `${i + 1}. ${u}`).join('\n');

    // Run College Search and Anna University fallback search IN PARALLEL so latency is cut roughly in half
    const collegeSearchPromise = ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are an academic exam paper researcher.
Search Google and public educational archives (college portals, Studocu, Scribd, Brainkart, Padeepz, EnggTree, Vidyarthiplus) for "${subject.collegeName}" previous-year question papers for "${subject.subjectCode} - ${subject.subjectName}" across ${yearRange}.
Be strictly honest:
- Report ONLY actual papers, years, topics, and questions genuinely found via Google Search.
- If fewer than 2 distinct college-specific papers from ${subject.collegeName} are publicly available, set hasSufficientCollegeCoverage to false.
- Do NOT count Anna University papers inside collegePapersFoundCount unless the student's college IS Anna University.
Return concise bullet points preceded by a single JSON line:
META_JSON:{"collegePapersFoundCount": <integer>, "hasSufficientCollegeCoverage": <boolean>, "foundYears": [<strings>]}`,
      input: `Search focus: ${collegeQuery}
College: ${subject.collegeName} | University: ${subject.universityName || 'Not specified'}
Dept: ${subject.department} | Sem: ${subject.semester} | Subject: ${subject.subjectName} (${subject.subjectCode})
Units:\n${unitListText}`,
      tools: [{ type: 'google_search' }],
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const annaSearchPromise =
      includeAnnaFallback && !isAlreadyAnna
        ? ai.interactions.create({
            model: 'gemini-helium',
            system_instruction: `You are an academic exam paper researcher specializing in Anna University question papers.
Search Google and public Anna University archives (EnggTree, Padeepz, Brainkart, Studocu, Vidyarthiplus) for "${subject.subjectCode} - ${subject.subjectName}" (and R2017/R2021 syllabus equivalents) across ${yearRange}.
List concisely:
1. Actual exam sessions/years discovered (e.g., Nov/Dec 2023, Apr/May 2024).
2. Repeated Part A (2-mark) and Part B/C (13/15/16-mark) questions and topics appearing across multiple years.
3. Explicitly note syllabus/archive patterns vs verified paper text. Never fabricate citations.`,
            input: `Search focus: ${annaQuery}
Dept: ${subject.department} | Sem: ${subject.semester} | Subject: ${subject.subjectName} (${subject.subjectCode})
Original College: ${subject.collegeName}
Units:\n${unitListText}`,
            tools: [{ type: 'google_search' }],
            generation_config: { thinking_level: 'minimal' },
            store: false,
          })
        : Promise.resolve(null);

    const [collegeStep, annaStepRaw] = await Promise.all([collegeSearchPromise, annaSearchPromise]);

    const collegeText = (collegeStep.output_text ?? '').trim();
    const collegeCitations = extractGroundedCitations(collegeStep);
    const metaMatch = collegeText.match(/META_JSON:\s*(\{[^\n]*\})/i);
    let collegePapersFoundCount = 0;
    let hasSufficientCollegeCoverage = false;
    let foundCollegeYears: string[] = [];
    if (metaMatch) {
      try {
        const meta = JSON.parse(metaMatch[1]) as Record<string, unknown>;
        collegePapersFoundCount = Math.max(0, Number(meta.collegePapersFoundCount || 0));
        hasSufficientCollegeCoverage = Boolean(meta.hasSufficientCollegeCoverage);
        foundCollegeYears = Array.isArray(meta.foundYears)
          ? meta.foundYears.map(String).slice(0, 8)
          : [];
      } catch {
        // default to fallback
      }
    }

    const fallbackUsed = shouldTriggerAnnaFallback({
      collegePapersFoundCount,
      hasSufficientCollegeCoverage,
      includeAnnaFallback,
    });

    const annaText = fallbackUsed && annaStepRaw ? (annaStepRaw.output_text ?? '').trim() : '';
    const annaCitations = fallbackUsed && annaStepRaw ? extractGroundedCitations(annaStepRaw) : [];

    // Deduplicate real web citation sources
    const seenUrls = new Set<string>();
    const combinedCitations: Array<{ title: string; url: string }> = [];
    for (const c of [...collegeCitations, ...annaCitations]) {
      if (!seenUrls.has(c.url)) {
        seenUrls.add(c.url);
        combinedCitations.push(c);
      }
    }

    const totalSources = combinedCitations.length;
    const searchLabel = fallbackUsed
      ? collegePapersFoundCount > 0
        ? `College + Anna University Fallback (${yearRange})`
        : `Anna University Fallback (${yearRange})`
      : `${subject.collegeName} (${yearRange})`;

    // Synthesize structured JSON AnalysisReport from the grounded search findings using low thinking for speed
    const synthesis = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are StudyMate AI, a strictly honest college exam analyst.
Convert the real web search findings below into a structured JSON exam analysis report highlighting the COMMON and REPEATED questions from the last 5 years (${yearRange}).
Honesty rules:
1. Clearly state in confidenceReason and patternSummary whether the analysis used ${subject.collegeName}'s own papers OR automatically fell back to Anna University question papers because sufficient ${subject.collegeName} papers were not publicly available.
2. Only set appearancesVerified=true when the search notes genuinely verify appearance across discovered web archives.
3. Populate sourceDocument with the real source title or website name from the grounded citations (or "Anna University Web Archive" / "${subject.collegeName} Web Search" when aggregated). Do NOT invent fake PDF filenames or page numbers (use "Web Archive" or "Not verified" for sourcePage).
4. Set evidenceKind to "Verified Pattern" only for topics clearly confirmed across multiple searched years/sources, otherwise "AI Estimate".
5. Set confidenceLevel honestly: "High" only if 4+ distinct papers across multiple years were verified; "Moderate" for good web archive coverage; "Low" when scarce.
6. Return 10 to 14 crisp high-value questions covering the syllabus units with concise reason and relevantNotes (1-2 short sentences each).`,
      input: `Student Academic Context:
College: ${subject.collegeName}
University: ${subject.universityName || 'Anna University'}
Department: ${subject.department}
Semester: ${subject.semester}
Subject: ${subject.subjectName} (${subject.subjectCode})
Exam Type: ${subject.examType}
Exam Pattern: ${subject.examPattern || 'Part A: 10 x 2 = 20; Part B: 5 x 13 = 65; Part C: 1 x 15 = 15'}
Total Marks: ${subject.totalMarks}
Syllabus Units:
${unitListText}

Search Scope: ${searchLabel}
College Papers Found Count: ${collegePapersFoundCount} (${foundCollegeYears.join(', ') || 'none explicitly verified'})
Anna University Fallback Triggered: ${fallbackUsed ? 'YES' : 'NO'}

--- COLLEGE SEARCH FINDINGS ---
${collegeText.slice(0, 6000) || '(No college-specific papers found)'}

--- ANNA UNIVERSITY FALLBACK FINDINGS ---
${fallbackUsed ? annaText.slice(0, 6000) || '(No additional Anna University details found)' : '(Not needed — sufficient college-specific coverage)'}

--- DISCOVERED WEB CITATION SOURCES (${totalSources}) ---
${combinedCitations.slice(0, 12).map((c, i) => `${i + 1}. ${c.title} (${c.url})`).join('\n') || '(No direct URLs returned)'}`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            confidenceLevel: { type: 'string', enum: ['High', 'Moderate', 'Low'] },
            confidenceReason: { type: 'string' },
            patternSummary: { type: 'string' },
            disclaimer: { type: 'string' },
            unitSummaries: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  unitNumber: { type: 'integer' },
                  unitTitle: { type: 'string' },
                  questionCount: { type: 'integer' },
                  highPriorityCount: { type: 'integer' },
                  repeatedCount: { type: 'integer' },
                  weightageNote: { type: 'string' },
                },
                required: [
                  'unitNumber',
                  'unitTitle',
                  'questionCount',
                  'highPriorityCount',
                  'repeatedCount',
                  'weightageNote',
                ],
              },
            },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  questionNumber: { type: 'integer' },
                  questionText: { type: 'string' },
                  unitNumber: { type: 'integer' },
                  unitTitle: { type: 'string' },
                  expectedMarks: { type: 'integer' },
                  marksSupported: { type: 'boolean' },
                  priority: { type: 'string', enum: ['High', 'Medium', 'Low'] },
                  priorityScore: { type: 'integer' },
                  questionType: {
                    type: 'string',
                    enum: ['Long Answer', 'Short Answer', 'Numerical', 'Derivation', 'Diagram', 'Definition'],
                  },
                  reason: { type: 'string' },
                  appearances: { type: 'integer' },
                  appearancesVerified: { type: 'boolean' },
                  sourceDocument: { type: 'string' },
                  sourcePage: { type: 'string' },
                  relevantNotes: { type: 'string' },
                  evidenceKind: {
                    type: 'string',
                    enum: ['Verified Pattern', 'Lecturer Emphasis', 'AI Estimate'],
                  },
                  isRepeated: { type: 'boolean' },
                },
                required: [
                  'questionNumber',
                  'questionText',
                  'unitNumber',
                  'unitTitle',
                  'expectedMarks',
                  'marksSupported',
                  'priority',
                  'priorityScore',
                  'questionType',
                  'reason',
                  'appearances',
                  'appearancesVerified',
                  'sourceDocument',
                  'sourcePage',
                  'relevantNotes',
                  'evidenceKind',
                  'isRepeated',
                ],
              },
            },
          },
          required: [
            'title',
            'confidenceLevel',
            'confidenceReason',
            'patternSummary',
            'disclaimer',
            'unitSummaries',
            'questions',
          ],
        },
      },
    });

    const jsonText = synthesis.output_text?.trim() || '';
    if (!jsonText) {
      res.status(502).json({ error: 'Web search analysis returned an empty result. Please try again.' });
      return;
    }

    const reportData = extractJsonObject(jsonText);
    const formattedSources = combinedCitations
      .slice(0, 18)
      .map((c) => formatWebSourceEntry(c.title, c.url));

    const responseBody = {
      ...reportData,
      sourceType: 'ai_verified',
      searchScope: fallbackUsed
        ? collegePapersFoundCount > 0
          ? 'mixed_web'
          : 'anna_university_fallback'
        : 'college_specific',
      fallbackUsed,
      collegePapersFoundCount,
      yearsSearched: years,
      paperCount: Math.max(collegePapersFoundCount, combinedCitations.length > 0 ? Math.min(5, combinedCitations.length) : 0),
      materialNames:
        formattedSources.length > 0
          ? formattedSources
          : [`Web Search: ${searchLabel}`],
      webSources: combinedCitations.slice(0, 18),
    };
    if (Array.isArray(reportData.questions) && reportData.questions.length > 0) {
      setCachedSearch(papersCacheKey, responseBody);
    }
    res.json(responseBody);
  } catch (err) {
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// Handle multer file size/type errors cleanly
app.use((err: unknown, _req: Request, res: Response, next: (e?: unknown) => void) => {
  if (err && typeof err === 'object' && 'code' in err && (err as { code: string }).code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({ error: 'File exceeds the 12 MB upload limit.' });
    return;
  }
  next(err);
});

// Return clean JSON 404 for unknown API routes before SPA HTML fallback
app.all(/^\/api(?:\/|$)/, (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/.*/, (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('App build not found. Run npm run build first.');
      }
    });
  } else {
    // Serve valid Web App Manifest JSON in dev mode so browsers do not log a manifest syntax error
    app.get('/manifest.webmanifest', (_req: Request, res: Response) => {
      res.type('application/manifest+json').json({
        id: '/',
        name: 'StudyMate AI – Exam Prep',
        short_name: 'StudyMate',
        description:
          'Evidence-based college exam question prediction and study preparation assistant powered by your syllabus, notes, and previous-year papers.',
        theme_color: '#1D4ED8',
        background_color: '#F8FAFC',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        categories: ['education', 'productivity'],
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      });
    });

    const { createServer } = await import('vite');
    const vite = await createServer({
      plugins: [
        {
          name: 'noop-hmr-client-connect',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return code.replace('await wsTransport.connect(handlers);', 'return;');
            }
            return null;
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyMate AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
