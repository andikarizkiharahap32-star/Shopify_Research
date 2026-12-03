/**
 * Verifies that a merchant-supplied Shopify CDN / Emisell / webpage endpoint
 * actually resolves to a real, non-corrupt image (`Content-Type: image/*`)
 * before persisting it into SQLite (`products.image_url`).
 */

export interface ResolvedImageResult {
  resolvedImageUrl: string;
  contentType: string;
  sourceType: 'direct_image' | 'json_endpoint' | 'html_og_image';
}

export class ImageValidationError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 422, code = 'INVALID_IMAGE_ENDPOINT') {
    super(message);
    this.name = 'ImageValidationError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^0\.0\.0\.0$/,
  /^\[?::1\]?$/,
];

function assertSafePublicUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new ImageValidationError('URL tidak valid. Pastikan diawali http:// atau https://.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ImageValidationError('Hanya URL http:// atau https:// yang diizinkan.');
  }

  if (PRIVATE_HOST_PATTERNS.some((re) => re.test(parsed.hostname))) {
    throw new ImageValidationError(
      'URL internal/localhost diblokir demi keamanan. Gunakan URL CDN Shopify atau endpoint publik.',
      400,
      'UNSAFE_IMAGE_HOST'
    );
  }

  return parsed;
}

export function extractImageUrlFromJsonPayload(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;

  const directKeys = ['imageUrl', 'image_url', 'src', 'url'];
  for (const k of directKeys) {
    if (typeof obj[k] === 'string' && /^https?:\/\//i.test(obj[k] as string)) {
      return obj[k] as string;
    }
  }

  if (obj.featuredImage && typeof obj.featuredImage === 'object') {
    const fi = obj.featuredImage as Record<string, unknown>;
    if (typeof fi.url === 'string') return fi.url;
    if (typeof fi.src === 'string') return fi.src;
  }

  if (obj.image && typeof obj.image === 'object') {
    const img = obj.image as Record<string, unknown>;
    if (typeof img.src === 'string') return img.src;
    if (typeof img.url === 'string') return img.url;
  }

  if (Array.isArray(obj.images) && obj.images.length > 0) {
    const first = obj.images[0];
    if (typeof first === 'string' && /^https?:\/\//i.test(first)) return first;
    if (first && typeof first === 'object') {
      const fObj = first as Record<string, unknown>;
      if (typeof fObj.src === 'string') return fObj.src;
      if (typeof fObj.url === 'string') return fObj.url;
    }
  }

  if (obj.product && typeof obj.product === 'object') {
    return extractImageUrlFromJsonPayload(obj.product);
  }
  if (obj.data && typeof obj.data === 'object') {
    return extractImageUrlFromJsonPayload(obj.data);
  }

  return null;
}

export function extractOgImageFromHtml(html: string, baseUrl: string): string | null {
  const patterns = [
    /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url)?["']/i,
    /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image(?::src)?["']/i,
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) {
      try {
        return new URL(match[1].trim(), baseUrl).toString();
      } catch {
        continue;
      }
    }
  }
  return null;
}

async function fetchWithTimeout(url: string, timeoutMs = 6000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        Accept: 'image/avif,image/webp,image/png,image/jpeg,application/json,text/html;q=0.9,*/*;q=0.8',
        'User-Agent': 'MeridianSearchDiscovery/1.0 (+ShopifyImageVerifier)',
      },
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    throw new ImageValidationError(
      isAbort
        ? 'Endpoint gambar timeout (>6 detik). Pastikan URL Shopify CDN / Emisell dapat diakses.'
        : `Gagal menghubungi endpoint gambar: ${err instanceof Error ? err.message : 'Network error'}`
    );
  } finally {
    clearTimeout(timer);
  }
}

async function readTextPrefix(res: Response, maxBytes = 131072): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

async function verifyDirectImage(url: string): Promise<{ finalUrl: string; contentType: string }> {
  const parsed = assertSafePublicUrl(url);
  const res = await fetchWithTimeout(parsed.toString());
  const contentType = (res.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();

  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    throw new ImageValidationError(
      `URL gambar mengembalikan HTTP ${res.status}. Pastikan gambar tersedia publik dan tidak kedaluwarsa.`
    );
  }

  await res.body?.cancel().catch(() => {});
  if (!contentType.startsWith('image/')) {
    throw new ImageValidationError(
      `URL tujuan mengembalikan "${contentType || 'unknown'}", bukan file gambar (image/*).`
    );
  }

  return { finalUrl: res.url || parsed.toString(), contentType };
}

export async function resolveAndVerifyImageEndpoint(rawUrl: string): Promise<ResolvedImageResult> {
  const parsed = assertSafePublicUrl(rawUrl);
  const res = await fetchWithTimeout(parsed.toString());
  const contentType = (res.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();

  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    throw new ImageValidationError(
      `Endpoint mengembalikan HTTP ${res.status}. Tidak disimpan agar gambar di database tidak rusak.`
    );
  }

  // Case 1: Direct Shopify CDN / Image URL
  if (contentType.startsWith('image/')) {
    await res.body?.cancel().catch(() => {});
    return {
      resolvedImageUrl: res.url || parsed.toString(),
      contentType,
      sourceType: 'direct_image',
    };
  }

  // Case 2: JSON Product Endpoint (e.g., Emisell /v1/products/:id or Shopify .json)
  if (contentType.includes('application/json') || contentType.includes('+json')) {
    const text = await readTextPrefix(res, 262144);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(text);
    } catch {
      throw new ImageValidationError('Endpoint JSON tidak valid dan tidak dapat dibaca.');
    }
    const extracted = extractImageUrlFromJsonPayload(parsedJson);
    if (!extracted) {
      throw new ImageValidationError(
        'Endpoint JSON tidak memiliki field gambar (imageUrl / featuredImage.url / images[0].src).'
      );
    }
    const verified = await verifyDirectImage(extracted);
    return {
      resolvedImageUrl: verified.finalUrl,
      contentType: verified.contentType,
      sourceType: 'json_endpoint',
    };
  }

  // Case 3: HTML Page URL (auto-resolve og:image / twitter:image if valid)
  if (contentType.includes('text/html')) {
    const html = await readTextPrefix(res, 131072);
    const ogImg = extractOgImageFromHtml(html, res.url || parsed.toString());
    if (!ogImg) {
      throw new ImageValidationError(
        'URL ini adalah halaman HTML (bukan gambar langsung) dan tidak memiliki og:image. Gunakan URL gambar CDN Shopify (contoh: https://cdn.shopify.com/s/files/...).'
      );
    }
    const verified = await verifyDirectImage(ogImg);
    return {
      resolvedImageUrl: verified.finalUrl,
      contentType: verified.contentType,
      sourceType: 'html_og_image',
    };
  }

  await res.body?.cancel().catch(() => {});
  throw new ImageValidationError(
    `Tipe konten "${contentType || 'unknown'}" bukan gambar. Gunakan URL gambar Shopify CDN (image/jpeg, image/png, image/webp).`
  );
}
