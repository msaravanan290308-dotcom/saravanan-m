import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Download,
  ExternalLink,
  FileDown,
  FileSearch,
  Printer,
  Search,
  ShieldAlert,
} from 'lucide-react';
import type {
  AnalysisReport,
  AnswerResult,
  PredictedQuestion,
  QuestionFilters,
  SavedQuestion,
} from '../types';
import { filterAndSortQuestions } from '../utils/analysisHelpers';
import { exportAnalysisPdf } from '../utils/pdfExport';
import { extractWebSourcesFromMaterialNames } from '../utils/webPaperSearch';
import { ExportStudyGuideModal } from './ExportStudyGuideModal';

interface AnalysisResultsPageProps {
  report: AnalysisReport | null;
  savedQuestions: SavedQuestion[];
  cachedAnswers: Record<string, AnswerResult>;
  onSelectQuestion: (question: PredictedQuestion) => void;
  onSaveQuestion: (question: PredictedQuestion) => Promise<void>;
  onGoToUpload: () => void;
  onLoadSample: () => void;
}

const TABS: Array<{ id: QuestionFilters['tab']; label: string }> = [
  { id: 'most_important', label: 'Most Important' },
  { id: 'repeated', label: 'Repeated PYQ' },
  { id: 'unit_wise', label: 'Unit-Wise' },
  { id: 'long_answer', label: 'Long Answer' },
  { id: 'short_answer', label: 'Short Answer' },
  { id: 'numerical_derivation', label: 'Numerical & Derivations' },
  { id: 'quick_revision', label: 'Quick Revision' },
];

export function AnalysisResultsPage({
  report,
  savedQuestions,
  cachedAnswers,
  onSelectQuestion,
  onSaveQuestion,
  onGoToUpload,
  onLoadSample,
}: AnalysisResultsPageProps) {
  const [filters, setFilters] = useState<QuestionFilters>({
    tab: 'most_important',
    unit: 'all',
    marks: 'all',
    priority: 'all',
    type: 'all',
    search: '',
  });
  const [showExportModal, setShowExportModal] = useState(false);

  const savedTexts = useMemo(
    () => new Set(savedQuestions.map((s) => s.questionText.trim().toLowerCase())),
    [savedQuestions]
  );

  const filtered = useMemo(() => {
    if (!report) return [];
    return filterAndSortQuestions(report.questions, filters);
  }, [report, filters]);

  const webSources = useMemo(
    () => (report ? extractWebSourcesFromMaterialNames(report.materialNames || []) : []),
    [report]
  );

  const unitOptions = useMemo(() => {
    if (!report) return [];
    return Array.from(new Set(report.questions.map((q) => q.unitNumber))).sort((a, b) => a - b);
  }, [report]);

  const markOptions = useMemo(() => {
    if (!report) return [];
    return Array.from(
      new Set(report.questions.filter((q) => q.expectedMarks > 0).map((q) => q.expectedMarks))
    ).sort((a, b) => a - b);
  }, [report]);

  if (!report) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <FileSearch className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="mt-3 font-display text-xl font-bold text-slate-900">No analysis generated yet</h2>
        <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
          Upload your previous-year papers, syllabus PDF, or notes and run AI analysis to view ranked
          exam questions here.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoToUpload}
            className="px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 cursor-pointer"
          >
            Upload Materials
          </button>
          <button
            type="button"
            onClick={onLoadSample}
            className="px-5 py-2.5 bg-white border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Preview Sample Report
          </button>
        </div>
      </div>
    );
  }

  const handleExportWithAnswers = () => {
    const answersMap: Record<string, string> = {};
    for (const q of filtered) {
      if (cachedAnswers[q.id]?.aiExplanation) {
        answersMap[q.id] = cachedAnswers[q.id].aiExplanation;
      }
    }
    exportAnalysisPdf(report, filtered, {
      titleSuffix: Object.keys(answersMap).length > 0 ? 'With_Answers' : undefined,
      includeAnswers: answersMap,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header + Export Controls */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-blue-700">
            {report.sourceType === 'sample_demo'
              ? 'Sample Demonstration Report (Not a Live AI Upload)'
              : 'Evidence-Based AI Analysis'}
            {' · '}
            {report.subjectCode} · {report.examType}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 leading-tight">
            {report.title}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {report.collegeName} · {report.department} · {report.semester} · {report.paperCount} paper(s)
            referenced
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 whitespace-nowrap cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export Study Guide
          </button>
          <button
            type="button"
            onClick={() => exportAnalysisPdf(report, filtered)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Quick PDF
          </button>
          <button
            type="button"
            onClick={handleExportWithAnswers}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            Export w/ Answers
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* Transparency & Confidence Panel */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-1.5 text-xs text-slate-700 leading-relaxed">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          <p>
            <strong className="text-slate-900">Confidence Level: {report.confidenceLevel}</strong>
            {' — '}
            {report.confidenceReason}
          </p>
        </div>
        <p className="text-slate-600 sm:pl-6.5">{report.patternSummary}</p>
        {webSources.length > 0 && (
          <div className="pt-2.5 mt-2 border-t border-slate-200 sm:pl-6.5">
            <p className="font-semibold text-slate-800 mb-1.5">
              Web Sources Referenced ({webSources.length}):
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {webSources.slice(0, 8).map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-700 hover:underline max-w-[260px]"
                >
                  <span className="truncate">{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ))}
            </div>
          </div>
        )}
        <p className="text-slate-500 italic sm:pl-6.5">{report.disclaimer}</p>
      </div>

      {/* Interactive Category Tabs */}
      <div className="overflow-x-auto pb-1 no-print">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={filters.tab === t.id}
              onClick={() => setFilters((prev) => ({ ...prev, tab: t.id }))}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filters.tab === t.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 no-print">
        <div className="relative sm:col-span-2 lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search questions"
            value={filters.search}
            onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
            placeholder="Search question, topic, or source..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-blue-600"
          />
        </div>

        <select
          aria-label="Filter by unit"
          value={filters.unit}
          onChange={(e) => setFilters((prev) => ({ ...prev, unit: e.target.value }))}
          className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700"
        >
          <option value="all">All Units</option>
          {unitOptions.map((u) => (
            <option key={u} value={String(u)}>
              Unit {u}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by priority"
          value={filters.priority}
          onChange={(e) => setFilters((prev) => ({ ...prev, priority: e.target.value }))}
          className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700"
        >
          <option value="all">All Priorities</option>
          <option value="High">High Priority</option>
          <option value="Medium">Medium Priority</option>
          <option value="Low">Low Priority</option>
        </select>

        <select
          aria-label="Filter by marks"
          value={filters.marks}
          onChange={(e) => setFilters((prev) => ({ ...prev, marks: e.target.value }))}
          className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700"
        >
          <option value="all">All Marks</option>
          {markOptions.map((m) => (
            <option key={m} value={String(m)}>
              {m} Marks
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by question type"
          value={filters.type}
          onChange={(e) => setFilters((prev) => ({ ...prev, type: e.target.value }))}
          className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700"
        >
          <option value="all">All Types</option>
          <option value="Long Answer">Long Answer</option>
          <option value="Short Answer">Short Answer</option>
          <option value="Numerical">Numerical</option>
          <option value="Derivation">Derivation</option>
          <option value="Diagram">Diagram</option>
          <option value="Definition">Definition</option>
        </select>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          Showing <strong className="font-mono text-slate-800">{filtered.length}</strong> of{' '}
          <strong className="font-mono text-slate-800">{report.questions.length}</strong> questions
        </span>
        {(filters.unit !== 'all' ||
          filters.marks !== 'all' ||
          filters.priority !== 'all' ||
          filters.type !== 'all' ||
          filters.search !== '') && (
          <button
            type="button"
            onClick={() =>
              setFilters((prev) => ({
                ...prev,
                unit: 'all',
                marks: 'all',
                priority: 'all',
                type: 'all',
                search: '',
              }))
            }
            className="font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Question List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          No questions match the current filter criteria. Try selecting All Units or clearing the search box.
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((q) => {
            const isSaved = savedTexts.has(q.questionText.trim().toLowerCase());
            const priorityClass =
              q.priority === 'High'
                ? 'text-red-700 font-semibold'
                : q.priority === 'Medium'
                  ? 'text-amber-700 font-semibold'
                  : 'text-emerald-700 font-semibold';

            return (
              <article
                key={q.id}
                className="bg-white border border-slate-200 rounded-xl p-5 hover:border-blue-300 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    {/* Clean unboxed metadata line */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900">
                        Q{q.questionNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={priorityClass}>{q.priority} Priority</span>
                      <span aria-hidden="true">·</span>
                      <span>Unit {q.unitNumber}</span>
                      {q.marksSupported && q.expectedMarks > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{q.expectedMarks} Marks</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{q.questionType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.evidenceKind}</span>
                      {q.appearancesVerified && q.appearances > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">Appeared {q.appearances}x</span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectQuestion(q)}
                      className="mt-2.5 text-left font-display text-[15px] font-semibold text-slate-900 hover:text-blue-700 leading-snug cursor-pointer"
                    >
                      {q.questionText}
                    </button>

                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">{q.reason}</p>

                    <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>
                        Source: <strong className="font-medium text-slate-700">{q.sourceDocument}</strong>
                        {q.sourcePage && q.sourcePage !== 'Not verified' ? ` (${q.sourcePage})` : ''}
                      </span>
                      {q.relevantNotes && <span>Notes: {q.relevantNotes}</span>}
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0 no-print">
                    <button
                      type="button"
                      onClick={() => onSelectQuestion(q)}
                      className="px-3.5 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 whitespace-nowrap cursor-pointer"
                    >
                      Answer &amp; Notes
                    </button>
                    <button
                      type="button"
                      disabled={isSaved}
                      onClick={() => void onSaveQuestion(q)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:text-emerald-700 disabled:border-emerald-200 whitespace-nowrap cursor-pointer"
                    >
                      {isSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                      {isSaved ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showExportModal && (
        <ExportStudyGuideModal
          report={report}
          cachedAnswers={cachedAnswers}
          onClose={() => setShowExportModal(false)}
        />
      )}
    </div>
  );
}
