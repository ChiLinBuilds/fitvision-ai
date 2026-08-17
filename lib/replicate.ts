import Replicate from 'replicate';
import type { GarmentCategory } from '@/types/try-on';
import { sleep } from '@/lib/utils';

const IDM_VTON_VERSION =
  'yisol/idm-vton:c871d0b0b87d7e7352fc7da15383f8cb371bda043dd9810167c7e937d57ff987';

// Latest publicly-pinned rembg version at time of writing. Users can override
// via REPLICATE_REMBG_VERSION if they want a specific rev.
const REMBG_VERSION =
  process.env.REPLICATE_REMBG_VERSION ||
  'cjwbw/rembg:fb8af171cfa1616ddcf1242c093f9c46bcada5ad4cf6f2fbe8b81b330ec5c003';

/** Returns a shared Replicate client, or null when the token is missing. */
export function getReplicateClient(): Replicate | null {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) return null;
  return new Replicate({ auth: token });
}

/** Normalize any Replicate output into a single URL string. */
async function normalizeToUrl(output: unknown): Promise<string | null> {
  if (!output) return null;
  if (typeof output === 'string') return output;
  if (Array.isArray(output)) {
    const first = output[0];
    return typeof first === 'string' ? first : null;
  }
  // Newer Replicate SDKs may return a ReadableStream / FileOutput with .url()
  if (typeof output === 'object' && output !== null) {
    const anyOut = output as { url?: () => URL | string };
    if (typeof anyOut.url === 'function') {
      const u = anyOut.url();
      return typeof u === 'string' ? u : u.toString();
    }
  }
  return null;
}

export interface RunIdmVtonArgs {
  humanImageUrl: string;
  garmentImageUrl: string;
  garmentCategory: GarmentCategory;
}

export interface RunIdmVtonResult {
  outputImageUrl: string;
  mocked: boolean;
}

/**
 * Runs the yisol/idm-vton virtual try-on model on Replicate. Falls back to a
 * mock (echoes the human photo) when REPLICATE_API_TOKEN is unset so the app
 * remains demoable without a paid account.
 */
export async function runIdmVton(args: RunIdmVtonArgs): Promise<RunIdmVtonResult> {
  const client = getReplicateClient();

  if (!client) {
    await sleep(1800);
    return { outputImageUrl: args.humanImageUrl, mocked: true };
  }

  const output = await client.run(IDM_VTON_VERSION, {
    input: {
      human_img: args.humanImageUrl,
      garm_img: args.garmentImageUrl,
      category: args.garmentCategory,
      crop: true,
      steps: 30,
    },
  });

  const url = await normalizeToUrl(output);
  if (!url) {
    throw new Error('Replicate returned no output URL for idm-vton');
  }
  return { outputImageUrl: url, mocked: false };
}

export interface RunRembgArgs {
  garmentUrl: string;
}

export interface RunRembgResult {
  transparentGarmentUrl: string;
  mocked: boolean;
}

/**
 * Runs cjwbw/rembg for background removal on the given garment image. Mocks by
 * echoing the URL back when the token is missing.
 */
export async function runRembg(args: RunRembgArgs): Promise<RunRembgResult> {
  const client = getReplicateClient();

  if (!client) {
    await sleep(900);
    return { transparentGarmentUrl: args.garmentUrl, mocked: true };
  }

  const output = await client.run(REMBG_VERSION as `${string}/${string}:${string}`, {
    input: { image: args.garmentUrl },
  });

  const url = await normalizeToUrl(output);
  if (!url) {
    throw new Error('Replicate returned no output URL for rembg');
  }
  return { transparentGarmentUrl: url, mocked: false };
}
