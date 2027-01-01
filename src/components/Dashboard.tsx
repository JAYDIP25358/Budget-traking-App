import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useCommandBar } from "../hooks/useCommandBar";
import {
  DASHBOARD_NAV_ITEMS,
  SECTION_TO_PATH,
  getSectionTitle,
  pathToSection,
  useDashboardMetrics,
} from "../hooks/useDashboardMetrics";
import { useInsights } from "../hooks/useInsights";
import { useSettings } from "../hooks/useSettings";
import { useTransactionSync } from "../hooks/useTransactionSync";
import { useTransactions } from "../hooks/useTransactions";
import { getCurrentMonthKey } from "../../shared/summary";
import { setKeepSessionOnReload } from "../utils/sessionGuard";
import { BudgetSettings, Transaction, UserProfile } from "../types/budget";
import { AIAdvisorPanel } from "./AIAdvisorPanel";
import { OfflineBanner } from "./PWAInstallBanner";
import { TransactionTable } from "./TransactionTable";
import { CommandBar } from "./dashboard/CommandBar";
import { DashboardHeader } from "./dashboard/DashboardHeader";
import { DashboardModals } from "./dashboard/DashboardModals";
import {
  DashboardSection,
  DashboardSidebar,
} from "./dashboard/DashboardSidebar";
import { MobileBottomNav } from "./dashboard/MobileBottomNav";
import { SummaryCards } from "./dashboard/SummaryCards";

const BudgetCharts = lazy(() => import("./BudgetCharts"));

interface DashboardProps {
  user: UserProfile;
  authToken: string;
  initialSettings: BudgetSettings;
  initialTransactions: Transaction[];
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onLogout: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  user,
  authToken,
  initialSettings,
  initialTransactions,
  theme,
  onToggleTheme,
  onLogout,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const activeSection = pathToSection(location.pathname);
  const setActiveSection = useCallback(
    (section: DashboardSection) => navigate(SECTION_TO_PATH[section]),
    [navigate]
  );

  const [transactions, setTransactions] =
    useState<Transaction[]>(initialTransactions);
  const [settings, setSettings] = useState<BudgetSettings>(initialSettings);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() =>
    getCurrentMonthKey(initialSettings.timezone)
  );
  const [isCsvImportOpen, setIsCsvImportOpen] = useState(false);

  const transactionsRef = useRef(transactions);
  const settingsRef = useRef(settings);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    transactionsRef.current = transactions;
    settingsRef.current = settings;
  }, [transactions, settings]);

  const handleServerSettingsSync = useCallback(
    (syncedSettings: BudgetSettings, syncedTransactions?: Transaction[]) => {
      setSettings(syncedSettings);
      if (syncedTransactions) setTransactions(syncedTransactions);
    },
    []
  );

  const { syncStatus, syncError, pendingCount, enqueue, retrySync } =
    useTransactionSync(user.id, authToken, handleServerSettingsSync);

  const { insights, setInsights, isLoadingInsights, refreshInsights } =
    useInsights({
      authToken,
      selectedMonthKey,
      initialTransactions,
      initialSettings,
    });

  const txHook = useTransactions({
    transactions,
    setTransactions,
    settings,
    setSettings,
    enqueue,
    onCleared: () => setInsights(null),
  });

  const cmdHook = useCommandBar({
    authToken,
    selectedMonthKey,
    transactionsRef,
    settingsRef,
    currencySymbol: settings.currencySymbol,
    voiceLang: settings.voiceLang || "en-IN",
    onSaveConfirmedBatch: txHook.addCreatedTransactions,
  });

  const metrics = useDashboardMetrics(settings, transactions, selectedMonthKey);

  const settingsHook = useSettings({
    settings,
    setSettings,
    loggedIncome: metrics.currentSummary.loggedIncome,
    enqueue,
  });

  // Preserve login session across accidental reload ONLY while AI is active or changes are unsaved
  const hasActiveWorkOrUnsaved =
    cmdHook.isProcessingCommand ||
    isLoadingInsights ||
    syncStatus === "saving" ||
    syncStatus === "failed" ||
    pendingCount > 0 ||
    Boolean(cmdHook.pendingDrafts) ||
    settingsHook.isEditingIncome ||
    settingsHook.isEditingCap ||
    Boolean(txHook.editingTransaction) ||
    isCsvImportOpen;

  useEffect(() => {
    setKeepSessionOnReload(hasActiveWorkOrUnsaved);
  }, [hasActiveWorkOrUnsaved]);

  useEffect(() => {
    if (!hasActiveWorkOrUnsaved) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      setKeepSessionOnReload(true);
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasActiveWorkOrUnsaved]);

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden w-full bg-[#f6f5f7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      <DashboardSidebar
        user={user}
        navItems={DASHBOARD_NAV_ITEMS}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onLogout={onLogout}
      />

      <div
        ref={scrollContainerRef}
        data-testid="dashboard-scroll-pane"
        className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-y-auto pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-8"
      >
        <OfflineBanner pendingSyncCount={pendingCount} />

        <DashboardHeader
          sectionTitle={getSectionTitle(activeSection)}
          activeMonthKey={metrics.activeMonthKey}
          currentRealMonthKey={metrics.currentRealMonthKey}
          onChangeMonthKey={setSelectedMonthKey}
          syncStatus={syncStatus}
          syncError={syncError}
          pendingCount={pendingCount}
          onRetrySync={() => void retrySync()}
          currencySymbol={settings.currencySymbol}
          onSelectCurrency={settingsHook.handleCurrencyChangeRequest}
          voiceLang={settings.voiceLang || "en-IN"}
          onChangeVoiceLang={settingsHook.handleVoiceLangChange}
          voiceReadoutEnabled={Boolean(settings.voiceReadoutEnabled)}
          onToggleVoiceReadout={settingsHook.handleToggleVoiceReadout}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onLogout={onLogout}
        />

        <main className="w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {activeSection !== "analytics" && (
            <CommandBar
              messageInputRef={cmdHook.messageInputRef}
              textCommand={cmdHook.textCommand}
              onTextCommandChange={cmdHook.setTextCommand}
              onSubmit={cmdHook.handleTextSubmit}
              onRunPrompt={(sample) =>
                void cmdHook.executeCommand(sample, "text")
              }
              isProcessing={cmdHook.isProcessingCommand}
              isVoiceSupported={cmdHook.voice.isSupported}
              isListening={cmdHook.voice.isListening}
              liveTranscript={cmdHook.voice.liveTranscript}
              voiceError={cmdHook.voice.error}
              onToggleListening={cmdHook.voice.toggleListening}
              pendingDrafts={cmdHook.pendingDrafts}
              onUpdateDraft={(idx, patch) =>
                cmdHook.setPendingDrafts((prev) =>
                  prev
                    ? {
                        ...prev,
                        drafts: prev.drafts.map((d, i) =>
                          i === idx ? { ...d, ...patch } : d
                        ),
                      }
                    : null
                )
              }
              onRemoveDraft={(idx) =>
                cmdHook.setPendingDrafts((prev) => {
                  if (!prev) return null;
                  const next = prev.drafts.filter((_, i) => i !== idx);
                  return next.length > 0 ? { ...prev, drafts: next } : null;
                })
              }
              onDiscardDrafts={() => cmdHook.setPendingDrafts(null)}
              onConfirmDrafts={cmdHook.handleConfirmDrafts}
              lastCommandResult={cmdHook.lastCommandResult}
              lastTranscript={cmdHook.lastTranscript}
              currencySymbol={settings.currencySymbol}
              timezone={settings.timezone}
              isSpeaking={cmdHook.voice.isSpeaking}
              onSpeak={cmdHook.voice.speakText}
              onStopSpeaking={cmdHook.voice.stopSpeaking}
            />
          )}

          {(activeSection === "overview" || activeSection === "analytics") && (
            <SummaryCards
              currencySymbol={settings.currencySymbol}
              monthlyBudgetCap={settings.monthlyBudgetCap}
              totalIncome={metrics.currentSummary.totalIncome}
              totalExpenses={metrics.currentSummary.totalSpending}
              remainingCap={metrics.currentSummary.remainingBudgetCap}
              netBalance={metrics.currentSummary.netMonthlyBalance}
              capUtilization={metrics.currentSummary.capUtilization}
              budgetStatusLabel={metrics.budgetStatusLabel}
              budgetStatusClass={metrics.budgetStatusClass}
              isEditingIncome={settingsHook.isEditingIncome}
              incomeInput={settingsHook.incomeInput}
              incomeError={settingsHook.incomeError}
              onStartEditIncome={() => {
                settingsHook.setIncomeInput(
                  String(metrics.currentSummary.totalIncome)
                );
                settingsHook.setIncomeError(null);
                settingsHook.setIsEditingIncome(true);
              }}
              onChangeIncomeInput={(val) => {
                settingsHook.setIncomeInput(val);
                settingsHook.setIncomeError(null);
              }}
              onSubmitIncome={settingsHook.handleSaveIncome}
              onCancelIncome={settingsHook.handleCancelIncome}
              isEditingCap={settingsHook.isEditingCap}
              capInput={settingsHook.capInput}
              capError={settingsHook.capError}
              onStartEditCap={() => {
                settingsHook.setCapInput(String(settings.monthlyBudgetCap));
                settingsHook.setCapError(null);
                settingsHook.setIsEditingCap(true);
              }}
              onChangeCapInput={(val) => {
                settingsHook.setCapInput(val);
                settingsHook.setCapError(null);
              }}
              onSubmitCap={settingsHook.handleSaveCap}
              onCancelCap={settingsHook.handleCancelCap}
              categoryAlerts={metrics.categoryAlerts}
              onAdjustCategoryCaps={() =>
                settingsHook.setIsCategoryBudgetsOpen(true)
              }
            />
          )}

          {(activeSection === "overview" || activeSection === "analytics") && (
            <Suspense
              fallback={
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="h-[340px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-login animate-pulse" />
                  <div className="h-[340px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-login animate-pulse" />
                </div>
              }
            >
              <BudgetCharts
                transactions={transactions}
                currencySymbol={settings.currencySymbol}
                selectedMonthKey={metrics.activeMonthKey}
                timezone={settings.timezone}
                currentSummary={metrics.currentSummary}
                prevSummary={metrics.prevSummary}
                currentMonthLabel={metrics.currentMonthLabel}
                prevMonthLabel={metrics.prevMonthLabel}
                categoryBudgets={settings.categoryBudgets}
                onEditCategoryBudgets={() =>
                  settingsHook.setIsCategoryBudgetsOpen(true)
                }
              />
            </Suspense>
          )}

          {(activeSection === "overview" || activeSection === "advisor") && (
            <AIAdvisorPanel
              insights={insights}
              isLoading={isLoadingInsights}
              currencySymbol={settings.currencySymbol}
              onRefresh={() =>
                refreshInsights(transactions, settings, { forceRefresh: true })
              }
            />
          )}

          {(activeSection === "overview" ||
            activeSection === "transactions") && (
            <TransactionTable
              transactions={transactions}
              authToken={authToken}
              currencySymbol={settings.currencySymbol}
              selectedMonthKey={metrics.activeMonthKey}
              timezone={settings.timezone}
              hasPendingSync={pendingCount > 0}
              onEditTransaction={txHook.setEditingTransaction}
              onQuickRecategorize={txHook.handleQuickRecategorize}
              onDeleteTransaction={txHook.handleDeleteTransaction}
              onClearAll={() => txHook.setIsClearConfirmOpen(true)}
              onLoadSample={txHook.handleLoadSample}
              onImportCsv={() => setIsCsvImportOpen(true)}
              onTriggerVoice={() => {
                scrollContainerRef.current?.scrollTo({
                  top: 0,
                  behavior: "smooth",
                });
                window.scrollTo({ top: 0, behavior: "smooth" });
                setTimeout(() => cmdHook.messageInputRef.current?.focus(), 200);
              }}
            />
          )}
        </main>
      </div>

      <DashboardModals
        settings={settings}
        transactions={transactions}
        editingTransaction={txHook.editingTransaction}
        onUpdateTransaction={txHook.handleUpdateTransaction}
        onCloseEdit={() => txHook.setEditingTransaction(null)}
        isCategoryBudgetsOpen={settingsHook.isCategoryBudgetsOpen}
        onSaveCategoryBudgets={settingsHook.handleSaveCategoryBudgets}
        onCloseCategoryBudgets={() =>
          settingsHook.setIsCategoryBudgetsOpen(false)
        }
        isCsvImportOpen={isCsvImportOpen}
        onImportCsvBatch={txHook.handleImportCsvBatch}
        onCloseCsvImport={() => setIsCsvImportOpen(false)}
        isClearConfirmOpen={txHook.isClearConfirmOpen}
        onConfirmClearAll={() => {
          txHook.handleConfirmClearAll();
          cmdHook.setLastCommandResult(null);
          cmdHook.setPendingDrafts(null);
        }}
        onCancelClearAll={() => txHook.setIsClearConfirmOpen(false)}
        pendingCurrencyTarget={settingsHook.pendingCurrencyTarget}
        onConfirmCurrencyConvert={settingsHook.handleConfirmCurrencyConvert}
        onConfirmCurrencyKeep={settingsHook.handleConfirmCurrencyKeep}
        onCancelCurrencyChange={() =>
          settingsHook.setPendingCurrencyTarget(null)
        }
        undoState={txHook.undoState}
        onUndo={txHook.handleUndo}
        onDismissUndo={txHook.dismissUndo}
      />

      <MobileBottomNav
        navItems={DASHBOARD_NAV_ITEMS}
        activeSection={activeSection}
        isListening={cmdHook.voice.isListening}
        isVoiceSupported={cmdHook.voice.isSupported}
        isProcessing={cmdHook.isProcessingCommand}
        onSelectSection={setActiveSection}
        onToggleListening={cmdHook.voice.toggleListening}
      />
    </div>
  );
};
