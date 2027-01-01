import { useEffect, useMemo, useState } from "react";
import { filterTransactionsByMonth } from "../../shared/summary";
import { LedgerSortField } from "../components/ledger/DesktopTransactionRows";
import { fetchTransactionsApi } from "../services/authService";
import {
  Transaction,
  TransactionCategory,
  TransactionType,
} from "../types/budget";

const PAGE_SIZE = 25;

interface UseLedgerPaginationOptions {
  transactions: Transaction[];
  authToken: string;
  selectedMonthKey: string;
  timezone: string;
  hasPendingSync: boolean;
}

export function useLedgerPagination({
  transactions,
  authToken,
  selectedMonthKey,
  timezone,
  hasPendingSync,
}: UseLedgerPaginationOptions) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | TransactionType>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<
    "ALL" | TransactionCategory
  >("ALL");
  const [recurringOnly, setRecurringOnly] = useState(false);
  const [monthScope, setMonthScope] = useState<"selected" | "all">("selected");
  const [sortBy, setSortBy] = useState<LedgerSortField>("date");
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [serverPage, setServerPage] = useState<{
    items: Transaction[];
    total: number;
  } | null>(null);

  const localFilteredAndSorted = useMemo(() => {
    const base =
      monthScope === "selected"
        ? filterTransactionsByMonth(transactions, selectedMonthKey, timezone)
        : transactions;
    const q = search.trim().toLowerCase();
    const list = base.filter((tx) => {
      if (typeFilter !== "ALL" && tx.type !== typeFilter) return false;
      if (categoryFilter !== "ALL" && tx.category !== categoryFilter)
        return false;
      if (recurringOnly && !tx.isRecurring) return false;
      if (
        q &&
        !tx.title.toLowerCase().includes(q) &&
        !tx.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === "date") {
        cmp = new Date(a.date).getTime() - new Date(b.date).getTime();
      } else if (sortBy === "category") {
        cmp = a.category.localeCompare(b.category);
      } else if (sortBy === "type") {
        cmp = a.type.localeCompare(b.type);
      } else if (sortBy === "amount") {
        cmp = a.amount - b.amount;
      }
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [
    transactions,
    monthScope,
    selectedMonthKey,
    timezone,
    search,
    typeFilter,
    categoryFilter,
    recurringOnly,
    sortBy,
    sortAsc,
  ]);

  const canUseServerPage =
    Boolean(authToken) &&
    !hasPendingSync &&
    !(typeof navigator !== "undefined" && navigator.onLine === false);

  useEffect(() => {
    if (!canUseServerPage) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      fetchTransactionsApi(authToken, {
        monthKey: monthScope === "selected" ? selectedMonthKey : undefined,
        type: typeFilter,
        category: categoryFilter,
        recurringOnly,
        search: search.trim() || undefined,
        sortBy,
        sortDir: sortAsc ? "asc" : "desc",
        page,
        pageSize: PAGE_SIZE,
      })
        .then((res) => {
          if (!cancelled) {
            setServerPage({ items: res.items, total: res.total });
          }
        })
        .catch(() => {
          if (!cancelled) setServerPage(null);
        });
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    canUseServerPage,
    authToken,
    transactions,
    monthScope,
    selectedMonthKey,
    typeFilter,
    categoryFilter,
    recurringOnly,
    search,
    sortBy,
    sortAsc,
    page,
  ]);

  const activeServerPage = canUseServerPage ? serverPage : null;
  const totalCount = activeServerPage
    ? activeServerPage.total
    : localFilteredAndSorted.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const visibleItems = useMemo(() => {
    if (activeServerPage) return activeServerPage.items;
    const start = (safePage - 1) * PAGE_SIZE;
    return localFilteredAndSorted.slice(start, start + PAGE_SIZE);
  }, [activeServerPage, localFilteredAndSorted, safePage]);

  const handleSortToggle = (field: LedgerSortField) => {
    setPage(1);
    if (sortBy === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(field);
      setSortAsc(field === "category" || field === "type");
    }
  };

  return {
    pageSize: PAGE_SIZE,
    search,
    setSearch: (val: string) => {
      setPage(1);
      setSearch(val);
    },
    typeFilter,
    setTypeFilter: (t: "ALL" | TransactionType) => {
      setPage(1);
      setTypeFilter(t);
    },
    categoryFilter,
    setCategoryFilter: (c: "ALL" | TransactionCategory) => {
      setPage(1);
      setCategoryFilter(c);
    },
    recurringOnly,
    toggleRecurring: () => {
      setPage(1);
      setRecurringOnly((v) => !v);
    },
    monthScope,
    setMonthScope: (s: "selected" | "all") => {
      setPage(1);
      setMonthScope(s);
    },
    totalCount,
    totalPages,
    safePage,
    setPage,
    visibleItems,
    handleSortToggle,
  };
}
