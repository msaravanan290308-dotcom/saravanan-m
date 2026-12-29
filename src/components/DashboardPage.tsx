import { useState } from 'react';
import { ArrowRight, FileDown, FileUp, FolderOpen, MessageSquareText, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AnalysisReport,
  AnswerResult,
  PageId,
  SavedQuestion,
  StudyMaterial,
  Subject,
} from '../types';
import { computeEvidenceConfidence, computePreparationStats } from '../utils/analysisHelpers';
import { PomodoroTimerCard } from './PomodoroTimerCard';
import { ExportStudyGuideModal } from './ExportStudyGuideModal';

interface DashboardPageProps {
  activeSubject: Subject | null;
  materials: StudyMaterial[];
  analyses: AnalysisReport[];
  activeAnalysis: AnalysisReport | null;
  savedQuestions: SavedQuestion[];
  cachedAnswers?: Record<string, AnswerResult>;
  onNavigate: (page: PageId) => void;
  onOpenAnalysis: (report: AnalysisReport) => void;
  onLoadSample: () => void;
}

export function DashboardPage({
  activeSubject,
  materials,
  analyses,
  activeAnalysis,
  savedQuestions,
  cachedAnswers = {},
  onNavigate,
  onOpenAnalysis,
  onLoadSample,
}: DashboardPageProps) {
  const [showExportModal, setShowExportModal] = useState(false);
  const prepStats = computePreparationStats(savedQuestions);
  const confidence = computeEvidenceConfidence(materials);

  const chartData =
    activeAnalysis?.unitSummaries?.map((u) => ({
      name: `U${u.unitNumber}`,
      fullTitle: u.unitTitle,
      total: u.questionCount,
      high: u.highPriorityCount,
    })) || [];

  return (
    <div className="space-y-8">
      {/* Welcome / Subject Summary Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="min-w-0">
          <p className="text-xs font-medium text-blue-700">
            {activeSubject
              ? `${activeSubject.collegeName} · ${activeSubject.department} · ${activeSubject.semester}`
              : 'Getting Started'}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 tracking-tight truncate">
            {activeSubject
              ? `${activeSubject.subjectCode} — ${activeSubject.subjectName}`
              : 'Set up your first exam subject'}
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-2xl">
            {activeSubject
              ? `${activeSubject.examType} · ${activeSubject.totalMarks} Total Marks · ${activeSubject.syllabusUnits.length} syllabus units configured.`
              : 'Enter your college, department, semester, and syllabus units so AI analysis stays grounded in your actual exam pattern.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {!activeSubject ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate('college')}
                className="px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer"
              >
                Add Subject Details
              </button>
              <button
                type="button"
                onClick={onLoadSample}
                className="px-4 py-2.5 bg-white border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                Load Sample Subject
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileUp className="w-4 h-4" />
                Upload &amp; Analyze
              </button>
              {activeAnalysis && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowExportModal(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FileDown className="w-4 h-4 text-blue-600" />
                    Export Study Guide
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('results')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    View Questions
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Uploaded Documents</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {materials.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Evidence level: <span className="font-semibold text-slate-700">{confidence.level}</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Ranked Questions</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {activeAnalysis?.questionCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeAnalysis?.sourceType === 'sample_demo'
              ? 'Sample preview data'
              : activeAnalysis
                ? 'From uploaded papers'
                : 'No analysis yet'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Study List Progress</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {prepStats.percent}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {prepStats.prepared} of {prepStats.total} prepared
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">High-Priority Pending</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {prepStats.highPending}
          </p>
          <p className="mt-1 text-xs text-slate-500">Saved questions left to revise</p>
        </div>
      </div>

      {/* Middle 2-Column Split */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Unit Distribution Chart */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Unit-Wise Question Distribution
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Total ranked questions vs. High-Priority items per unit
              </p>
            </div>
            {activeAnalysis && (
              <button
                type="button"
                onClick={() => onNavigate('units')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap cursor-pointer"
              >
                Open unit view
              </button>
            )}
          </div>

          {chartData.length > 0 ? (
            <div className="w-full h-[260px] mt-auto">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="total" name="Total Questions" fill="#93c5fd" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="high" name="High Priority" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center bg-slate-50 rounded-lg border border-dashed border-slate-300 p-6">
              <FolderOpen className="w-7 h-7 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-800">No analysis chart yet</p>
              <p className="mt-1 text-xs text-slate-500 max-w-xs">
                Upload your previous-year papers and syllabus to inspect unit-wise question patterns.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="mt-4 px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 cursor-pointer"
              >
                Upload Materials
              </button>
            </div>
          )}
        </section>

        {/* Quick Actions & Readiness */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Preparation Workflow
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Quickly jump to your next exam prep task
            </p>

            <div className="mt-5 divide-y divide-slate-200">
              <button
                type="button"
                onClick={() => onNavigate('college')}
                className="w-full py-3.5 flex items-center justify-between text-left hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">1. College &amp; Exam Pattern</p>
                  <p className="text-xs text-slate-500">
                    {activeSubject ? `${activeSubject.subjectCode} configured` : 'Not configured yet'}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="w-full py-3.5 flex items-center justify-between text-left hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">2. Upload Papers &amp; Notes</p>
                  <p className="text-xs text-slate-500">{materials.length} file(s) ready for analysis</p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('chat')}
                className="w-full py-3.5 flex items-center justify-between text-left hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-2.5">
                  <MessageSquareText className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">3. Ask AI Study Chat</p>
                    <p className="text-xs text-slate-500">Get last-minute revision plans &amp; answers</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium text-slate-700">Saved Study List Completion</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {prepStats.prepared}/{prepStats.total}
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-300"
                style={{ width: `${prepStats.percent}%` }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* Recent Analyses + Pomodoro Study Timer */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">Recent Analyses</h3>
            <button
              type="button"
              onClick={() => onNavigate('saved')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              View all history
            </button>
          </div>

          {analyses.length === 0 ? (
            <div className="flex-1 py-8 flex flex-col items-center justify-center text-center">
              <Sparkles className="w-6 h-6 text-slate-300 mx-auto" />
              <p className="mt-2 text-sm text-slate-600 max-w-sm">
                Your completed exam question analyses will appear here so you can reopen or export them anytime.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="pb-3 pr-4">Report</th>
                    <th className="pb-3 px-4">Subject</th>
                    <th className="pb-3 px-4">Confidence</th>
                    <th className="pb-3 px-4 text-right">Questions</th>
                    <th className="pb-3 pl-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analyses.slice(0, 5).map((report) => (
                    <tr key={report.id} className="hover:bg-slate-50/80">
                      <td className="py-3.5 pr-4 font-medium text-slate-900">
                        <div>{report.title}</div>
                        <div className="text-xs text-slate-500 font-normal">
                          {report.sourceType === 'sample_demo' ? 'Sample preview' : 'Uploaded AI analysis'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-mono text-xs whitespace-nowrap">
                        {report.subjectCode}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {report.confidenceLevel} · {report.paperCount} papers
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {report.questionCount}
                      </td>
                      <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenAnalysis(report)}
                          className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="lg:col-span-5 flex flex-col">
          <div className="flex-1 flex flex-col [&>section]:flex-1">
            <PomodoroTimerCard activeSubject={activeSubject} />
          </div>
        </div>
      </div>

      {showExportModal && activeAnalysis && (
        <ExportStudyGuideModal
          report={activeAnalysis}
          cachedAnswers={cachedAnswers}
          onClose={() => setShowExportModal(false)}
        />
      )}
    </div>
  );
}
