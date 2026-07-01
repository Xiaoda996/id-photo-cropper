import type { Area } from 'react-easy-crop';
import type { BackgroundColor, OutputFormat, PhotoSize } from '../types';

const backgroundMap: Record<BackgroundColor, string> = {
  white: '#ffffff',
  blue: '#438edb',
  red: '#d0021b',
};

const mimeMap: Record<OutputFormat, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
};

const createImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', reject);
    image.src = url;
  });

const toBlob = (canvas: HTMLCanvasElement, format: OutputFormat): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        reject(new Error('无法生成图片文件'));
      },
      mimeMap[format],
      format === 'jpg' ? 0.95 : undefined,
    );
  });

export const getBackgroundColor = (color: BackgroundColor) => backgroundMap[color];

export async function generateSinglePhoto(
  imageSrc: string,
  cropPixels: Area,
  size: PhotoSize,
  background: string,
  format: OutputFormat,
): Promise<Blob> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('当前浏览器不支持 Canvas');
  }

  canvas.width = size.pixelWidth;
  canvas.height = size.pixelHeight;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(
    image,
    cropPixels.x,
    cropPixels.y,
    cropPixels.width,
    cropPixels.height,
    0,
    0,
    size.pixelWidth,
    size.pixelHeight,
  );

  return toBlob(canvas, format);
}

export async function generateLayoutPhoto(
  singleBlob: Blob,
  size: PhotoSize,
  rows: number,
  cols: number,
  format: OutputFormat,
  gap = 10,
): Promise<Blob> {
  const singleUrl = URL.createObjectURL(singleBlob);

  try {
    const image = await createImage(singleUrl);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('当前浏览器不支持 Canvas');
    }

    canvas.width = cols * size.pixelWidth + (cols + 1) * gap;
    canvas.height = rows * size.pixelHeight + (rows + 1) * gap;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const x = gap + col * (size.pixelWidth + gap);
        const y = gap + row * (size.pixelHeight + gap);
        ctx.drawImage(image, x, y, size.pixelWidth, size.pixelHeight);
      }
    }

    return toBlob(canvas, format);
  } finally {
    URL.revokeObjectURL(singleUrl);
  }
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
