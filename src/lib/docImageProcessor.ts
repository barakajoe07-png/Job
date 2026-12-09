export interface ProcessedDocImage {
  fileName: string;
  fileSizeLabel: string;
  dimensions: string;
  fingerprint: string;
  previewDataUrl: string;
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

function formatFileSize(bytes: number): string {
  const kb = Math.max(1, Math.round(bytes / 1024));
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
}

async function computeSha256Prefix(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hex = hashArray
      .slice(0, 12)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `SHA256:${hex}`;
  }
  return `SZ:${buffer.byteLength}`;
}

export async function processDocumentImage(
  file: File,
): Promise<ProcessedDocImage> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const validExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);

  if (!ALLOWED_MIME_TYPES.has(file.type) && !validExt) {
    throw new Error(
      'Please upload a clear photo image (JPG, PNG, or WEBP). Non-image or text files are blocked.',
    );
  }

  if (file.size < 4096) {
    throw new Error(
      'Image file is too small (under 4 KB). Upload a real, legible photo of your document.',
    );
  }

  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Image file exceeds 12 MB. Please choose a photo under 12 MB.');
  }

  const buffer = await file.arrayBuffer();
  const fingerprint = await computeSha256Prefix(buffer);

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(
          new Error(
            'Unable to read this file as a valid photograph. Please select an uncorrupted JPG or PNG photo.',
          ),
        );
      el.src = objectUrl;
    });

    if (img.naturalWidth < 200 || img.naturalHeight < 150) {
      throw new Error(
        `Photo resolution (${img.naturalWidth}×${img.naturalHeight}) is too low. Upload a clear photo at least 200×150 px.`,
      );
    }

    const maxWidth = 720;
    const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
    const targetW = Math.round(img.naturalWidth * scale);
    const targetH = Math.round(img.naturalHeight * scale);

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image preview canvas is unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);
    const previewDataUrl = canvas.toDataURL('image/jpeg', 0.78);

    return {
      fileName: file.name,
      fileSizeLabel: formatFileSize(file.size),
      dimensions: `${img.naturalWidth}×${img.naturalHeight} px`,
      fingerprint,
      previewDataUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function saveDocPreviewToLocal(
  uid: string,
  docId: string,
  side: 'front' | 'back',
  dataUrl: string,
): void {
  try {
    localStorage.setItem(`dp_doc_img_${uid}_${docId}_${side}`, dataUrl);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getDocPreviewFromLocal(
  uid: string,
  docId: string,
  side: 'front' | 'back' = 'front',
): string | null {
  try {
    return localStorage.getItem(`dp_doc_img_${uid}_${docId}_${side}`);
  } catch {
    return null;
  }
}
