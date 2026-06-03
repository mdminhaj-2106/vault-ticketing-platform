'use client';

import { Fragment, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, RefreshCw, ExternalLink } from 'lucide-react';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ?? 'https://localhost:3000';

type HealthResponse = {
  status: string;
  db: boolean;
  redis: boolean;
  queues: Record<
    string,
    { waiting: number; active: number; failed: number; delayed: number; completed?: number }
  >;
  uptime: number;
  version: string;
  timestamp: string;
};

type MetricsResponse = {
  ticketsByStatus: Record<string, number>;
  pendingTransactions: number;
  webhookEvents: number;
  credentials: number;
  groups: number;
  users: number;
  timestamp: string;
};

async function fetchJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE}${path}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export default function OpsCockpitPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState('');

  const refresh = useCallback(async () => {
    setError(null);
    const [h, m] = await Promise.all([
      fetchJson<HealthResponse>('/health'),
      fetchJson<MetricsResponse>('/dev/metrics'),
    ]);
    if (!h) {
      setError(
        `Cannot reach ${API_BASE}/health — is the API running with dev ops enabled?`,
      );
    }
    setHealth(h);
    setMetrics(m);
  }, []);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 5000);
    return () => clearInterval(t);
  }, [refresh]);

  const queue = health?.queues?.['ticket-queue'];

  return (
    <div className="academy-page animate-slide-up">
      <Link href="/academy" className="academy-back">
        <ArrowLeft size={16} /> Quest board
      </Link>

      <header className="academy-header compact">
        <div className="academy-ops-title-row">
          <h1>Ops cockpit</h1>
          <button type="button" className="btn btn-secondary" onClick={() => void refresh()}>
            <RefreshCw size={16} aria-hidden />
            Refresh
          </button>
        </div>
        <p className="academy-muted">Polling {API_BASE} every 5s</p>
      </header>

      {error && <div className="academy-alert error">{error}</div>}

      <div className="academy-ops-grid">
        <div className={`academy-ops-tile ${health?.db ? 'ok' : 'bad'}`}>
          <h3>PostgreSQL</h3>
          <p>{health?.db ? 'Connected' : 'Down / unreachable'}</p>
        </div>
        <div className={`academy-ops-tile ${health?.redis ? 'ok' : 'bad'}`}>
          <h3>Redis</h3>
          <p>{health?.redis ? 'Connected' : 'Down / unreachable'}</p>
        </div>
        <div className={`academy-ops-tile ${health?.status === 'healthy' ? 'ok' : 'warn'}`}>
          <h3>API</h3>
          <p>{health?.status ?? '—'}</p>
          <p className="academy-muted">uptime {health?.uptime ?? 0}s · {health?.version}</p>
        </div>
        <a
          href="http://localhost:9001"
          target="_blank"
          rel="noopener noreferrer"
          className="academy-ops-tile link"
        >
          <h3>MinIO</h3>
          <p>Console :9001</p>
          <ExternalLink size={14} />
        </a>
        <a
          href={`${API_BASE}/dev/queues`}
          target="_blank"
          rel="noopener noreferrer"
          className="academy-ops-tile link"
        >
          <h3>Bull Board</h3>
          <p>ticket-queue jobs</p>
          <ExternalLink size={14} />
        </a>
        <a
          href="http://localhost:8080"
          target="_blank"
          rel="noopener noreferrer"
          className="academy-ops-tile link"
        >
          <h3>Adminer</h3>
          <p>Postgres UI (monitoring profile)</p>
          <ExternalLink size={14} />
        </a>
      </div>

      {queue && (
        <section className="academy-ops-section">
          <h2>ticket-queue</h2>
          <div className="academy-queue-bars">
            {(
              [
                ['waiting', queue.waiting],
                ['active', queue.active],
                ['delayed', queue.delayed],
                ['failed', queue.failed],
              ] as const
            ).map(([label, count]) => (
              <div key={label} className="academy-queue-row">
                <span>{label}</span>
                <div className="academy-queue-track">
                  <div
                    className={`academy-queue-fill ${label}`}
                    style={{
                      width: `${Math.min(100, (count / Math.max(1, queue.waiting + queue.active + 1)) * 100)}%`,
                    }}
                  />
                </div>
                <span className="academy-queue-count">{count}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {metrics && (
        <section className="academy-ops-section">
          <h2>Database snapshot</h2>
          <dl className="academy-metrics-dl">
            <dt>Users</dt>
            <dd>{metrics.users}</dd>
            <dt>Groups</dt>
            <dd>{metrics.groups}</dd>
            <dt>Credentials</dt>
            <dd>{metrics.credentials}</dd>
            <dt>Webhook events</dt>
            <dd>{metrics.webhookEvents}</dd>
            <dt>Pending transactions</dt>
            <dd>{metrics.pendingTransactions}</dd>
            {Object.entries(metrics.ticketsByStatus).map(([status, count]) => (
              <Fragment key={status}>
                <dt>Tickets {status}</dt>
                <dd>{count}</dd>
              </Fragment>
            ))}
          </dl>
        </section>
      )}

      <section className="academy-ops-section">
        <h2>Request trace</h2>
        <p className="academy-muted">
          Paste <code>X-Request-ID</code> from an API error envelope. Correlate in API terminal
          logs (Pino).
        </p>
        <input
          type="text"
          className="input"
          placeholder="e.g. req_123 or UUID"
          value={requestId}
          onChange={(e) => setRequestId(e.target.value)}
        />
        {requestId && (
          <p className="academy-muted">
            Search logs for <code>{requestId}</code> — see PLAYBOOK § Inspect.
          </p>
        )}
      </section>
    </div>
  );
}
