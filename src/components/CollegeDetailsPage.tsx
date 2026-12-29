import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, Globe, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import type { ExamType, Subject } from '../types';
import { isSafeHttpUrl } from '../utils/webPaperSearch';
import { parseJsonResponse } from '../utils/analysisHelpers';

interface SuggestedSubject {
  subjectCode: string;
  subjectName: string;
  examPattern: string;
  totalMarks: number;
  syllabusUnits: string[];
}

interface CollegeDetailsPageProps {
  activeSubject: Subject | null;
  subjects: Subject[];
  defaultCollege?: string;
  defaultUniversity?: string;
  defaultDepartment?: string;
  defaultDegree?: string;
  defaultYear?: string;
  onSaveSubject: (subject: Subject) => Promise<void>;
  onSelectSubject: (subjectId: string) => void;
  onNext: () => void;
  onAutoSearchPapers?: (subject: Subject, includeAnnaFallback: boolean) => Promise<void>;
  isAutoSearching?: boolean;
  autoSearchError?: string | null;
}

const DEPARTMENTS = ['ECE', 'CSE', 'EEE', 'Mechanical', 'Civil', 'IT', 'AI & DS', 'Biomedical', 'Chemical', 'Other'];
const EXAM_TYPES: ExamType[] = ['Internal Assessment', 'Model Exam', 'Semester Exam'];

export function CollegeDetailsPage({
  activeSubject,
  subjects,
  defaultCollege = '',
  defaultUniversity = '',
  defaultDepartment = 'ECE',
  defaultDegree = 'B.E.',
  defaultYear = '2nd Year',
  onSaveSubject,
  onSelectSubject,
  onNext,
  onAutoSearchPapers,
  isAutoSearching = false,
  autoSearchError = null,
}: CollegeDetailsPageProps) {
  const [isNewMode, setIsNewMode] = useState(!activeSubject);
  const [collegeName, setCollegeName] = useState(activeSubject?.collegeName || defaultCollege);
  const [universityName, setUniversityName] = useState(activeSubject?.universityName || defaultUniversity);
  const [department, setDepartment] = useState(activeSubject?.department || defaultDepartment || 'ECE');
  const [degree, setDegree] = useState(activeSubject?.degree || defaultDegree || 'B.E.');
  const [yearOfStudy, setYearOfStudy] = useState(activeSubject?.yearOfStudy || defaultYear || '2nd Year');
  const [semester, setSemester] = useState(activeSubject?.semester || 'Semester 4');
  const [subjectName, setSubjectName] = useState(activeSubject?.subjectName || '');
  const [subjectCode, setSubjectCode] = useState(activeSubject?.subjectCode || '');
  const [examType, setExamType] = useState<ExamType>(activeSubject?.examType || 'Semester Exam');
  const [examPattern, setExamPattern] = useState(
    activeSubject?.examPattern || 'Part A: 10 x 2 = 20; Part B: 5 x 13 = 65; Part C: 1 x 15 = 15'
  );
  const [totalMarks, setTotalMarks] = useState<number>(activeSubject?.totalMarks || 100);
  const [units, setUnits] = useState<string[]>(
    activeSubject?.syllabusUnits?.length
      ? activeSubject.syllabusUnits
      : ['Unit 1: ', 'Unit 2: ', 'Unit 3: ', 'Unit 4: ', 'Unit 5: ']
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [includeAnnaFallback, setIncludeAnnaFallback] = useState(true);
  const [lookingUpSubjects, setLookingUpSubjects] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<{
    usedFallback: boolean;
    curriculumSource: string;
    subjects: SuggestedSubject[];
    webSources: Array<{ title: string; url: string }>;
  } | null>(null);

  useEffect(() => {
    if (activeSubject && !isNewMode) {
      setCollegeName(activeSubject.collegeName);
      setUniversityName(activeSubject.universityName);
      setDepartment(activeSubject.department);
      setDegree(activeSubject.degree);
      setYearOfStudy(activeSubject.yearOfStudy);
      setSemester(activeSubject.semester);
      setSubjectName(activeSubject.subjectName);
      setSubjectCode(activeSubject.subjectCode);
      setExamType(activeSubject.examType);
      setExamPattern(activeSubject.examPattern);
      setTotalMarks(activeSubject.totalMarks);
      setUnits(activeSubject.syllabusUnits.length ? activeSubject.syllabusUnits : ['Unit 1: ']);
    }
  }, [activeSubject, isNewMode]);

  const handleCreateBlank = () => {
    setIsNewMode(true);
    setSubjectName('');
    setSubjectCode('');
    setUnits(['Unit 1: ', 'Unit 2: ', 'Unit 3: ', 'Unit 4: ', 'Unit 5: ']);
    setSavedNotice(false);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    if (!collegeName.trim()) {
      setError('Please enter your college name.');
      return;
    }
    if (!subjectName.trim() || !subjectCode.trim()) {
      setError('Please enter both subject name and subject code.');
      return;
    }
    const cleanUnits = units.map((u) => u.trim()).filter((u) => u.length > 0 && u !== 'Unit 1:');
    if (cleanUnits.length === 0) {
      setError('Please enter at least one syllabus unit title or description.');
      return;
    }

    setSaving(true);
    try {
      await onSaveSubject({
        id: isNewMode ? `local_${Date.now()}` : activeSubject?.id || `local_${Date.now()}`,
        ownerId: activeSubject?.ownerId || 'local',
        collegeName: collegeName.trim(),
        universityName: universityName.trim(),
        department: department.trim(),
        degree: degree.trim(),
        yearOfStudy: yearOfStudy.trim(),
        semester: semester.trim(),
        subjectName: subjectName.trim(),
        subjectCode: subjectCode.trim().toUpperCase(),
        examType,
        examPattern: examPattern.trim(),
        totalMarks: Number(totalMarks) || 100,
        syllabusUnits: cleanUnits.slice(0, 12),
      });
      setIsNewMode(false);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save subject details.');
    } finally {
      setSaving(false);
    }
  };

  const handleLookupSubjects = async () => {
    setLookupError(null);
    if (!collegeName.trim()) {
      setLookupError('Enter your college name first so we can search its syllabus.');
      return;
    }
    if (!department.trim() || !semester.trim()) {
      setLookupError('Enter your department and semester to find matching subjects.');
      return;
    }
    setLookingUpSubjects(true);
    try {
      const response = await fetch('/api/lookup-subject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collegeName: collegeName.trim(),
          universityName: universityName.trim(),
          department: department.trim(),
          degree: degree.trim() || 'B.E.',
          semester: semester.trim(),
          subjectHint: [subjectCode.trim(), subjectName.trim()].filter(Boolean).join(' '),
        }),
      });
      const data = await parseJsonResponse<Record<string, unknown>>(
        response,
        'Could not search subjects from the web.'
      );
      setLookupResult({
        usedFallback: Boolean(data.usedFallback),
        curriculumSource: String(data.curriculumSource || ''),
        subjects: Array.isArray(data.subjects) ? (data.subjects as SuggestedSubject[]) : [],
        webSources: Array.isArray(data.webSources)
          ? (data.webSources as Array<{ title: string; url: string }>).filter((s) =>
              isSafeHttpUrl(s.url)
            )
          : [],
      });
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Subject lookup failed.');
    } finally {
      setLookingUpSubjects(false);
    }
  };

  const applySuggestedSubject = (item: SuggestedSubject) => {
    setSubjectCode(item.subjectCode || subjectCode);
    setSubjectName(item.subjectName || subjectName);
    if (item.examPattern) setExamPattern(item.examPattern);
    if (item.totalMarks) setTotalMarks(item.totalMarks);
    if (item.syllabusUnits.length > 0) setUnits(item.syllabusUnits);
    setError(null);
    setSavedNotice(false);
  };

  const handleAutoSearchClick = async () => {
    if (!onAutoSearchPapers) return;
    setError(null);
    if (!collegeName.trim()) {
      setError('Please enter your college name before searching question papers.');
      return;
    }
    if (!subjectName.trim() || !subjectCode.trim()) {
      setError('Please enter or auto-select both Subject Name and Subject Code first.');
      return;
    }
    const cleanUnits = units.map((u) => u.trim()).filter((u) => u.length > 0 && !/^Unit \d+:\s*$/.test(u));
    const subjectPayload: Subject = {
      id: isNewMode ? `local_${Date.now()}` : activeSubject?.id || `local_${Date.now()}`,
      ownerId: activeSubject?.ownerId || 'local',
      collegeName: collegeName.trim(),
      universityName: universityName.trim(),
      department: department.trim(),
      degree: degree.trim(),
      yearOfStudy: yearOfStudy.trim(),
      semester: semester.trim(),
      subjectName: subjectName.trim(),
      subjectCode: subjectCode.trim().toUpperCase(),
      examType,
      examPattern: examPattern.trim(),
      totalMarks: Number(totalMarks) || 100,
      syllabusUnits: cleanUnits.length > 0 ? cleanUnits.slice(0, 12) : [`${subjectName.trim()} Core Syllabus`],
    };
    await onAutoSearchPapers(subjectPayload, includeAnnaFallback);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            My College &amp; Academic Details
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Save your college, semester, exam pattern, and syllabus units once to reuse across subjects.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateBlank}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Subject
        </button>
      </div>

      {/* Saved Subjects Quick Switcher */}
      {subjects.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">Saved subjects:</span>
          {subjects.map((s) => {
            const selected = !isNewMode && activeSubject?.id === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setIsNewMode(false);
                  onSelectSubject(s.id);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                }`}
              >
                {s.subjectCode} · {s.subjectName}
              </button>
            );
          })}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-7">
        <div className="grid md:grid-cols-2 gap-5">
          <div>
            <label htmlFor="collegeName" className="block text-sm font-medium text-slate-700 mb-1.5">
              College Name *
            </label>
            <input
              id="collegeName"
              type="text"
              value={collegeName}
              onChange={(e) => setCollegeName(e.target.value)}
              placeholder="e.g., Government College of Engineering"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <label htmlFor="universityName" className="block text-sm font-medium text-slate-700 mb-1.5">
              University Name
            </label>
            <input
              id="universityName"
              type="text"
              value={universityName}
              onChange={(e) => setUniversityName(e.target.value)}
              placeholder="e.g., Anna University"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <label htmlFor="department" className="block text-sm font-medium text-slate-700 mb-1.5">
              Department *
            </label>
            <select
              id="department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="degree" className="block text-sm font-medium text-slate-700 mb-1.5">
                Degree
              </label>
              <input
                id="degree"
                type="text"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                placeholder="B.E. / B.Tech"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
            <div>
              <label htmlFor="yearOfStudy" className="block text-sm font-medium text-slate-700 mb-1.5">
                Year of Study
              </label>
              <input
                id="yearOfStudy"
                type="text"
                value={yearOfStudy}
                onChange={(e) => setYearOfStudy(e.target.value)}
                placeholder="2nd Year"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
          </div>
        </div>

        {/* Auto-Search Subjects & Syllabus Helper */}
        <div className="bg-blue-50/60 border border-blue-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-600 shrink-0" />
                Auto-Find Subjects &amp; Syllabus from Google
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                Search Google for subjects matching your college, department, and semester. Falls back to Anna University curriculum when autonomous details aren&apos;t public.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleLookupSubjects()}
              disabled={lookingUpSubjects}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-white border border-blue-300 text-blue-700 text-xs font-semibold rounded-lg hover:bg-blue-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lookingUpSubjects ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Searching Web...
                </>
              ) : (
                <>
                  <Search className="w-3.5 h-3.5" />
                  Find Subjects &amp; Syllabus
                </>
              )}
            </button>
          </div>

          {lookupError && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
              {lookupError}
            </p>
          )}

          {lookupResult && (
            <div className="space-y-3 pt-1">
              {lookupResult.curriculumSource && (
                <p className="text-xs text-slate-700">
                  <strong className="font-semibold text-slate-900">
                    {lookupResult.usedFallback ? 'University Fallback Used: ' : 'College Source: '}
                  </strong>
                  {lookupResult.curriculumSource}
                </p>
              )}

              {lookupResult.subjects.length === 0 ? (
                <p className="text-xs text-slate-600">
                  No matching subjects were returned. Try entering a subject hint or typing details manually below.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {lookupResult.subjects.map((item, idx) => (
                    <button
                      key={`${item.subjectCode}-${idx}`}
                      type="button"
                      onClick={() => applySuggestedSubject(item)}
                      className="text-left bg-white border border-slate-200 hover:border-blue-400 rounded-lg p-3 transition-colors cursor-pointer"
                    >
                      <p className="font-mono text-[11px] font-semibold text-blue-700">
                        {item.subjectCode || 'CODE'} · Click to autofill
                      </p>
                      <p className="text-xs font-semibold text-slate-900 mt-0.5 leading-snug">
                        {item.subjectName}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {item.syllabusUnits.length} unit(s) · {item.totalMarks} marks
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {lookupResult.webSources.length > 0 && (
                <div className="pt-2 border-t border-blue-200/70 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                  <span className="font-medium text-slate-700">Web sources:</span>
                  {lookupResult.webSources.slice(0, 5).map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 hover:underline max-w-[220px]"
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="pt-6 border-t border-slate-200 grid md:grid-cols-3 gap-5">
          <div>
            <label htmlFor="semester" className="block text-sm font-medium text-slate-700 mb-1.5">
              Semester *
            </label>
            <input
              id="semester"
              type="text"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              placeholder="Semester 4"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
          <div>
            <label htmlFor="subjectName" className="block text-sm font-medium text-slate-700 mb-1.5">
              Subject Name *
            </label>
            <input
              id="subjectName"
              type="text"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="e.g., Signals and Systems"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
          <div>
            <label htmlFor="subjectCode" className="block text-sm font-medium text-slate-700 mb-1.5">
              Subject Code *
            </label>
            <input
              id="subjectCode"
              type="text"
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
              placeholder="e.g., EC3354"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 font-mono text-sm uppercase focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          <div>
            <label htmlFor="examType" className="block text-sm font-medium text-slate-700 mb-1.5">
              Exam Type
            </label>
            <select
              id="examType"
              value={examType}
              onChange={(e) => setExamType(e.target.value as ExamType)}
              className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            >
              {EXAM_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-1">
            <label htmlFor="totalMarks" className="block text-sm font-medium text-slate-700 mb-1.5">
              Total Marks
            </label>
            <input
              id="totalMarks"
              type="number"
              min={10}
              max={300}
              value={totalMarks}
              onChange={(e) => setTotalMarks(Number(e.target.value))}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
          <div className="md:col-span-1">
            <label htmlFor="examPattern" className="block text-sm font-medium text-slate-700 mb-1.5">
              Exam Pattern
            </label>
            <input
              id="examPattern"
              type="text"
              value={examPattern}
              onChange={(e) => setExamPattern(e.target.value)}
              placeholder="e.g., 10x2, 5x13, 1x15"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
        </div>

        {/* Syllabus Units */}
        <div className="pt-6 border-t border-slate-200">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Syllabus Units</h3>
              <p className="text-xs text-slate-500">
                Add up to 12 units or module titles to guide unit-wise question grouping.
              </p>
            </div>
            {units.length < 12 && (
              <button
                type="button"
                onClick={() => setUnits((prev) => [...prev, `Unit ${prev.length + 1}: `])}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Unit
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {units.map((unit, idx) => (
              <div key={idx} className="flex items-center gap-2.5">
                <input
                  type="text"
                  aria-label={`Syllabus unit ${idx + 1}`}
                  value={unit}
                  onChange={(e) =>
                    setUnits((prev) => prev.map((item, i) => (i === idx ? e.target.value : item)))
                  }
                  placeholder={`Unit ${idx + 1}: Topic title and key subtopics`}
                  className="flex-1 h-10 px-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
                {units.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove unit ${idx + 1}`}
                    onClick={() => setUnits((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-2 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            {error}
          </p>
        )}

        {savedNotice && (
          <p className="inline-flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            <Check className="w-4 h-4" />
            Academic and subject details saved. You can upload materials or search the last 5 years of papers below.
          </p>
        )}

        {autoSearchError && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            {autoSearchError}
          </p>
        )}

        {onAutoSearchPapers && (
          <label className="flex items-start gap-2.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeAnnaFallback}
              onChange={(e) => setIncludeAnnaFallback(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 shrink-0"
            />
            <span>
              <strong className="font-semibold text-slate-900">
                Automatic Anna University fallback
              </strong>{' '}
              — Search Google for your college&apos;s last 5 years of papers first; if fewer than 2 college-specific papers are available online, automatically compare Anna University&apos;s last 5 years for common repeated questions.
            </span>
          </label>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
          {onAutoSearchPapers ? (
            <button
              type="button"
              disabled={isAutoSearching || saving}
              onClick={() => void handleAutoSearchClick()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isAutoSearching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Searching Last 5 Years...
                </>
              ) : (
                <>
                  <Globe className="w-4 h-4" />
                  Search Last 5 Years &amp; Compare
                </>
              )}
            </button>
          ) : (
            <span />
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving || isAutoSearching}
              className="px-5 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Subject Details'}
            </button>
            <button
              type="button"
              onClick={onNext}
              className="px-5 py-2.5 bg-white border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Continue to Upload
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
