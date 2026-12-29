import { useState } from 'react';
import { CheckSquare, Download, Square, Trash2 } from 'lucide-react';
import type { AnalysisReport, SavedQuestion } from '../types';
import { computePreparationStats } from '../utils/analysisHelpers';
import { exportSavedQuestionsPdf } from '../utils/pdfExport';

interface SavedAndHistoryPageProps {
  savedQuestions: SavedQuestion[];
  analyses: AnalysisReport[];
  onTogglePrepared: (question: SavedQuestion) => Promise<void>;
  onUpdateNote: (questionId: string, note: string) => Promise<void>;
  onDeleteSaved: (questionId: string) => Promise<void>;
  onOpenAnalysis: (report: AnalysisReport) => void;
}

export function SavedAndHistoryPage({
  savedQuestions,
  analyses,
  onTogglePrepared,
  onUpdateNote,
  onDeleteSaved,
  onOpenAnalysis,
}: SavedAndHistoryPageProps) {
  const [tab, setTab] = useState<'saved' | 'history'>('saved');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');

  const stats = computePreparationStats(savedQuestions);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Saved Questions &amp; Previous Analyses
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Track which questions you have already prepared and reopen past exam prediction reports.
          </p>
        </div>

        {savedQuestions.length > 0 && (
          <button
            type="button"
            onClick={() => exportSavedQuestionsPdf(savedQuestions)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Study List PDF
          </button>
        )}
      </div>

      {/* Segmented Switch */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'saved'}
          onClick={() => setTab('saved')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            tab === 'saved' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Saved Study List ({savedQuestions.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            tab === 'history' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Previous Analyses ({analyses.length})
        </button>
      </div>

      {tab === 'saved' ? (
        <div className="space-y-4">
          {savedQuestions.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-5 text-slate-600">
                <span>
                  Prepared: <strong className="font-mono text-emerald-700">{stats.prepared}</strong>
                </span>
                <span>
                  Pending: <strong className="font-mono text-slate-900">{stats.pending}</strong>
                </span>
                <span>
                  High-Priority Pending:{' '}
                  <strong className="font-mono text-red-700">{stats.highPending}</strong>
                </span>
              </div>
              <span className="font-mono font-semibold text-blue-700">{stats.percent}% complete</span>
            </div>
          )}

          {savedQuestions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
              Your personal study list is empty. Save any question from Analysis Results to track your preparation here.
            </div>
          ) : (
            <div className="space-y-3">
              {savedQuestions.map((q) => (
                <article
                  key={q.id}
                  className={`bg-white border rounded-xl p-5 transition-colors ${
                    q.isPrepared ? 'border-emerald-200 bg-emerald-50/20' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <button
                      type="button"
                      aria-label={q.isPrepared ? 'Mark as unprepared' : 'Mark as prepared'}
                      onClick={() => void onTogglePrepared(q)}
                      className="mt-0.5 text-blue-600 hover:text-blue-800 shrink-0 cursor-pointer"
                    >
                      {q.isPrepared ? (
                        <CheckSquare className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Square className="w-5 h-5 text-slate-400" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-800">
                          {q.subjectCode || q.subjectName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Unit {q.unitNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span>{q.priority} Priority</span>
                        {q.expectedMarks > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{q.expectedMarks} Marks</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className={q.isPrepared ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-medium'}>
                          {q.isPrepared ? 'Prepared' : 'Pending'}
                        </span>
                      </div>

                      <p className={`mt-1.5 text-sm font-medium ${q.isPrepared ? 'text-slate-600 line-through' : 'text-slate-900'}`}>
                        {q.questionText}
                      </p>

                      {editingNoteId === q.id ? (
                        <div className="mt-3 space-y-2">
                          <textarea
                            rows={2}
                            value={draftNote}
                            onChange={(e) => setDraftNote(e.target.value)}
                            placeholder="Write formula hints or revision notes..."
                            className="w-full p-2.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-blue-600"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await onUpdateNote(q.id, draftNote);
                                setEditingNoteId(null);
                              }}
                              className="px-3 py-1.5 bg-blue-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              Save Note
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingNoteId(null)}
                              className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                          {q.personalNote ? (
                            <span className="text-slate-600">Note: {q.personalNote}</span>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(q.id);
                              setDraftNote(q.personalNote || '');
                            }}
                            className="text-blue-600 hover:text-blue-700 font-medium cursor-pointer"
                          >
                            {q.personalNote ? 'Edit note' : 'Add personal note'}
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label="Remove saved question"
                      onClick={() => void onDeleteSaved(q.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {analyses.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No previous analyses saved yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Analysis Title</th>
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Source</th>
                    <th className="py-3 px-4">Confidence</th>
                    <th className="py-3 px-4 text-right">Questions</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analyses.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 font-medium text-slate-900">{a.title}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600">{a.subjectCode}</td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        {a.sourceType === 'sample_demo' ? 'Sample Preview' : 'AI Verified'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700">{a.confidenceLevel}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">{a.questionCount}</td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenAnalysis(a)}
                          className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                        >
                          Reopen
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
