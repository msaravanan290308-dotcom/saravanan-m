import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudyGuideFilename,
  computeStudyGuideStats,
  filterQuestionsForStudyGuide,
  groupQuestionsByUnit,
} from './studyGuide';
import type { PredictedQuestion } from '../types';

const SAMPLE_QS: PredictedQuestion[] = [
  {
    id: 'q1',
    analysisId: 'a1',
    questionNumber: 1,
    questionText: 'Prove Parseval theorem',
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
    id: 'q2',
    analysisId: 'a1',
    questionNumber: 2,
    questionText: 'Define energy signal',
    subjectName: 'Signals',
    unitNumber: 1,
    unitTitle: 'Classification',
    expectedMarks: 2,
    marksSupported: true,
    priority: 'Medium',
    priorityScore: 60,
    questionType: 'Definition',
    reason: 'Core concept',
    appearances: 1,
    appearancesVerified: true,
    sourceDocument: 'paper_2024.pdf',
    sourcePage: 'Page 1',
    relevantNotes: '',
    evidenceKind: 'Lecturer Emphasis',
    isRepeated: false,
  },
  {
    id: 'q3',
    analysisId: 'a1',
    questionNumber: 3,
    questionText: 'Explain aliasing',
    subjectName: 'Signals',
    unitNumber: 4,
    unitTitle: 'Discrete Signals',
    expectedMarks: 2,
    marksSupported: true,
    priority: 'Low',
    priorityScore: 38,
    questionType: 'Short Answer',
    reason: 'Quick revision',
    appearances: 1,
    appearancesVerified: false,
    sourceDocument: 'syllabus.pdf',
    sourcePage: 'Page 1',
    relevantNotes: '',
    evidenceKind: 'AI Estimate',
    isRepeated: false,
  },
];

test('filterQuestionsForStudyGuide scopes priorities accurately', () => {
  assert.equal(filterQuestionsForStudyGuide(SAMPLE_QS, 'all').length, 3);
  assert.equal(filterQuestionsForStudyGuide(SAMPLE_QS, 'high_medium').length, 2);
  assert.equal(filterQuestionsForStudyGuide(SAMPLE_QS, 'high_only').length, 1);
});

test('computeStudyGuideStats tallies priorities, repeats, verified patterns, and units', () => {
  assert.deepEqual(computeStudyGuideStats(SAMPLE_QS), {
    total: 3,
    highCount: 1,
    mediumCount: 1,
    lowCount: 1,
    repeatedCount: 1,
    verifiedCount: 1,
    unitCount: 3,
  });
});

test('groupQuestionsByUnit sorts units ascending and omits empty units', () => {
  const groups = groupQuestionsByUnit(
    {
      unitSummaries: [
        { unitNumber: 1, unitTitle: 'Classification', questionCount: 1, highPriorityCount: 0, repeatedCount: 0, weightageNote: 'Part A' },
        { unitNumber: 3, unitTitle: 'Empty Unit', questionCount: 0, highPriorityCount: 0, repeatedCount: 0, weightageNote: '' },
      ],
    },
    SAMPLE_QS
  );
  assert.deepEqual(
    groups.map((g) => g.unitNumber),
    [1, 2, 4]
  );
  assert.equal(groups[0].weightageNote, 'Part A');
});

test('buildStudyGuideFilename sanitizes code and appends scope suffix', () => {
  assert.equal(
    buildStudyGuideFilename('EC 3354', 'all'),
    'EC_3354_Complete_Study_Guide.pdf'
  );
  assert.equal(
    buildStudyGuideFilename('CS8491', 'high_only'),
    'CS8491_High_Priority_Study_Guide.pdf'
  );
});
