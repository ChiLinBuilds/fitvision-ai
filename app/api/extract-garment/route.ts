import { NextResponse } from 'next/server';
import { runRembg } from '@/lib/replicate';
import type { ExtractGarmentRequest, ExtractGarmentResponse } from '@/types/try-on';

export const runtime = 'nodejs';
export const maxDuration = 60;

function isValidImageInput(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0) return false;
  return (
    value.startsWith('data:image/') ||
    value.startsWith('http://') ||
    value.startsWith('https://')
  );
}

export async function POST(
  request: Request,
): Promise<NextResponse<ExtractGarmentResponse>> {
  let body: Partial<ExtractGarmentRequest>;
  try {
    body = (await request.json()) as Partial<ExtractGarmentRequest>;
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid JSON body' },
      { status: 400 },
    );
  }

  const { garmentUrl } = body;
  if (!isValidImageInput(garmentUrl)) {
    return NextResponse.json(
      { success: false, error: 'garmentUrl must be a data URI or http(s) URL' },
      { status: 400 },
    );
  }

  try {
    const { transparentGarmentUrl, mocked } = await runRembg({ garmentUrl });
    return NextResponse.json({
      success: true,
      transparentGarmentUrl,
      mocked,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[extract-garment] failed:', err);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
