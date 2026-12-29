import type {
  ConfidenceLevel,
  MaterialCategory,
  PredictedQuestion,
  PriorityLevel,
  QuestionFilters,
  StudyMaterial,
} from '../types';

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'text/markdown',
  'text/csv',
]);

export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB per file

export function validateUploadFile(file: { name: string; size: number; type: string }): string | null {
  if (!file.name || file.name.trim().length === 0) {
    return 'File name is missing.';
  }
  if (file.size <= 0) {
    return `"${file.name}" is empty.`;
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return `"${file.name}" exceeds the 12 MB limit.`;
  }
  const lower = file.name.toLowerCase();
  const extOk =
    lower.endsWith('.pdf') ||
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.txt') ||
    lower.endsWith('.md') ||
    lower.endsWith('.csv');

  if (!ALLOWED_UPLOAD_MIME_TYPES.has(file.type) && !extOk) {
    return `"${file.name}" is not a supported format. Upload PDF, PNG, JPG, WEBP, TXT, MD, or CSV files.`;
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function countPreviousYearPapers(materials: Pick<StudyMaterial, 'category'>[]): number {
  return materials.filter(
    (m) => m.category === 'Previous-Year Paper' || m.category === 'Model Exam Paper'
  ).length;
}

export function computeEvidenceConfidence(
  materials: Array<{ category: MaterialCategory; extractionStatus: string }>
): { level: ConfidenceLevel; reason: string } {
  const readyMaterials = materials.filter((m) => m.extractionStatus === 'Ready');
  const paperCount = readyMaterials.filter((m) => m.category === 'Previous-Year Paper').length;
  const modelCount = readyMaterials.filter((m) => m.category === 'Model Exam Paper').length;
  const hasSyllabus = readyMaterials.some((m) => m.category === 'Syllabus PDF');
  const hasLecturer = readyMaterials.some((m) => m.category === 'Lecturer Important Questions');

  if (paperCount >= 3 && (hasSyllabus || hasLecturer)) {
    return {
      level: 'High',
      reason: `Based on ${paperCount} previous-year papers plus ${[
        hasSyllabus ? 'syllabus' : '',
        hasLecturer ? 'lecturer important questions' : '',
        modelCount > 0 ? `${modelCount} model paper(s)` : '',
      ]
        .filter(Boolean)
        .join(', ')}. Still an estimate, not a guarantee.`,
    };
  }

  if (paperCount >= 1 || modelCount >= 1 || hasLecturer) {
    return {
      level: 'Moderate',
      reason: `Limited college-specific papers available (${paperCount} previous-year, ${modelCount} model). Rankings combine available papers with syllabus and notes coverage.`,
    };
  }

  return {
    level: 'Low',
    reason:
      'No previous-year question papers were uploaded yet. Rankings are syllabus- and notes-based estimates only; upload 2-3 college papers to verify repetition patterns.',
  };
}

export function scoreToPriority(score: number): PriorityLevel {
  if (score >= 72) return 'High';
  if (score >= 45) return 'Medium';
  return 'Low';
}

export function filterAndSortQuestions(
  questions: PredictedQuestion[],
  filters: QuestionFilters
): PredictedQuestion[] {
  const searchTerm = filters.search.trim().toLowerCase();

  let list = questions.filter((q) => {
    switch (filters.tab) {
      case 'repeated':
        if (!q.isRepeated && q.appearances < 2) return false;
        break;
      case 'long_answer':
        if (q.questionType !== 'Long Answer' && q.expectedMarks < 8) return false;
        break;
      case 'short_answer':
        if (q.questionType !== 'Short Answer' && q.questionType !== 'Definition' && q.expectedMarks > 5) {
          return false;
        }
        break;
      case 'numerical_derivation':
        if (q.questionType !== 'Numerical' && q.questionType !== 'Derivation') return false;
        break;
      case 'quick_revision':
        if (q.questionType !== 'Definition' && q.questionType !== 'Short Answer' && q.priority !== 'High') {
          return false;
        }
        break;
      default:
        break;
    }

    if (filters.unit !== 'all' && String(q.unitNumber) !== filters.unit) return false;
    if (filters.priority !== 'all' && q.priority !== filters.priority) return false;
    if (filters.type !== 'all' && q.questionType !== filters.type) return false;

    if (filters.marks !== 'all') {
      const m = Number(filters.marks);
      if (q.expectedMarks !== m) return false;
    }

    if (searchTerm) {
      const hay = `${q.questionText} ${q.unitTitle} ${q.reason} ${q.sourceDocument} ${q.questionType}`.toLowerCase();
      if (!hay.includes(searchTerm)) return false;
    }

    return true;
  });

  if (filters.tab === 'unit_wise') {
    list = [...list].sort((a, b) => a.unitNumber - b.unitNumber || b.priorityScore - a.priorityScore);
  } else if (filters.tab === 'repeated') {
    list = [...list].sort((a, b) => b.appearances - a.appearances || b.priorityScore - a.priorityScore);
  } else {
    list = [...list].sort((a, b) => b.priorityScore - a.priorityScore || a.questionNumber - b.questionNumber);
  }

  return list;
}

export function sanitizeCsvOrId(raw: string, maxLen = 128): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned || 'item';
}

export function computePreparationStats(
  savedQuestions: Array<{ isPrepared: boolean; priority: PriorityLevel }>
): { total: number; prepared: number; pending: number; highPending: number; percent: number } {
  const total = savedQuestions.length;
  const prepared = savedQuestions.filter((q) => q.isPrepared).length;
  const pending = total - prepared;
  const highPending = savedQuestions.filter((q) => !q.isPrepared && q.priority === 'High').length;
  const percent = total === 0 ? 0 : Math.round((prepared / total) * 100);
  return { total, prepared, pending, highPending, percent };
}

export function clampString(value: string, maxLen: number): string {
  return value.length <= maxLen ? value : value.slice(0, maxLen);
}

export async function parseJsonResponse<T = Record<string, unknown>>(
  response: Response,
  fallbackError = 'Request failed. Please try again.'
): Promise<T & { error?: string }> {
  const raw = await response.text();
  if (!raw.trim()) {
    if (!response.ok) {
      throw new Error(`${fallbackError} (HTTP ${response.status})`);
    }
    return {} as T & { error?: string };
  }
  let parsed: T & { error?: string };
  try {
    parsed = JSON.parse(raw) as T & { error?: string };
  } catch {
    throw new Error(
      response.ok
        ? 'Received an unexpected response format from the server.'
        : `${fallbackError} (HTTP ${response.status})`
    );
  }
  if (!response.ok) {
    throw new Error(String(parsed.error || `${fallbackError} (HTTP ${response.status})`));
  }
  return parsed;
}
