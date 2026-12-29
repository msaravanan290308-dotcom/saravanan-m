import type { AnalysisReport, PredictedQuestion, PriorityLevel } from '../types';

export type StudyGuidePriorityScope = 'all' | 'high_medium' | 'high_only';

export interface StudyGuideOptions {
  includeCover: boolean;
  includeExecutiveSummary: boolean;
  includeChecklist: boolean;
  includeQuestions: boolean;
  includeAnswers: boolean;
  includeNotesPage: boolean;
  priorityScope: StudyGuidePriorityScope;
}

export const DEFAULT_STUDY_GUIDE_OPTIONS: StudyGuideOptions = {
  includeCover: true,
  includeExecutiveSummary: true,
  includeChecklist: true,
  includeQuestions: true,
  includeAnswers: true,
  includeNotesPage: true,
  priorityScope: 'all',
};

export interface StudyGuideStats {
  total: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  repeatedCount: number;
  verifiedCount: number;
  unitCount: number;
}

export function filterQuestionsForStudyGuide(
  questions: PredictedQuestion[],
  scope: StudyGuidePriorityScope
): PredictedQuestion[] {
  const allowed: Record<StudyGuidePriorityScope, PriorityLevel[]> = {
    all: ['High', 'Medium', 'Low'],
    high_medium: ['High', 'Medium'],
    high_only: ['High'],
  };
  const set = new Set(allowed[scope]);
  return questions.filter((q) => set.has(q.priority));
}

export function computeStudyGuideStats(
  questions: PredictedQuestion[]
): StudyGuideStats {
  const unitSet = new Set<number>();
  let highCount = 0;
  let mediumCount = 0;
  let lowCount = 0;
  let repeatedCount = 0;
  let verifiedCount = 0;

  for (const q of questions) {
    unitSet.add(q.unitNumber);
    if (q.priority === 'High') highCount++;
    else if (q.priority === 'Medium') mediumCount++;
    else lowCount++;
    if (q.isRepeated || (q.appearancesVerified && q.appearances >= 2)) repeatedCount++;
    if (q.evidenceKind === 'Verified Pattern') verifiedCount++;
  }

  return {
    total: questions.length,
    highCount,
    mediumCount,
    lowCount,
    repeatedCount,
    verifiedCount,
    unitCount: unitSet.size,
  };
}

export function groupQuestionsByUnit(
  report: Pick<AnalysisReport, 'unitSummaries'>,
  questions: PredictedQuestion[]
): Array<{ unitNumber: number; unitTitle: string; weightageNote: string; questions: PredictedQuestion[] }> {
  const map = new Map<
    number,
    { unitTitle: string; weightageNote: string; questions: PredictedQuestion[] }
  >();

  for (const u of report.unitSummaries || []) {
    map.set(u.unitNumber, {
      unitTitle: u.unitTitle || `Unit ${u.unitNumber}`,
      weightageNote: u.weightageNote || '',
      questions: [],
    });
  }

  for (const q of questions) {
    const existing = map.get(q.unitNumber) || {
      unitTitle: q.unitTitle || `Unit ${q.unitNumber}`,
      weightageNote: '',
      questions: [],
    };
    existing.questions.push(q);
    map.set(q.unitNumber, existing);
  }

  return Array.from(map.entries())
    .filter(([, group]) => group.questions.length > 0)
    .sort((a, b) => a[0] - b[0])
    .map(([unitNumber, group]) => ({
      unitNumber,
      unitTitle: group.unitTitle,
      weightageNote: group.weightageNote,
      questions: group.questions.sort(
        (a, b) => b.priorityScore - a.priorityScore || a.questionNumber - b.questionNumber
      ),
    }));
}

export function buildStudyGuideFilename(
  subjectCode: string,
  priorityScope: StudyGuidePriorityScope
): string {
  const safeCode = (subjectCode || 'StudyMate').replace(/[^a-zA-Z0-9_-]/g, '_');
  const suffix =
    priorityScope === 'high_only'
      ? 'High_Priority_Study_Guide'
      : priorityScope === 'high_medium'
        ? 'Focused_Study_Guide'
        : 'Complete_Study_Guide';
  return `${safeCode}_${suffix}.pdf`;
}
