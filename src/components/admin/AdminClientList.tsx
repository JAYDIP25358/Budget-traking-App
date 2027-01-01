import React from "react";
import { ChevronRight, Search } from "lucide-react";
import { AdminClientRecord } from "../../types/budget";

interface AdminClientListProps {
  clients: AdminClientRecord[];
  filteredClients: AdminClientRecord[];
  adminUserId: string;
  searchQuery: string;
  isLoading: boolean;
  isSaving: boolean;
  confirmDeleteId: string | null;
  onSearchChange: (q: string) => void;
  onSelectClient: (clientId: string) => void;
  onConfirmDeleteId: (clientId: string | null) => void;
  onDeleteClient: (client: AdminClientRecord) => void;
}

export const AdminClientList: React.FC<AdminClientListProps> = ({
  clients,
  filteredClients,
  adminUserId,
  searchQuery,
  isLoading,
  isSaving,
  confirmDeleteId,
  onSearchChange,
  onSelectClient,
  onConfirmDeleteId,
  onDeleteClient,
}) => (
  <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-login p-5 space-y-4">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h1 className="text-base font-semibold text-slate-900 dark:text-white">
          Users &amp; Clients ({clients.length})
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Click any client to open their full details, budget, income, spending,
          and controls
        </p>
      </div>

      <div className="relative w-full sm:w-72">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search name, email, or mobile..."
          className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
        />
      </div>
    </div>

    {isLoading ? (
      <div className="space-y-2.5">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
          />
        ))}
      </div>
    ) : filteredClients.length === 0 ? (
      <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
        No users or clients found yet. Registered users appear here
        automatically, or click Add Client to create one.
      </p>
    ) : (
      <>
        <div className="md:hidden space-y-3">
          {filteredClients.map((c) => {
            const isConfirmingDelete = confirmDeleteId === c.user.id;
            return (
              <div
                key={c.user.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {c.user.name}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {c.user.email}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                    {new Date(c.user.createdAt).toLocaleDateString()}
                  </span>
                </div>
                {c.user.mobile && (
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {c.user.mobile}
                  </p>
                )}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectClient(c.user.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-[#ff4b2b] hover:text-[#ff4b2b] cursor-pointer"
                  >
                    <span>Client Detail</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>

                  {c.user.id !== adminUserId &&
                    (isConfirmingDelete ? (
                      <>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => onDeleteClient(c)}
                          className="px-3 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => onConfirmDeleteId(null)}
                          className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onConfirmDeleteId(c.user.id)}
                        className="px-3 py-2 text-xs font-semibold rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        Delete
                      </button>
                    ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3">Client</th>
                <th className="py-2.5 px-2">Email</th>
                <th className="py-2.5 px-2">Mobile</th>
                <th className="py-2.5 px-2">Joined</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredClients.map((c) => {
                const isConfirmingDelete = confirmDeleteId === c.user.id;
                return (
                  <tr
                    key={c.user.id}
                    onClick={() => onSelectClient(c.user.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 pr-3 font-semibold text-slate-900 dark:text-white">
                      {c.user.name}
                    </td>
                    <td className="py-3.5 px-2 text-slate-700 dark:text-slate-200">
                      {c.user.email}
                    </td>
                    <td className="py-3.5 px-2 font-mono text-slate-500 dark:text-slate-400">
                      {c.user.mobile || "—"}
                    </td>
                    <td className="py-3.5 px-2 text-slate-500 dark:text-slate-400">
                      {new Date(c.user.createdAt).toLocaleDateString()}
                    </td>
                    <td
                      className="py-3.5 pl-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectClient(c.user.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 hover:border-[#ff4b2b] hover:text-[#ff4b2b] cursor-pointer"
                        >
                          <span>Client Detail</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>

                        {c.user.id !== adminUserId &&
                          (isConfirmingDelete ? (
                            <>
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => onDeleteClient(c)}
                                className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => onConfirmDeleteId(null)}
                                className="px-2 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onConfirmDeleteId(c.user.id)}
                              className="px-2.5 py-1 text-[11px] font-semibold rounded-md border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                            >
                              Delete
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </>
    )}
  </section>
);
