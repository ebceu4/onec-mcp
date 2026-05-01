export function sanitizeBaseUrl(value: string) {
  return value.replace(/\/+$/, "");
}

export function jsonText(value: unknown) {
  return JSON.stringify(value, null, 2);
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
