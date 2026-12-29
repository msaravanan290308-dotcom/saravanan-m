import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AnalysisReport,
  PredictedQuestion,
  SavedQuestion,
  StudyMaterial,
  Subject,
  UserProfile,
} from '../types';
import { clampString } from '../utils/analysisHelpers';

export async function ensureUserProfile(
  userId: string,
  email: string,
  displayName: string
): Promise<UserProfile> {
  const path = `users/${userId}`;
  try {
    const ref = doc(db, 'users', userId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        userId,
        displayName: String(d.displayName || displayName || 'Student'),
        email: String(d.email || email),
        collegeName: String(d.collegeName || ''),
        universityName: String(d.universityName || ''),
        department: String(d.department || ''),
        degree: String(d.degree || ''),
        yearOfStudy: String(d.yearOfStudy || ''),
        defaultSemester: String(d.defaultSemester || ''),
        defaultExamPattern: String(d.defaultExamPattern || ''),
      };
    }

    const payload = {
      userId,
      displayName: clampString(displayName || 'Student', 120),
      email: clampString(email, 200),
      collegeName: '',
      universityName: '',
      department: '',
      degree: 'B.E. / B.Tech',
      yearOfStudy: '',
      defaultSemester: '',
      defaultExamPattern: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      userId,
      displayName: payload.displayName,
      email: payload.email,
      collegeName: '',
      universityName: '',
      department: '',
      degree: payload.degree,
      yearOfStudy: '',
      defaultSemester: '',
      defaultExamPattern: '',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  userId: string,
  updates: Partial<Omit<UserProfile, 'userId' | 'email'>>
): Promise<void> {
  const path = `users/${userId}`;
  try {
    const ref = doc(db, 'users', userId);
    await updateDoc(ref, {
      displayName: clampString(updates.displayName ?? 'Student', 120),
      collegeName: clampString(updates.collegeName ?? '', 200),
      universityName: clampString(updates.universityName ?? '', 200),
      department: clampString(updates.department ?? '', 120),
      degree: clampString(updates.degree ?? '', 100),
      yearOfStudy: clampString(updates.yearOfStudy ?? '', 40),
      defaultSemester: clampString(updates.defaultSemester ?? '', 40),
      defaultExamPattern: clampString(updates.defaultExamPattern ?? '', 160),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listSubjects(userId: string): Promise<Subject[]> {
  const path = `users/${userId}/subjects`;
  try {
    const q = query(
      collection(db, 'users', userId, 'subjects'),
      where('ownerId', '==', userId),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId),
        collegeName: String(d.collegeName || ''),
        universityName: String(d.universityName || ''),
        department: String(d.department || ''),
        degree: String(d.degree || ''),
        yearOfStudy: String(d.yearOfStudy || ''),
        semester: String(d.semester || ''),
        subjectName: String(d.subjectName || ''),
        subjectCode: String(d.subjectCode || ''),
        examType: d.examType,
        examPattern: String(d.examPattern || ''),
        totalMarks: Number(d.totalMarks || 100),
        syllabusUnits: Array.isArray(d.syllabusUnits) ? d.syllabusUnits.map(String) : [],
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveSubject(userId: string, subject: Subject): Promise<Subject> {
  const isExisting = Boolean(subject.id && !subject.id.startsWith('local_') && !subject.id.startsWith('sample_'));
  const subjectId = isExisting ? subject.id : `subj_${Date.now()}`;
  const path = `users/${userId}/subjects/${subjectId}`;
  const cleanUnits = subject.syllabusUnits
    .map((u) => clampString(u.trim(), 240))
    .filter(Boolean)
    .slice(0, 12);

  try {
    const ref = doc(db, 'users', userId, 'subjects', subjectId);
    if (isExisting) {
      await updateDoc(ref, {
        collegeName: clampString(subject.collegeName, 200),
        universityName: clampString(subject.universityName, 200),
        department: clampString(subject.department, 120),
        degree: clampString(subject.degree, 100),
        yearOfStudy: clampString(subject.yearOfStudy, 40),
        semester: clampString(subject.semester, 40),
        subjectName: clampString(subject.subjectName, 180),
        subjectCode: clampString(subject.subjectCode, 40),
        examType: subject.examType,
        examPattern: clampString(subject.examPattern, 200),
        totalMarks: Math.min(300, Math.max(10, Number(subject.totalMarks) || 100)),
        syllabusUnits: cleanUnits,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: userId,
        collegeName: clampString(subject.collegeName, 200),
        universityName: clampString(subject.universityName, 200),
        department: clampString(subject.department, 120),
        degree: clampString(subject.degree, 100),
        yearOfStudy: clampString(subject.yearOfStudy, 40),
        semester: clampString(subject.semester, 40),
        subjectName: clampString(subject.subjectName, 180),
        subjectCode: clampString(subject.subjectCode, 40),
        examType: subject.examType,
        examPattern: clampString(subject.examPattern, 200),
        totalMarks: Math.min(300, Math.max(10, Number(subject.totalMarks) || 100)),
        syllabusUnits: cleanUnits,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { ...subject, id: subjectId, ownerId: userId, syllabusUnits: cleanUnits };
  } catch (err) {
    handleFirestoreError(err, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function listMaterials(userId: string, subjectId: string): Promise<StudyMaterial[]> {
  const path = `users/${userId}/subjects/${subjectId}/materials`;
  try {
    const q = query(
      collection(db, 'users', userId, 'subjects', subjectId, 'materials'),
      where('ownerId', '==', userId),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId),
        subjectId: String(d.subjectId),
        fileName: String(d.fileName),
        mimeType: String(d.mimeType),
        sizeBytes: Number(d.sizeBytes || 0),
        category: d.category,
        extractedText: String(d.extractedText || ''),
        pageCount: Number(d.pageCount || 1),
        extractionStatus: d.extractionStatus,
        extractionMethod: String(d.extractionMethod || ''),
        examYear: String(d.examYear || ''),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createMaterial(
  userId: string,
  subjectId: string,
  material: Omit<StudyMaterial, 'id' | 'ownerId' | 'subjectId'>
): Promise<StudyMaterial> {
  const materialId = `mat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `users/${userId}/subjects/${subjectId}/materials/${materialId}`;
  try {
    const ref = doc(db, 'users', userId, 'subjects', subjectId, 'materials', materialId);
    await setDoc(ref, {
      ownerId: userId,
      subjectId,
      fileName: clampString(material.fileName, 240),
      mimeType: clampString(material.mimeType || 'application/pdf', 120),
      sizeBytes: Math.min(25000000, Math.max(0, Number(material.sizeBytes || 0))),
      category: material.category,
      extractedText: clampString(material.extractedText, 50000),
      pageCount: Math.min(1000, Math.max(0, Number(material.pageCount || 1))),
      extractionStatus: material.extractionStatus,
      extractionMethod: clampString(material.extractionMethod || '', 80),
      examYear: clampString(material.examYear || '', 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...material, id: materialId, ownerId: userId, subjectId };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeMaterial(userId: string, subjectId: string, materialId: string): Promise<void> {
  const path = `users/${userId}/subjects/${subjectId}/materials/${materialId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'subjects', subjectId, 'materials', materialId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveAnalysisReport(
  userId: string,
  subjectId: string,
  report: Omit<AnalysisReport, 'id' | 'ownerId' | 'subjectId'>
): Promise<AnalysisReport> {
  const analysisId = `anl_${Date.now()}`;
  const reportPath = `users/${userId}/subjects/${subjectId}/analyses/${analysisId}`;
  try {
    const batch = writeBatch(db);
    const analysisRef = doc(db, 'users', userId, 'subjects', subjectId, 'analyses', analysisId);
    batch.set(analysisRef, {
      ownerId: userId,
      subjectId,
      title: clampString(report.title, 200),
      subjectName: clampString(report.subjectName, 180),
      subjectCode: clampString(report.subjectCode, 40),
      collegeName: clampString(report.collegeName, 200),
      universityName: clampString(report.universityName, 200),
      department: clampString(report.department, 120),
      semester: clampString(report.semester, 40),
      examType: clampString(report.examType, 60),
      totalMarks: Math.min(300, Math.max(0, Number(report.totalMarks || 100))),
      sourceType: report.sourceType,
      confidenceLevel: report.confidenceLevel,
      confidenceReason: clampString(report.confidenceReason, 1200),
      patternSummary: clampString(report.patternSummary, 2400),
      disclaimer: clampString(report.disclaimer, 600),
      paperCount: Math.min(200, Math.max(0, report.paperCount)),
      materialNames: report.materialNames.slice(0, 25).map((n) => clampString(n, 240)),
      unitSummaries: report.unitSummaries.slice(0, 12),
      questionCount: report.questions.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const savedQuestions: PredictedQuestion[] = report.questions.slice(0, 40).map((q, idx) => {
      const qId = `q_${idx + 1}`;
      const qRef = doc(
        db,
        'users',
        userId,
        'subjects',
        subjectId,
        'analyses',
        analysisId,
        'questions',
        qId
      );
      batch.set(qRef, {
        ownerId: userId,
        analysisId,
        questionNumber: idx + 1,
        questionText: clampString(q.questionText, 1800),
        subjectName: clampString(report.subjectName, 180),
        unitNumber: Math.min(12, Math.max(0, Number(q.unitNumber || 1))),
        unitTitle: clampString(q.unitTitle || '', 200),
        expectedMarks: Math.min(100, Math.max(0, Number(q.expectedMarks || 0))),
        marksSupported: Boolean(q.marksSupported),
        priority: q.priority,
        priorityScore: Math.min(100, Math.max(0, Number(q.priorityScore || 50))),
        questionType: q.questionType,
        reason: clampString(q.reason, 1200),
        appearances: Math.min(100, Math.max(0, Number(q.appearances || 0))),
        appearancesVerified: Boolean(q.appearancesVerified),
        sourceDocument: clampString(q.sourceDocument || 'Not verified', 260),
        sourcePage: clampString(q.sourcePage || 'Not verified', 80),
        relevantNotes: clampString(q.relevantNotes || '', 600),
        evidenceKind: q.evidenceKind,
        isRepeated: Boolean(q.isRepeated),
        createdAt: serverTimestamp(),
      });
      return { ...q, id: qId, analysisId, questionNumber: idx + 1 };
    });

    await batch.commit();
    return {
      ...report,
      id: analysisId,
      ownerId: userId,
      subjectId,
      questions: savedQuestions,
      questionCount: savedQuestions.length,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, reportPath);
  }
}

export async function listAnalysesForSubject(
  userId: string,
  subjectId: string
): Promise<AnalysisReport[]> {
  const path = `users/${userId}/subjects/${subjectId}/analyses`;
  try {
    const q = query(
      collection(db, 'users', userId, 'subjects', subjectId, 'analyses'),
      where('ownerId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    const snap = await getDocs(q);
    const reports: AnalysisReport[] = [];
    for (const docSnap of snap.docs) {
      const d = docSnap.data();
      const qSnap = await getDocs(
        query(
          collection(db, 'users', userId, 'subjects', subjectId, 'analyses', docSnap.id, 'questions'),
          where('ownerId', '==', userId),
          limit(50)
        )
      );
      const questions: PredictedQuestion[] = qSnap.docs
        .map((qd) => {
          const item = qd.data();
          return {
            id: qd.id,
            analysisId: docSnap.id,
            questionNumber: Number(item.questionNumber || 1),
            questionText: String(item.questionText || ''),
            subjectName: String(item.subjectName || ''),
            unitNumber: Number(item.unitNumber || 1),
            unitTitle: String(item.unitTitle || ''),
            expectedMarks: Number(item.expectedMarks || 0),
            marksSupported: Boolean(item.marksSupported),
            priority: item.priority,
            priorityScore: Number(item.priorityScore || 50),
            questionType: item.questionType,
            reason: String(item.reason || ''),
            appearances: Number(item.appearances || 0),
            appearancesVerified: Boolean(item.appearancesVerified),
            sourceDocument: String(item.sourceDocument || 'Not verified'),
            sourcePage: String(item.sourcePage || 'Not verified'),
            relevantNotes: String(item.relevantNotes || ''),
            evidenceKind: item.evidenceKind,
            isRepeated: Boolean(item.isRepeated),
          };
        })
        .sort((a, b) => a.questionNumber - b.questionNumber);

      reports.push({
        id: docSnap.id,
        ownerId: String(d.ownerId),
        subjectId,
        title: String(d.title || 'Exam Analysis'),
        subjectName: String(d.subjectName || ''),
        subjectCode: String(d.subjectCode || ''),
        collegeName: String(d.collegeName || ''),
        universityName: String(d.universityName || ''),
        department: String(d.department || ''),
        semester: String(d.semester || ''),
        examType: String(d.examType || ''),
        totalMarks: Number(d.totalMarks || 100),
        sourceType: d.sourceType,
        confidenceLevel: d.confidenceLevel,
        confidenceReason: String(d.confidenceReason || ''),
        patternSummary: String(d.patternSummary || ''),
        disclaimer: String(d.disclaimer || ''),
        paperCount: Number(d.paperCount || 0),
        materialNames: Array.isArray(d.materialNames) ? d.materialNames.map(String) : [],
        unitSummaries: Array.isArray(d.unitSummaries) ? d.unitSummaries : [],
        questionCount: questions.length,
        questions,
        createdAt:
          d.createdAt && typeof d.createdAt.toDate === 'function'
            ? d.createdAt.toDate().toISOString()
            : new Date().toISOString(),
      });
    }
    return reports;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listSavedQuestions(userId: string): Promise<SavedQuestion[]> {
  const path = `users/${userId}/savedQuestions`;
  try {
    const q = query(
      collection(db, 'users', userId, 'savedQuestions'),
      where('ownerId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(d.ownerId),
        subjectId: String(d.subjectId || ''),
        subjectName: String(d.subjectName || ''),
        subjectCode: String(d.subjectCode || ''),
        analysisId: String(d.analysisId || ''),
        questionText: String(d.questionText || ''),
        unitNumber: Number(d.unitNumber || 1),
        expectedMarks: Number(d.expectedMarks || 0),
        priority: d.priority,
        questionType: String(d.questionType || 'Long Answer'),
        reason: String(d.reason || ''),
        sourceDocument: String(d.sourceDocument || ''),
        sourcePage: String(d.sourcePage || ''),
        isPrepared: Boolean(d.isPrepared),
        personalNote: String(d.personalNote || ''),
        aiAnswer: String(d.aiAnswer || ''),
        createdAt:
          d.createdAt && typeof d.createdAt.toDate === 'function'
            ? d.createdAt.toDate().toISOString()
            : new Date().toISOString(),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveQuestionToList(
  userId: string,
  item: Omit<SavedQuestion, 'id' | 'ownerId' | 'createdAt'>
): Promise<SavedQuestion> {
  const qId = `saved_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `users/${userId}/savedQuestions/${qId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'savedQuestions', qId), {
      ownerId: userId,
      subjectId: clampString(item.subjectId || '', 128),
      subjectName: clampString(item.subjectName, 180),
      subjectCode: clampString(item.subjectCode || '', 40),
      analysisId: clampString(item.analysisId || '', 128),
      questionText: clampString(item.questionText, 1800),
      unitNumber: Math.min(12, Math.max(0, Number(item.unitNumber || 1))),
      expectedMarks: Math.min(100, Math.max(0, Number(item.expectedMarks || 0))),
      priority: item.priority,
      questionType: clampString(item.questionType || 'Long Answer', 60),
      reason: clampString(item.reason || '', 1200),
      sourceDocument: clampString(item.sourceDocument || '', 260),
      sourcePage: clampString(item.sourcePage || '', 80),
      isPrepared: Boolean(item.isPrepared),
      personalNote: clampString(item.personalNote || '', 2000),
      aiAnswer: clampString(item.aiAnswer || '', 12000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...item,
      id: qId,
      ownerId: userId,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateSavedQuestion(
  userId: string,
  questionId: string,
  updates: { isPrepared?: boolean; personalNote?: string; aiAnswer?: string }
): Promise<void> {
  const path = `users/${userId}/savedQuestions/${questionId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.isPrepared !== undefined) payload.isPrepared = Boolean(updates.isPrepared);
    if (updates.personalNote !== undefined) payload.personalNote = clampString(updates.personalNote, 2000);
    if (updates.aiAnswer !== undefined) payload.aiAnswer = clampString(updates.aiAnswer, 12000);
    await updateDoc(doc(db, 'users', userId, 'savedQuestions', questionId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteSavedQuestion(userId: string, questionId: string): Promise<void> {
  const path = `users/${userId}/savedQuestions/${questionId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'savedQuestions', questionId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
