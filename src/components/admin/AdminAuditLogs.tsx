import React from "react";
import { RefreshCw } from "lucide-react";
import { AuditLogEntry } from "../../types/budget";

interface AdminAuditLogsProps {
  auditLogs: AuditLogEntry[];
  isLoading: boolean;
  onReload: () => void;
}

export const AdminAuditLogs: React.FC<AdminAuditLogsProps> = ({
  auditLogs,
  isLoading,
  onReload,
}) => (
  <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5 space-y-4">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
      <div>
        <h1 className="text-base font-semibold text-slate-900 dark:text-white">
          Admin Audit Trail ({auditLogs.length})
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Tamper-logged history of administrative logins, client updates,
          resets, deletions, and password resets
        </p>
      </div>
      <button
        type="button"
        onClick={onReload}
        disabled={isLoading}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer self-start sm:self-auto"
      >
        <RefreshCw
          className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`}
        />
        <span>Reload Logs</span>
      </button>
    </div>

    {isLoading ? (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
          />
        ))}
      </div>
    ) : auditLogs.length === 0 ? (
      <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
        No audit log events recorded yet.
      </p>
    ) : (
      <>
        <div className="md:hidden space-y-2.5">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-[#ff4b2b]">
                  {log.action}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="text-slate-700 dark:text-slate-200">
                Actor: {log.actorEmail}
              </p>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 break-all">
                Target: {log.targetType}:{log.targetId}
                {log.ip ? ` · IP ${log.ip}` : ""}
              </p>
              {Object.keys(log.details || {}).length > 0 && (
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 break-all">
                  {JSON.stringify(log.details)}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3">When</th>
                <th className="py-2.5 px-2">Actor</th>
                <th className="py-2.5 px-2">Action</th>
                <th className="py-2.5 px-2">Target</th>
                <th className="py-2.5 px-2">Details</th>
                <th className="py-2.5 pl-2 text-right">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500 dark:text-slate-400">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-2 text-slate-800 dark:text-slate-200">
                    {log.actorEmail}
                  </td>
                  <td className="py-2.5 px-2 font-mono font-semibold text-[#ff4b2b]">
                    {log.action}
                  </td>
                  <td className="py-2.5 px-2 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {log.targetType}:{log.targetId.slice(0, 12)}
                  </td>
                  <td className="py-2.5 px-2 font-mono text-[11px] text-slate-500 dark:text-slate-400 max-w-xs truncate">
                    {Object.keys(log.details || {}).length > 0
                      ? JSON.stringify(log.details)
                      : "—"}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {log.ip || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    )}
  </section>
);
