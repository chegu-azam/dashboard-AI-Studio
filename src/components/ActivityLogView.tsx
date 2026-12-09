import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import type { ActivityLogEntry } from '../types/portal';
import { formatRoleLabel } from './StandingLabel';

interface ActivityLogViewProps {
  token: string;
}

export function ActivityLogView({ token }: ActivityLogViewProps) {
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{ logs: ActivityLogEntry[] }>('/api/activity', {
          token,
        });
        if (active) setLogs(res.logs);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load activity log');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-5 border-b border-slate-200">
        <h2 className="text-base font-semibold text-slate-900">
          Portal Activity &amp; Governance Log
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Chronological audit trail of academic record mutations and role updates
        </p>
      </div>

      {error && (
        <div className="m-4 px-4 py-2.5 text-xs text-[#DC2626] bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-6 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500">
          No activity events recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 pl-5 pr-3">Actor</th>
                <th className="py-3 px-3">Action</th>
                <th className="py-3 px-3">Target</th>
                <th className="py-3 pl-3 pr-5 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {logs.map((entry) => (
                <tr key={entry.id} className="h-11 hover:bg-slate-50/60">
                  <td className="py-2.5 pl-5 pr-3">
                    <div className="font-medium text-slate-900">{entry.actorName}</div>
                    <div className="text-xs text-slate-500">
                      {formatRoleLabel(entry.actorRole)} · {entry.actorEmail}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-800">{entry.action}</td>
                  <td className="py-2.5 px-3 text-xs font-mono text-slate-600">
                    {entry.target}
                  </td>
                  <td className="py-2.5 pl-3 pr-5 text-right text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {new Date(entry.createdAt).toLocaleString('en-MY', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
