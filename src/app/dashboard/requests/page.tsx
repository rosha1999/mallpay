"use client";

import { useEffect, useState } from "react";
import { formatBaghdadDateTime, formatBaghdadRequestAge } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import RequestActions from "@/components/RequestActions";
import RequestStatusBadge from "@/components/RequestStatusBadge";

type Row = {
  id: string;
  reference: string;
  amount: string;
  dueAt: string | null;
  appointmentAt: string | null;
  createdAt: string;
  note: string | null;
  representativeName: string | null;
  representativePhone: string | null;
  representativeNote: string | null;
  status: string;
  companyName: string | null;
  company: { name: string } | null;
  mall: { name: string } | null;
  payments: { amount: string }[];
};
type RequestPage = { rows: Row[]; total: number; page: number; pageCount: number };
type Mall = { id: string; name: string };
type RequestBox = { key: string; title: string; rows: Row[] };

async function fetchRequests(status: string, page: number): Promise<RequestPage> {
  const params = new URLSearchParams({ page: String(page) });
  if (status !== "ALL") params.set("status", status);
  const response = await fetch(`/api/requests?${params}`);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "تعذر تحميل الطلبات");
  return data as RequestPage;
}

export default function Requests() {
  const [rows, setRows] = useState<Row[]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const statusFilter = "PENDING";
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [totalRows, setTotalRows] = useState(0);
  const [loading, setLoading] = useState(true);
  const [malls, setMalls] = useState<Mall[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetchRequests(statusFilter, page)
      .then((data) => {
        if (active) {
          setRows(data.rows);
          setTotalRows(data.total);
          setPageCount(data.pageCount);
          setPage(data.page);
        }
      })
      .catch((reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error ? reason.message : "تعذر تحميل الطلبات",
          );
        if (active) setRows([]);
        if (active) {
          setTotalRows(0);
          setPageCount(1);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, page]);
  useEffect(() => {
    let active = true;
    fetch("/api/malls")
      .then((response) => (response.ok ? response.json() : []))
      .then((data: Mall[]) => {
        if (active && Array.isArray(data)) setMalls(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const money = (value: string | number) => `${formatMoney(value)} د.ع`;
  const paidAmount = (row: Row) =>
    row.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);

  async function refresh() {
    setLoading(true);
    try {
      const data = await fetchRequests(statusFilter, page);
      setRows(data.rows);
      setTotalRows(data.total);
      setPageCount(data.pageCount);
      setPage(data.page);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر تحديث الطلبات");
      setRows([]);
      setTotalRows(0);
      setPageCount(1);
    } finally {
      setLoading(false);
    }
  }

  function changePage(nextPage: number) {
    setRows([]);
    setError("");
    setLoading(true);
    setPage(nextPage);
  }

  function renderRow(row: Row, showMall: boolean) {
    return (
      <tr
        key={row.id}
        className={`status-${row.status.toLowerCase()}`}
      >
        <td>
          {row.reference.slice(0, 8)}
          <div className="muted" style={{ fontSize: 11 }}>
            اندز {formatBaghdadRequestAge(row.createdAt)}
          </div>
        </td>
        <td>
          <span className="company-name">{row.companyName ?? row.company?.name ?? "غير محدد"}</span>
        </td>
        <td>
          {row.representativeName && (
            <div style={{ fontWeight: 600 }}>{row.representativeName}</div>
          )}
          {row.representativePhone && (
            <div className="muted" style={{ fontSize: 12 }}>
              <span dir="ltr">{row.representativePhone}</span>
            </div>
          )}
          {row.representativeNote && (
            <div className="muted" style={{ fontSize: 11 }}>
              {row.representativeNote}
            </div>
          )}
          {!row.representativeName &&
            !row.representativePhone &&
            !row.representativeNote && <span className="muted">—</span>}
        </td>
        {showMall && <td>{row.mall?.name ?? "غير محدد"}</td>}
        <td>{money(row.amount)}</td>
        <td>{money(paidAmount(row))}</td>
        <td>
          {row.appointmentAt
            ? formatBaghdadDateTime(row.appointmentAt)
            : "لم يحدد بعد"}
        </td>
        <td>
          <RequestStatusBadge status={row.status} />
        </td>
        <td>
          <RequestActions
            row={{
              id: row.id,
              companyLabel:
                row.companyName ?? row.company?.name ?? "غير محدد",
              amount: row.amount,
              dueAt: row.dueAt,
              appointmentAt: row.appointmentAt,
              note: row.note,
              representativeNote: row.representativeNote,
              status: row.status,
              payments: row.payments,
            }}
            disabled={loading}
            onChanged={refresh}
            onNotice={(message) => {
              setNotice(message);
              setError("");
            }}
            onError={(message) => {
              setError(message);
              if (message) setNotice("");
            }}
          />
        </td>
      </tr>
      );
  }

  const boxes: RequestBox[] = malls.map((mall) => ({
    key: mall.id,
    title: `طلبات ${mall.name}`,
    rows: rows.filter((row) => row.mall?.name === mall.name),
  }));
  {
    const known = new Set(malls.map((mall) => mall.name));
    const extraNames = Array.from(
      new Set(
        rows
          .map((row) => row.mall?.name)
          .filter(
            (name): name is string =>
              Boolean(name) && !known.has(name as string),
          ),
      ),
    );
    for (const name of extraNames)
      boxes.push({
        key: `extra-${name}`,
        title: `طلبات ${name}`,
        rows: rows.filter((row) => row.mall?.name === name),
      });
    const unassigned = rows.filter((row) => !row.mall);
    if (unassigned.length)
      boxes.push({
        key: "unassigned",
        title: "طلبات بدون مول محدد",
        rows: unassigned,
      });
  }

  return (
    <>
      <h2 className="title">الطلبات الجديدة</h2>
      <p className="muted">راجع المبلغ أولاً، ثم حدّد موعد الاستلام بنفسك.</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="muted" role="status">
          {notice}
        </p>
      )}
      {loading ? (
        <section className="panel">
          <div className="tablewrap">
            <table className="reqtable">
              <colgroup>
                <col style={{ width: "6%" }} />
                <col style={{ width: "17%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "8%" }} />
                <col style={{ width: "16%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th>رقم الطلب</th>
                  <th>الشركة</th>
                  <th>المول</th>
                  <th>المندوب</th>
                  <th>المطلوب</th>
                  <th>المدفوع</th>
                  <th>موعد الاستلام</th>
                  <th>الحالة</th>
                  <th>الإجراء</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={9} style={{ textAlign: "center", padding: 30 }}>
                    جارٍ تحميل الطلبات…
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ) : malls.length ? (
        <div className="mallgrid" style={{ gridTemplateColumns: "1fr" }}>
          {boxes.map((box) => (
            <section className="panel" key={box.key}>
              <div className="panelhead">
                <h2>{box.title}</h2>
              </div>
              <div
                className="tablewrap"
                style={{ maxHeight: "none", overflowY: "visible" }}
              >
                <table className="reqtable">
                  <colgroup>
                    <col style={{ width: "7%" }} />
                    <col style={{ width: "19%" }} />
                    <col style={{ width: "15%" }} />
                    <col style={{ width: "11%" }} />
                    <col style={{ width: "10%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "8%" }} />
                    <col style={{ width: "18%" }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>رقم الطلب</th>
                      <th>الشركة</th>
                      <th>المندوب</th>
                      <th>المطلوب</th>
                      <th>المدفوع</th>
                      <th>موعد الاستلام</th>
                      <th>الحالة</th>
                      <th>الإجراء</th>
                    </tr>
                  </thead>
                  <tbody>
                    {box.rows.map((row) => renderRow(row, false))}
                    {!box.rows.length && (
                      <tr>
                        <td
                          colSpan={8}
                          style={{ textAlign: "center", padding: 30 }}
                        >
                          لا توجد طلبات مطابقة لهذا المول
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section className="panel">
          <div className="tablewrap">
            <table className="reqtable">
              <colgroup>
                <col style={{ width: "6%" }} />
                <col style={{ width: "17%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "8%" }} />
                <col style={{ width: "16%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th>رقم الطلب</th>
                  <th>الشركة</th>
                  <th>المول</th>
                  <th>المندوب</th>
                  <th>المطلوب</th>
                  <th>المدفوع</th>
                  <th>موعد الاستلام</th>
                  <th>الحالة</th>
                  <th>الإجراء</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => renderRow(row, true))}
                {!rows.length && (
                  <tr>
                    <td colSpan={9} style={{ textAlign: "center", padding: 30 }}>
                      لا توجد طلبات في هذه الحالة
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {pageCount > 1 && (
        <nav className="pagination" aria-label="صفحات الطلبات">
          <button
            className="btn secondary"
            type="button"
            disabled={loading || page <= 1}
            onClick={() => changePage(page - 1)}
          >
            السابق
          </button>
          <span aria-current="page">
            صفحة {page} من {pageCount} · {totalRows} طلباً
          </span>
          <button
            className="btn secondary"
            type="button"
            disabled={loading || page >= pageCount}
            onClick={() => changePage(page + 1)}
          >
            التالي
          </button>
        </nav>
      )}

    </>
  );
}
