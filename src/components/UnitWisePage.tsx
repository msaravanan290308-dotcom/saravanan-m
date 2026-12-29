import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Download, FileDown, Layers3 } from 'lucide-react';
import type { AnalysisReport, AnswerResult, PredictedQuestion } from '../types';
import { exportAnalysisPdf } from '../utils/pdfExport';
import { ExportStudyGuideModal } from './ExportStudyGuideModal';

interface UnitWisePageProps {
  report: AnalysisReport | null;
  cachedAnswers?: Record<string, AnswerResult>;
  onSelectQuestion: (question: PredictedQuestion) => void;
  onGoToUpload: () => void;
}

export function UnitWisePage({
  report,
  cachedAnswers = {},
  onSelectQuestion,
  onGoToUpload,
}: UnitWisePageProps) {
  const [expandedUnit, setExpandedUnit] = useState<number | null>(1);
  const [showExportModal, setShowExportModal] = useState(false);

  const grouped = useMemo(() => {
    if (!report) return [];
    const map = new Map<number, { title: string; items: PredictedQuestion[]; weightageNote: string }>();
    for (const u of report.unitSummaries || []) {
      map.set(u.unitNumber, {
        title: u.unitTitle,
        items: [],
        weightageNote: u.weightageNote,
      });
    }
    for (const q of report.questions) {
      const existing = map.get(q.unitNumber) || {
        title: q.unitTitle || `Unit ${q.unitNumber}`,
        items: [],
        weightageNote: '',
      };
      existing.items.push(q);
      map.set(q.unitNumber, existing);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([unitNumber, val]) => ({
        unitNumber,
        title: val.title,
        weightageNote: val.weightageNote,
        items: val.items.sort((a, b) => b.priorityScore - a.priorityScore),
      }));
  }, [report]);

  if (!report) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <Layers3 className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="mt-3 font-display text-xl font-bold text-slate-900">
          Unit-wise breakdown unavailable
        </h2>
        <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
          Run an analysis first to see important questions organized unit by unit with printable PDF downloads.
        </p>
        <button
          type="button"
          onClick={onGoToUpload}
          className="mt-5 px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 cursor-pointer"
        >
          Go to Upload
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Unit-Wise Important Questions
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {report.subjectCode} · {report.subjectName} — Focus revision unit by unit or download individual PDF sheets.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowExportModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 whitespace-nowrap shrink-0 cursor-pointer no-print"
        >
          <FileDown className="w-3.5 h-3.5" />
          Export Study Guide
        </button>
      </div>

      <div className="space-y-4">
        {grouped.map((group) => {
          const isOpen = expandedUnit === group.unitNumber;
          const highCount = group.items.filter((i) => i.priority === 'High').length;
          return (
            <section
              key={group.unitNumber}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedUnit(isOpen ? null : group.unitNumber)}
                  className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer"
                >
                  <span className="font-mono text-xs font-semibold text-blue-700 mt-1 shrink-0">
                    Unit {group.unitNumber}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                      {group.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {group.items.length} question(s) · {highCount} High Priority
                      {group.weightageNote ? ` · ${group.weightageNote}` : ''}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      exportAnalysisPdf(report, group.items, {
                        titleSuffix: `Unit_${group.unitNumber}`,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unit PDF
                  </button>
                  <button
                    type="button"
                    aria-label={isOpen ? `Collapse Unit ${group.unitNumber}` : `Expand Unit ${group.unitNumber}`}
                    onClick={() => setExpandedUnit(isOpen ? null : group.unitNumber)}
                    className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-slate-200 divide-y divide-slate-100 bg-slate-50/40">
                  {group.items.map((q) => (
                    <div key={q.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2">
                          <span className="font-mono font-semibold text-slate-800">Q{q.questionNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              q.priority === 'High'
                                ? 'text-red-700 font-semibold'
                                : q.priority === 'Medium'
                                  ? 'text-amber-700 font-semibold'
                                  : 'text-emerald-700 font-semibold'
                            }
                          >
                            {q.priority} Priority
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{q.questionType}</span>
                          {q.marksSupported && q.expectedMarks > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{q.expectedMarks} Marks</span>
                            </>
                          )}
                        </div>
                        <p className="mt-1.5 text-sm font-medium text-slate-900 leading-snug">
                          {q.questionText}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectQuestion(q)}
                        className="px-3.5 py-2 text-xs font-semibold text-blue-700 border border-blue-200 bg-white rounded-lg hover:bg-blue-50 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        View Answer
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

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
