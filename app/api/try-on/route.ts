import { NextResponse } from 'next/server';
import { runIdmVton } from '@/lib/replicate';
import type { GarmentCategory, TryOnRequest, TryOnResponse } from '@/types/try-on';

export const runtime = 'nodejs';
export const maxDuration = 60;

const ALLOWED_CATEGORIES: GarmentCategory[] = ['upper_body', 'lower_body', 'dresses'];

function isValidImageInput(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0) return false;
  return (
    value.startsWith('data:image/') ||
    value.startsWith('http://') ||
    value.startsWith('https://')
  );
}

export async function POST(request: Request): Promise<NextResponse<TryOnResponse>> {
  let body: Partial<TryOnRequest>;
  try {
    body = (await request.json()) as Partial<TryOnRequest>;
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid JSON body' },
      { status: 400 },
    );
  }

  const { humanImageUrl, garmentImageUrl, garmentCategory } = body;

  if (!isValidImageInput(humanImageUrl)) {
    return NextResponse.json(
      { success: false, error: 'humanImageUrl must be a data URI or http(s) URL' },
      { status: 400 },
    );
  }
  if (!isValidImageInput(garmentImageUrl)) {
    return NextResponse.json(
      { success: false, error: 'garmentImageUrl must be a data URI or http(s) URL' },
      { status: 400 },
    );
  }
  if (!garmentCategory || !ALLOWED_CATEGORIES.includes(garmentCategory)) {
    return NextResponse.json(
      {
        success: false,
        error: `garmentCategory must be one of ${ALLOWED_CATEGORIES.join(', ')}`,
      },
      { status: 400 },
    );
  }

  try {
    const { outputImageUrl, mocked } = await runIdmVton({
      humanImageUrl,
      garmentImageUrl,
      garmentCategory,
    });
    return NextResponse.json({ success: true, outputImageUrl, mocked });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[try-on] failed:', err);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
