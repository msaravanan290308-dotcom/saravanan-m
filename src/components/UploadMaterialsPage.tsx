import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  Globe,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { MaterialCategory, StudyMaterial, Subject } from '../types';
import {
  computeEvidenceConfidence,
  formatBytes,
  parseJsonResponse,
  validateUploadFile,
} from '../utils/analysisHelpers';

interface UploadMaterialsPageProps {
  activeSubject: Subject | null;
  materials: StudyMaterial[];
  onAddMaterial: (material: Omit<StudyMaterial, 'id' | 'ownerId' | 'subjectId'>) => Promise<void>;
  onDeleteMaterial: (materialId: string) => Promise<void>;
  onRunAnalysis: () => Promise<void>;
  onGoToCollege: () => void;
  onLoadSample: () => void;
  onAutoSearchPapers?: (subject: Subject, includeAnnaFallback: boolean) => Promise<void>;
  isAnalyzing: boolean;
  isAutoSearching?: boolean;
  analysisError: string | null;
  autoSearchError?: string | null;
}

const CATEGORIES: MaterialCategory[] = [
  'Previous-Year Paper',
  'Question Bank',
  'Class Notes',
  'Lecturer Important Questions',
  'Syllabus PDF',
  'Model Exam Paper',
  'Assignment',
];

export function UploadMaterialsPage({
  activeSubject,
  materials,
  onAddMaterial,
  onDeleteMaterial,
  onRunAnalysis,
  onGoToCollege,
  onLoadSample,
  onAutoSearchPapers,
  isAnalyzing,
  isAutoSearching = false,
  analysisError,
  autoSearchError = null,
}: UploadMaterialsPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [category, setCategory] = useState<MaterialCategory>('Previous-Year Paper');
  const [examYear, setExamYear] = useState('2024');
  const [dragActive, setDragActive] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState<Array<{ name: string; status: string }>>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewMaterial, setPreviewMaterial] = useState<StudyMaterial | null>(null);

  const confidence = computeEvidenceConfidence(materials);

  const processFiles = async (fileList: FileList | File[]) => {
    setUploadError(null);
    if (!activeSubject) {
      setUploadError('Please save your college and subject details first before uploading documents.');
      return;
    }

    const files = Array.from(fileList);
    const validFiles: File[] = [];
    for (const file of files) {
      const validationMsg = validateUploadFile(file);
      if (validationMsg) {
        setUploadError(validationMsg);
        continue;
      }
      validFiles.push(file);
    }

    const extractSingle = async (file: File) => {
      setUploadingFiles((prev) => [...prev, { name: file.name, status: 'Extracting text / OCR...' }]);
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('category', category);

        const response = await fetch('/api/extract', {
          method: 'POST',
          body: formData,
        });
        const data = await parseJsonResponse<Record<string, unknown>>(
          response,
          `Failed to process "${file.name}".`
        );

        await onAddMaterial({
          fileName: String(data.fileName || file.name),
          mimeType: String(data.mimeType || file.type || 'application/pdf'),
          sizeBytes: Number(data.sizeBytes || file.size),
          category,
          extractedText: String(data.extractedText || ''),
          pageCount: Number(data.pageCount || 1),
          extractionStatus: (data.extractionStatus as 'Ready' | 'Needs OCR' | 'Failed') || 'Ready',
          extractionMethod: String(data.extractionMethod || 'Text extraction'),
          examYear: examYear.trim(),
        });
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : `Could not extract "${file.name}".`);
      } finally {
        setUploadingFiles((prev) => prev.filter((item) => item.name !== file.name));
      }
    };

    const concurrency = Math.min(3, validFiles.length);
    let nextIndex = 0;
    const workers = Array.from({ length: concurrency }, async () => {
      while (nextIndex < validFiles.length) {
        const current = validFiles[nextIndex++];
        await extractSingle(current);
      }
    });
    await Promise.all(workers);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">Upload Study Materials</h2>
          <p className="mt-1 text-sm text-slate-600">
            Upload previous-year papers, syllabus PDFs, handwritten note scans, or lecturer question lists.
          </p>
        </div>

        <button
          type="button"
          onClick={onLoadSample}
          className="px-4 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Preview Sample Kit
        </button>
      </div>

      {!activeSubject && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-900">Subject details required first</p>
              <p className="text-xs text-amber-800 mt-0.5">
                Add your college, subject code, exam pattern, and syllabus units so uploaded files stay linked to the right exam.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToCollege}
            className="px-4 py-2 bg-amber-700 text-white text-xs font-semibold rounded-lg hover:bg-amber-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Enter Subject Details
          </button>
        </div>
      )}

      {activeSubject && onAutoSearchPapers && (
        <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Globe className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                No PDFs handy? Search the last 5 years automatically
              </p>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                Searches Google for <strong>{activeSubject.collegeName}</strong> ({activeSubject.subjectCode}) papers from the last 5 years. If college papers aren&apos;t found, automatically compares Anna University papers for common questions.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isAutoSearching || isAnalyzing}
            onClick={() => void onAutoSearchPapers(activeSubject, true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAutoSearching ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Searching 5 Years...
              </>
            ) : (
              <>
                <Globe className="w-3.5 h-3.5" />
                Auto-Search Web
              </>
            )}
          </button>
        </div>
      )}

      {autoSearchError && (
        <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
          {autoSearchError}
        </p>
      )}

      {/* Upload Config + Dropzone */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="material-category" className="block text-sm font-medium text-slate-700 mb-1.5">
                Document Category
              </label>
              <select
                id="material-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as MaterialCategory)}
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-blue-600"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="exam-year" className="block text-sm font-medium text-slate-700 mb-1.5">
                Paper Year / Label (optional)
              </label>
              <input
                id="exam-year"
                type="text"
                value={examYear}
                onChange={(e) => setExamYear(e.target.value)}
                placeholder="e.g., Nov/Dec 2024"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          {/* Drag & Drop zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
              dragActive ? 'border-blue-600 bg-blue-50/60' : 'border-slate-300 bg-slate-50/70'
            }`}
          >
            <UploadCloud className="w-9 h-9 text-blue-600 mx-auto" />
            <p className="mt-3 text-sm font-semibold text-slate-900">
              Drag and drop PDFs, scanned note images, or text files
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports PDF, PNG, JPG, WEBP, TXT, MD, CSV · Up to 12 MB per file · OCR runs automatically for scans
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  void processFiles(e.target.files);
                  e.target.value = '';
                }
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-5 px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Browse Files
            </button>
          </div>

          {uploadingFiles.length > 0 && (
            <div className="space-y-2">
              {uploadingFiles.map((f) => (
                <div
                  key={f.name}
                  className="flex items-center justify-between gap-3 px-4 py-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0 text-blue-600" />
                    <span className="font-medium truncate">{f.name}</span>
                  </div>
                  <span className="whitespace-nowrap">{f.status}</span>
                </div>
              ))}
            </div>
          )}

          {uploadError && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              {uploadError}
            </p>
          )}
        </div>

        {/* Visual Guidance Card */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="h-40 bg-slate-100 overflow-hidden">
            <img
              src="/src/assets/images/study_materials_desk_1798382518643.jpg"
              alt="Neatly organized lecture notes, diagrams, and blue tabbed exam folders"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-5 flex-1 flex flex-col justify-between">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Evidence Confidence: {confidence.level}
              </h3>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">{confidence.reason}</p>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200">
              <p className="text-xs font-medium text-slate-700 mb-2">Best results include:</p>
              <ul className="text-xs text-slate-600 space-y-1">
                <li>· 2–3 recent previous-year question papers</li>
                <li>· Unit-wise syllabus PDF</li>
                <li>· Lecturer-provided important questions</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Uploaded Files List */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Uploaded Documents ({materials.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Inspect extracted text before running evidence-based AI question ranking.
            </p>
          </div>

          <button
            type="button"
            disabled={isAnalyzing || materials.length === 0 || !activeSubject}
            onClick={onRunAnalysis}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing with AI...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Analyze Materials with AI
              </>
            )}
          </button>
        </div>

        {analysisError && (
          <div
            role="alert"
            className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3.5 leading-relaxed"
          >
            {analysisError}
          </div>
        )}

        {materials.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No study documents uploaded yet for this subject.
          </div>
        ) : (
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-3 pr-4">File</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Year</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Size</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {materials.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate max-w-[260px]">
                            {m.fileName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {m.extractionMethod} · {m.pageCount} page(s)
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">{m.category}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 font-mono whitespace-nowrap">
                      {m.examYear || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          m.extractionStatus === 'Ready'
                            ? 'text-emerald-700'
                            : m.extractionStatus === 'Needs OCR'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {m.extractionStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {formatBytes(m.sizeBytes)}
                    </td>
                    <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewMaterial(m)}
                          aria-label={`Preview extracted text for ${m.fileName}`}
                          className="p-1.5 text-slate-500 hover:text-blue-700 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteMaterial(m.id)}
                          aria-label={`Remove ${m.fileName}`}
                          className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Extracted Text Preview Modal */}
      {previewMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full max-h-[80vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h4 className="font-display text-base font-semibold text-slate-900 truncate">
                  {previewMaterial.fileName}
                </h4>
                <p className="text-xs text-slate-500">
                  {previewMaterial.category} · {previewMaterial.extractionMethod}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setPreviewMaterial(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <pre className="whitespace-pre-wrap font-mono text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-4">
                {previewMaterial.extractedText || '(No text extracted)'}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
