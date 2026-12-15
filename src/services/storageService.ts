import type { ProcessedImage } from '../utils/image';

export async function uploadLabelImages(
  _uid: string,
  images: ProcessedImage[]
): Promise<{ imageUrls: string[]; thumbnailUrl: string }> {
  return {
    imageUrls: [],
    thumbnailUrl: images[0]?.thumbnailDataUrl || '',
  };
}
