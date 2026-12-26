"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  dateTimeInputFromIso,
  dateTimeToIsoInBaghdad,
  todayInBaghdad,
} from "@/lib/dates";
import {
  formatMoney,
  formatMoneyInput,
  fromCents,
  parseMoneyInput,
  remainingBalanceCents,
  toCents,
} from "@/lib/money";
import { shouldRotatePaymentKey } from "@/lib/payment-retry";
import {
  canRejectRequest,
  isRequestManageable,
  scheduleActionLabel,
} from "@/lib/request-actions";

export type RequestActionRow = {
  id: string;
  companyLabel: string;
  amount: string;
  dueAt: string | null;
  appointmentAt: string | null;
  note: string | null;
  representativeNote: string | null;
  status: string;
  payments: { amount: string }[];
};

function useModalFocus(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const modal = ref.current;
    if (!open || !modal) return;

    const previous = document.activeElement;
    const focusable = () =>
      Array.from(
        modal.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
    (focusable()[0] ?? modal).focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) {
        event.preventDefault();
        modal!.focus();
        return;
      }
      if (
        !modal?.contains(document.activeElement) ||
        document.activeElement === modal
      ) {
        event.preventDefault();
        (event.shiftKey ? items[items.length - 1] : items[0]).focus();
      } else if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault();
        items[items.length - 1].focus();
      } else if (
        !event.shiftKey &&
        document.activeElement === items[items.length - 1]
      ) {
        event.preventDefault();
        items[0].focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus();
    };
  }, [open]);

  return ref;
}

const money = (value: string | number) => `${formatMoney(value)} د.ع`;

// إجراءات الطلب المشتركة: تحديد/تغيير الموعد، تسجيل دفعة، ورفض الطلب.
// تُستخدم باللوحة الرئيسية (ومنها نتيجة البحث) وبصفحة الطلبات بنفس
// الـAPI والتحقق والإشعارات، حتى لا يكون هناك مسار موازٍ.
export default function RequestActions({
  row,
  disabled = false,
  onChanged,
  onNotice,
  onError,
}: {
  row: RequestActionRow;
  disabled?: boolean;
  onChanged: () => Promise<void> | void;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState("");
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentRequestId, setPaymentRequestId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("CASH");
  const [payNotes, setPayNotes] = useState("");
  const [paymentKey, setPaymentKey] = useState("");
  const paymentKeyRef = useRef("");
  const [retryLocked, setRetryLocked] = useState(false);
  const remainingCents =
    remainingBalanceCents(
      row.amount,
      row.payments.map((payment) => payment.amount),
    ) ?? 0n;
  const remaining = fromCents(remainingCents);
  const payAmountCents = toCents(parseMoneyInput(payAmount));
  const paidAmount = row.payments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0,
  );
  const paymentModalRef = useModalFocus(paymentOpen, () =>
    setPaymentOpen(false),
  );
  const scheduleModalRef = useModalFocus(scheduleOpen, () =>
    setScheduleOpen(false),
  );

  function persistPaymentDraft(
    requestId: string,
    key: string,
    amount: string,
    method: string,
    notes: string,
    attempted = false,
  ) {
    try {
      sessionStorage.setItem(
        `mallpay:payment:${requestId}`,
        JSON.stringify({ key, amount, method, notes, attempted }),
      );
    } catch {
      // Keep the in-memory intent if tab storage is unavailable.
    }
  }

  function clearPaymentDraft(requestId: string) {
    try {
      sessionStorage.removeItem(`mallpay:payment:${requestId}`);
    } catch {
      // Storage can be unavailable in privacy-restricted browser contexts.
    }
  }

  function openSchedule() {
    const input = dateTimeInputFromIso(row.appointmentAt || row.dueAt);
    setDate(input.date);
    setTime(input.time || "10:00");
    setNote(row.note || "");
    setModalError("");
    setScheduleOpen(true);
  }

  function openPayment() {
    let saved: unknown;
    try {
      saved = JSON.parse(
        sessionStorage.getItem(`mallpay:payment:${row.id}`) || "null",
      );
    } catch {
      clearPaymentDraft(row.id);
    }
    if (
      saved &&
      typeof saved === "object" &&
      "key" in saved &&
      typeof saved.key === "string" &&
      "amount" in saved &&
      typeof saved.amount === "string" &&
      "method" in saved &&
      typeof saved.method === "string" &&
      "notes" in saved &&
      typeof saved.notes === "string"
    ) {
      paymentKeyRef.current = saved.key;
      setPaymentRequestId(row.id);
      setPaymentKey(saved.key);
      setPayAmount(formatMoney(saved.amount));
      setPayMethod(saved.method);
      setPayNotes(saved.notes);
      setRetryLocked("attempted" in saved && saved.attempted === true);
    } else if (paymentRequestId !== row.id || !paymentKeyRef.current) {
      const key = crypto.randomUUID();
      paymentKeyRef.current = key;
      setPaymentRequestId(row.id);
      setPayAmount("");
      setPayMethod("CASH");
      setPayNotes("");
      setPaymentKey(key);
      setRetryLocked(false);
      persistPaymentDraft(row.id, key, "", "CASH", "");
    }
    setModalError("");
    setPaymentOpen(true);
  }

  async function reject() {
    const reason = window.prompt("سبب رفض الطلب؟");
    if (!reason || reason.trim().length < 2) return;
    setBusy(true);
    onError("");
    try {
      const response = await fetch(`/api/requests/${row.id}/reject`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر رفض الطلب");
      onNotice("تم رفض الطلب وتسجيل السبب.");
      await onChanged();
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "تعذر رفض الطلب");
    } finally {
      setBusy(false);
    }
  }

  async function recordPayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentKey) return;
    if (
      payAmountCents === null ||
      payAmountCents <= 0n ||
      payAmountCents > remainingCents
    ) {
      setModalError("مبلغ الدفعة يتجاوز الرصيد المتبقي.");
      return;
    }
    setBusy(true);
    setRetryLocked(true);
    setModalError("");
    persistPaymentDraft(
      row.id,
      paymentKeyRef.current,
      parseMoneyInput(payAmount),
      payMethod,
      payNotes,
      true,
    );
    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: row.id,
          idempotencyKey: paymentKey,
          amount: parseMoneyInput(payAmount),
          method: payMethod,
          notes: payNotes || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (shouldRotatePaymentKey(response.status, data.code)) {
          const nextKey = crypto.randomUUID();
          paymentKeyRef.current = nextKey;
          setPaymentKey(nextKey);
          setRetryLocked(false);
          persistPaymentDraft(
            row.id,
            nextKey,
            parseMoneyInput(payAmount),
            payMethod,
            payNotes,
          );
        }
        throw new Error(data.error || "تعذر تسجيل الدفعة");
      }
      setPaymentOpen(false);
      clearPaymentDraft(row.id);
      setPaymentRequestId("");
      paymentKeyRef.current = "";
      setPaymentKey("");
      setPayAmount("");
      setPayNotes("");
      onNotice("تم تسجيل الدفعة. إعادة المحاولة بنفس المفتاح لن تكررها.");
      await onChanged();
    } catch (reason) {
      setModalError(
        reason instanceof Error ? reason.message : "تعذر تسجيل الدفعة",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveSchedule() {
    if (!date || !time) return;
    const appointmentAt = dateTimeToIsoInBaghdad(date, time);
    if (!appointmentAt || new Date(appointmentAt).getTime() <= Date.now()) {
      setModalError("اختر موعداً صحيحاً في المستقبل بتوقيت بغداد.");
      return;
    }
    setBusy(true);
    setModalError("");
    try {
      const response = await fetch(`/api/requests/${row.id}/schedule`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentAt,
          note,
          status: row.appointmentAt ? "RESCHEDULED" : "APPROVED",
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "تعذر حفظ الموعد");
      setScheduleOpen(false);
      onNotice(data.message || "تم حفظ الموعد.");
      await onChanged();
    } catch (reason) {
      setModalError(
        reason instanceof Error ? reason.message : "تعذر حفظ الموعد",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!isRequestManageable(row.status)) return null;

  return (
    <>
      <div className="tableactions">
        <button
          className="btn secondary"
          disabled={busy || disabled}
          onClick={openSchedule}
        >
          {scheduleActionLabel(row.appointmentAt)}
        </button>
        <button
          className="btn secondary"
          disabled={busy || disabled}
          onClick={openPayment}
        >
          تسجيل دفعة
        </button>
        {row.status === "PENDING" && row.payments.length > 0 && (
          <span className="muted">لا يمكن الرفض بعد استلام دفعة</span>
        )}
        {canRejectRequest(row.status, row.payments.length) && (
          <button
            className="btn secondary"
            disabled={busy || disabled}
            onClick={() => void reject()}
          >
            رفض
          </button>
        )}
      </div>

      {paymentOpen && (
        <div className="modalback">
          <section
            ref={paymentModalRef}
            className="panel modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`payment-title-${uid}`}
            tabIndex={-1}
          >
            <form onSubmit={(event) => void recordPayment(event)}>
              <h2 id={`payment-title-${uid}`}>تسجيل دفعة</h2>
              <p className="muted">
                {row.companyLabel} · المطلوب {money(row.amount)} · المدفوع{" "}
                {money(paidAmount)} · المتبقي {money(remaining)}
              </p>
              {modalError && (
                <p className="error" role="alert">
                  {modalError}
                </p>
              )}
              <div className="formgrid">
                <div className="field">
                  <label htmlFor={`payment-amount-${uid}`}>
                    مبلغ الدفعة (د.ع)
                  </label>
                  <input
                    id={`payment-amount-${uid}`}
                    type="text"
                    inputMode="decimal"
                    placeholder="مثال: 1.000.000"
                    value={payAmount}
                    disabled={retryLocked}
                    onChange={(event) => {
                      const formatted = formatMoneyInput(event.target.value);
                      setPayAmount(formatted);
                      persistPaymentDraft(
                        row.id,
                        paymentKeyRef.current,
                        parseMoneyInput(formatted),
                        payMethod,
                        payNotes,
                      );
                    }}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor={`payment-method-${uid}`}>طريقة الدفع</label>
                  <select
                    id={`payment-method-${uid}`}
                    value={payMethod}
                    disabled={retryLocked}
                    onChange={(event) => {
                      setPayMethod(event.target.value);
                      persistPaymentDraft(
                        row.id,
                        paymentKeyRef.current,
                        parseMoneyInput(payAmount),
                        event.target.value,
                        payNotes,
                      );
                    }}
                  >
                    <option value="CASH">نقداً</option>
                    <option value="BANK_TRANSFER">تحويل مصرفي</option>
                    <option value="CARD">بطاقة</option>
                    <option value="OTHER">أخرى</option>
                  </select>
                </div>
                <div className="field" style={{ gridColumn: "1/-1" }}>
                  <label htmlFor={`payment-notes-${uid}`}>ملاحظات</label>
                  <textarea
                    id={`payment-notes-${uid}`}
                    value={payNotes}
                    disabled={retryLocked}
                    onChange={(event) => {
                      setPayNotes(event.target.value);
                      persistPaymentDraft(
                        row.id,
                        paymentKeyRef.current,
                        parseMoneyInput(payAmount),
                        payMethod,
                        event.target.value,
                      );
                    }}
                    rows={2}
                  />
                </div>
              </div>
              <div className="modalactions">
                <button
                  className="btn"
                  type="submit"
                  disabled={
                    busy ||
                    payAmountCents === null ||
                    payAmountCents <= 0n ||
                    payAmountCents > remainingCents
                  }
                >
                  {busy ? "جارٍ الحفظ…" : "حفظ الدفعة"}
                </button>
                <button
                  className="btn secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => setPaymentOpen(false)}
                >
                  إلغاء
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {scheduleOpen && (
        <div className="modalback">
          <section
            ref={scheduleModalRef}
            className="panel modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`schedule-title-${uid}`}
            tabIndex={-1}
          >
            <h2 id={`schedule-title-${uid}`}>تحديد موعد الاستلام</h2>
            <p className="muted">
              {row.companyLabel} · {money(row.amount)}
            </p>
            {row.representativeNote && (
              <p className="muted">
                ملاحظات المندوب: {row.representativeNote}
              </p>
            )}
            {modalError && (
              <p className="error" role="alert">
                {modalError}
              </p>
            )}
            <div className="formgrid">
              <div className="field">
                <label htmlFor={`schedule-date-${uid}`}>التاريخ</label>
                <input
                  id={`schedule-date-${uid}`}
                  type="date"
                  min={todayInBaghdad()}
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor={`schedule-time-${uid}`}>الوقت</label>
                <input
                  id={`schedule-time-${uid}`}
                  type="time"
                  value={time}
                  onChange={(event) => setTime(event.target.value)}
                  required
                />
              </div>
              <div className="field" style={{ gridColumn: "1/-1" }}>
                <label htmlFor={`schedule-note-${uid}`}>
                  ملاحظات اختيارية
                </label>
                <textarea
                  id={`schedule-note-${uid}`}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  rows={3}
                  placeholder="ملاحظات الموعد"
                />
              </div>
            </div>
            <div className="modalactions">
              <button
                className="btn"
                type="button"
                disabled={busy || !date || !time}
                onClick={() => void saveSchedule()}
              >
                {busy ? "جارٍ الحفظ…" : "اعتماد الموعد"}
              </button>
              <button
                className="btn secondary"
                type="button"
                disabled={busy}
                onClick={() => setScheduleOpen(false)}
              >
                إلغاء
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
