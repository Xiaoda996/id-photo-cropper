import { removeBackground } from '@imgly/background-removal';

const createImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', reject);
    image.src = url;
  });

const canvasToDataUrl = (canvas: HTMLCanvasElement): string => canvas.toDataURL('image/png');

function cleanForegroundEdges(
  foregroundImage: HTMLImageElement,
  originalImage: HTMLImageElement,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const originalCanvas = document.createElement('canvas');
  const originalCtx = originalCanvas.getContext('2d', { willReadFrequently: true });

  if (!ctx || !originalCtx) {
    throw new Error('当前浏览器不支持 Canvas');
  }

  canvas.width = width;
  canvas.height = height;
  ctx.drawImage(foregroundImage, 0, 0, width, height);

  originalCanvas.width = width;
  originalCanvas.height = height;
  originalCtx.drawImage(originalImage, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  const originalImageData = originalCtx.getImageData(0, 0, width, height);
  const { data } = imageData;
  const original = new Uint8ClampedArray(data);
  const source = originalImageData.data;
  const alphaThreshold = 76;
  const solidAlpha = 226;
  const totalPixels = width * height;
  const background = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const getPixel = (x: number, y: number) => y * width + x;
  const getIndex = (x: number, y: number) => getPixel(x, y) * 4;

  const isLikelyBackground = (pixel: number) => original[pixel * 4 + 3] < alphaThreshold;

  const enqueueBackground = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;

    const pixel = getPixel(x, y);
    if (background[pixel] || !isLikelyBackground(pixel)) return;

    background[pixel] = 1;
    queue[tail] = pixel;
    tail += 1;
  };

  for (let x = 0; x < width; x += 1) {
    enqueueBackground(x, 0);
    enqueueBackground(x, height - 1);
  }

  for (let y = 0; y < height; y += 1) {
    enqueueBackground(0, y);
    enqueueBackground(width - 1, y);
  }

  while (head < tail) {
    const pixel = queue[head];
    head += 1;
    const x = pixel % width;
    const y = Math.floor(pixel / width);

    enqueueBackground(x + 1, y);
    enqueueBackground(x - 1, y);
    enqueueBackground(x, y + 1);
    enqueueBackground(x, y - 1);
  }

  const findSolidForegroundColor = (x: number, y: number) => {
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;

    for (let radius = 1; radius <= 5; radius += 1) {
      for (let yy = y - radius; yy <= y + radius; yy += 1) {
        for (let xx = x - radius; xx <= x + radius; xx += 1) {
          if (xx < 0 || xx >= width || yy < 0 || yy >= height) continue;

          const sampleIndex = getIndex(xx, yy);
          if (original[sampleIndex + 3] < solidAlpha) continue;

          r += original[sampleIndex];
          g += original[sampleIndex + 1];
          b += original[sampleIndex + 2];
          count += 1;
        }
      }

      if (count > 0) {
        return {
          r: Math.round(r / count),
          g: Math.round(g / count),
          b: Math.round(b / count),
        };
      }
    }

    return null;
  };

  for (let pixel = 0; pixel < totalPixels; pixel += 1) {
    const index = pixel * 4;

    if (background[pixel]) {
      data[index + 3] = 0;
      continue;
    }

    if (original[index + 3] < alphaThreshold) {
      data[index] = source[index];
      data[index + 1] = source[index + 1];
      data[index + 2] = source[index + 2];
      data[index + 3] = 255;
      continue;
    }

    if (original[index + 3] < solidAlpha) {
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      const solidColor = findSolidForegroundColor(x, y);

      if (solidColor) {
        data[index] = solidColor.r;
        data[index + 1] = solidColor.g;
        data[index + 2] = solidColor.b;
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return canvas;
}

export function canRunBackgroundRemoval(): boolean {
  return window.isSecureContext && window.crossOriginIsolated;
}

async function removeBackgroundWithTimeout(imageSrc: string, onProgress?: (message: string) => void) {
  if (!canRunBackgroundRemoval()) {
    throw new Error('当前页面缺少浏览器本地模型运行所需的隔离环境，请重启本地服务后再试。');
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 90_000);

  try {
    return await removeBackground(imageSrc, {
      device: 'cpu',
      model: 'isnet_fp16',
      fetchArgs: {
        signal: controller.signal,
      },
      progress: (key, current, total) => {
        if (!onProgress) return;

        if (key.startsWith('compute:')) {
          onProgress(`正在处理图片 ${Math.round((current / Math.max(total, 1)) * 100)}%`);
          return;
        }

        if (total > 0) {
          onProgress(`正在加载本地模型 ${Math.round((current / total) * 100)}%`);
          return;
        }

        onProgress(`正在加载本地模型：${key}`);
      },
      output: {
        format: 'image/png',
      },
    });
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function replaceImageBackground(
  imageSrc: string,
  backgroundColor: string,
  onProgress?: (message: string) => void,
): Promise<string> {
  const foregroundBlob = await removeBackgroundWithTimeout(imageSrc, onProgress);
  const foregroundUrl = URL.createObjectURL(foregroundBlob);

  try {
    onProgress?.('正在合成纯色背景');
    const [original, foreground] = await Promise.all([createImage(imageSrc), createImage(foregroundUrl)]);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('当前浏览器不支持 Canvas');
    }

    canvas.width = original.naturalWidth || original.width;
    canvas.height = original.naturalHeight || original.height;
    const cleanedForeground = cleanForegroundEdges(foreground, original, canvas.width, canvas.height);

    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(cleanedForeground, 0, 0, canvas.width, canvas.height);

    return canvasToDataUrl(canvas);
  } finally {
    URL.revokeObjectURL(foregroundUrl);
  }
}
