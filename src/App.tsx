import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { auth, googleProvider, testFirestoreConnection } from './firebase';
import {
  createMaterial,
  deleteSavedQuestion,
  ensureUserProfile,
  listAnalysesForSubject,
  listMaterials,
  listSavedQuestions,
  listSubjects,
  removeMaterial,
  saveAnalysisReport,
  saveQuestionToList,
  saveSubject,
  updateSavedQuestion,
  updateUserProfile,
} from './services/firestoreService';
import type {
  AnalysisReport,
  AnswerResult,
  PageId,
  PredictedQuestion,
  SavedQuestion,
  StudyMaterial,
  Subject,
  UserProfile,
} from './types';
import {
  SAMPLE_ANALYSIS_REPORT,
  SAMPLE_MATERIALS,
  SAMPLE_SUBJECT,
} from './utils/sampleData';
import { parseJsonResponse } from './utils/analysisHelpers';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BrandIcon } from './components/BrandLogo';
import { OfflineIndicator } from './components/PWAInstallButton';
import { HomePage } from './components/HomePage';
import { AuthPages } from './components/AuthPages';
import { AppShell } from './components/AppShell';
import { DashboardPage } from './components/DashboardPage';
import { CollegeDetailsPage } from './components/CollegeDetailsPage';
import { UploadMaterialsPage } from './components/UploadMaterialsPage';
import { AnalysisResultsPage } from './components/AnalysisResultsPage';
import { UnitWisePage } from './components/UnitWisePage';
import { StudyChatPage } from './components/StudyChatPage';
import { SavedAndHistoryPage } from './components/SavedAndHistoryPage';
import { ProfileSettingsPage } from './components/ProfileSettingsPage';
import { QuestionAnswerDrawer } from './components/QuestionAnswerDrawer';

const EMPTY_PROFILE: UserProfile = {
  userId: 'demo_user',
  displayName: 'Student Explorer',
  email: '',
  collegeName: SAMPLE_SUBJECT.collegeName,
  universityName: SAMPLE_SUBJECT.universityName,
  department: SAMPLE_SUBJECT.department,
  degree: SAMPLE_SUBJECT.degree,
  yearOfStudy: SAMPLE_SUBJECT.yearOfStudy,
  defaultSemester: SAMPLE_SUBJECT.semester,
  defaultExamPattern: SAMPLE_SUBJECT.examPattern,
};

function StudyMateApp() {
  const [page, setPage] = useState<PageId>('home');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisReport[]>([]);
  const [activeAnalysis, setActiveAnalysis] = useState<AnalysisReport | null>(null);
  const [savedQuestions, setSavedQuestions] = useState<SavedQuestion[]>([]);

  const [selectedQuestion, setSelectedQuestion] = useState<PredictedQuestion | null>(null);
  const [cachedAnswers, setCachedAnswers] = useState<Record<string, AnswerResult>>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [isAutoSearching, setIsAutoSearching] = useState(false);
  const [autoSearchError, setAutoSearchError] = useState<string | null>(null);

  const activeSubject = subjects.find((s) => s.id === activeSubjectId) || null;

  // Startup Firestore connectivity check
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Honor ?autostart=1 for instant workspace preview
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      enterDemoMode();
    }
  }, []);

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setIsDemoMode(false);
        try {
          const prof = await ensureUserProfile(
            user.uid,
            user.email || '',
            user.displayName || 'Student'
          );
          setProfile(prof);
          const [loadedSubjects, loadedSaved] = await Promise.all([
            listSubjects(user.uid),
            listSavedQuestions(user.uid),
          ]);
          setSubjects(loadedSubjects);
          setSavedQuestions(loadedSaved);
          if (loadedSubjects.length > 0) {
            setActiveSubjectId(loadedSubjects[0].id);
          }
          setPage((prev) => (prev === 'login' || prev === 'signup' ? 'dashboard' : prev));
        } catch (err) {
          console.error('Failed loading user workspace:', err);
        }
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load materials & analyses when active subject changes (authenticated)
  useEffect(() => {
    if (!firebaseUser || !activeSubjectId || activeSubjectId.startsWith('sample_')) return;
    let cancelled = false;
    void (async () => {
      try {
        const [mats, anls] = await Promise.all([
          listMaterials(firebaseUser.uid, activeSubjectId),
          listAnalysesForSubject(firebaseUser.uid, activeSubjectId),
        ]);
        if (!cancelled) {
          setMaterials(mats);
          setAnalyses(anls);
          setActiveAnalysis(anls[0] || null);
        }
      } catch (err) {
        console.error('Failed loading subject data:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [firebaseUser, activeSubjectId]);

  const enterDemoMode = () => {
    setIsDemoMode(true);
    setProfile(EMPTY_PROFILE);
    setSubjects([SAMPLE_SUBJECT]);
    setActiveSubjectId(SAMPLE_SUBJECT.id);
    setMaterials(SAMPLE_MATERIALS);
    setAnalyses([SAMPLE_ANALYSIS_REPORT]);
    setActiveAnalysis(SAMPLE_ANALYSIS_REPORT);
    setPage('dashboard');
  };

  const handleLoadSample = () => {
    setSubjects((prev) =>
      prev.some((s) => s.id === SAMPLE_SUBJECT.id) ? prev : [SAMPLE_SUBJECT, ...prev]
    );
    setActiveSubjectId(SAMPLE_SUBJECT.id);
    setMaterials(SAMPLE_MATERIALS);
    setAnalyses((prev) =>
      prev.some((a) => a.id === SAMPLE_ANALYSIS_REPORT.id)
        ? prev
        : [SAMPLE_ANALYSIS_REPORT, ...prev]
    );
    setActiveAnalysis(SAMPLE_ANALYSIS_REPORT);
    setPage('results');
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setPage('dashboard');
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Google Sign-In was cancelled or blocked.';
      const msg = raw.includes('auth/unauthorized-domain')
        ? 'This published domain is not authorized for Google Sign-In yet. Add it under Firebase Console → Authentication → Settings → Authorized domains.'
        : raw;
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setIsDemoMode(false);
    setSubjects([]);
    setActiveSubjectId(null);
    setMaterials([]);
    setAnalyses([]);
    setActiveAnalysis(null);
    setSavedQuestions([]);
    setPage('home');
  };

  const handleSaveSubject = async (subject: Subject) => {
    if (firebaseUser && !isDemoMode) {
      const saved = await saveSubject(firebaseUser.uid, subject);
      setSubjects((prev) => {
        const exists = prev.some((s) => s.id === saved.id);
        return exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...prev];
      });
      setActiveSubjectId(saved.id);
      setProfile((prev) => ({
        ...prev,
        collegeName: saved.collegeName,
        universityName: saved.universityName,
        department: saved.department,
        degree: saved.degree,
        yearOfStudy: saved.yearOfStudy,
        defaultSemester: saved.semester,
        defaultExamPattern: saved.examPattern,
      }));
    } else {
      const saved: Subject = {
        ...subject,
        id: subject.id.startsWith('sample_') ? `local_${Date.now()}` : subject.id,
      };
      setSubjects((prev) => {
        const exists = prev.some((s) => s.id === saved.id);
        return exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...prev];
      });
      setActiveSubjectId(saved.id);
      if (saved.id !== SAMPLE_SUBJECT.id && !subject.id.startsWith('local_')) {
        setMaterials([]);
        setAnalyses([]);
        setActiveAnalysis(null);
      }
    }
  };

  const handleAddMaterial = async (
    material: Omit<StudyMaterial, 'id' | 'ownerId' | 'subjectId'>
  ) => {
    if (!activeSubject) return;
    if (firebaseUser && !isDemoMode && !activeSubject.id.startsWith('sample_')) {
      const created = await createMaterial(firebaseUser.uid, activeSubject.id, material);
      setMaterials((prev) => [created, ...prev]);
    } else {
      const created: StudyMaterial = {
        ...material,
        id: `mat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        ownerId: 'demo_user',
        subjectId: activeSubject.id,
      };
      setMaterials((prev) => [created, ...prev]);
    }
  };

  const handleDeleteMaterial = async (materialId: string) => {
    if (!activeSubject) return;
    if (firebaseUser && !isDemoMode && !materialId.startsWith('mat_sample')) {
      await removeMaterial(firebaseUser.uid, activeSubject.id, materialId);
    }
    setMaterials((prev) => prev.filter((m) => m.id !== materialId));
  };

  const handleRunAnalysis = async () => {
    if (!activeSubject || materials.length === 0) return;
    setAnalysisError(null);
    setIsAnalyzing(true);
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: {
            collegeName: activeSubject.collegeName,
            universityName: activeSubject.universityName,
            department: activeSubject.department,
            degree: activeSubject.degree,
            yearOfStudy: activeSubject.yearOfStudy,
            semester: activeSubject.semester,
            subjectName: activeSubject.subjectName,
            subjectCode: activeSubject.subjectCode,
            examType: activeSubject.examType,
            examPattern: activeSubject.examPattern,
            totalMarks: activeSubject.totalMarks,
            syllabusUnits: activeSubject.syllabusUnits.slice(0, 12).map((u) => u.slice(0, 480)),
          },
          materials: materials.slice(0, 10).map((m) => ({
            fileName: m.fileName,
            category: m.category,
            examYear: m.examYear,
            pageCount: m.pageCount,
            extractedText: m.extractedText,
          })),
        }),
      });

      const data = await parseJsonResponse<Record<string, unknown>>(
        response,
        'AI analysis failed. Please try again.'
      );

      const rawQuestions = Array.isArray(data.questions) ? data.questions : [];
      const formattedQuestions: PredictedQuestion[] = rawQuestions.map((item, idx) => {
        const q = item as Record<string, unknown>;
        return {
          id: `live_q_${idx + 1}`,
          analysisId: 'pending',
          questionNumber: Number(q.questionNumber || idx + 1),
          questionText: String(q.questionText || ''),
          subjectName: activeSubject.subjectName,
          unitNumber: Number(q.unitNumber || 1),
          unitTitle: String(q.unitTitle || ''),
          expectedMarks: Number(q.expectedMarks || 0),
          marksSupported: Boolean(q.marksSupported),
          priority: (q.priority as PredictedQuestion['priority']) || 'Medium',
          priorityScore: Number(q.priorityScore || 50),
          questionType: (q.questionType as PredictedQuestion['questionType']) || 'Long Answer',
          reason: String(q.reason || ''),
          appearances: Number(q.appearances || 0),
          appearancesVerified: Boolean(q.appearancesVerified),
          sourceDocument: String(q.sourceDocument || 'Not verified'),
          sourcePage: String(q.sourcePage || 'Not verified'),
          relevantNotes: String(q.relevantNotes || ''),
          evidenceKind: (q.evidenceKind as PredictedQuestion['evidenceKind']) || 'AI Estimate',
          isRepeated: Boolean(q.isRepeated),
        };
      });

      const reportPayload: Omit<AnalysisReport, 'id' | 'ownerId' | 'subjectId'> = {
        title: String(data.title || `${activeSubject.subjectCode} Exam Analysis`),
        subjectName: activeSubject.subjectName,
        subjectCode: activeSubject.subjectCode,
        collegeName: activeSubject.collegeName,
        universityName: activeSubject.universityName,
        department: activeSubject.department,
        semester: activeSubject.semester,
        examType: activeSubject.examType,
        totalMarks: activeSubject.totalMarks,
        sourceType: 'ai_verified',
        confidenceLevel: (data.confidenceLevel as AnalysisReport['confidenceLevel']) || 'Low',
        confidenceReason: String(data.confidenceReason || ''),
        patternSummary: String(data.patternSummary || ''),
        disclaimer: String(
          data.disclaimer ||
            'Predictions are evidence-based estimates from uploaded materials, not guaranteed exam questions.'
        ),
        paperCount: Number(data.paperCount || 0),
        materialNames: Array.isArray(data.materialNames) ? data.materialNames.map(String) : [],
        unitSummaries: Array.isArray(data.unitSummaries)
          ? (data.unitSummaries as AnalysisReport['unitSummaries'])
          : [],
        questionCount: formattedQuestions.length,
        questions: formattedQuestions,
        createdAt: new Date().toISOString(),
      };

      if (firebaseUser && !isDemoMode && !activeSubject.id.startsWith('sample_')) {
        const persisted = await saveAnalysisReport(firebaseUser.uid, activeSubject.id, reportPayload);
        setAnalyses((prev) => [persisted, ...prev]);
        setActiveAnalysis(persisted);
      } else {
        const localReport: AnalysisReport = {
          ...reportPayload,
          id: `anl_local_${Date.now()}`,
          ownerId: 'demo_user',
          subjectId: activeSubject.id,
        };
        setAnalyses((prev) => [localReport, ...prev]);
        setActiveAnalysis(localReport);
      }

      setPage('results');
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Unable to complete AI analysis.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAutoSearchPapers = async (
    targetSubject: Subject,
    includeAnnaFallback = true
  ) => {
    setAutoSearchError(null);
    setIsAutoSearching(true);
    try {
      // Save or register subject first so reports stay attached to a valid subjectId
      let resolvedSubject = targetSubject;
      if (firebaseUser && !isDemoMode) {
        resolvedSubject = await saveSubject(firebaseUser.uid, targetSubject);
      } else {
        resolvedSubject = {
          ...targetSubject,
          id: targetSubject.id.startsWith('sample_') ? targetSubject.id : targetSubject.id || `local_${Date.now()}`,
        };
      }
      setSubjects((prev) => {
        const exists = prev.some((s) => s.id === resolvedSubject.id);
        return exists
          ? prev.map((s) => (s.id === resolvedSubject.id ? resolvedSubject : s))
          : [resolvedSubject, ...prev];
      });
      setActiveSubjectId(resolvedSubject.id);

      const response = await fetch('/api/auto-search-papers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: {
            collegeName: resolvedSubject.collegeName,
            universityName: resolvedSubject.universityName,
            department: resolvedSubject.department,
            degree: resolvedSubject.degree,
            yearOfStudy: resolvedSubject.yearOfStudy,
            semester: resolvedSubject.semester,
            subjectName: resolvedSubject.subjectName,
            subjectCode: resolvedSubject.subjectCode,
            examType: resolvedSubject.examType,
            examPattern: resolvedSubject.examPattern,
            totalMarks: resolvedSubject.totalMarks,
            syllabusUnits: resolvedSubject.syllabusUnits.slice(0, 12).map((u) => u.slice(0, 480)),
          },
          includeAnnaFallback,
        }),
      });

      const data = await parseJsonResponse<Record<string, unknown>>(
        response,
        'Auto-search failed. Please try again.'
      );

      const rawQuestions = Array.isArray(data.questions) ? data.questions : [];
      const formattedQuestions: PredictedQuestion[] = rawQuestions.map((item, idx) => {
        const q = item as Record<string, unknown>;
        return {
          id: `web_q_${idx + 1}`,
          analysisId: 'pending',
          questionNumber: Number(q.questionNumber || idx + 1),
          questionText: String(q.questionText || ''),
          subjectName: resolvedSubject.subjectName,
          unitNumber: Number(q.unitNumber || 1),
          unitTitle: String(q.unitTitle || ''),
          expectedMarks: Number(q.expectedMarks || 0),
          marksSupported: Boolean(q.marksSupported),
          priority: (q.priority as PredictedQuestion['priority']) || 'Medium',
          priorityScore: Number(q.priorityScore || 50),
          questionType: (q.questionType as PredictedQuestion['questionType']) || 'Long Answer',
          reason: String(q.reason || ''),
          appearances: Number(q.appearances || 0),
          appearancesVerified: Boolean(q.appearancesVerified),
          sourceDocument: String(q.sourceDocument || 'Web Search'),
          sourcePage: String(q.sourcePage || 'Web Archive'),
          relevantNotes: String(q.relevantNotes || ''),
          evidenceKind: (q.evidenceKind as PredictedQuestion['evidenceKind']) || 'AI Estimate',
          isRepeated: Boolean(q.isRepeated),
        };
      });

      const reportPayload: Omit<AnalysisReport, 'id' | 'ownerId' | 'subjectId'> = {
        title: String(data.title || `${resolvedSubject.subjectCode} 5-Year Question Comparison`),
        subjectName: resolvedSubject.subjectName,
        subjectCode: resolvedSubject.subjectCode,
        collegeName: resolvedSubject.collegeName,
        universityName: resolvedSubject.universityName,
        department: resolvedSubject.department,
        semester: resolvedSubject.semester,
        examType: resolvedSubject.examType,
        totalMarks: resolvedSubject.totalMarks,
        sourceType: 'ai_verified',
        confidenceLevel: (data.confidenceLevel as AnalysisReport['confidenceLevel']) || 'Low',
        confidenceReason: String(data.confidenceReason || ''),
        patternSummary: String(data.patternSummary || ''),
        disclaimer: String(
          data.disclaimer ||
            'Results are based on publicly searchable web papers and estimates, not guaranteed exam questions.'
        ),
        paperCount: Number(data.paperCount || 0),
        materialNames: Array.isArray(data.materialNames) ? data.materialNames.map(String) : [],
        unitSummaries: Array.isArray(data.unitSummaries)
          ? (data.unitSummaries as AnalysisReport['unitSummaries'])
          : [],
        questionCount: formattedQuestions.length,
        questions: formattedQuestions,
        createdAt: new Date().toISOString(),
      };

      if (firebaseUser && !isDemoMode && !resolvedSubject.id.startsWith('sample_')) {
        const persisted = await saveAnalysisReport(firebaseUser.uid, resolvedSubject.id, reportPayload);
        setAnalyses((prev) => [persisted, ...prev]);
        setActiveAnalysis(persisted);
      } else {
        const localReport: AnalysisReport = {
          ...reportPayload,
          id: `anl_web_${Date.now()}`,
          ownerId: 'demo_user',
          subjectId: resolvedSubject.id,
        };
        setAnalyses((prev) => [localReport, ...prev]);
        setActiveAnalysis(localReport);
      }

      setPage('results');
    } catch (err) {
      setAutoSearchError(err instanceof Error ? err.message : 'Unable to search question papers right now.');
    } finally {
      setIsAutoSearching(false);
    }
  };

  const handleSaveQuestion = async (q: PredictedQuestion, aiAnswer?: string) => {
    const exists = savedQuestions.some(
      (s) => s.questionText.trim().toLowerCase() === q.questionText.trim().toLowerCase()
    );
    if (exists) return;

    const payload: Omit<SavedQuestion, 'id' | 'ownerId' | 'createdAt'> = {
      subjectId: activeSubject?.id || '',
      subjectName: activeSubject?.subjectName || q.subjectName,
      subjectCode: activeSubject?.subjectCode || '',
      analysisId: activeAnalysis?.id || q.analysisId,
      questionText: q.questionText,
      unitNumber: q.unitNumber,
      expectedMarks: q.expectedMarks,
      priority: q.priority,
      questionType: q.questionType,
      reason: q.reason,
      sourceDocument: q.sourceDocument,
      sourcePage: q.sourcePage,
      isPrepared: false,
      personalNote: '',
      aiAnswer: aiAnswer || '',
    };

    if (firebaseUser && !isDemoMode) {
      const saved = await saveQuestionToList(firebaseUser.uid, payload);
      setSavedQuestions((prev) => [saved, ...prev]);
    } else {
      setSavedQuestions((prev) => [
        { ...payload, id: `local_sq_${Date.now()}`, ownerId: 'demo_user', createdAt: new Date().toISOString() },
        ...prev,
      ]);
    }
  };

  const handleTogglePrepared = async (item: SavedQuestion) => {
    const nextVal = !item.isPrepared;
    if (firebaseUser && !isDemoMode && !item.id.startsWith('local_')) {
      await updateSavedQuestion(firebaseUser.uid, item.id, { isPrepared: nextVal });
    }
    setSavedQuestions((prev) =>
      prev.map((q) => (q.id === item.id ? { ...q, isPrepared: nextVal } : q))
    );
  };

  const handleUpdateNote = async (questionId: string, note: string) => {
    if (firebaseUser && !isDemoMode && !questionId.startsWith('local_')) {
      await updateSavedQuestion(firebaseUser.uid, questionId, { personalNote: note });
    }
    setSavedQuestions((prev) =>
      prev.map((q) => (q.id === questionId ? { ...q, personalNote: note } : q))
    );
  };

  const handleDeleteSaved = async (questionId: string) => {
    if (firebaseUser && !isDemoMode && !questionId.startsWith('local_')) {
      await deleteSavedQuestion(firebaseUser.uid, questionId);
    }
    setSavedQuestions((prev) => prev.filter((q) => q.id !== questionId));
  };

  const handleSaveProfile = async (updates: Partial<Omit<UserProfile, 'userId' | 'email'>>) => {
    if (firebaseUser && !isDemoMode) {
      await updateUserProfile(firebaseUser.uid, updates);
    }
    setProfile((prev) => ({ ...prev, ...updates }));
  };

  const handleOpenAnalysis = (report: AnalysisReport) => {
    setActiveAnalysis(report);
    setPage('results');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4">
        <div className="rounded-[26%] shadow-[0_10px_28px_rgba(29,78,216,0.28)]">
          <BrandIcon size={56} />
        </div>
        <p className="font-display text-sm font-semibold text-slate-700 tracking-tight">
          Loading StudyMate <span className="text-blue-600">AI</span>...
        </p>
      </div>
    );
  }

  if (page === 'home') {
    return (
      <HomePage
        onNavigate={setPage}
        onEnterDemo={enterDemoMode}
        isAuthenticated={Boolean(firebaseUser || isDemoMode)}
      />
    );
  }

  if (page === 'login' || page === 'signup') {
    return (
      <AuthPages
        mode={page}
        onSwitchMode={setPage}
        onGoogleSignIn={handleGoogleSignIn}
        onEnterDemo={enterDemoMode}
        onNavigate={setPage}
        authError={authError}
        isBusy={authBusy}
      />
    );
  }

  return (
    <AppShell
      currentPage={page}
      onNavigate={setPage}
      userDisplayName={profile.displayName}
      userEmail={profile.email}
      isDemoMode={isDemoMode || !firebaseUser}
      activeSubject={activeSubject}
      subjects={subjects}
      onSelectSubject={(id) => setActiveSubjectId(id)}
      onSignOut={handleSignOut}
    >
      {page === 'dashboard' && (
        <DashboardPage
          activeSubject={activeSubject}
          materials={materials}
          analyses={analyses}
          activeAnalysis={activeAnalysis}
          savedQuestions={savedQuestions}
          cachedAnswers={cachedAnswers}
          onNavigate={setPage}
          onOpenAnalysis={handleOpenAnalysis}
          onLoadSample={handleLoadSample}
        />
      )}

      {page === 'college' && (
        <CollegeDetailsPage
          activeSubject={activeSubject}
          subjects={subjects}
          defaultCollege={profile.collegeName}
          defaultUniversity={profile.universityName}
          defaultDepartment={profile.department}
          defaultDegree={profile.degree}
          defaultYear={profile.yearOfStudy}
          onSaveSubject={handleSaveSubject}
          onSelectSubject={(id) => setActiveSubjectId(id)}
          onNext={() => setPage('upload')}
          onAutoSearchPapers={handleAutoSearchPapers}
          isAutoSearching={isAutoSearching}
          autoSearchError={autoSearchError}
        />
      )}

      {page === 'upload' && (
        <UploadMaterialsPage
          activeSubject={activeSubject}
          materials={materials}
          onAddMaterial={handleAddMaterial}
          onDeleteMaterial={handleDeleteMaterial}
          onRunAnalysis={handleRunAnalysis}
          onGoToCollege={() => setPage('college')}
          onLoadSample={handleLoadSample}
          onAutoSearchPapers={handleAutoSearchPapers}
          isAnalyzing={isAnalyzing}
          isAutoSearching={isAutoSearching}
          analysisError={analysisError}
          autoSearchError={autoSearchError}
        />
      )}

      {page === 'results' && (
        <AnalysisResultsPage
          report={activeAnalysis}
          savedQuestions={savedQuestions}
          cachedAnswers={cachedAnswers}
          onSelectQuestion={setSelectedQuestion}
          onSaveQuestion={handleSaveQuestion}
          onGoToUpload={() => setPage('upload')}
          onLoadSample={handleLoadSample}
        />
      )}

      {page === 'units' && (
        <UnitWisePage
          report={activeAnalysis}
          cachedAnswers={cachedAnswers}
          onSelectQuestion={setSelectedQuestion}
          onGoToUpload={() => setPage('upload')}
        />
      )}

      {page === 'chat' && (
        <StudyChatPage
          subject={activeSubject}
          report={activeAnalysis}
          materials={materials}
          savedQuestions={savedQuestions}
        />
      )}

      {page === 'saved' && (
        <SavedAndHistoryPage
          savedQuestions={savedQuestions}
          analyses={analyses}
          onTogglePrepared={handleTogglePrepared}
          onUpdateNote={handleUpdateNote}
          onDeleteSaved={handleDeleteSaved}
          onOpenAnalysis={handleOpenAnalysis}
        />
      )}

      {page === 'profile' && (
        <ProfileSettingsPage
          profile={profile}
          isDemoMode={isDemoMode || !firebaseUser}
          onSaveProfile={handleSaveProfile}
          onSignOut={handleSignOut}
        />
      )}

      {selectedQuestion && (
        <QuestionAnswerDrawer
          question={selectedQuestion}
          subject={activeSubject}
          materials={materials}
          isSaved={savedQuestions.some(
            (s) =>
              s.questionText.trim().toLowerCase() ===
              selectedQuestion.questionText.trim().toLowerCase()
          )}
          onSaveQuestion={handleSaveQuestion}
          onClose={() => setSelectedQuestion(null)}
          cachedAnswer={cachedAnswers[selectedQuestion.id] || null}
          onCacheAnswer={(qId, ans) =>
            setCachedAnswers((prev) => ({ ...prev, [qId]: ans }))
          }
        />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudyMateApp />
      <OfflineIndicator />
    </ErrorBoundary>
  );
}
