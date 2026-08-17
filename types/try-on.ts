export type GarmentCategory = 'upper_body' | 'lower_body' | 'dresses';

export interface UserPhoto {
  id: string;
  url: string;
}

export interface GarmentPosition {
  /** Horizontal position as a percentage (0–100) of the canvas width. */
  x: number;
  /** Vertical position as a percentage (0–100) of the canvas height. */
  y: number;
  /** Scale multiplier, 1 = 40% of canvas width baseline. */
  scale: number;
  /** Rotation in degrees. */
  rotation: number;
}

export interface Garment {
  id: string;
  name: string;
  category: GarmentCategory;
  /** Image URL currently shown on the canvas (may be background-removed). */
  url: string;
  /** Original image URL before any background removal, kept for undo. */
  rawUrl?: string;
  position: GarmentPosition;
}

export interface TryOnRequest {
  humanImageUrl: string;
  garmentImageUrl: string;
  garmentCategory: GarmentCategory;
}

export interface TryOnResponse {
  success: boolean;
  outputImageUrl?: string;
  error?: string;
  /** True when the response came from the mock fallback (no Replicate token). */
  mocked?: boolean;
}

export interface ExtractGarmentRequest {
  garmentUrl: string;
}

export interface ExtractGarmentResponse {
  success: boolean;
  transparentGarmentUrl?: string;
  error?: string;
  mocked?: boolean;
}
