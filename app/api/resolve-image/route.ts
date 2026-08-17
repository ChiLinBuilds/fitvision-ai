import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 30;

export interface ResolveImageRequest {
  url: string;
}

export interface ResolveImageResponse {
  success: boolean;
  imageUrl?: string;
  error?: string;
  /** True if the input was already an image and we passed it through unchanged. */
  passthrough?: boolean;
}

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|avif|bmp)(\?|#|$)/i;

/** Extract candidate image URLs from HTML via og:image, twitter:image, or first sizable img. */
function extractImageFromHtml(html: string, baseUrl: string): string | null {
  const candidates: string[] = [];

  const metaRegex =
    /<meta\s+[^>]*?(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["'][^>]*?content=["']([^"']+)["'][^>]*>/gi;
  const metaRegexReverse =
    /<meta\s+[^>]*?content=["']([^"']+)["'][^>]*?(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["'][^>]*>/gi;
  for (const re of [metaRegex, metaRegexReverse]) {
    let match: RegExpExecArray | null;
    while ((match = re.exec(html)) !== null) {
      candidates.push(match[1]);
    }
  }

  const linkImageRegex =
    /<link\s+[^>]*?rel=["']image_src["'][^>]*?href=["']([^"']+)["'][^>]*>/gi;
  let linkMatch: RegExpExecArray | null;
  while ((linkMatch = linkImageRegex.exec(html)) !== null) {
    candidates.push(linkMatch[1]);
  }

  if (candidates.length === 0) {
    const imgRegex = /<img\b[^>]*?\bsrc=["']([^"']+)["'][^>]*>/gi;
    let imgMatch: RegExpExecArray | null;
    let count = 0;
    while ((imgMatch = imgRegex.exec(html)) !== null && count < 20) {
      candidates.push(imgMatch[1]);
      count++;
    }
  }

  for (const raw of candidates) {
    try {
      const absolute = new URL(raw, baseUrl).toString();
      if (
        IMAGE_EXT_RE.test(absolute) ||
        absolute.includes('/image') ||
        absolute.includes('product')
      ) {
        return absolute;
      }
    } catch {
      // ignore malformed URLs
    }
  }
  return candidates[0] ? new URL(candidates[0], baseUrl).toString() : null;
}

export async function POST(
  request: Request,
): Promise<NextResponse<ResolveImageResponse>> {
  let body: Partial<ResolveImageRequest>;
  try {
    body = (await request.json()) as Partial<ResolveImageRequest>;
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid JSON body' },
      { status: 400 },
    );
  }

  const url = body.url?.trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    return NextResponse.json(
      { success: false, error: 'url must be an http(s) URL' },
      { status: 400 },
    );
  }

  try {
    const headResponse = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        // Pretend to be a browser so product sites return real HTML.
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36',
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      },
    });
    if (!headResponse.ok) {
      return NextResponse.json(
        {
          success: false,
          error: `Failed to fetch URL: ${headResponse.status} ${headResponse.statusText}`,
        },
        { status: 400 },
      );
    }
    const contentType = headResponse.headers.get('content-type') || '';
    const finalUrl = headResponse.url || url;

    if (contentType.startsWith('image/')) {
      return NextResponse.json({
        success: true,
        imageUrl: finalUrl,
        passthrough: true,
      });
    }

    if (contentType.includes('text/html') || contentType.includes('xml')) {
      const html = await headResponse.text();
      const found = extractImageFromHtml(html, finalUrl);
      if (!found) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Couldn't find a product image on that page. Try right-clicking the image and copying the direct image URL.",
          },
          { status: 422 },
        );
      }
      return NextResponse.json({ success: true, imageUrl: found });
    }

    return NextResponse.json(
      {
        success: false,
        error: `Unsupported content-type: ${contentType || 'unknown'}`,
      },
      { status: 415 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[resolve-image] failed:', err);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
