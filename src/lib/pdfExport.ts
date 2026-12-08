import { jsPDF } from 'jspdf';
import { SearchResult } from '../types/seatkhoj';

export function downloadSeatPlanPdf(result: SearchResult): void {
  if (!result.found) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Clean institutional navy header bar
  doc.setFillColor(11, 31, 58);
  doc.rect(0, 0, 210, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('SEATKHOJ BD', 16, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Verified Examination Seat Plan Slip', 16, 22);
  doc.text(`Generated: ${new Date().toLocaleDateString('en-GB')}`, 150, 22);

  let y = 44;
  doc.setTextColor(15, 23, 42);

  // Roll Number Highlight Box
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(16, y, 178, 22, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('CANDIDATE ROLL NUMBER', 22, y + 7);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(11, 31, 58);
  doc.text(String(result.rollNumber), 22, y + 16);

  if (result.rollStart && result.rollEnd) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('ASSIGNED ROLL RANGE', 120, y + 7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(13, 148, 136);
    doc.text(`${result.rollStart} - ${result.rollEnd}`, 120, y + 16);
  } else if (result.roomNumber) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('ROOM ASSIGNMENT', 120, y + 7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(13, 148, 136);
    doc.text(result.roomNumber, 120, y + 16);
  }

  y += 32;

  const rows: Array<[string, string]> = [
    ['Examination', result.examination.titleEn || result.examination.titleBn],
    ['Organization', result.examination.organizationEn || result.examination.organizationBn],
    ['Job ID / Circular', result.examination.jobId || 'N/A'],
    ['Exam Type', result.examination.examType || 'Standard'],
    ['Exam Date', result.examination.examDate || 'TBA'],
    ['Exam Time', result.examination.examTime || 'TBA'],
    ['Examination Center', result.centerName || ''],
    ['Complete Address', result.address || ''],
  ];

  rows.forEach(([label, value]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(label, 16, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    const wrapped = doc.splitTextToSize(value, 122);
    doc.text(wrapped, 68, y);

    const height = Math.max(wrapped.length * 5.2, 6);
    doc.setDrawColor(226, 232, 240);
    doc.line(16, y + height + 1.5, 194, y + height + 1.5);
    y += height + 5.5;
  });

  if (result.instructions || result.examination.instructionsEn) {
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(11, 31, 58);
    doc.text('Candidate Instructions:', 16, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const noteText = [result.instructions, result.examination.instructionsEn]
      .filter(Boolean)
      .join(' | ');
    const lines = doc.splitTextToSize(noteText, 178);
    doc.text(lines, 16, y);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'SEATKHOJ BD - Verified Examination Seat Plan Platform. Always bring your official Admit Card.',
    16,
    284
  );

  doc.save(`seatkhoj-${result.examination.slug}-${result.rollNumber}.pdf`);
}
