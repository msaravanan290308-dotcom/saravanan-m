import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAnnaUniversitySearchQuery,
  buildCollegeSearchQuery,
  extractJsonObject,
  extractWebSourcesFromMaterialNames,
  formatWebSourceEntry,
  getLastFiveYearWindow,
  isSafeHttpUrl,
  parseWebSourceEntry,
  shouldTriggerAnnaFallback,
} from './webPaperSearch';

test('getLastFiveYearWindow returns 5 consecutive years ending at currentYear', () => {
  assert.deepEqual(getLastFiveYearWindow(2026), ['2022', '2023', '2024', '2025', '2026']);
});

test('shouldTriggerAnnaFallback triggers when college papers are insufficient', () => {
  assert.equal(
    shouldTriggerAnnaFallback({
      collegePapersFoundCount: 0,
      hasSufficientCollegeCoverage: false,
      includeAnnaFallback: true,
    }),
    true
  );
  assert.equal(
    shouldTriggerAnnaFallback({
      collegePapersFoundCount: 1,
      hasSufficientCollegeCoverage: true,
      includeAnnaFallback: true,
    }),
    true
  );
  assert.equal(
    shouldTriggerAnnaFallback({
      collegePapersFoundCount: 4,
      hasSufficientCollegeCoverage: true,
      includeAnnaFallback: true,
    }),
    false
  );
  assert.equal(
    shouldTriggerAnnaFallback({
      collegePapersFoundCount: 0,
      hasSufficientCollegeCoverage: false,
      includeAnnaFallback: false,
    }),
    false
  );
});

test('formatWebSourceEntry and parseWebSourceEntry round-trip safely and reject unsafe URLs', () => {
  const entry = formatWebSourceEntry('EC3354 Signals Paper | 2024', 'https://example.edu/ec3354-2024.pdf');
  assert.ok(entry.startsWith('Web: '));
  assert.ok(entry.length <= 240);

  const parsed = parseWebSourceEntry(entry);
  assert.deepEqual(parsed, {
    title: 'EC3354 Signals Paper - 2024',
    url: 'https://example.edu/ec3354-2024.pdf',
  });

  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(parseWebSourceEntry('Web: Evil | javascript:alert(1)'), null);
  assert.equal(parseWebSourceEntry('Uploaded_Paper.pdf'), null);

  const list = extractWebSourcesFromMaterialNames([
    'Uploaded.pdf',
    entry,
    entry,
    'Web: Bad | data:text/html,hi',
  ]);
  assert.equal(list.length, 1);
  assert.equal(list[0].url, 'https://example.edu/ec3354-2024.pdf');
});

test('query builders and extractJsonObject handle real-world inputs', () => {
  const collegeQ = buildCollegeSearchQuery(
    {
      collegeName: 'PSG College of Technology',
      department: 'ECE',
      semester: 'Semester 4',
      subjectName: 'Signals and Systems',
      subjectCode: 'EC3354',
    },
    ['2022', '2023', '2024', '2025', '2026']
  );
  assert.match(collegeQ, /PSG College of Technology/);
  assert.match(collegeQ, /EC3354/);
  assert.match(collegeQ, /2022-2026/);

  const annaQ = buildAnnaUniversitySearchQuery(
    {
      department: 'ECE',
      semester: 'Semester 4',
      subjectName: 'Signals and Systems',
      subjectCode: 'EC3354',
    },
    ['2022', '2023', '2024', '2025', '2026']
  );
  assert.match(annaQ, /Anna University/);
  assert.match(annaQ, /R2021/);

  const parsed = extractJsonObject('Here is the result:\n```json\n{"ok":true,"count":3}\n```');
  assert.deepEqual(parsed, { ok: true, count: 3 });
});
