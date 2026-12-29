import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateUploadFile,
  computeEvidenceConfidence,
  filterAndSortQuestions,
  computePreparationStats,
  scoreToPriority,
  formatBytes,
} from './analysisHelpers';
import type { PredictedQuestion } from '../types';

test('validateUploadFile accepts valid pdf and rejects oversized or unsupported files', () => {
  assert.equal(validateUploadFile({ name: 'paper.pdf', size: 1024 * 500, type: 'application/pdf' }), null);
  assert.equal(validateUploadFile({ name: 'notes.png', size: 2048, type: 'image/png' }), null);
  assert.equal(validateUploadFile({ name: 'syllabus.txt', size: 512, type: 'text/plain' }), null);
  assert.match(
    validateUploadFile({ name: 'big.pdf', size: 20 * 1024 * 1024, type: 'application/pdf' }) ?? '',
    /12 MB/
  );
  assert.match(
    validateUploadFile({ name: 'script.exe', size: 100, type: 'application/x-msdownload' }) ?? '',
    /not a supported format/
  );
  assert.match(validateUploadFile({ name: 'empty.pdf', size: 0, type: 'application/pdf' }) ?? '', /empty/);
});

test('computeEvidenceConfidence scales strictly with verified uploaded papers', () => {
  assert.equal(computeEvidenceConfidence([]).level, 'Low');
  assert.equal(
    computeEvidenceConfidence([
      { category: 'Class Notes', extractionStatus: 'Ready' },
      { category: 'Syllabus PDF', extractionStatus: 'Ready' },
    ]).level,
    'Low'
  );
  assert.equal(
    computeEvidenceConfidence([
      { category: 'Previous-Year Paper', extractionStatus: 'Ready' },
      { category: 'Syllabus PDF', extractionStatus: 'Ready' },
    ]).level,
    'Moderate'
  );
  assert.equal(
    computeEvidenceConfidence([
      { category: 'Previous-Year Paper', extractionStatus: 'Ready' },
      { category: 'Previous-Year Paper', extractionStatus: 'Ready' },
      { category: 'Previous-Year Paper', extractionStatus: 'Ready' },
      { category: 'Lecturer Important Questions', extractionStatus: 'Ready' },
    ]).level,
    'High'
  );
});

test('filterAndSortQuestions filters by tab, unit, priority, marks, type, and search', () => {
  const sample: PredictedQuestion[] = [
    {
      id: '1',
      analysisId: 'a1',
      questionNumber: 1,
      questionText: 'Derive Fourier transform properties',
      subjectName: 'Signals',
      unitNumber: 2,
      unitTitle: 'Continuous Signals',
      expectedMarks: 13,
      marksSupported: true,
      priority: 'High',
      priorityScore: 90,
      questionType: 'Derivation',
      reason: 'Repeated twice',
      appearances: 2,
      appearancesVerified: true,
      sourceDocument: 'paper_2023.pdf',
      sourcePage: 'Page 2',
      relevantNotes: '',
      evidenceKind: 'Verified Pattern',
      isRepeated: true,
    },
    {
      id: '2',
      analysisId: 'a1',
      questionNumber: 2,
      questionText: 'Define causality',
      subjectName: 'Signals',
      unitNumber: 1,
      unitTitle: 'Intro',
      expectedMarks: 2,
      marksSupported: true,
      priority: 'Medium',
      priorityScore: 55,
      questionType: 'Definition',
      reason: 'Short definition',
      appearances: 1,
      appearancesVerified: true,
      sourceDocument: 'paper_2024.pdf',
      sourcePage: 'Page 1',
      relevantNotes: '',
      evidenceKind: 'Verified Pattern',
      isRepeated: false,
    },
  ];

  assert.equal(
    filterAndSortQuestions(sample, {
      tab: 'repeated',
      unit: 'all',
      marks: 'all',
      priority: 'all',
      type: 'all',
      search: '',
    }).length,
    1
  );

  assert.equal(
    filterAndSortQuestions(sample, {
      tab: 'short_answer',
      unit: '1',
      marks: '2',
      priority: 'Medium',
      type: 'Definition',
      search: 'causality',
    }).length,
    1
  );

  const unitSorted = filterAndSortQuestions(sample, {
    tab: 'unit_wise',
    unit: 'all',
    marks: 'all',
    priority: 'all',
    type: 'all',
    search: '',
  });
  assert.equal(unitSorted[0].unitNumber, 1);
});

test('scoreToPriority, formatBytes, and computePreparationStats work accurately', () => {
  assert.equal(scoreToPriority(80), 'High');
  assert.equal(scoreToPriority(50), 'Medium');
  assert.equal(scoreToPriority(20), 'Low');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  const stats = computePreparationStats([
    { isPrepared: true, priority: 'High' },
    { isPrepared: false, priority: 'High' },
    { isPrepared: false, priority: 'Medium' },
    { isPrepared: true, priority: 'Low' },
  ]);
  assert.deepEqual(stats, {
    total: 4,
    prepared: 2,
    pending: 2,
    highPending: 1,
    percent: 50,
  });
});
