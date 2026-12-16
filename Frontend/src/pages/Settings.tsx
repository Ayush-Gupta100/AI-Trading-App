import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Loader2,
  RotateCcw,
  Save,
  Server,
  Settings2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ENDPOINTS } from '@/api/endpoints';
import { ENV_DEFAULTS, checkBackendHealth, setRuntimeBaseUrl } from '@/api/client';
import { systemService } from '@/api/services';
import { useApp } from '@/context/AppContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/utils/cn';
import { formatRelativeTime, formatTime } from '@/utils/format';
import type { AppSettings } from '@/types';

const CURRENCIES = [
  { value: 'USD', label: 'USD — US Dollar' },
  { value: 'INR', label: 'INR — Indian Rupee' },
  { value: 'EUR', label: 'EUR — Euro' },
  { value: 'GBP', label: 'GBP — British Pound' },
  { value: 'JPY', label: 'JPY — Japanese Yen' },
];

const ENDPOINT_DESCRIPTIONS: Record<string, string> = {
  [ENDPOINTS.health]: 'Backend health check',
  [ENDPOINTS.portfolio.summary]: 'Portfolio metrics and P&L summary',
  [ENDPOINTS.portfolio.holdings]: 'Open positions with valuation',
  [ENDPOINTS.portfolio.analytics]: 'History, allocation, performance, distribution',
  [ENDPOINTS.trades.list]: 'Signals and trades (filterable)',
  [ENDPOINTS.logs.list]: 'Latest backend logs (?limit=)',
  [ENDPOINTS.algorithm.status]: 'Scheduler and engine status',
  [ENDPOINTS.algorithm.executions]: 'Recent executions (?limit=)',
  [ENDPOINTS.ai.overview]: 'AI agents, analyses, evaluations, traces',
  [ENDPOINTS.watchlist.overview]: 'Stocks, ETFs, indices, custom baskets',
};

export function SettingsPage() {
  const { settings, updateSettings, resetSettings, connectivity, mockMode, triggerRefresh } = useApp();
  const [form, setForm] = useState<AppSettings>(settings);
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const dirty = useMemo(
    () =>
      form.apiBaseUrl !== settings.apiBaseUrl ||
      form.pollIntervalMs !== settings.pollIntervalMs ||
      form.currency !== settings.currency ||
      form.logAutoRefresh !== settings.logAutoRefresh ||
      form.compactTables !== settings.compactTables,
    [form, settings],
  );

  const patchForm = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSave = () => {
    const cleaned: AppSettings = {
      ...form,
      apiBaseUrl: form.apiBaseUrl.trim().replace(/\/+$/, ''),
      pollIntervalMs: Math.min(120000, Math.max(2000, Number(form.pollIntervalMs) || 10000)),
    };
    updateSettings(cleaned);
    setForm(cleaned);
    setSaved(true);
    triggerRefresh();
    window.setTimeout(() => setSaved(false), 2500);
  };

  const handleReset = () => {
    resetSettings();
    setForm({
      apiBaseUrl: ENV_DEFAULTS.baseUrl,
      pollIntervalMs: ENV_DEFAULTS.pollIntervalMs,
      currency: ENV_DEFAULTS.currency,
      logAutoRefresh: true,
      compactTables: false,
    });
    setTestResult(null);
    setSaved(false);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const testedUrl = form.apiBaseUrl.trim().replace(/\/+$/, '');
    setRuntimeBaseUrl(testedUrl);
    try {
      if (mockMode) {
        await checkBackendHealth();
        const health = await systemService.health();
        setTestResult({ ok: true, message: `Development mock adapter responded (status: ${health.status}).` });
      } else {
        const started = performance.now();
        const health = await systemService.health();
        const latency = Math.round(performance.now() - started);
        setTestResult({ ok: true, message: `Connected to ${testedUrl || 'backend'} (${latency}ms) — status: ${health.status}.` });
      }
    } catch (error) {
      setTestResult({ ok: false, message: error instanceof Error ? error.message : 'Connection test failed.' });
    } finally {
      setRuntimeBaseUrl(settings.apiBaseUrl);
      if (!mockMode) void checkBackendHealth();
      setTesting(false);
    }
  };

  const endpointRows = Object.entries(ENDPOINT_DESCRIPTIONS);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Configuration"
        title="Settings"
        description="Backend connection, polling behavior, display preferences, and API endpoint reference."
        actions={
          <button type="button" onClick={handleReset} className="btn-ghost">
            <RotateCcw size={13} /> Reset defaults
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card title="Backend Connection" subtitle="FastAPI service deployment" className="xl:col-span-2">
          <div className="space-y-4">
            <div>
              <label htmlFor="api-base-url" className="field-label">
                API Base URL
              </label>
              <input
                id="api-base-url"
                type="url"
                value={form.apiBaseUrl}
                onChange={(event) => patchForm('apiBaseUrl', event.target.value)}
                placeholder="https://your-fastapi-service.onrender.com"
                className="field-input mono"
                spellCheck={false}
              />
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                Read from <code className="text-slate-400">VITE_API_BASE_URL</code> at build time. An override saved here is
                stored in this browser only. Use the full HTTPS URL of the FastAPI service deployed on Render.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="poll-interval" className="field-label">
                  Polling interval (ms)
                </label>
                <input
                  id="poll-interval"
                  type="number"
                  min={2000}
                  max={120000}
                  step={1000}
                  value={form.pollIntervalMs}
                  onChange={(event) => patchForm('pollIntervalMs', Number(event.target.value))}
                  className="field-input mono"
                />
                <p className="mt-1.5 text-[11px] text-slate-500">Minimum 2,000ms · maximum 120,000ms</p>
              </div>
              <div>
                <label htmlFor="currency" className="field-label">
                  Display currency
                </label>
                <select
                  id="currency"
                  value={form.currency}
                  onChange={(event) => patchForm('currency', event.target.value)}
                  className="field-input"
                >
                  {CURRENCIES.map((currency) => (
                    <option key={currency.value} value={currency.value}>
                      {currency.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11px] text-slate-500">Formatting only — does not convert backend values</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-terminal-700/60 pt-4">
              <button type="button" onClick={handleSave} disabled={!dirty} className="btn-primary">
                <Save size={13} /> Save changes
              </button>
              <button type="button" onClick={handleTest} disabled={testing} className="btn-ghost">
                {testing ? <Loader2 size={13} className="animate-spin" /> : <Server size={13} />}
                Test connection
              </button>
              {saved && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-up">
                  <CheckCircle2 size={13} /> Settings saved
                </span>
              )}
              {dirty && !saved && <span className="text-[11px] text-warn">Unsaved changes</span>}
            </div>
            {testResult && (
              <div
                className={cn(
                  'flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs leading-relaxed',
                  testResult.ok ? 'border-up/25 bg-up/5 text-up' : 'border-down/25 bg-down/5 text-down',
                )}
              >
                {testResult.ok ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <WifiOff size={14} className="mt-0.5 shrink-0" />}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>
        </Card>

        <Card title="Live Status" subtitle="Current connectivity and runtime mode">
          <dl className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Connectivity</dt>
              <dd>
                <Badge
                  variant={connectivity.status === 'connected' ? 'up' : connectivity.status === 'checking' ? 'warn' : 'down'}
                  dot
                >
                  {connectivity.status}
                </Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Data source</dt>
              <dd>
                <Badge variant={mockMode ? 'warn' : 'accent'}>{mockMode ? 'Dev Mock Adapter' : 'Live FastAPI'}</Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Latency</dt>
              <dd className="mono text-slate-300">{connectivity.latencyMs !== null ? `${connectivity.latencyMs}ms` : '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Last checked</dt>
              <dd className="mono text-slate-300">{connectivity.lastCheckedAt ? formatTime(connectivity.lastCheckedAt) : '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Last success</dt>
              <dd className="mono text-slate-300">
                {connectivity.lastSuccessAt ? formatRelativeTime(connectivity.lastSuccessAt) : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Environment</dt>
              <dd className="mono text-slate-300">{import.meta.env.MODE}</dd>
            </div>
          </dl>
          {connectivity.lastError && (
            <p className="mt-3 break-words rounded-lg border border-down/20 bg-down/5 px-3 py-2 text-[11px] leading-relaxed text-down">
              {connectivity.lastError}
            </p>
          )}
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-terminal-700/60 bg-terminal-900/40 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
            {connectivity.status === 'connected' ? (
              <Wifi size={14} className="mt-0.5 shrink-0 text-up" />
            ) : (
              <WifiOff size={14} className="mt-0.5 shrink-0 text-down" />
            )}
            <span>
              Connectivity is tracked from every API response. In production builds, the development mock adapter is disabled
              and all data is fetched from the configured FastAPI backend.
            </span>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card title="Interface Preferences" subtitle="Applied instantly across all views">
          <div className="space-y-3">
            <SwitchRow
              label="Auto-refresh backend logs"
              description="Continuously poll the log endpoint while the logs view is open."
              checked={form.logAutoRefresh}
              onChange={(checked) => patchForm('logAutoRefresh', checked)}
            />
            <SwitchRow
              label="Compact tables"
              description="Use tighter row spacing on holdings tables."
              checked={form.compactTables}
              onChange={(checked) => patchForm('compactTables', checked)}
            />
            <div className="flex items-start gap-2 rounded-lg border border-terminal-700/60 bg-terminal-900/40 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
              <Settings2 size={14} className="mt-0.5 shrink-0 text-slate-400" />
              <span>
                Theme is fixed to the dark trading-terminal palette for consistent contrast. Preferences are stored locally
                in this browser.
              </span>
            </div>
          </div>
        </Card>

        <Card title="API Endpoint Reference" subtitle="Routes consumed by the centralized API service" className="xl:col-span-2" noPadding>
          <div className="table-shell">
            <table className="data-table min-w-[640px]">
              <thead>
                <tr>
                  <th>Method</th>
                  <th>Endpoint</th>
                  <th>Purpose</th>
                </tr>
              </thead>
              <tbody>
                {endpointRows.map(([path, description]) => (
                  <tr key={path}>
                    <td>
                      <Badge variant="accent" className="px-1.5 py-0 text-[10px]">
                        GET
                      </Badge>
                    </td>
                    <td className="mono text-xs text-slate-200">{path}</td>
                    <td className="text-xs text-slate-400">{description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-start gap-2 border-t border-terminal-700/60 px-4 py-3 text-[11px] leading-relaxed text-slate-500 sm:px-5">
            <Database size={14} className="mt-0.5 shrink-0 text-slate-400" />
            <span>
              These are the only routes the frontend calls. If backend paths differ, update{' '}
              <code className="text-slate-300">src/api/endpoints.ts</code> — no other files need changes. Requests use a 15s
              timeout (6s for health checks) and surface FastAPI <code className="text-slate-300">detail</code> fields in error
              states.
            </span>
          </div>
        </Card>
      </div>

      <Card title="About" subtitle="Application build information">
        <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
          <div>
            <p className="label-caps">Version</p>
            <p className="mono mt-1 text-slate-300">1.0.0</p>
          </div>
          <div>
            <p className="label-caps">Frontend Stack</p>
            <p className="mt-1 text-slate-300">React · TypeScript · Vite</p>
          </div>
          <div>
            <p className="label-caps">Charts &amp; Data</p>
            <p className="mt-1 text-slate-300">Recharts · Axios</p>
          </div>
          <div>
            <p className="label-caps">Api Timeout</p>
            <p className="mono mt-1 text-slate-300">15,000 ms</p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function SwitchRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-terminal-700/60 bg-terminal-900/40 p-3.5">
      <div>
        <p className="text-xs font-medium text-slate-200">{label}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors',
          checked ? 'bg-accent/70' : 'bg-terminal-600',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all',
            checked ? 'left-[18px]' : 'left-0.5',
          )}
        />
      </button>
    </div>
  );
}
