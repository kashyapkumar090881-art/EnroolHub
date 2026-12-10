import type { DocumentType } from './types';

const maxFileSize = 10 * 1024 * 1024;
const minimumFileSize = 8 * 1024;

const documentKeywords: Partial<Record<DocumentType, string[]>> = {
  id_proof: [
    'identity',
    'identification',
    'aadhaar',
    'passport',
    'government',
    'date of birth',
    'driving licence',
    'driving license',
    'voter'
  ],
  grade_10_marksheet: [
    'class x',
    'grade 10',
    '10th',
    'secondary',
    'matriculation',
    'sslc',
    'marksheet',
    'mark sheet'
  ],
  grade_12_marksheet: [
    'class xii',
    'grade 12',
    '12th',
    'higher secondary',
    'senior secondary',
    'intermediate',
    'hsc',
    'marksheet',
    'mark sheet'
  ]
};

export interface DocumentPrecheckResult {
  status: 'passed' | 'warning';
  details: string[];
}

export type DocumentPrecheckState =
  | DocumentPrecheckResult
  | { status: 'checking'; details: [] };

export async function precheckDocument(
  file: File,
  documentType: DocumentType
): Promise<DocumentPrecheckResult> {
  const warnings: string[] = [];
  const details: string[] = [];
  let bytes: Uint8Array;

  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return {
      status: 'warning',
      details: ['The file could not be read. Choose it again or try a new scan.']
    };
  }

  if (!bytes.length) {
    return { status: 'warning', details: ['The file is empty and cannot be reviewed.'] };
  }
  details.push('File is readable.');

  if (file.size < minimumFileSize) {
    warnings.push('The file is unusually small; check that the full document is included.');
  } else {
    details.push('File size looks suitable.');
  }
  if (file.size > maxFileSize) {
    warnings.push('The file exceeds the 10 MB upload limit.');
  }

  const detectedType = detectFileType(bytes);
  if (!detectedType) {
    warnings.push('The file format could not be verified.');
  } else if (detectedType.mime !== file.type) {
    warnings.push('The file extension or format does not match its contents.');
  }

  if (detectedType?.kind === 'image') {
    try {
      const bitmap = await createImageBitmap(file);
      const minimumDimension = documentType === 'passport_photo' ? 300 : 600;
      if (bitmap.width < minimumDimension || bitmap.height < minimumDimension) {
        warnings.push(`Image resolution is low (${bitmap.width} × ${bitmap.height}px); use at least ${minimumDimension}px on both sides.`);
      } else {
        details.push(`Image resolution looks clear (${bitmap.width} × ${bitmap.height}px).`);
      }
      if (documentType === 'passport_photo') {
        const ratio = bitmap.width / bitmap.height;
        if (ratio < 0.5 || ratio > 2) {
          warnings.push('The photo proportions look unusual; check that it is a passport-style portrait.');
        }
      }
      bitmap.close();
    } catch {
      warnings.push('The image could not be decoded; try a clearer JPG or PNG.');
    }
  } else if (detectedType?.kind === 'pdf') {
    const pdfText = await extractPdfText(bytes);
    if (pdfText === null) {
      warnings.push('The PDF could not be opened; try exporting or scanning it again.');
    } else {
      details.push('PDF opens successfully.');
      const keywords = documentKeywords[documentType];
      if (!keywords) {
        details.push('Text keyword check is not applicable to a photo.');
      } else if (!pdfText.trim()) {
        details.push('No selectable text found; visual review is recommended for scanned PDFs.');
      } else if (keywords.some((keyword) => pdfText.includes(keyword))) {
        details.push('Expected document wording was found.');
      } else {
        warnings.push('Expected document wording was not found; check that this is the correct document type.');
      }
    }
  } else {
    warnings.push('The file does not appear to be a readable PDF, JPG or PNG.');
  }

  return {
    status: warnings.length ? 'warning' : 'passed',
    details: warnings.length ? warnings : details
  };
}

function detectFileType(bytes: Uint8Array): { kind: 'pdf' | 'image'; mime: string } | null {
  const signature = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 1024)));
  if (signature.includes('%PDF-')) return { kind: 'pdf', mime: 'application/pdf' };
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { kind: 'image', mime: 'image/png' };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { kind: 'image', mime: 'image/jpeg' };
  }
  return null;
}

async function extractPdfText(bytes: Uint8Array): Promise<string | null> {
  let destroyLoadingTask: (() => Promise<void>) | undefined;
  try {
    const [{ getDocument, GlobalWorkerOptions }, worker] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    ]);
    GlobalWorkerOptions.workerSrc = worker.default;
    const loadingTask = getDocument({ data: bytes });
    destroyLoadingTask = () => loadingTask.destroy();
    const document = await loadingTask.promise;
    if (document.numPages === 0) return null;
    const pageCount = Math.min(document.numPages, 3);
    const text = await Promise.all(
      Array.from({ length: pageCount }, async (_, index) => {
        const page = await document.getPage(index + 1);
        const content = await page.getTextContent();
        return content.items.map((item) => ('str' in item ? item.str : '')).join(' ');
      })
    );
    return text.join(' ').toLowerCase();
  } catch {
    return null;
  } finally {
    if (destroyLoadingTask) {
      try {
        await destroyLoadingTask();
      } catch {
        return null;
      }
    }
  }
}
