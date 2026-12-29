export type ExamType = 'Internal Assessment' | 'Model Exam' | 'Semester Exam';

export type MaterialCategory =
  | 'Previous-Year Paper'
  | 'Question Bank'
  | 'Class Notes'
  | 'Lecturer Important Questions'
  | 'Syllabus PDF'
  | 'Model Exam Paper'
  | 'Assignment';

export type PriorityLevel = 'High' | 'Medium' | 'Low';
export type ConfidenceLevel = 'High' | 'Moderate' | 'Low';
export type EvidenceKind = 'Verified Pattern' | 'Lecturer Emphasis' | 'AI Estimate';

export type QuestionType =
  | 'Long Answer'
  | 'Short Answer'
  | 'Numerical'
  | 'Derivation'
  | 'Diagram'
  | 'Definition';

export type PageId =
  | 'home'
  | 'login'
  | 'signup'
  | 'dashboard'
  | 'college'
  | 'upload'
  | 'results'
  | 'units'
  | 'chat'
  | 'saved'
  | 'profile';

export interface UserProfile {
  userId: string;
  displayName: string;
  email: string;
  collegeName: string;
  universityName: string;
  department: string;
  degree: string;
  yearOfStudy: string;
  defaultSemester: string;
  defaultExamPattern: string;
}

export interface Subject {
  id: string;
  ownerId: string;
  collegeName: string;
  universityName: string;
  department: string;
  degree: string;
  yearOfStudy: string;
  semester: string;
  subjectName: string;
  subjectCode: string;
  examType: ExamType;
  examPattern: string;
  totalMarks: number;
  syllabusUnits: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface StudyMaterial {
  id: string;
  ownerId: string;
  subjectId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  category: MaterialCategory;
  extractedText: string;
  pageCount: number;
  extractionStatus: 'Ready' | 'Needs OCR' | 'Failed';
  extractionMethod: string;
  examYear: string;
  createdAt?: string;
}

export interface UnitSummary {
  unitNumber: number;
  unitTitle: string;
  questionCount: number;
  highPriorityCount: number;
  repeatedCount: number;
  weightageNote: string;
}

export interface PredictedQuestion {
  id: string;
  analysisId: string;
  questionNumber: number;
  questionText: string;
  subjectName: string;
  unitNumber: number;
  unitTitle: string;
  expectedMarks: number;
  marksSupported: boolean;
  priority: PriorityLevel;
  priorityScore: number;
  questionType: QuestionType;
  reason: string;
  appearances: number;
  appearancesVerified: boolean;
  sourceDocument: string;
  sourcePage: string;
  relevantNotes: string;
  evidenceKind: EvidenceKind;
  isRepeated: boolean;
}

export interface AnalysisReport {
  id: string;
  ownerId: string;
  subjectId: string;
  title: string;
  subjectName: string;
  subjectCode: string;
  collegeName: string;
  universityName: string;
  department: string;
  semester: string;
  examType: string;
  totalMarks: number;
  sourceType: 'ai_verified' | 'sample_demo';
  confidenceLevel: ConfidenceLevel;
  confidenceReason: string;
  patternSummary: string;
  disclaimer: string;
  paperCount: number;
  materialNames: string[];
  unitSummaries: UnitSummary[];
  questionCount: number;
  questions: PredictedQuestion[];
  createdAt: string;
}

export interface SavedQuestion {
  id: string;
  ownerId: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  analysisId: string;
  questionText: string;
  unitNumber: number;
  expectedMarks: number;
  priority: PriorityLevel;
  questionType: string;
  reason: string;
  sourceDocument: string;
  sourcePage: string;
  isPrepared: boolean;
  personalNote: string;
  aiAnswer: string;
  createdAt: string;
}

export interface AnswerResult {
  extractedFromSources: string;
  aiExplanation: string;
  keyPoints: string[];
  diagramTip: string;
  mode: AnswerMode;
}

export type AnswerMode =
  | 'simple'
  | 'exam_ready'
  | 'step_by_step'
  | 'revision_notes'
  | 'quick_summary';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface QuestionFilters {
  tab:
    | 'most_important'
    | 'repeated'
    | 'unit_wise'
    | 'long_answer'
    | 'short_answer'
    | 'numerical_derivation'
    | 'quick_revision';
  unit: string;
  marks: string;
  priority: string;
  type: string;
  search: string;
}
