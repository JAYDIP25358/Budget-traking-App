import React, { useEffect, useMemo, useRef, useState } from "react";
import { FileSpreadsheet, Upload, X } from "lucide-react";
import { formatMoneyNumber } from "../../shared/money";
import { useModalFocusTrap } from "../hooks/useModalFocusTrap";
import { Transaction } from "../types/budget";
import {
  CsvColumnMapping,
  buildCsvImportPreview,
  inferCsvColumnMapping,
  parseCsvRows,
} from "../utils/csv";

interface CsvImportModalProps {
  open: boolean;
  existingTransactions: Transaction[];
  currencySymbol: string;
  timezone: string;
  onImport: (items: Transaction[]) => void;
  onClose: () => void;
}

export const CsvImportModal: React.FC<CsvImportModalProps> = ({
  open,
  existingTransactions,
  currencySymbol,
  timezone,
  onImport,
  onClose,
}) => {
  const [fileName, setFileName] = useState<string>("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [dataRows, setDataRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<CsvColumnMapping>({
    title: 0,
    amount: 1,
  });
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useModalFocusTrap(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    setFileName("");
    setHeaders([]);
    setDataRows([]);
    setMapping({ title: 0, amount: 1 });
    setError(null);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const preview = useMemo(() => {
    if (dataRows.length === 0) {
      return { items: [], duplicateCount: 0, invalidCount: 0 };
    }
    return buildCsvImportPreview(
      dataRows,
      mapping,
      existingTransactions,
      timezone
    );
  }, [dataRows, mapping, existingTransactions, timezone]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFileName(file.name);
    try {
      const text = await file.text();
      const rows = parseCsvRows(text);
      if (rows.length < 2) {
        setHeaders([]);
        setDataRows([]);
        setError("CSV must contain a header row and at least one data row.");
        return;
      }
      const [hdr, ...body] = rows;
      setHeaders(hdr);
      setDataRows(body);
      setMapping(inferCsvColumnMapping(hdr));
    } catch {
      setError("Could not read CSV file.");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-import-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-2xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-login p-5 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#ff4b2b]/10 text-[#ff4b2b] shrink-0">
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="csv-import-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                Import Transactions from CSV
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Map columns, review duplicate detection, and import cleanly.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV import dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="flex flex-col items-center justify-center gap-2 p-3 sm:p-5 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 hover:border-[#ff4b2b]/60 transition-colors cursor-pointer">
          <Upload className="w-5 h-5 text-[#ff4b2b]" aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {fileName
              ? `Selected: ${fileName}`
              : "Choose a .csv file to upload"}
          </span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleFileChange(e)}
            className="sr-only"
          />
        </label>

        {error && (
          <p
            role="alert"
            className="text-xs text-red-600 dark:text-red-400 font-medium"
          >
            {error}
          </p>
        )}

        {headers.length > 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {(
                [
                  ["title", "Title / Description *"],
                  ["amount", "Amount *"],
                  ["date", "Date"],
                  ["category", "Category"],
                  ["type", "Type (Income/Expense)"],
                  ["isRecurring", "Recurring"],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label
                    htmlFor={`csv-map-${field}`}
                    className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
                  >
                    {label}
                  </label>
                  <select
                    id={`csv-map-${field}`}
                    value={
                      mapping[field] !== undefined ? String(mapping[field]) : ""
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      setMapping((prev) => ({
                        ...prev,
                        [field]: val === "" ? undefined : Number(val),
                      }));
                    }}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#ff4b2b]/40"
                  >
                    {field !== "title" && field !== "amount" && (
                      <option value="">-- Not mapped --</option>
                    )}
                    {headers.map((h, idx) => (
                      <option key={`${h}-${idx}`} value={idx}>
                        {h || `Column ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                Ready to import: {preview.items.length}
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                Duplicates skipped: {preview.duplicateCount}
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                Invalid/zero rows skipped: {preview.invalidCount}
              </span>
              {preview.items.length > 500 && (
                <span className="text-amber-700 dark:text-amber-400 font-medium">
                  Large import: will sync in batches of 500 rows (
                  {Math.ceil(preview.items.length / 500)} batches).
                </span>
              )}
            </div>

            {preview.items.length > 0 && (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2 px-3">Title</th>
                      <th className="py-2 px-3">Category</th>
                      <th className="hidden sm:table-cell py-2 px-3">Type</th>
                      <th className="py-2 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {preview.items.slice(0, 5).map((item) => (
                      <tr key={item.id}>
                        <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100 truncate max-w-[180px]">
                          <div>{item.title}</div>
                          <div className="sm:hidden text-[10px] font-normal text-slate-500 dark:text-slate-400">
                            {item.type}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                          {item.category}
                        </td>
                        <td className="hidden sm:table-cell py-2 px-3 text-slate-600 dark:text-slate-300">
                          {item.type}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                          {currencySymbol}
                          {formatMoneyNumber(item.amount, currencySymbol)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {preview.items.length > 5 && (
                  <p className="px-3 py-1.5 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
                    Showing first 5 of {preview.items.length} entries.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={preview.items.length === 0}
            onClick={() => {
              onImport(preview.items);
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#ff4b2b] hover:bg-[#ff3b1a] disabled:opacity-50 text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4b2b] cursor-pointer"
          >
            Import {preview.items.length > 0 ? `(${preview.items.length})` : ""}
          </button>
        </div>
      </div>
    </div>
  );
};
