function resolveCurrency(currency?: string): string {
  return currency || runtimeCurrency() || 'USD';
}

let currentCurrency = (import.meta.env.VITE_CURRENCY || 'USD').trim() || 'USD';

export function setDisplayCurrency(currency: string) {
  currentCurrency = currency || 'USD';
}

function runtimeCurrency(): string {
  return currentCurrency;
}

export function formatCurrency(value: number | null | undefined, options?: { currency?: string; compact?: boolean; decimals?: number }): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const currency = resolveCurrency(options?.currency);
  const decimals = options?.decimals ?? 2;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: options?.compact ? 'compact' : 'standard',
    minimumFractionDigits: options?.compact ? 0 : decimals,
    maximumFractionDigits: options?.compact ? 1 : decimals,
  }).format(value);
}

export function formatSignedCurrency(value: number | null | undefined, options?: { currency?: string; compact?: boolean }): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const formatted = formatCurrency(Math.abs(value), options);
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatted}`;
}

export function formatNumber(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCompactNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function formatPct(value: number | null | undefined, decimals = 2, signed = true): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = signed && value > 0 ? '+' : '';
  const displayed = value < 0 && signed ? `−${Math.abs(value).toFixed(decimals)}` : `${value.toFixed(decimals)}`;
  return `${sign}${displayed}%`;
}

function parseDate(value: string | number): Date {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00`);
  }
  return new Date(value);
}

export function formatDateTime(value: string | number | null | undefined): string {
  if (!value) return '—';
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatShortDateTime(value: string | number | null | undefined): string {
  if (!value) return '—';
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatTime(value: string | number | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatDate(value: string | number | null | undefined): string {
  if (!value) return '—';
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).format(date);
}

export function formatRelativeTime(value: string | number | null | undefined): string {
  if (!value) return '—';
  const timestamp = typeof value === 'number' ? value : Date.parse(value);
  if (Number.isNaN(timestamp)) return '—';
  const diffSeconds = Math.round((timestamp - Date.now()) / 1000);
  const abs = Math.abs(diffSeconds);
  if (abs < 10) return 'just now';
  const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (abs < 60) return formatter.format(diffSeconds, 'second');
  if (abs < 3600) return formatter.format(Math.round(diffSeconds / 60), 'minute');
  if (abs < 86_400) return formatter.format(Math.round(diffSeconds / 3600), 'hour');
  return formatter.format(Math.round(diffSeconds / 86_400), 'day');
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.round(seconds % 60);
  return `${minutes}m ${remaining}s`;
}

export function pnlTone(value: number | null | undefined): 'up' | 'down' | 'flat' {
  if (value === null || value === undefined || Number.isNaN(value) || value === 0) return 'flat';
  return value > 0 ? 'up' : 'down';
}

export function pnlClass(value: number | null | undefined): string {
  const tone = pnlTone(value);
  if (tone === 'up') return 'text-up';
  if (tone === 'down') return 'text-down';
  return 'text-slate-300';
}
