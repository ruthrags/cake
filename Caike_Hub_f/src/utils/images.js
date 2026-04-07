export const FALLBACK_CAKE_IMAGE =
  "https://images.unsplash.com/photo-1578985545062-69928b1d9587?q=80&w=600";

export const FALLBACK_CAKE_DETAIL_IMAGE =
  "https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?q=80&w=900";

export function normalizeImageUrl(value) {
  return String(value || "").trim();
}

export function resolveCakeImage(value, { detail = false } = {}) {
  const normalized = normalizeImageUrl(value);
  if (normalized) return normalized;
  return detail ? FALLBACK_CAKE_DETAIL_IMAGE : FALLBACK_CAKE_IMAGE;
}
