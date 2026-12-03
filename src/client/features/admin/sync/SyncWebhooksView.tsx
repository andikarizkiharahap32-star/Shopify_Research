import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../../lib/api';

type MonitorData = Awaited<ReturnType<typeof api.getMonitorLogs>>;

export const AdminSyncWebhooksTab: React.FC = () => {
  const [data, setData] = useState<MonitorData | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    try {
      const res = await api.getMonitorLogs();
      setData(res);
      setFetchError(null);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Failed to load monitor logs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void loadLogs();
    }, 5000);
    return () => window.clearInterval(id);
  }, [autoRefresh, loadLogs]);

  const handleClearErrors = async () => {
    await api.clearErrorLogs();
    await loadLogs();
  };

  const ngrok = data?.ngrok;
  const runtimeErrors = data?.errors.runtimeErrors ?? [];
  const deadLetters = data?.errors.deadLetters ?? [];

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-[#111827]">
            Settings · Ngrok &amp; Error Monitor
          </h1>
          <p className="text-[13px] text-[#6B7280] mt-0.5">
            Live ngrok tunnel traffic and server/queue error logs.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`h-8 px-3 rounded-lg text-[12px] font-medium border transition cursor-pointer ${
              autoRefresh
                ? 'bg-[#111827] text-white border-[#111827]'
                : 'bg-white text-[#374151] border-[#E5E7EB] hover:bg-[#F9FAFB]'
            }`}
          >
            Auto-refresh: {autoRefresh ? 'ON (5s)' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => void loadLogs()}
            className="polaris-btn h-8 px-3 text-[12px] cursor-pointer"
          >
            Refresh
          </button>
        </div>
      </div>

      {fetchError && (
        <div className="polaris-card p-4 border-[#FCA5A5] bg-[#FEF2F2] text-[13px] text-[#991B1B]">
          {fetchError}
        </div>
      )}

      {/* Ngrok Tunnel Status */}
      <section className="polaris-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[#111827]">Ngrok Tunnel Status</h2>
          <span
            className={`px-2.5 py-0.5 rounded-md text-[12px] font-medium ${
              ngrok?.online
                ? 'bg-[#ECFDF5] text-[#065F46]'
                : 'bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            {loading ? 'Checking...' : ngrok?.online ? 'Online' : 'Offline'}
          </span>
        </div>

        {ngrok?.online && ngrok.tunnels.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ngrok.tunnels.map((t) => (
              <div
                key={t.publicUrl}
                className="p-4 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] space-y-1.5"
              >
                <div className="text-[12px] text-[#6B7280]">
                  {t.name} ({t.proto.toUpperCase()}) → <span className="font-mono-tech">{t.addr}</span>
                </div>
                <a
                  href={t.publicUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[13px] font-mono-tech text-[#005BD3] hover:underline break-all"
                >
                  {t.publicUrl}
                </a>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-[13px] text-[#6B7280]">
            {ngrok?.error ?? 'No active ngrok tunnels found on 127.0.0.1:4040.'}
          </div>
        )}
      </section>

      {/* Ngrok HTTP Request Log */}
      <section className="polaris-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[#111827]">
            Ngrok HTTP Log ({ngrok?.requests.length ?? 0})
          </h2>
          <span className="text-[12px] text-[#6B7280]">Latest 25 requests</span>
        </div>

        <div className="overflow-x-auto border border-[#E5E7EB] rounded-lg">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[12px] text-[#6B7280]">
                <th className="py-2.5 px-4 font-medium">Time</th>
                <th className="py-2.5 px-4 font-medium">Method</th>
                <th className="py-2.5 px-4 font-medium">Path</th>
                <th className="py-2.5 px-4 font-medium text-right">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {(ngrok?.requests ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-[#6B7280]">
                    No ngrok HTTP requests recorded yet.
                  </td>
                </tr>
              ) : (
                ngrok!.requests.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F9FAFB]">
                    <td className="py-2.5 px-4 text-[#6B7280] whitespace-nowrap font-mono-tech text-[12px]">
                      {r.startedAt ? new Date(r.startedAt).toLocaleTimeString() : '-'}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tech font-medium text-[#111827]">
                      {r.method}
                    </td>
                    <td className="py-2.5 px-4 font-mono-tech text-[#374151] max-w-md truncate">
                      {r.uri}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tech">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                          r.status >= 500
                            ? 'bg-[#FEF2F2] text-[#991B1B]'
                            : r.status >= 400
                            ? 'bg-[#FFFBEB] text-[#92400E]'
                            : 'bg-[#ECFDF5] text-[#065F46]'
                        }`}
                      >
                        {r.status || '-'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right text-[#6B7280] font-mono-tech text-[12px]">
                      {r.durationMs} ms
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Server & Queue Error Log */}
      <section className="polaris-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[#111827]">
            Error Log ({runtimeErrors.length + deadLetters.length})
          </h2>
          {runtimeErrors.length > 0 && (
            <button
              type="button"
              onClick={handleClearErrors}
              className="polaris-btn h-7 px-2.5 text-[12px] cursor-pointer"
            >
              Clear Errors
            </button>
          )}
        </div>

        {runtimeErrors.length === 0 && deadLetters.length === 0 ? (
          <div className="p-4 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] text-[13px] text-[#6B7280]">
            No runtime or job queue errors recorded.
          </div>
        ) : (
          <div className="space-y-2.5">
            {runtimeErrors.map((err) => (
              <div
                key={err.id}
                className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[13px] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech font-semibold text-[#991B1B]">
                    [{err.status}] {err.method} {err.path} ({err.code})
                  </span>
                  <span className="text-[11px] text-[#7F1D1D] font-mono-tech">
                    {new Date(err.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div className="text-[#7F1D1D]">{err.message}</div>
              </div>
            ))}

            {deadLetters.map((dl) => (
              <div
                key={dl.id}
                className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[13px] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech font-semibold text-[#92400E]">
                    Queue Dead-Letter · {dl.jobName}
                  </span>
                  <span className="text-[11px] text-[#78350F] font-mono-tech">
                    {new Date(dl.failedAt).toLocaleTimeString()}
                  </span>
                </div>
                <div className="text-[#78350F]">{dl.error}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
