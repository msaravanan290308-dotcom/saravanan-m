export interface WebCitationSource {
  title: string;
  url: string;
}

export interface AutoSearchSubjectInput {
  collegeName: string;
  universityName?: string;
  department: string;
  degree?: string;
  yearOfStudy?: string;
  semester: string;
  subjectName: string;
  subjectCode: string;
  examType?: string;
  examPattern?: string;
  totalMarks?: number;
  syllabusUnits?: string[];
}

export function getLastFiveYearWindow(currentYear = new Date().getFullYear()): string[] {
  const safeYear = Number.isFinite(currentYear) && currentYear >= 2000 ? Math.floor(currentYear) : 2026;
  const years: string[] = [];
  for (let i = 4; i >= 0; i--) {
    years.push(String(safeYear - i));
  }
  return years;
}

export function isSafeHttpUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function buildCollegeSearchQuery(
  subject: Pick<AutoSearchSubjectInput, 'collegeName' | 'department' | 'semester' | 'subjectName' | 'subjectCode'>,
  years = getLastFiveYearWindow()
): string {
  const range = `${years[0]}-${years[years.length - 1]}`;
  return [
    subject.collegeName.trim(),
    subject.subjectCode.trim(),
    subject.subjectName.trim(),
    subject.department.trim(),
    `previous year question papers ${range}`,
  ]
    .filter(Boolean)
    .join(' ');
}

export function buildAnnaUniversitySearchQuery(
  subject: Pick<AutoSearchSubjectInput, 'department' | 'semester' | 'subjectName' | 'subjectCode'>,
  years = getLastFiveYearWindow()
): string {
  const range = `${years[0]}-${years[years.length - 1]}`;
  return [
    'Anna University',
    subject.subjectCode.trim(),
    subject.subjectName.trim(),
    subject.department.trim(),
    subject.semester.trim(),
    `question papers ${range} R2021 R2017`,
  ]
    .filter(Boolean)
    .join(' ');
}

export function shouldTriggerAnnaFallback(params: {
  collegePapersFoundCount: number;
  hasSufficientCollegeCoverage: boolean;
  includeAnnaFallback?: boolean;
}): boolean {
  if (params.includeAnnaFallback === false) return false;
  return !params.hasSufficientCollegeCoverage || params.collegePapersFoundCount < 2;
}

export function formatWebSourceEntry(title: string, url: string): string {
  const safeUrl = url.trim();
  const cleanTitle = (title || 'Web Source').replace(/\|/g, '-').replace(/\s+/g, ' ').trim();
  const prefix = 'Web: ';
  const sep = ' | ';
  const maxTotal = 240;
  const maxTitleLen = Math.max(12, maxTotal - prefix.length - sep.length - safeUrl.length);
  if (safeUrl.length + prefix.length + sep.length + 12 > maxTotal) {
    return `${prefix}${cleanTitle.slice(0, maxTotal - prefix.length)}`;
  }
  const clippedTitle =
    cleanTitle.length > maxTitleLen ? `${cleanTitle.slice(0, maxTitleLen - 3)}...` : cleanTitle;
  return `${prefix}${clippedTitle}${sep}${safeUrl}`;
}

export function parseWebSourceEntry(entry: string): WebCitationSource | null {
  if (!entry || !entry.startsWith('Web: ')) return null;
  const body = entry.slice('Web: '.length);
  const sepIndex = body.lastIndexOf(' | ');
  if (sepIndex === -1) return null;
  const title = body.slice(0, sepIndex).trim();
  const url = body.slice(sepIndex + 3).trim();
  if (!isSafeHttpUrl(url)) return null;
  return { title: title || 'Web Source', url };
}

export function extractWebSourcesFromMaterialNames(materialNames: string[]): WebCitationSource[] {
  const seen = new Set<string>();
  const sources: WebCitationSource[] = [];
  for (const name of materialNames || []) {
    const parsed = parseWebSourceEntry(name);
    if (parsed && !seen.has(parsed.url)) {
      seen.add(parsed.url);
      sources.push(parsed);
    }
  }
  return sources;
}

export function extractJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    throw new Error('Empty JSON response');
  }
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('Could not parse JSON object from AI output.');
  }
}
