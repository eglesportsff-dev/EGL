const MAX_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB safety limit
const TARGET_DATA_URL_CHARS = 520 * 1024; // ~390 KB binary image (well under backend/DB limits)

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err);
    };
    img.src = objectUrl;
  });
}

function readRawDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });
}

function encodeCanvas(img, maxSide, quality) {
  const srcWidth = img.naturalWidth || img.width || 1;
  const srcHeight = img.naturalHeight || img.height || 1;
  const scale = Math.min(1, maxSide / Math.max(srcWidth, srcHeight));
  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is not supported in this browser.');
  }

  // Fill white behind transparent PNG screenshots so text remains clear in JPEG
  ctx.fillStyle = '#0B0F1A';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Automatically resizes and compresses any uploaded image in the browser
 * so players can upload large phone screenshots without manual compression.
 */
export async function compressImageToDataUrl(file) {
  if (!file) {
    throw new Error('No image selected.');
  }
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or screenshot).');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Image is too large (above 25 MB). Please choose another screenshot.');
  }

  // Already very compact images can be used cleanly after a light pass or directly
  if (file.size <= 220 * 1024) {
    return readRawDataUrl(file);
  }

  try {
    const img = await loadImage(file);
    const passes = [
      { maxSide: 1280, quality: 0.82 },
      { maxSide: 1280, quality: 0.7 },
      { maxSide: 1024, quality: 0.65 },
      { maxSide: 900, quality: 0.55 },
      { maxSide: 720, quality: 0.48 },
    ];

    let result = '';
    for (const pass of passes) {
      result = encodeCanvas(img, pass.maxSide, pass.quality);
      if (result.length <= TARGET_DATA_URL_CHARS) {
        return result;
      }
    }
    return result;
  } catch (err) {
    // Graceful fallback if browser blocks canvas readback on an unusual image format
    if (file.size <= 3 * 1024 * 1024) {
      return readRawDataUrl(file);
    }
    throw new Error('Could not process this image format. Try picking a JPG or PNG screenshot.');
  }
}

export function estimateDataUrlSizeKb(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return 0;
  const commaIdx = dataUrl.indexOf(',');
  const base64Len = commaIdx >= 0 ? dataUrl.length - commaIdx - 1 : dataUrl.length;
  return Math.max(1, Math.round((base64Len * 3) / 4 / 1024));
}
