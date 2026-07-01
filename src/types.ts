export type BackgroundColor = 'white' | 'blue' | 'red';

export type BackgroundChoice = BackgroundColor | 'custom';

export type OutputFormat = 'png' | 'jpg';

export type LayoutMode = 'single' | '2x2' | '3x3' | 'custom';

export interface PhotoSize {
  id: string;
  name: string;
  slug: string;
  physicalWidthMm: number;
  physicalHeightMm: number;
  pixelWidth: number;
  pixelHeight: number;
  backgrounds: BackgroundColor[];
  dpi?: number;
}

export interface GeneratedImages {
  singleUrl: string;
  layoutUrl: string;
  singleBlob: Blob;
  layoutBlob: Blob;
  layoutRows: number;
  layoutCols: number;
}
