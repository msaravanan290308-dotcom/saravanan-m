import { jsPDF } from 'jspdf';
import type { AnalysisReport, PredictedQuestion, SavedQuestion } from '../types';
import {
  buildStudyGuideFilename,
  computeStudyGuideStats,
  filterQuestionsForStudyGuide,
  groupQuestionsByUnit,
} from './studyGuide';
import type { StudyGuideOptions } from './studyGuide';

function addWrappedText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  pageHeight: number,
  marginBottom = 18
): number {
  const lines = doc.splitTextToSize(text, maxWidth) as string[];
  let cursorY = y;
  for (const line of lines) {
    if (cursorY > pageHeight - marginBottom) {
      doc.addPage();
      cursorY = 18;
    }
    doc.text(line, x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
}

export function exportAnalysisPdf(
  report: AnalysisReport,
  questions: PredictedQuestion[],
  options?: { titleSuffix?: string; includeAnswers?: Record<string, string> }
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  // Header band
  doc.setFillColor(15, 41, 66);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('StudyMate AI - Exam Question Preparation Sheet', margin, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const subtitle = [
    report.subjectCode && report.subjectName ? `${report.subjectCode} · ${report.subjectName}` : report.title,
    report.examType,
    report.totalMarks ? `${report.totalMarks} Marks` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  doc.text(subtitle, margin, 20);

  let y = 37;
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `College: ${report.collegeName || 'Not specified'}  |  University: ${report.universityName || 'Not specified'}`,
    margin,
    y
  );
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Department: ${report.department || '-'}  |  Semester: ${report.semester || '-'}  |  Confidence: ${report.confidenceLevel} (${report.paperCount} papers)`,
    margin,
    y
  );
  y += 5.5;
  if (options?.titleSuffix) {
    doc.setFont('helvetica', 'bold');
    doc.text(`Section: ${options.titleSuffix}`, margin, y);
    doc.setFont('helvetica', 'normal');
    y += 5.5;
  }

  // Disclaimer line
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, contentWidth, 12, 'FD');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  addWrappedText(
    doc,
    report.disclaimer ||
      'Note: Priorities are evidence-based estimates derived from uploaded documents, not guaranteed exam questions.',
    margin + 3,
    y + 4.8,
    contentWidth - 6,
    4,
    pageHeight
  );
  y += 18;

  // Group by unit
  const sorted = [...questions].sort(
    (a, b) => a.unitNumber - b.unitNumber || b.priorityScore - a.priorityScore
  );

  let currentUnit = -1;
  for (const q of sorted) {
    if (q.unitNumber !== currentUnit) {
      currentUnit = q.unitNumber;
      if (y > pageHeight - 36) {
        doc.addPage();
        y = 18;
      }
      doc.setFillColor(239, 246, 255);
      doc.rect(margin, y, contentWidth, 7.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(30, 64, 175);
      doc.text(
        `Unit ${q.unitNumber}${q.unitTitle ? `: ${q.unitTitle}` : ''}`,
        margin + 3,
        y + 5.2
      );
      y += 11;
    }

    if (y > pageHeight - 28) {
      doc.addPage();
      y = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    const meta = `Q${q.questionNumber}. [${q.priority} Priority · ${q.questionType}${
      q.marksSupported && q.expectedMarks ? ` · ${q.expectedMarks} Marks` : ''
    }]`;
    doc.text(meta, margin, y);
    y += 4.8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    y = addWrappedText(doc, q.questionText, margin, y, contentWidth, 4.5, pageHeight);

    doc.setFontSize(8.2);
    doc.setTextColor(71, 85, 105);
    const sourceText = `Source: ${q.sourceDocument || 'Unverified'}${
      q.sourcePage ? ` (${q.sourcePage})` : ''
    } · ${q.evidenceKind}${
      q.appearancesVerified && q.appearances > 0 ? ` · Appeared ${q.appearances}x` : ''
    }`;
    y = addWrappedText(doc, sourceText, margin, y + 0.5, contentWidth, 3.8, pageHeight);
    y = addWrappedText(doc, `Why important: ${q.reason}`, margin, y + 0.5, contentWidth, 3.8, pageHeight);

    const answerText = options?.includeAnswers?.[q.id];
    if (answerText) {
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.text('AI-Generated Answer:', margin, y + 1.5);
      doc.setFont('helvetica', 'normal');
      y = addWrappedText(doc, answerText, margin, y + 5.5, contentWidth, 4.0, pageHeight);
    }

    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 1.5, pageWidth - margin, y + 1.5);
    y += 6;
  }

  const fileSafeCode = (report.subjectCode || 'StudyMate').replace(/[^a-zA-Z0-9_-]/g, '_');
  const suffix = options?.titleSuffix
    ? `_${options.titleSuffix.replace(/[^a-zA-Z0-9_-]/g, '_')}`
    : '';
  doc.save(`${fileSafeCode}_Important_Questions${suffix}.pdf`);
}

export function exportSavedQuestionsPdf(questions: SavedQuestion[]): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  doc.setFillColor(15, 41, 66);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('StudyMate AI - Saved Study List', margin, 15);

  let y = 34;
  questions.forEach((q, idx) => {
    if (y > pageHeight - 30) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `${idx + 1}. ${q.subjectCode || q.subjectName} · Unit ${q.unitNumber} · ${q.priority} Priority · ${
        q.isPrepared ? 'Prepared' : 'Pending'
      }`,
      margin,
      y
    );
    y += 5;
    doc.setFont('helvetica', 'normal');
    y = addWrappedText(doc, q.questionText, margin, y, contentWidth, 4.5, pageHeight);
    if (q.personalNote) {
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      y = addWrappedText(doc, `My Note: ${q.personalNote}`, margin, y + 1, contentWidth, 4, pageHeight);
    }
    if (q.aiAnswer) {
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59);
      y = addWrappedText(doc, `Answer: ${q.aiAnswer}`, margin, y + 1, contentWidth, 4, pageHeight);
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 2, pageWidth - margin, y + 2);
    y += 7;
  });

  doc.save('StudyMate_Saved_Study_List.pdf');
}

function sanitizePdfText(input: string): string {
  return (input || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/\r\n/g, '\n');
}

function addStudyGuideWrappedText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  pageHeight: number,
  topMargin: number,
  bottomMargin: number
): number {
  const safeText = sanitizePdfText(text);
  const lines = doc.splitTextToSize(safeText, maxWidth) as string[];
  let cursorY = y;
  for (const line of lines) {
    if (cursorY > pageHeight - bottomMargin) {
      doc.addPage();
      cursorY = topMargin;
    }
    doc.text(line, x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
}

function priorityRgb(priority: PredictedQuestion['priority']): [number, number, number] {
  if (priority === 'High') return [185, 28, 28];
  if (priority === 'Medium') return [180, 83, 9];
  return [4, 120, 87];
}

function scopeLabel(scope: StudyGuideOptions['priorityScope']): string {
  if (scope === 'high_only') return 'High Priority Only';
  if (scope === 'high_medium') return 'High & Medium Priorities';
  return 'All Priorities (High, Medium & Low)';
}

export function exportCompleteStudyGuidePdf(
  report: AnalysisReport,
  options: StudyGuideOptions,
  includeAnswers?: Record<string, string>
): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const topMargin = 21;
  const bottomMargin = 19;

  const scopedQuestions = filterQuestionsForStudyGuide(report.questions, options.priorityScope);
  const stats = computeStudyGuideStats(scopedQuestions);
  const unitGroups = groupQuestionsByUnit(report, scopedQuestions);
  const generatedDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  let hasStarted = false;
  const startNewPage = (): number => {
    if (hasStarted) {
      doc.addPage();
    }
    hasStarted = true;
    return topMargin;
  };

  const ensureSpace = (currentY: number, needed: number): number => {
    if (currentY + needed > pageHeight - bottomMargin) {
      doc.addPage();
      return topMargin;
    }
    return currentY;
  };

  // 1. Cover Page
  if (options.includeCover) {
    hasStarted = true;

    // Navy Header Band
    doc.setFillColor(15, 41, 66);
    doc.rect(0, 0, pageWidth, 62, 'F');
    doc.setFillColor(37, 99, 235);
    doc.rect(0, 62, pageWidth, 2.5, 'F');

    doc.setTextColor(191, 219, 254);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('STUDYMATE AI  ·  PRINTABLE EXAM STUDY GUIDE', margin, 20);

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(21);
    const titleText = sanitizePdfText(
      report.subjectCode && report.subjectName
        ? `${report.subjectCode} - ${report.subjectName}`
        : report.title
    );
    const titleLines = doc.splitTextToSize(titleText, contentWidth) as string[];
    let titleY = 32;
    for (const line of titleLines.slice(0, 2)) {
      doc.text(line, margin, titleY);
      titleY += 8.5;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(226, 232, 240);
    doc.text(
      sanitizePdfText(
        [report.examType, report.totalMarks ? `${report.totalMarks} Total Marks` : '', scopeLabel(options.priorityScope)]
          .filter(Boolean)
          .join('  ·  ')
      ),
      margin,
      53
    );

    let y = 76;

    // Academic Details Grid
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, 42, 2, 2, 'FD');

    const details: Array<[string, string]> = [
      ['College', report.collegeName || 'Not specified'],
      ['University', report.universityName || 'Not specified'],
      ['Department', report.department || 'Not specified'],
      ['Semester', report.semester || 'Not specified'],
      ['Exam Type', report.examType || 'Not specified'],
      ['Generated On', generatedDate],
      ['Report Type', report.sourceType === 'sample_demo' ? 'Sample Demonstration' : 'Evidence-Based AI Analysis'],
      ['Question Scope', scopeLabel(options.priorityScope)],
    ];

    const colWidth = contentWidth / 2;
    details.forEach(([label, value], idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cellX = margin + 5 + col * colWidth;
      const cellY = y + 8 + row * 9.5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(label.toUpperCase(), cellX, cellY);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      const trimmed = doc.splitTextToSize(sanitizePdfText(value), colWidth - 10) as string[];
      doc.text(trimmed[0] || '-', cellX, cellY + 4);
    });

    y += 50;

    // Stats Strip
    const statItems = [
      { label: 'Questions Included', value: String(stats.total), color: [15, 23, 42] as [number, number, number] },
      { label: 'High Priority', value: String(stats.highCount), color: [185, 28, 28] as [number, number, number] },
      { label: 'Repeated PYQ', value: String(stats.repeatedCount), color: [29, 78, 216] as [number, number, number] },
      { label: 'Syllabus Units', value: String(stats.unitCount), color: [15, 23, 42] as [number, number, number] },
    ];
    const boxW = (contentWidth - 9) / 4;
    statItems.forEach((item, idx) => {
      const bx = margin + idx * (boxW + 3);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(bx, y, boxW, 20, 2, 2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(item.color[0], item.color[1], item.color[2]);
      doc.text(item.value, bx + boxW / 2, y + 9.5, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(100, 116, 139);
      doc.text(item.label, bx + boxW / 2, y + 15.5, { align: 'center' });
    });

    y += 28;

    // Confidence & Evidence Box
    const confLines = doc.splitTextToSize(
      sanitizePdfText(report.confidenceReason || 'Based on the uploaded documents provided for this subject.'),
      contentWidth - 10
    ) as string[];
    const confHeight = Math.max(20, 12 + confLines.length * 4.2);
    doc.setFillColor(239, 246, 255);
    doc.setDrawColor(191, 219, 254);
    doc.roundedRect(margin, y, contentWidth, confHeight, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 64, 175);
    doc.text(
      `Evidence Confidence: ${report.confidenceLevel} (${report.paperCount} question paper(s) referenced)`,
      margin + 5,
      y + 7
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    let cy = y + 12.2;
    for (const line of confLines) {
      doc.text(line, margin + 5, cy);
      cy += 4.2;
    }

    y += confHeight + 8;

    // Pattern Summary
    if (report.patternSummary) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text('Exam Pattern Overview', margin, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(71, 85, 105);
      const patternLines = doc.splitTextToSize(sanitizePdfText(report.patternSummary), contentWidth) as string[];
      for (const line of patternLines.slice(0, 6)) {
        doc.text(line, margin, y);
        y += 4.3;
      }
      y += 5;
    }

    // Source Materials List
    if (report.materialNames && report.materialNames.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text('Referenced Study Materials', margin, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.3);
      doc.setTextColor(71, 85, 105);
      const maxMaterials = Math.min(report.materialNames.length, 8);
      for (let i = 0; i < maxMaterials && y < pageHeight - 40; i++) {
        doc.text(sanitizePdfText(`- ${report.materialNames[i]}`), margin + 2, y);
        y += 4.1;
      }
      if (report.materialNames.length > maxMaterials && y < pageHeight - 40) {
        doc.text(`- ...and ${report.materialNames.length - maxMaterials} additional document(s)`, margin + 2, y);
      }
    }

    // Cover Disclaimer at bottom
    const disclaimerText = sanitizePdfText(
      report.disclaimer ||
        'Important Notice: Priority rankings and predictions are evidence-based estimates derived from the uploaded documents. They are not guaranteed exam questions. Always review your complete official syllabus.'
    );
    const discLines = doc.splitTextToSize(disclaimerText, contentWidth - 10) as string[];
    const discH = Math.max(15, 8 + discLines.length * 3.8);
    const discY = pageHeight - 16 - discH;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, discY, contentWidth, discH, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    let dy = discY + 6;
    for (const line of discLines) {
      doc.text(line, margin + 5, dy);
      dy += 3.8;
    }
  }

  // 2. Executive Summary & Unit Weightage Table
  if (options.includeExecutiveSummary) {
    let y = startNewPage();

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 41, 66);
    doc.text('Executive Summary & Unit Weightage', margin, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Scope: ${scopeLabel(options.priorityScope)}  ·  ${stats.total} question(s)  ·  ${stats.verifiedCount} verified paper pattern(s)  ·  ${stats.repeatedCount} repeated question(s)`,
      margin,
      y
    );
    y += 7;

    if (report.patternSummary) {
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      const pLines = doc.splitTextToSize(sanitizePdfText(report.patternSummary), contentWidth - 8) as string[];
      const boxH = 11 + pLines.length * 4.2;
      doc.roundedRect(margin, y, contentWidth, boxH, 1.5, 1.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59);
      doc.text('Pattern & Syllabus Coverage Note', margin + 4, y + 5.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      doc.setTextColor(71, 85, 105);
      let py = y + 10;
      for (const line of pLines) {
        doc.text(line, margin + 4, py);
        py += 4.2;
      }
      y += boxH + 8;
    }

    // Unit Weightage Table
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Unit-Wise Priority Breakdown', margin, y);
    y += 5;

    const colUnit = 16;
    const colTitle = 58;
    const colTotal = 21;
    const colHigh = 21;
    const colNote = contentWidth - colUnit - colTitle - colTotal - colHigh;

    const drawTableHeader = (ty: number): number => {
      doc.setFillColor(15, 41, 66);
      doc.rect(margin, ty, contentWidth, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('Unit', margin + 3, ty + 5.3);
      doc.text('Unit Title', margin + colUnit + 2, ty + 5.3);
      doc.text('Questions', margin + colUnit + colTitle + colTotal / 2, ty + 5.3, { align: 'center' });
      doc.text('High Prio.', margin + colUnit + colTitle + colTotal + colHigh / 2, ty + 5.3, { align: 'center' });
      doc.text('Weightage / Trend Note', margin + colUnit + colTitle + colTotal + colHigh + 2, ty + 5.3);
      return ty + 8;
    };

    y = drawTableHeader(y);

    const rows =
      unitGroups.length > 0
        ? unitGroups.map((g) => ({
            unitNumber: g.unitNumber,
            unitTitle: g.unitTitle,
            total: g.questions.length,
            high: g.questions.filter((q) => q.priority === 'High').length,
            weightageNote: g.weightageNote || 'Based on uploaded materials',
          }))
        : (report.unitSummaries || []).map((u) => ({
            unitNumber: u.unitNumber,
            unitTitle: u.unitTitle,
            total: u.questionCount,
            high: u.highPriorityCount,
            weightageNote: u.weightageNote || 'Based on uploaded materials',
          }));

    rows.forEach((row, idx) => {
      const titleLines = doc.splitTextToSize(sanitizePdfText(row.unitTitle), colTitle - 4) as string[];
      const noteLines = doc.splitTextToSize(sanitizePdfText(row.weightageNote), colNote - 4) as string[];
      const rowHeight = Math.max(9, Math.max(titleLines.length, noteLines.length) * 3.9 + 4);

      if (y + rowHeight > pageHeight - bottomMargin) {
        doc.addPage();
        y = drawTableHeader(topMargin);
      }

      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, rowHeight, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + rowHeight, margin + contentWidth, y + rowHeight);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(30, 64, 175);
      doc.text(`Unit ${row.unitNumber}`, margin + 3, y + 5.2);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      let ty = y + 5;
      for (const l of titleLines) {
        doc.text(l, margin + colUnit + 2, ty);
        ty += 3.9;
      }

      doc.setFont('helvetica', 'bold');
      doc.text(String(row.total), margin + colUnit + colTitle + colTotal / 2, y + 5.2, { align: 'center' });
      doc.setTextColor(185, 28, 28);
      doc.text(String(row.high), margin + colUnit + colTitle + colTotal + colHigh / 2, y + 5.2, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.9);
      doc.setTextColor(71, 85, 105);
      let ny = y + 5;
      for (const l of noteLines) {
        doc.text(l, margin + colUnit + colTitle + colTotal + colHigh + 2, ny);
        ny += 3.9;
      }

      y += rowHeight;
    });

    y += 8;
    y = ensureSpace(y, 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Priority Legend', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(185, 28, 28);
    doc.text('High Priority', margin, y);
    doc.setTextColor(71, 85, 105);
    doc.text(' - Frequently repeated or heavily emphasized in syllabus/lecturer notes.', margin + 21, y);
    y += 4.5;
    doc.setTextColor(180, 83, 9);
    doc.text('Medium Priority', margin, y);
    doc.setTextColor(71, 85, 105);
    doc.text(' - Core concept likely to appear as part of unit coverage or choice pairs.', margin + 25, y);
    y += 4.5;
    doc.setTextColor(4, 120, 87);
    doc.text('Low Priority', margin, y);
    doc.setTextColor(71, 85, 105);
    doc.text(' - Supporting topic useful for short answers or full exam preparation.', margin + 20, y);
  }

  // 3. Printable Priority Revision Checklist
  if (options.includeChecklist) {
    let y = startNewPage();

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 41, 66);
    doc.text('Printable Priority Revision Checklist', margin, y);
    y += 5.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(100, 116, 139);
    doc.text('Print this page and tick off each key question as you revise it before the exam.', margin, y);
    y += 8;

    const priorityItems = scopedQuestions.filter(
      (q) => q.priority === 'High' || q.isRepeated || (q.appearancesVerified && q.appearances >= 2)
    );
    const checklistItems = (priorityItems.length > 0 ? priorityItems : scopedQuestions)
      .slice()
      .sort((a, b) => a.unitNumber - b.unitNumber || b.priorityScore - a.priorityScore);

    if (checklistItems.length === 0) {
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      doc.text('No questions match the selected priority scope.', margin, y);
    } else {
      checklistItems.forEach((q) => {
        const qLines = doc.splitTextToSize(sanitizePdfText(q.questionText), contentWidth - 11) as string[];
        const itemH = 6 + qLines.length * 4.1 + 4;
        y = ensureSpace(y, itemH);

        // Drawn printable checkbox square
        doc.setDrawColor(100, 116, 139);
        doc.setLineWidth(0.35);
        doc.rect(margin, y + 0.5, 4, 4);

        const [pr, pg, pb] = priorityRgb(q.priority);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        const prefix = `Q${q.questionNumber}  ·  Unit ${q.unitNumber}`;
        doc.text(prefix, margin + 7, y + 3.2);
        const prefixW = doc.getTextWidth(prefix);

        doc.setTextColor(pr, pg, pb);
        const prioTag = `  ·  ${q.priority} Priority`;
        doc.text(prioTag, margin + 7 + prefixW, y + 3.2);
        const prioW = doc.getTextWidth(prioTag);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100, 116, 139);
        const extra = [
          q.marksSupported && q.expectedMarks > 0 ? `${q.expectedMarks} Marks` : '',
          q.questionType,
          q.appearancesVerified && q.appearances > 0 ? `Appeared ${q.appearances}x` : '',
        ]
          .filter(Boolean)
          .join('  ·  ');
        if (extra) {
          doc.text(`  ·  ${extra}`, margin + 7 + prefixW + prioW, y + 3.2);
        }

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(30, 41, 59);
        let qy = y + 7.5;
        for (const line of qLines) {
          doc.text(line, margin + 7, qy);
          qy += 4.1;
        }

        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.2);
        doc.line(margin, qy + 1, pageWidth - margin, qy + 1);
        y = qy + 4.8;
      });
    }
  }

  // 4. Complete Unit-Wise Important Questions & Citations
  if (options.includeQuestions) {
    let y = startNewPage();

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 41, 66);
    doc.text('Complete Unit-Wise Important Questions', margin, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.6);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Showing ${stats.total} ranked question(s) across ${stats.unitCount} unit(s) with source citations and reasoning.`,
      margin,
      y
    );
    y += 8;

    unitGroups.forEach((group, groupIdx) => {
      if (groupIdx > 0) {
        y = ensureSpace(y, 34);
      }

      // Unit Band Header
      doc.setFillColor(239, 246, 255);
      doc.setDrawColor(191, 219, 254);
      doc.roundedRect(margin, y, contentWidth, 10, 1.5, 1.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(30, 64, 175);
      doc.text(
        sanitizePdfText(`Unit ${group.unitNumber}: ${group.unitTitle}`),
        margin + 4,
        y + 6.5
      );
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(`${group.questions.length} question(s)`, pageWidth - margin - 4, y + 6.5, {
        align: 'right',
      });
      y += 14;

      group.questions.forEach((q) => {
        y = ensureSpace(y, 26);

        // Meta line with color + text priority label
        const [pr, pg, pb] = priorityRgb(q.priority);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.4);
        doc.setTextColor(15, 23, 42);
        const qNumLabel = `Q${q.questionNumber}`;
        doc.text(qNumLabel, margin, y);
        let cursorX = margin + doc.getTextWidth(qNumLabel);

        doc.setTextColor(pr, pg, pb);
        const prioText = `  ·  ${q.priority} Priority`;
        doc.text(prioText, cursorX, y);
        cursorX += doc.getTextWidth(prioText);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100, 116, 139);
        const restMeta = [
          q.marksSupported && q.expectedMarks > 0 ? `${q.expectedMarks} Marks` : '',
          q.questionType,
          q.evidenceKind,
          q.appearancesVerified && q.appearances > 0 ? `Appeared ${q.appearances}x` : '',
        ]
          .filter(Boolean)
          .join('  ·  ');
        if (restMeta) {
          doc.text(sanitizePdfText(`  ·  ${restMeta}`), cursorX, y);
        }
        y += 4.8;

        // Question text
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        y = addStudyGuideWrappedText(
          doc,
          q.questionText,
          margin,
          y,
          contentWidth,
          4.4,
          pageHeight,
          topMargin,
          bottomMargin
        );

        // Reason
        if (q.reason) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.4);
          doc.setTextColor(51, 65, 85);
          y = addStudyGuideWrappedText(
            doc,
            `Why selected: ${q.reason}`,
            margin,
            y + 0.6,
            contentWidth,
            3.9,
            pageHeight,
            topMargin,
            bottomMargin
          );
        }

        // Source citation
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        const sourceBits = [
          `Source: ${q.sourceDocument || 'Not verified'}${
            q.sourcePage && q.sourcePage !== 'Not verified' ? ` (${q.sourcePage})` : ''
          }`,
          q.relevantNotes ? `Notes: ${q.relevantNotes}` : '',
        ].filter(Boolean);
        y = addStudyGuideWrappedText(
          doc,
          sourceBits.join('  |  '),
          margin,
          y + 0.4,
          contentWidth,
          3.7,
          pageHeight,
          topMargin,
          bottomMargin
        );

        // Optional AI-generated answer (clearly labeled)
        const answerText = options.includeAnswers ? includeAnswers?.[q.id]?.trim() : '';
        if (answerText) {
          y = ensureSpace(y + 1.5, 16);
          doc.setFillColor(248, 250, 252);
          doc.setDrawColor(203, 213, 225);
          doc.roundedRect(margin, y, contentWidth, 6.2, 1, 1, 'FD');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.8);
          doc.setTextColor(30, 64, 175);
          doc.text('AI-Generated Explanation (verify against uploaded textbook/notes)', margin + 3, y + 4.2);
          y += 9;

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.3);
          doc.setTextColor(30, 41, 59);
          y = addStudyGuideWrappedText(
            doc,
            answerText,
            margin + 2,
            y,
            contentWidth - 4,
            3.9,
            pageHeight,
            topMargin,
            bottomMargin
          );
        }

        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.2);
        doc.line(margin, y + 2, pageWidth - margin, y + 2);
        y += 6.5;
      });

      y += 2;
    });
  }

  // 5. Blank Printable Revision Notes Page
  if (options.includeNotesPage) {
    let y = startNewPage();

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 41, 66);
    doc.text('Revision Notes & Key Formulas', margin, y);
    y += 5.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      sanitizePdfText(
        `${report.subjectCode || 'Exam'} · Use this ruled sheet for handwritten derivations, diagrams, and last-minute reminders.`
      ),
      margin,
      y
    );
    y += 10;

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.22);
    while (y < pageHeight - bottomMargin - 2) {
      doc.line(margin, y, pageWidth - margin, y);
      y += 8.5;
    }
  }

  // Stamp running header & footer on all non-cover pages
  const totalPages = doc.getNumberOfPages();
  const hasCover = options.includeCover;
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 && hasCover) continue;
    doc.setPage(i);

    // Running Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(71, 85, 105);
    doc.text(
      sanitizePdfText(`StudyMate AI  ·  ${report.subjectCode || report.subjectName}`),
      margin,
      10.5
    );
    doc.setFont('helvetica', 'normal');
    doc.text(sanitizePdfText(report.examType || 'Printable Study Guide'), pageWidth - margin, 10.5, {
      align: 'right',
    });
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(margin, 13, pageWidth - margin, 13);

    // Running Footer
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.4);
    doc.setTextColor(100, 116, 139);
    doc.text('Evidence-based estimate - verify against your official syllabus', margin, pageHeight - 8.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 8.5, {
      align: 'right',
    });
  }

  const filename = buildStudyGuideFilename(report.subjectCode, options.priorityScope);
  doc.save(filename);
  return filename;
}
