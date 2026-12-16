export const ACCEPTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
];

export interface ProcessedImage {
  id: string;
  base64: string;
  mimeType: string;
  dataUrl: string;
  thumbnailDataUrl: string;
  fileName: string;
  sizeBytes: number;
  label: string;
  rotationDegrees: number;
}

function estimateBase64Bytes(base64: string): number {
  return Math.max(1024, Math.round((base64.length * 3) / 4));
}

export function validateImageFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasValidExt =
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.webp');

  if (!ACCEPTED_IMAGE_TYPES.includes(file.type) && !hasValidExt) {
    return 'Unsupported file format. Please upload a JPG, JPEG, PNG, or WEBP image.';
  }

  if (file.size > 20 * 1024 * 1024) {
    return 'Image file is larger than 20 MB. Please choose a smaller photograph.';
  }

  return null;
}

export async function processImageFile(
  file: File,
  label = 'Product label angle'
): Promise<ProcessedImage> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read image file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read the selected image file.'));
    reader.readAsDataURL(file);
  });

  // Resize large camera photos locally (max 960px JPEG) for instant upload & fast AI processing
  const optimizedDataUrl = await resizeImageDataUrl(rawDataUrl, 960, 0.78);
  const mimeMatch = optimizedDataUrl.match(/^data:([^;]+);base64,(.+)$/);
  const mimeType = mimeMatch?.[1] || 'image/jpeg';
  const base64 = mimeMatch?.[2] || '';

  const thumbnailDataUrl = await resizeImageDataUrl(optimizedDataUrl, 480, 0.72);

  return {
    id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    base64,
    mimeType,
    dataUrl: optimizedDataUrl,
    thumbnailDataUrl,
    fileName: file.name,
    sizeBytes: estimateBase64Bytes(base64),
    label,
    rotationDegrees: 0,
  };
}

export async function rotateProcessedImage90(image: ProcessedImage): Promise<ProcessedImage> {
  const rotatedDataUrl = await new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.height;
        canvas.height = img.width;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(image.dataUrl);
          return;
        }
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      } catch {
        resolve(image.dataUrl);
      }
    };
    img.onerror = () => resolve(image.dataUrl);
    img.src = image.dataUrl;
  });

  const mimeMatch = rotatedDataUrl.match(/^data:([^;]+);base64,(.+)$/);
  const mimeType = mimeMatch?.[1] || 'image/jpeg';
  const base64 = mimeMatch?.[2] || '';
  const thumbnailDataUrl = await resizeImageDataUrl(rotatedDataUrl, 480, 0.72);

  return {
    ...image,
    base64,
    mimeType,
    dataUrl: rotatedDataUrl,
    thumbnailDataUrl,
    sizeBytes: estimateBase64Bytes(base64),
    rotationDegrees: (image.rotationDegrees + 90) % 360,
  };
}

async function resizeImageDataUrl(
  sourceUrl: string,
  maxDimension: number,
  quality: number
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(sourceUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(sourceUrl);
      }
    };
    img.onerror = () => resolve(sourceUrl);
    img.src = sourceUrl;
  });
}
