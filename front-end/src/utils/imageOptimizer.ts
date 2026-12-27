/**
 * Image optimization utility for document photos and delivery slips.
 * Resizes oversized phone/camera photos down to a max dimension of 2400px
 * and compresses using high-quality JPEG (90%) to preserve crisp signatures,
 * fine print, and official stamps while drastically reducing storage/bandwidth.
 */

export interface OptimizationResult {
  file: File;
  originalSize: number;
  optimizedSize: number;
  didOptimize: boolean;
  reductionPercent: number;
  dimensions?: { width: number; height: number };
}

export async function optimizeDocumentImage(
  file: File,
  options: {
    maxDimension?: number;
    quality?: number;
  } = {}
): Promise<OptimizationResult> {
  const maxDim = options.maxDimension || 2400;
  const quality = options.quality !== undefined ? options.quality : 0.90;

  const originalSize = file.size;

  // If it's a PDF, leave it completely untouched
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    return {
      file,
      originalSize,
      optimizedSize: originalSize,
      didOptimize: false,
      reductionPercent: 0
    };
  }

  // If not an image, return original
  if (!file.type.startsWith('image/')) {
    return {
      file,
      originalSize,
      optimizedSize: originalSize,
      didOptimize: false,
      reductionPercent: 0
    };
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      let { width, height } = img;
      const needsDownscale = width > maxDim || height > maxDim;
      const isLargeFile = originalSize > 1.2 * 1024 * 1024; // > 1.2 MB

      // If dimensions are small and file size is already compact, keep original
      if (!needsDownscale && !isLargeFile) {
        resolve({
          file,
          originalSize,
          optimizedSize: originalSize,
          didOptimize: false,
          reductionPercent: 0,
          dimensions: { width, height }
        });
        return;
      }

      // Calculate proportional new dimensions
      if (needsDownscale) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      // Draw onto high-resolution canvas
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        resolve({
          file,
          originalSize,
          optimizedSize: originalSize,
          didOptimize: false,
          reductionPercent: 0
        });
        return;
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      // Convert to blob
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= originalSize) {
            // If optimization didn't reduce size (e.g. heavily compressed original), use original
            resolve({
              file,
              originalSize,
              optimizedSize: originalSize,
              didOptimize: false,
              reductionPercent: 0,
              dimensions: { width, height }
            });
            return;
          }

          const baseName = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
          const optimizedFileName = `${baseName}.jpg`;
          const optimizedFile = new File([blob], optimizedFileName, {
            type: 'image/jpeg',
            lastModified: Date.now()
          });

          const reductionPercent = Math.round(((originalSize - blob.size) / originalSize) * 100);

          resolve({
            file: optimizedFile,
            originalSize,
            optimizedSize: blob.size,
            didOptimize: true,
            reductionPercent,
            dimensions: { width, height }
          });
        },
        'image/jpeg',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({
        file,
        originalSize,
        optimizedSize: originalSize,
        didOptimize: false,
        reductionPercent: 0
      });
    };

    img.src = objectUrl;
  });
}
