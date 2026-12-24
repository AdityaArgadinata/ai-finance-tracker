"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  HandCoins,
  Pencil,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import {
  createDebt,
  deleteDebt,
  recordDebtPayment,
  toggleDebtStatus,
  updateDebt,
} from "@/app/actions/debts";
import { RupiahInput } from "@/app/components/CustomSelect";
import { IosModal } from "@/app/components/IosModal";
import { DatePicker } from "@/app/components/DatePicker";
import { TransactionSubmitButton } from "@/app/components/TransactionSubmitButton";
import type { DebtDirection, DebtItemView, DebtSummary } from "@/lib/debt";
import { formatCurrency } from "@/lib/utils";

const dueDateFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
  year: "numeric",
});

type DirectionFilter = "all" | DebtDirection;
type StatusFilter = "open" | "paid" | "all";

function formatDueBadge(item: DebtItemView): { label: string; tone: "overdue" | "due-soon" | "neutral" } | null {
  if (!item.due_date || item.status === "paid" || item.daysUntilDue === null) return null;
  if (item.daysUntilDue < 0) {
    const days = Math.abs(item.daysUntilDue);
    return { label: `${days}d overdue`, tone: "overdue" };
  }
  if (item.daysUntilDue === 0) return { label: "Due today", tone: "due-soon" };
  if (item.daysUntilDue <= 3) return { label: `Due in ${item.daysUntilDue}d`, tone: "due-soon" };
  return { label: `Due ${dueDateFmt.format(new Date(`${item.due_date}T00:00:00+07:00`))}`, tone: "neutral" };
}

export function DebtManager({
  summary,
  missingTable,
}: {
  summary: DebtSummary;
  missingTable: boolean;
}) {
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<DebtItemView | null | undefined>(undefined);
  const [selectedDebt, setSelectedDebt] = useState<DebtItemView | null>(null);
  const [formDirection, setFormDirection] = useState<DebtDirection>("payable");
  const [formAmount, setFormAmount] = useState("");
  const [formPaidAmount, setFormPaidAmount] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [paying, setPaying] = useState<DebtItemView | null>(null);
  const [deleting, setDeleting] = useState<DebtItemView | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ message: string; error?: boolean }>();

  const openAddModal = (defaultDirection: DebtDirection = "payable") => {
    setFormDirection(defaultDirection);
    setFormAmount("");
    setFormPaidAmount("");
    setEditing(null);
  };

  const openEditModal = (item: DebtItemView) => {
    setFormDirection(item.direction);
    setFormAmount(String(item.amount));
    setFormPaidAmount(String(item.paid_amount));
    setEditing(item);
  };

  const openPayModal = (item: DebtItemView) => {
    setPayAmount(String(item.remaining));
    setPaying(item);
  };

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return summary.items.filter((item) => {
      if (directionFilter !== "all" && item.direction !== directionFilter) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (query) {
        const hay = `${item.person} ${item.note}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [summary.items, directionFilter, statusFilter, search]);

  const handleToggleStatus = async (item: DebtItemView, nextStatus: "paid" | "open") => {
    setBusyId(item.id);
    setNotice(undefined);
    const data = new FormData();
    data.set("id", String(item.id));
    data.set("status", nextStatus);
    const result = await toggleDebtStatus(data);
    setBusyId(null);
    if (result.error) {
      setNotice({ message: result.error, error: true });
    } else {
      setNotice({
        message: nextStatus === "paid" ? `Marked ${item.person} as paid.` : `Reopened ${item.person}.`,
      });
    }
  };

  return (
    <>
      <section className="page-heading">
        <div>
          <h1>Debt</h1>
        </div>
        <button className="add-transaction" onClick={() => openAddModal("payable")}>
          <Plus /> Add debt
        </button>
      </section>

      {missingTable && (
        <div className="debt-notice error" role="alert">
          <span>
            Table <code>user_debts</code> is not set up in Supabase yet. Run the SQL migration first to save debt records.
          </span>
        </div>
      )}

      {notice && (
        <div className={`debt-notice${notice.error ? " error" : ""}`} role="status">
          <span>{notice.message}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice(undefined)}>
            <X />
          </button>
        </div>
      )}

      <section className="debt-summary-grid" aria-label="Debt overview">
        <article className="debt-summary-card">
          <div className="debt-summary-head">
            <span>I owe</span>
            <i className="debt-summary-icon payable">
              <ArrowUpRight />
            </i>
          </div>
          <strong className="payable">{formatCurrency(summary.totalPayableOpen)}</strong>
          <small>
            {summary.payableOpenCount === 0
              ? "No active debts"
              : `${summary.payableOpenCount} active ${summary.payableOpenCount === 1 ? "person" : "records"}`}
          </small>
        </article>

        <article className="debt-summary-card">
          <div className="debt-summary-head">
            <span>Owed to me</span>
            <i className="debt-summary-icon receivable">
              <ArrowDownLeft />
            </i>
          </div>
          <strong className="receivable">{formatCurrency(summary.totalReceivableOpen)}</strong>
          <small>
            {summary.receivableOpenCount === 0
              ? "Nobody owes you"
              : `${summary.receivableOpenCount} active ${summary.receivableOpenCount === 1 ? "person" : "records"}`}
          </small>
        </article>

        <article className="debt-summary-card">
          <div className="debt-summary-head">
            <span>Net position</span>
            <i className="debt-summary-icon">
              <Scale />
            </i>
          </div>
          <strong className={summary.netPosition >= 0 ? "receivable" : "payable"}>
            {summary.netPosition > 0 ? "+ " : summary.netPosition < 0 ? "− " : ""}
            {formatCurrency(Math.abs(summary.netPosition))}
          </strong>
          <small>
            {summary.overdueCount > 0
              ? `${summary.overdueCount} overdue · ${summary.paidCount} paid`
              : `${summary.openCount} open · ${summary.paidCount} paid`}
          </small>
        </article>
      </section>

      <section className="debt-board">
        <div className="debt-toolbar">
          <div className="debt-filter-groups">
            <div className="debt-pill-group" role="tablist" aria-label="Filter by direction">
              <button
                type="button"
                className={directionFilter === "all" ? "active" : ""}
                onClick={() => setDirectionFilter("all")}
              >
                All
              </button>
              <button
                type="button"
                className={directionFilter === "payable" ? "active" : ""}
                onClick={() => setDirectionFilter("payable")}
              >
                I owe
              </button>
              <button
                type="button"
                className={directionFilter === "receivable" ? "active" : ""}
                onClick={() => setDirectionFilter("receivable")}
              >
                Owed to me
              </button>
            </div>

            <div className="debt-pill-group" role="tablist" aria-label="Filter by status">
              <button
                type="button"
                className={statusFilter === "open" ? "active" : ""}
                onClick={() => setStatusFilter("open")}
              >
                Open ({summary.openCount})
              </button>
              <button
                type="button"
                className={statusFilter === "paid" ? "active" : ""}
                onClick={() => setStatusFilter("paid")}
              >
                Paid ({summary.paidCount})
              </button>
              <button
                type="button"
                className={statusFilter === "all" ? "active" : ""}
                onClick={() => setStatusFilter("all")}
              >
                All
              </button>
            </div>
          </div>

          <label className="debt-search">
            <Search />
            <input
              type="search"
              placeholder="Search person or note…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </div>

        {filtered.length > 0 ? (
          <div className="debt-list debt-compact-list">
            {filtered.map((item) => {
              const dueBadge = formatDueBadge(item);
              const isPayable = item.direction === "payable";
              const isPaid = item.status === "paid";
              const dateText = item.due_date
                ? `Due ${dueDateFmt.format(new Date(`${item.due_date}T00:00:00+07:00`))}`
                : `Added ${dueDateFmt.format(new Date(item.created_at))}`;
              const subParts = [isPayable ? "I owe" : "Owed to me"];
              if (item.note) subParts.push(item.note);
              subParts.push(dateText);

              return (
                <button
                  type="button"
                  className={`debt-compact-row${isPaid ? " paid" : ""}`}
                  key={item.id}
                  onClick={() => setSelectedDebt(item)}
                >
                  <div className="debt-compact-left">
                    <div className="debt-compact-title">
                      <strong>{item.person}</strong>
                      {isPaid ? (
                        <span className="debt-compact-tag paid">Paid</span>
                      ) : dueBadge && dueBadge.tone !== "neutral" ? (
                        <span className={`debt-compact-tag ${dueBadge.tone}`}>{dueBadge.label}</span>
                      ) : null}
                    </div>
                    <small>{subParts.join(" · ")}</small>
                  </div>

                  <div className="debt-compact-right">
                    <div className="debt-compact-amount">
                      <strong className={isPaid ? "paid" : item.direction}>
                        {formatCurrency(isPaid ? item.amount : item.remaining)}
                      </strong>
                      {!isPaid && item.paid_amount > 0 && (
                        <small>{item.progressPercent}% paid</small>
                      )}
                    </div>
                    <ChevronRight className="debt-compact-chevron" aria-hidden="true" />
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="debt-empty">
            <HandCoins />
            <strong>
              {summary.items.length === 0 ? "No debt records yet" : "No matching records"}
            </strong>
            <p>
              {summary.items.length === 0
                ? "Track money you owe others and money others owe you in one place."
                : "Try changing the filter or search query."}
            </p>
          </div>
        )}
      </section>

      <IosModal
        open={Boolean(selectedDebt)}
        data={selectedDebt}
        onClose={() => setSelectedDebt(null)}
        ariaLabelledBy="debt-detail-title"
      >
        {(item) => {
          if (!item) return null;
          const isPaid = item.status === "paid";
          const isPayable = item.direction === "payable";
          return (
            <div className="tx-detail-sheet">
              <header>
                <h2 id="debt-detail-title">{item.person}</h2>
                <button type="button" aria-label="Close" onClick={() => setSelectedDebt(null)}>
                  <X />
                </button>
              </header>

              <div className="tx-detail-amount">
                <strong className={isPaid ? "" : isPayable ? "expense" : "income"}>
                  {formatCurrency(isPaid ? item.amount : item.remaining)}
                </strong>
                <span>
                  {isPayable ? "I owe" : "Owed to me"} · {isPaid ? "Paid" : "Open"}
                  {!isPaid && item.paid_amount > 0 ? ` · of ${formatCurrency(item.amount)}` : ""}
                </span>
              </div>

              {!isPaid && item.paid_amount > 0 && (
                <div className="debt-progress" style={{ marginTop: 12 }}>
                  <div className="debt-progress-track">
                    <div
                      className={`debt-progress-bar ${item.direction}`}
                      style={{ width: `${item.progressPercent}%` }}
                    />
                  </div>
                  <div className="debt-progress-meta">
                    <span>Paid {formatCurrency(item.paid_amount)}</span>
                    <span>{item.progressPercent}%</span>
                  </div>
                </div>
              )}

              <dl className="tx-detail-meta">
                <div>
                  <dt>{item.due_date ? "Due date" : "Added"}</dt>
                  <dd>
                    {item.due_date
                      ? dueDateFmt.format(new Date(`${item.due_date}T00:00:00+07:00`))
                      : dueDateFmt.format(new Date(item.created_at))}
                  </dd>
                </div>
                {item.note && (
                  <div>
                    <dt>Note</dt>
                    <dd>{item.note}</dd>
                  </div>
                )}
              </dl>

              <div className="debt-detail-primary-actions">
                {!isPaid ? (
                  <>
                    <button
                      type="button"
                      className="tx-detail-edit"
                      onClick={() => {
                        const target = item;
                        setSelectedDebt(null);
                        openPayModal(target);
                      }}
                    >
                      <Wallet /> Pay
                    </button>
                    <button
                      type="button"
                      className="debt-detail-secondary-btn"
                      disabled={busyId === item.id}
                      onClick={async () => {
                        const target = item;
                        setSelectedDebt(null);
                        await handleToggleStatus(target, "paid");
                      }}
                    >
                      <Check /> Settled
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="debt-detail-secondary-btn full"
                    disabled={busyId === item.id}
                    onClick={async () => {
                      const target = item;
                      setSelectedDebt(null);
                      await handleToggleStatus(target, "open");
                    }}
                  >
                    <RotateCcw /> Reopen
                  </button>
                )}
              </div>

              <div className="tx-detail-actions">
                <button
                  type="button"
                  className="tx-detail-delete"
                  onClick={() => {
                    const target = item;
                    setSelectedDebt(null);
                    setDeleting(target);
                  }}
                >
                  <Trash2 /> Delete
                </button>
                <button
                  type="button"
                  className="debt-detail-secondary-btn"
                  onClick={() => {
                    const target = item;
                    setSelectedDebt(null);
                    openEditModal(target);
                  }}
                >
                  <Pencil /> Edit
                </button>
              </div>
            </div>
          );
        }}
      </IosModal>

      <IosModal
        open={editing !== undefined}
        data={editing}
        onClose={() => setEditing(undefined)}
        ariaLabelledBy="debt-form-title"
      >
        {(currentEditing) => (
          <form
            action={async (formData) => {
              setNotice(undefined);
              const result = currentEditing ? await updateDebt(formData) : await createDebt(formData);
              if (result.error) {
                setNotice({ message: result.error, error: true });
                return;
              }
              setEditing(undefined);
              setNotice({ message: currentEditing ? "Debt updated." : "Debt added." });
            }}
          >
            <header>
              <h2 id="debt-form-title">{currentEditing ? "Edit debt" : "Add debt"}</h2>
              <button type="button" aria-label="Close" onClick={() => setEditing(undefined)}>
                <X />
              </button>
            </header>

            {currentEditing && <input type="hidden" name="id" value={currentEditing.id} />}
            <input type="hidden" name="direction" value={formDirection} />

            <div className="debt-direction-toggle" role="group" aria-label="Debt direction">
              <button
                type="button"
                className={formDirection === "payable" ? "active payable" : ""}
                onClick={() => setFormDirection("payable")}
              >
                <strong>I owe</strong>
                <small>Saya hutang ke orang</small>
              </button>
              <button
                type="button"
                className={formDirection === "receivable" ? "active receivable" : ""}
                onClick={() => setFormDirection("receivable")}
              >
                <strong>Owed to me</strong>
                <small>Orang hutang ke saya</small>
              </button>
            </div>

            <label>
              <span>{formDirection === "payable" ? "Who do you owe?" : "Who owes you?"}</span>
              <input
                required
                maxLength={100}
                name="person"
                placeholder="e.g. Budi"
                defaultValue={currentEditing?.person ?? ""}
              />
            </label>

            <label>
              <span>Total amount</span>
              <RupiahInput
                name="amount"
                value={formAmount}
                onChange={setFormAmount}
                placeholder="100.000"
              />
            </label>

            {currentEditing && (
              <label>
                <span>Already paid</span>
                <RupiahInput
                  name="paid_amount"
                  value={formPaidAmount}
                  onChange={setFormPaidAmount}
                  placeholder="0"
                  required={false}
                />
              </label>
            )}

            <label>
              <span>Due date (optional)</span>
              <DatePicker
                key={currentEditing ? `due-${currentEditing.id}` : "due-new"}
                name="due_date"
                defaultValue={currentEditing?.due_date ?? ""}
                placeholder="No due date"
                clearable
                variant="modal"
                ariaLabel="Due date"
              />
            </label>

            <label>
              <span>Note (optional)</span>
              <input
                maxLength={200}
                name="note"
                placeholder="e.g. Split dinner bill"
                defaultValue={currentEditing?.note ?? ""}
              />
            </label>

            <div className="transaction-modal-actions">
              <button type="button" onClick={() => setEditing(undefined)}>
                Cancel
              </button>
              <TransactionSubmitButton>
                {currentEditing ? "Save changes" : "Save debt"}
              </TransactionSubmitButton>
            </div>
          </form>
        )}
      </IosModal>

      <IosModal
        open={Boolean(paying)}
        data={paying}
        onClose={() => setPaying(null)}
        ariaLabelledBy="pay-debt-title"
      >
        {(currentPaying) =>
          currentPaying ? (
            <form
              action={async (formData) => {
                setNotice(undefined);
                const result = await recordDebtPayment(formData);
                if (result.error) {
                  setNotice({ message: result.error, error: true });
                  return;
                }
                setPaying(null);
                setNotice({ message: `Payment recorded for ${currentPaying.person}.` });
              }}
            >
              <header>
                <h2 id="pay-debt-title">Record payment</h2>
                <button type="button" aria-label="Close" onClick={() => setPaying(null)}>
                  <X />
                </button>
              </header>

              <div className="debt-modal-meta">
                <strong>{currentPaying.person}</strong>
                <span>
                  {currentPaying.direction === "payable" ? "I owe" : "Owed to me"} · Remaining{" "}
                  {formatCurrency(currentPaying.remaining)}
                </span>
              </div>

              <input type="hidden" name="id" value={currentPaying.id} />

              <label>
                <span>Payment amount</span>
                <RupiahInput
                  name="payment_amount"
                  value={payAmount}
                  onChange={setPayAmount}
                  placeholder="100.000"
                />
              </label>

              <div className="transaction-modal-actions">
                <button type="button" onClick={() => setPaying(null)}>
                  Cancel
                </button>
                <TransactionSubmitButton>Record payment</TransactionSubmitButton>
              </div>
            </form>
          ) : null
        }
      </IosModal>

      <IosModal
        open={Boolean(deleting)}
        data={deleting}
        onClose={() => setDeleting(null)}
        ariaLabelledBy="delete-debt-title"
      >
        {(currentDeleting) =>
          currentDeleting ? (
            <form
              className="delete-transaction-modal"
              action={async (formData) => {
                setNotice(undefined);
                const result = await deleteDebt(formData);
                if (result.error) {
                  setNotice({ message: result.error, error: true });
                  return;
                }
                setDeleting(null);
                setNotice({ message: `Deleted debt for ${currentDeleting.person}.` });
              }}
            >
              <header>
                <h2 id="delete-debt-title">Delete debt?</h2>
                <button type="button" aria-label="Close" onClick={() => setDeleting(null)}>
                  <X />
                </button>
              </header>
              <p>
                <strong>{currentDeleting.person}</strong>
                <span>
                  {currentDeleting.direction === "payable" ? "I owe" : "Owed to me"} ·{" "}
                  {formatCurrency(currentDeleting.amount)}
                </span>
                This action cannot be undone.
              </p>
              <input type="hidden" name="id" value={currentDeleting.id} />
              <div className="transaction-modal-actions">
                <button type="button" onClick={() => setDeleting(null)}>
                  Cancel
                </button>
                <TransactionSubmitButton>Delete debt</TransactionSubmitButton>
              </div>
            </form>
          ) : null
        }
      </IosModal>
    </>
  );
}
