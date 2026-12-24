"use client";

import { createElement, useMemo, useRef, useState } from "react";
import { CustomSelect, RupiahInput, type SelectOption } from "@/app/components/CustomSelect";
import { DatePicker, isoToWibDateTimeValue } from "@/app/components/DatePicker";
import { DismissibleDetails } from "@/app/components/DismissibleDetails";
import { IosModal } from "@/app/components/IosModal";
import { TransactionSubmitButton } from "@/app/components/TransactionSubmitButton";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Download, Ellipsis, ListFilter, Pencil, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { createTransaction, deleteTransaction, importTransactions, updateTransaction } from "@/app/actions/transactions";
import { getCategoryIcon } from "@/lib/category-icon";
import type { Transaction } from "@/lib/supabase";
import { formatCurrency, translateCategory } from "@/lib/utils";

const PAGE_SIZE = 10;
const STANDARD_CATEGORIES = ["Cafe", "Date", "Makanan & Minuman", "Rokok", "Transportasi", "Belanja", "Skincare", "Laundry", "Tagihan & Utilitas", "Hiburan", "Kesehatan", "Pendidikan", "Gaji", "Investasi", "Bisnis", "Lain-lain"];
const date = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function TransactionsTable({
  transactions,
  initialCategory = "",
  initialStartDate = "",
  initialEndDate = "",
  initialOpenAdd = false,
}: {
  transactions: Transaction[];
  initialCategory?: string;
  initialStartDate?: string;
  initialEndDate?: string;
  initialOpenAdd?: boolean;
}) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [category, setCategory] = useState(initialCategory);
  const [showFilters, setShowFilters] = useState(Boolean(initialCategory || initialStartDate || initialEndDate));
  const [editing, setEditing] = useState<Transaction | null | undefined>(initialOpenAdd ? null : undefined);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [formCategory, setFormCategory] = useState("Makanan & Minuman");
  const [formType, setFormType] = useState<"pengeluaran" | "pemasukan">("pengeluaran");
  const [formAmount, setFormAmount] = useState("");
  const [deleting, setDeleting] = useState<Transaction | null>(null);

  const openAddTransaction = () => {
    setFormCategory("Makanan & Minuman");
    setFormType("pengeluaran");
    setFormAmount("");
    setEditing(null);
  };

  const openEditTransaction = (tx: Transaction) => {
    setFormCategory(tx.kategori);
    setFormType(tx.jenis === "pemasukan" ? "pemasukan" : "pengeluaran");
    setFormAmount(String(tx.nominal));
    setEditing(tx);
  };
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<{ message: string; error?: boolean }>();
  const fileInput = useRef<HTMLInputElement>(null);
  const [now] = useState(() => new Date());
  const categories = useMemo(() => [...new Set(transactions.map((tx) => tx.kategori))].sort(), [transactions]);
  const availableCategories = useMemo(() => [...new Set([...STANDARD_CATEGORIES, ...categories])], [categories]);

  const filterCategoryOptions = useMemo<SelectOption[]>(
    () => [
      { value: "", label: "All categories" },
      ...categories.map((value) => ({
        value,
        label: translateCategory(value),
        icon: createElement(getCategoryIcon(value)),
      })),
    ],
    [categories],
  );

  const modalCategoryOptions = useMemo<SelectOption[]>(
    () =>
      availableCategories.map((value) => ({
        value,
        label: translateCategory(value),
        icon: createElement(getCategoryIcon(value)),
      })),
    [availableCategories],
  );

  const modalTypeOptions = useMemo<SelectOption[]>(
    () => [
      { value: "pengeluaran", label: "Expense", icon: <span className="oy-select-dot expense" /> },
      { value: "pemasukan", label: "Income", icon: <span className="oy-select-dot income" /> },
    ],
    [],
  );
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      const transactionDate = new Date(tx.created_at);
      if (startDate && transactionDate < new Date(`${startDate}T00:00:00`)) return false;
      if (endDate && transactionDate > new Date(`${endDate}T23:59:59.999`)) return false;
      if (category && tx.kategori !== category) return false;
      if (q) {
        const hay = `${tx.item} ${tx.kategori} ${translateCategory(tx.kategori)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, startDate, endDate, category, search]);

  const filteredTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.jenis === "pemasukan") income += tx.nominal;
      else expense += tx.nominal;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  const hasActiveFilters = Boolean(search.trim() || startDate || endDate || category);
  const totalPages = Math.max(Math.ceil(filtered.length / PAGE_SIZE), 1);
  const start = (page - 1) * PAGE_SIZE;
  const rows = filtered.slice(start, start + PAGE_SIZE);
  const changeFilter = (setter: (value: string) => void, value: string) => { setter(value); setPage(1); };
  const clearFilters = () => { setSearch(""); setStartDate(""); setEndDate(""); setCategory(""); setPage(1); };
  const importFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setNotice(undefined);
    const data = new FormData();
    data.set("file", file);
    try {
      const result = await importTransactions(data);
      setNotice(result.error ? { message: result.error, error: true } : { message: `${result.count} transactions imported${result.skipped ? `, ${result.skipped} skipped` : ""}.` });
      if (result.count) router.refresh();
    } catch {
      setNotice({ message: "Import failed. Please try again.", error: true });
    } finally {
      setImporting(false);
      event.target.value = "";
    }
  };

  return (
    <>
    <section className="page-heading">
      <div><h1>Transactions</h1></div>
      <button className="add-transaction" onClick={openAddTransaction}><Plus /> Add transaction</button>
    </section>
    <section className="transactions-card">
      <div className="transactions-toolbar">
        <input ref={fileInput} type="file" onChange={importFile} style={{ display: "none" }} />
        <div className="excel-actions">
          <button onClick={() => location.assign("/api/transactions/export")}><Download /> Export</button>
          <button disabled={importing} onClick={() => fileInput.current?.click()}><Upload /> {importing ? "Importing…" : "Import"}</button>
        </div>
        {notice && <p className={`import-notice${notice.error ? " error" : ""}`}>{notice.message}</p>}
        <div className="tx-toolbar-right">
          <label className="tx-search">
            <Search aria-hidden="true" />
            <input
              type="search"
              placeholder="Search transactions…"
              aria-label="Search transactions"
              value={search}
              onChange={(event) => changeFilter(setSearch, event.target.value)}
            />
            {search && (
              <button
                type="button"
                className="tx-search-clear"
                aria-label="Clear search"
                onClick={() => changeFilter(setSearch, "")}
              >
                <X />
              </button>
            )}
          </label>
          <button className={`filter-toggle${showFilters ? " active" : ""}`} aria-expanded={showFilters} aria-controls="transaction-filters" onClick={() => setShowFilters((value) => !value)}>
            <ListFilter /> Filter
          </button>
          <DismissibleDetails className="tx-overflow-menu">
            <summary aria-label="More actions">
              <Ellipsis />
            </summary>
            <div className="tx-overflow-popover">
              <button type="button" onClick={() => location.assign("/api/transactions/export")}>
                <Download /> Export Excel
              </button>
              <button type="button" disabled={importing} onClick={() => fileInput.current?.click()}>
                <Upload /> {importing ? "Importing…" : "Import Excel"}
              </button>
            </div>
          </DismissibleDetails>
        </div>
      </div>
      <div className={`filter-panel${showFilters ? " open" : ""}`} aria-hidden={!showFilters} inert={!showFilters}>
      <div className="filter-panel-inner">
      <div className="table-filters" id="transaction-filters">
        <label><span>From</span><DatePicker value={startDate} max={endDate || undefined} placeholder="Start date" clearable variant="filter" ariaLabel="From date" onChange={(next) => changeFilter(setStartDate, next)} /></label>
        <label><span>To</span><DatePicker value={endDate} min={startDate || undefined} placeholder="End date" clearable variant="filter" ariaLabel="To date" onChange={(next) => changeFilter(setEndDate, next)} /></label>
        <div className="oy-field"><span className="oy-field-label">Category</span><CustomSelect value={category} options={filterCategoryOptions} variant="filter" ariaLabel="Filter by category" onChange={(next) => changeFilter(setCategory, next)} /></div>
        {(startDate || endDate || category) && <button className="clear-filters" onClick={clearFilters}><X /> Clear</button>}
      </div>
      </div>
      </div>
      {hasActiveFilters && (
        <div className="tx-summary-bar" role="status" aria-live="polite">
          <span className="tx-summary-count">
            <b>{filtered.length}</b> {filtered.length === 1 ? "result" : "results"}
          </span>
          <div className="tx-summary-figures">
            {filteredTotals.income > 0 && (
              <span className="positive">In +{formatCurrency(filteredTotals.income)}</span>
            )}
            {filteredTotals.expense > 0 && (
              <span className="negative">Out −{formatCurrency(filteredTotals.expense)}</span>
            )}
            <span className={filteredTotals.net >= 0 ? "positive" : "negative"}>
              Net {filteredTotals.net < 0 ? "−" : ""}
              {formatCurrency(Math.abs(filteredTotals.net))}
            </span>
          </div>
        </div>
      )}
      <div className="transactions-head"><span>Date</span><span>Description</span><span>Category</span><span>Type</span><span>Amount</span><span /></div>
      {rows.map((tx) => (
        <div
          className="transaction-row clickable"
          key={tx.id}
          role="button"
          tabIndex={0}
          onClick={() => setSelectedTx(tx)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setSelectedTx(tx);
            }
          }}
        >
          <time>{date.format(new Date(tx.created_at))}</time>
          <strong>{tx.item}</strong>
          <span>{translateCategory(tx.kategori)}</span>
          <span className="tx-mobile-sub">
            {translateCategory(tx.kategori)} · {date.format(new Date(tx.created_at))}
          </span>
          <span className={`type ${tx.jenis}`}>{tx.jenis}</span>
          <b className={tx.jenis === "pemasukan" ? "income" : "expense"}>
            {tx.jenis === "pemasukan" ? "+ " : "− "}
            {formatCurrency(tx.nominal)}
          </b>
          <ChevronRight className="tx-mobile-chevron" aria-hidden="true" />
          <span className="transaction-actions">
            <button
              type="button"
              aria-label={`Edit ${tx.item}`}
              onClick={(event) => {
                event.stopPropagation();
                openEditTransaction(tx);
              }}
            >
              <Pencil />
            </button>
            <button
              type="button"
              aria-label={`Delete ${tx.item}`}
              onClick={(event) => {
                event.stopPropagation();
                setDeleting(tx);
              }}
            >
              <Trash2 />
            </button>
          </span>
        </div>
      ))}
      {!rows.length && <div className="empty-transactions">No transactions yet.</div>}
      <footer className="table-pagination">
        <span>Showing <b>{filtered.length ? `${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)}` : "0"}</b> of {filtered.length}</span>
        <div className="pagination-controls">
          <button aria-label="Previous page" disabled={page === 1} onClick={() => setPage((value) => value - 1)}><ChevronLeft /></button>
          <strong><small>Page</small>{page} <i>/</i> {totalPages}</strong>
          <button aria-label="Next page" disabled={page === totalPages} onClick={() => setPage((value) => value + 1)}><ChevronRight /></button>
        </div>
      </footer>
      <IosModal
        open={Boolean(selectedTx)}
        data={selectedTx}
        onClose={() => setSelectedTx(null)}
        ariaLabelledBy="tx-detail-title"
      >
        {(tx) =>
          tx ? (
            <div className="tx-detail-sheet">
              <header>
                <h2 id="tx-detail-title">{tx.item}</h2>
                <button type="button" aria-label="Close" onClick={() => setSelectedTx(null)}>
                  <X />
                </button>
              </header>

              <div className="tx-detail-amount">
                <strong className={tx.jenis === "pemasukan" ? "income" : "expense"}>
                  {tx.jenis === "pemasukan" ? "+ " : "− "}
                  {formatCurrency(tx.nominal)}
                </strong>
                <span>{tx.jenis === "pemasukan" ? "Income" : "Expense"}</span>
              </div>

              <dl className="tx-detail-meta">
                <div>
                  <dt>Category</dt>
                  <dd>{translateCategory(tx.kategori)}</dd>
                </div>
                <div>
                  <dt>Date</dt>
                  <dd>{date.format(new Date(tx.created_at))}</dd>
                </div>
              </dl>

              <div className="tx-detail-actions">
                <button
                  type="button"
                  className="tx-detail-delete"
                  onClick={() => {
                    const target = tx;
                    setSelectedTx(null);
                    setDeleting(target);
                  }}
                >
                  <Trash2 /> Delete
                </button>
                <button
                  type="button"
                  className="tx-detail-edit"
                  onClick={() => {
                    const target = tx;
                    setSelectedTx(null);
                    openEditTransaction(target);
                  }}
                >
                  <Pencil /> Edit
                </button>
              </div>
            </div>
          ) : null
        }
      </IosModal>

      <IosModal
        open={editing !== undefined}
        data={editing}
        onClose={() => setEditing(undefined)}
        ariaLabelledBy="transaction-form-title"
      >
        {(currentEditing) => (
          <form
            action={async (formData) => {
              if (currentEditing) await updateTransaction(formData);
              else await createTransaction(formData);
              setEditing(undefined);
            }}
          >
            <header>
              <h2 id="transaction-form-title">{currentEditing ? "Edit transaction" : "Add transaction"}</h2>
              <button type="button" aria-label="Close" onClick={() => setEditing(undefined)}>
                <X />
              </button>
            </header>
            {currentEditing && <input type="hidden" name="id" value={currentEditing.id} />}
            <label>
              <span>Date</span>
              <DatePicker
                key={currentEditing ? `edit-${currentEditing.id}` : "new-tx"}
                name="created_at"
                includeTime
                required
                variant="modal"
                ariaLabel="Transaction date"
                defaultValue={isoToWibDateTimeValue(currentEditing ? currentEditing.created_at : now.toISOString())}
              />
            </label>
            <label>
              <span>Description</span>
              <input required maxLength={150} name="item" defaultValue={currentEditing?.item} />
            </label>
            <div className="oy-field">
              <span className="oy-field-label">Category</span>
              <CustomSelect
                name="kategori"
                value={formCategory}
                options={modalCategoryOptions}
                ariaLabel="Transaction category"
                onChange={setFormCategory}
              />
            </div>
            <div className="oy-field">
              <span className="oy-field-label">Type</span>
              <CustomSelect
                name="jenis"
                value={formType}
                options={modalTypeOptions}
                ariaLabel="Transaction type"
                onChange={(next) => setFormType(next === "pemasukan" ? "pemasukan" : "pengeluaran")}
              />
            </div>
            <label>
              <span>Amount</span>
              <RupiahInput
                name="nominal"
                value={formAmount}
                onChange={setFormAmount}
                placeholder="50.000"
              />
            </label>
            <div className="transaction-modal-actions">
              <button type="button" onClick={() => setEditing(undefined)}>
                Cancel
              </button>
              <TransactionSubmitButton>Save transaction</TransactionSubmitButton>
            </div>
          </form>
        )}
      </IosModal>
      <IosModal
        open={Boolean(deleting)}
        data={deleting}
        onClose={() => setDeleting(null)}
        ariaLabelledBy="delete-transaction-title"
      >
        {(currentDeleting) =>
          currentDeleting ? (
            <form
              className="delete-transaction-modal"
              action={async (formData) => {
                await deleteTransaction(formData);
                setDeleting(null);
              }}
            >
              <header>
                <h2 id="delete-transaction-title">Delete transaction?</h2>
                <button type="button" aria-label="Close" onClick={() => setDeleting(null)}>
                  <X />
                </button>
              </header>
              <p>
                <strong>{currentDeleting.item}</strong>
                <span>
                  {translateCategory(currentDeleting.kategori)} · {formatCurrency(currentDeleting.nominal)}
                </span>
                This action cannot be undone.
              </p>
              <input type="hidden" name="id" value={currentDeleting.id} />
              <div className="transaction-modal-actions">
                <button type="button" onClick={() => setDeleting(null)}>
                  Cancel
                </button>
                <TransactionSubmitButton>Delete transaction</TransactionSubmitButton>
              </div>
            </form>
          ) : null
        }
      </IosModal>
    </section>
    </>
  );
}
