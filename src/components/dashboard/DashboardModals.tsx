import React from "react";
import { UndoPayload } from "../../hooks/useTransactions";
import {
  BudgetSettings,
  CategoryBudgets,
  Transaction,
  TransactionCategory,
  TransactionType,
} from "../../types/budget";
import { CategoryBudgetsModal } from "../CategoryBudgetsModal";
import { ConfirmDialog } from "../ConfirmDialog";
import { CsvImportModal } from "../CsvImportModal";
import { CurrencyChangeModal } from "../CurrencyChangeModal";
import { TransactionEditModal } from "../TransactionEditModal";
import { UndoToast } from "../UndoToast";

interface DashboardModalsProps {
  settings: BudgetSettings;
  transactions: Transaction[];
  editingTransaction: Transaction | null;
  onUpdateTransaction: (
    id: string,
    patch: {
      title: string;
      amount: number;
      type: TransactionType;
      category: TransactionCategory;
      isRecurring: boolean;
      recurringFrequency?: "monthly" | "weekly" | null;
      date: string;
    }
  ) => void;
  onCloseEdit: () => void;
  isCategoryBudgetsOpen: boolean;
  onSaveCategoryBudgets: (budgets: CategoryBudgets) => void;
  onCloseCategoryBudgets: () => void;
  isCsvImportOpen: boolean;
  onImportCsvBatch: (items: Transaction[]) => void;
  onCloseCsvImport: () => void;
  isClearConfirmOpen: boolean;
  onConfirmClearAll: () => void;
  onCancelClearAll: () => void;
  pendingCurrencyTarget: string | null;
  onConfirmCurrencyConvert: (rate: number) => void;
  onConfirmCurrencyKeep: () => void;
  onCancelCurrencyChange: () => void;
  undoState: UndoPayload | null;
  onUndo: () => void;
  onDismissUndo: () => void;
}

export const DashboardModals: React.FC<DashboardModalsProps> = ({
  settings,
  transactions,
  editingTransaction,
  onUpdateTransaction,
  onCloseEdit,
  isCategoryBudgetsOpen,
  onSaveCategoryBudgets,
  onCloseCategoryBudgets,
  isCsvImportOpen,
  onImportCsvBatch,
  onCloseCsvImport,
  isClearConfirmOpen,
  onConfirmClearAll,
  onCancelClearAll,
  pendingCurrencyTarget,
  onConfirmCurrencyConvert,
  onConfirmCurrencyKeep,
  onCancelCurrencyChange,
  undoState,
  onUndo,
  onDismissUndo,
}) => (
  <>
    <TransactionEditModal
      transaction={editingTransaction}
      currencySymbol={settings.currencySymbol}
      timezone={settings.timezone}
      onSave={onUpdateTransaction}
      onClose={onCloseEdit}
    />
    <CategoryBudgetsModal
      open={isCategoryBudgetsOpen}
      currencySymbol={settings.currencySymbol}
      initialBudgets={settings.categoryBudgets}
      onSave={onSaveCategoryBudgets}
      onClose={onCloseCategoryBudgets}
    />
    <CsvImportModal
      open={isCsvImportOpen}
      existingTransactions={transactions}
      currencySymbol={settings.currencySymbol}
      timezone={settings.timezone}
      onImport={onImportCsvBatch}
      onClose={onCloseCsvImport}
    />
    <ConfirmDialog
      open={isClearConfirmOpen}
      title="Clear Entire Ledger?"
      description="This will remove all logged transactions and reset your base monthly income to 0. You can undo right after clearing."
      confirmLabel="Clear Ledger"
      onConfirm={onConfirmClearAll}
      onCancel={onCancelClearAll}
    />
    <CurrencyChangeModal
      open={Boolean(pendingCurrencyTarget)}
      fromCurrency={settings.currencySymbol}
      toCurrency={pendingCurrencyTarget || settings.currencySymbol}
      onConfirmConvert={onConfirmCurrencyConvert}
      onConfirmKeepNumbers={onConfirmCurrencyKeep}
      onCancel={onCancelCurrencyChange}
    />
    <UndoToast
      message={undoState?.message ?? null}
      onUndo={onUndo}
      onDismiss={onDismissUndo}
    />
  </>
);
