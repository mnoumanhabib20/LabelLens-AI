import { getDownloadURL, ref, uploadString } from 'firebase/storage';
import { isFirebaseConfigured, storage } from '../firebase';
import type { ProcessedImage } from '../utils/image';

export async function uploadLabelImages(
  uid: string,
  images: ProcessedImage[]
): Promise<{ imageUrls: string[]; thumbnailUrl: string }> {
  if (!isFirebaseConfigured || !storage || images.length === 0) {
    return {
      imageUrls: [],
      thumbnailUrl: images[0]?.thumbnailDataUrl || '',
    };
  }

  const batchId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const uploadedUrls: string[] = [];

  for (let idx = 0; idx < images.length; idx += 1) {
    const img = images[idx];
    const fileRef = ref(storage, `users/${uid}/labels/${batchId}_${idx}.jpg`);
    await uploadString(fileRef, img.dataUrl, 'data_url');
    const url = await getDownloadURL(fileRef);
    uploadedUrls.push(url);
  }

  let thumbnailUrl = uploadedUrls[0] || '';
  if (images[0]?.thumbnailDataUrl) {
    const thumbRef = ref(storage, `users/${uid}/labels/${batchId}_thumb.jpg`);
    await uploadString(thumbRef, images[0].thumbnailDataUrl, 'data_url');
    thumbnailUrl = await getDownloadURL(thumbRef);
  }

  return {
    imageUrls: uploadedUrls,
    thumbnailUrl,
  };
}
