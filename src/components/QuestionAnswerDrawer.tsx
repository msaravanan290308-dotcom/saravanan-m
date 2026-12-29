import { useState } from 'react';
import { Bookmark, BookmarkCheck, Loader2, Sparkles, X } from 'lucide-react';
import type { AnswerMode, AnswerResult, PredictedQuestion, StudyMaterial, Subject } from '../types';
import { parseJsonResponse } from '../utils/analysisHelpers';

interface QuestionAnswerDrawerProps {
  question: PredictedQuestion;
  subject: Subject | null;
  materials: StudyMaterial[];
  isSaved: boolean;
  onSaveQuestion: (q: PredictedQuestion, aiAnswer?: string) => Promise<void>;
  onClose: () => void;
  cachedAnswer: AnswerResult | null;
  onCacheAnswer: (questionId: string, answer: AnswerResult) => void;
}

const MODES: Array<{ id: AnswerMode; label: string }> = [
  { id: 'exam_ready', label: 'Exam-Ready' },
  { id: 'simple', label: 'Simple Explanation' },
  { id: 'step_by_step', label: 'Step-by-Step' },
  { id: 'revision_notes', label: 'Revision Notes' },
  { id: 'quick_summary', label: 'Quick Summary' },
];

export function QuestionAnswerDrawer({
  question,
  subject,
  materials,
  isSaved,
  onSaveQuestion,
  onClose,
  cachedAnswer,
  onCacheAnswer,
}: QuestionAnswerDrawerProps) {
  const [selectedMode, setSelectedMode] = useState<AnswerMode>(cachedAnswer?.mode || 'exam_ready');
  const [answer, setAnswer] = useState<AnswerResult | null>(cachedAnswer);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleGenerate = async (mode: AnswerMode) => {
    setSelectedMode(mode);
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          subject: {
            subjectName: subject?.subjectName || question.subjectName,
            subjectCode: subject?.subjectCode || '',
            examPattern: subject?.examPattern || '',
          },
          question: {
            questionText: question.questionText,
            unitNumber: question.unitNumber,
            expectedMarks: question.expectedMarks || 13,
            questionType: question.questionType,
            sourceDocument: question.sourceDocument,
          },
          materials: materials.slice(0, 5).map((m) => ({
            fileName: m.fileName,
            category: m.category,
            examYear: m.examYear,
            pageCount: m.pageCount,
            extractedText: m.extractedText.slice(0, 4500),
          })),
        }),
      });
      const data = await parseJsonResponse<AnswerResult>(
        response,
        'Could not generate an answer.'
      );
      setAnswer(data);
      onCacheAnswer(question.id, data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Answer generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveQuestion(question, answer?.aiExplanation);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <aside className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-800">Q{question.questionNumber}</span>
              <span aria-hidden="true">·</span>
              <span>Unit {question.unitNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{question.priority} Priority</span>
              {question.marksSupported && question.expectedMarks > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{question.expectedMarks} Marks</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{question.questionType}</span>
            </div>
            <h3 className="mt-2 font-display text-base font-semibold text-slate-900 leading-snug">
              {question.questionText}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close question details"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-900 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Evidence & Traceability */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
            <p className="font-semibold text-slate-800">Evidence &amp; Selection Reason</p>
            <p className="text-slate-600 leading-relaxed">{question.reason}</p>
            <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
              <span>
                <strong className="text-slate-800">Type:</strong> {question.evidenceKind}
              </span>
              <span>
                <strong className="text-slate-800">Source:</strong> {question.sourceDocument}
              </span>
              <span>
                <strong className="text-slate-800">Page:</strong> {question.sourcePage}
              </span>
              <span>
                <strong className="text-slate-800">Appearances:</strong>{' '}
                {question.appearancesVerified
                  ? `${question.appearances} verified`
                  : 'Not verified'}
              </span>
            </div>
          </div>

          {/* Mode Buttons */}
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2.5">
              Request Answer or Study Notes
            </p>
            <div className="flex flex-wrap gap-2">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={loading}
                  onClick={() => void handleGenerate(m.id)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    selectedMode === m.id && answer
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-blue-400 hover:text-blue-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {loading && (
            <div className="py-10 flex flex-col items-center justify-center text-slate-500 text-sm">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-2" />
              Drafting {selectedMode.replace('_', ' ')} answer...
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3.5">
              {error}
            </p>
          )}

          {!loading && !answer && !error && (
            <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center">
              <Sparkles className="w-6 h-6 text-blue-500 mx-auto" />
              <p className="mt-2 text-sm font-medium text-slate-800">
                Choose a format above to generate an answer
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Content extracted from your uploaded notes is clearly separated from AI-generated explanations.
              </p>
            </div>
          )}

          {!loading && answer && (
            <div className="space-y-5">
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                <p className="text-xs font-semibold text-slate-700 mb-1.5">
                  Directly from Your Uploaded Documents
                </p>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">
                  {answer.extractedFromSources}
                </p>
              </div>

              <div className="border border-blue-200 rounded-xl p-5 bg-white">
                <p className="text-xs font-semibold text-blue-700 mb-2">
                  AI-Generated Explanation ({MODES.find((m) => m.id === answer.mode)?.label})
                </p>
                <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                  {answer.aiExplanation}
                </div>

                {answer.keyPoints?.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-slate-200">
                    <p className="text-xs font-semibold text-slate-800 mb-2">Key Exam Points</p>
                    <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                      {answer.keyPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {answer.diagramTip && (
                  <div className="mt-4 pt-3 border-t border-slate-200 text-xs text-slate-600">
                    <strong className="text-slate-800">Diagram / Presentation Tip:</strong>{' '}
                    {answer.diagramTip}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
          <button
            type="button"
            disabled={saving || isSaved}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 disabled:bg-emerald-700 transition-colors cursor-pointer"
          >
            {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
            {isSaved ? 'Saved to Study List' : saving ? 'Saving...' : 'Save to Study List'}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
        </div>
      </aside>
    </div>
  );
}
