import { useMemo, useState } from 'react';
import { Check, Download, FileText, Printer, X } from 'lucide-react';
import type { AnalysisReport, AnswerResult } from '../types';
import {
  computeStudyGuideStats,
  DEFAULT_STUDY_GUIDE_OPTIONS,
  filterQuestionsForStudyGuide,
} from '../utils/studyGuide';
import type { StudyGuideOptions, StudyGuidePriorityScope } from '../utils/studyGuide';
import { exportCompleteStudyGuidePdf } from '../utils/pdfExport';

interface ExportStudyGuideModalProps {
  report: AnalysisReport;
  cachedAnswers: Record<string, AnswerResult>;
  onClose: () => void;
}

const SCOPES: Array<{ id: StudyGuidePriorityScope; label: string }> = [
  { id: 'all', label: 'All Priorities' },
  { id: 'high_medium', label: 'High & Medium' },
  { id: 'high_only', label: 'High Priority Only' },
];

export function ExportStudyGuideModal({
  report,
  cachedAnswers,
  onClose,
}: ExportStudyGuideModalProps) {
  const [options, setOptions] = useState<StudyGuideOptions>(DEFAULT_STUDY_GUIDE_OPTIONS);
  const [exportedFile, setExportedFile] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const scopedQuestions = useMemo(
    () => filterQuestionsForStudyGuide(report.questions, options.priorityScope),
    [report.questions, options.priorityScope]
  );

  const stats = useMemo(() => computeStudyGuideStats(scopedQuestions), [scopedQuestions]);

  const cachedAnswerCount = useMemo(
    () =>
      scopedQuestions.filter((q) => Boolean(cachedAnswers[q.id]?.aiExplanation?.trim())).length,
    [scopedQuestions, cachedAnswers]
  );

  const toggle = (key: Exclude<keyof StudyGuideOptions, 'priorityScope'>) => {
    setExportedFile(null);
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleDownload = () => {
    setError(null);
    if (
      !options.includeCover &&
      !options.includeExecutiveSummary &&
      !options.includeChecklist &&
      !options.includeQuestions &&
      !options.includeNotesPage
    ) {
      setError('Select at least one section to include in your PDF study guide.');
      return;
    }

    try {
      const answersMap: Record<string, string> = {};
      if (options.includeAnswers) {
        for (const q of scopedQuestions) {
          const text = cachedAnswers[q.id]?.aiExplanation?.trim();
          if (text) answersMap[q.id] = text;
        }
      }
      const filename = exportCompleteStudyGuidePdf(report, options, answersMap);
      setExportedFile(filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate PDF study guide.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-guide-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 text-blue-600 shrink-0" />
            <div className="min-w-0">
              <h3 id="export-guide-title" className="font-display text-base font-bold text-slate-900">
                Export Printable PDF Study Guide
              </h3>
              <p className="text-xs text-slate-500 truncate">
                {report.subjectCode} · {report.subjectName}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close export dialog"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Priority Scope */}
          <div>
            <p className="text-xs font-semibold text-slate-800 mb-2">Question Scope</p>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg" role="radiogroup" aria-label="Question priority scope">
              {SCOPES.map((scope) => (
                <button
                  key={scope.id}
                  type="button"
                  role="radio"
                  aria-checked={options.priorityScope === scope.id}
                  onClick={() => {
                    setExportedFile(null);
                    setOptions((prev) => ({ ...prev, priorityScope: scope.id }));
                  }}
                  className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    options.priorityScope === scope.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {scope.label}
                </button>
              ))}
            </div>
          </div>

          {/* Section Toggles */}
          <div>
            <p className="text-xs font-semibold text-slate-800 mb-2">Included Sections</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 border border-slate-200 rounded-xl overflow-hidden bg-slate-200 gap-px">
              {[
                {
                  key: 'includeCover' as const,
                  title: 'Cover Page & Academic Summary',
                  desc: 'College, subject code, confidence rating, sources, and disclaimer.',
                },
                {
                  key: 'includeExecutiveSummary' as const,
                  title: 'Pattern & Unit Weightage Table',
                  desc: 'Overview of exam trends and unit-by-unit priority breakdown.',
                },
                {
                  key: 'includeChecklist' as const,
                  title: 'Printable Revision Checklist',
                  desc: 'Tick-off list of High-Priority and repeated questions for exam day.',
                },
                {
                  key: 'includeQuestions' as const,
                  title: 'Unit-Wise Questions & Citations',
                  desc: 'Full question text, reasoning, marks, source document, and page.',
                },
                {
                  key: 'includeAnswers' as const,
                  title: 'Include Generated AI Answers',
                  desc:
                    cachedAnswerCount > 0
                      ? `Appends ${cachedAnswerCount} generated answer(s) beneath questions.`
                      : 'Generate answers from a question drawer first to bundle them.',
                },
                {
                  key: 'includeNotesPage' as const,
                  title: 'Blank Ruled Notes Page',
                  desc: 'Clean ruled A4 sheet at the back for handwritten formulas.',
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-start gap-2.5 px-3.5 py-3 bg-white hover:bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={options[item.key]}
                    onChange={() => toggle(item.key)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 leading-snug">{item.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{item.desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Preview Summary Strip */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 grid grid-cols-4 gap-3 text-center">
            <div>
              <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums leading-tight">
                {stats.total}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Questions</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-red-700 tabular-nums leading-tight">
                {stats.highCount}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">High Priority</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-blue-700 tabular-nums leading-tight">
                {stats.repeatedCount}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Repeated</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums leading-tight">
                {stats.unitCount}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Units</p>
            </div>
          </div>
        </div>

        {(error || exportedFile) && (
          <div className="px-6 py-2.5 border-t border-slate-100 bg-white shrink-0">
            {error && (
              <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2">
                {error}
              </p>
            )}
            {exportedFile && (
              <p role="status" className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  Downloaded <strong className="font-mono">{exportedFile}</strong> successfully.
                </span>
              </p>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              window.print();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Page
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={scopedQuestions.length === 0 && options.includeQuestions}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download PDF Study Guide
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
