"use client";

import { useState, type ReactNode } from "react";
import RequestStatusBadge from "@/components/RequestStatusBadge";
import { formatBaghdadDate, formatBaghdadRequestAge } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { matchesCompanySearch } from "@/lib/request-search";

export type DashboardRequestRow = {
  id: string;
  companyName: string | null;
  linkedCompanyName: string | null;
  mallName: string | null;
  amount: number;
  appointmentAt: string | null;
  createdAt: string;
  status: string;
  representativeName: string | null;
  representativePhone: string | null;
};

export type DashboardRequestGroup = {
  key: string;
  title: string;
  rows: DashboardRequestRow[];
  showMall: boolean;
  emptyText: string;
};

const money = (n: number) => `${formatMoney(n)} د.ع`;

function RequestsPanel({
  group,
  searching,
}: {
  group: DashboardRequestGroup;
  searching: boolean;
}) {
  // أثناء البحث يظهر عمود المول دائماً حتى تطلع تفاصيل الطلب كاملة
  const showMall = group.showMall || searching;
  return (
    <section className="panel">
      <div className="panelhead">
        <h2>{group.title}</h2>
        <a className="btn secondary" href="/dashboard/requests">
          عرض الكل
        </a>
      </div>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>الشركة</th>
              {showMall && <th>المول</th>}
              <th>المبلغ</th>
              <th>الموعد</th>
              <th>الحالة</th>
            </tr>
          </thead>
          <tbody>
            {group.rows.map((r) => (
              <tr key={r.id} className={`status-${r.status.toLowerCase()}`}>
                <td>
                  {r.companyName ?? r.linkedCompanyName ?? "غير محدد"}
                  <div className="muted" style={{ fontSize: 11 }}>
                    اندز {formatBaghdadRequestAge(r.createdAt)}
                  </div>
                  {(r.representativeName || r.representativePhone) && (
                    <div className="muted" style={{ fontSize: 11 }}>
                      {[r.representativeName, r.representativePhone]
                        .filter(Boolean)
                        .join(" — ")}
                    </div>
                  )}
                </td>
                {showMall && <td>{r.mallName ?? "غير محدد"}</td>}
                <td>{money(r.amount)}</td>
                <td>
                  {r.appointmentAt
                    ? formatBaghdadDate(r.appointmentAt)
                    : "بانتظار تحديد الموعد"}
                </td>
                <td>
                  <RequestStatusBadge status={r.status} />
                </td>
              </tr>
            ))}
            {!group.rows.length && (
              <tr>
                <td
                  colSpan={showMall ? 5 : 4}
                  style={{ textAlign: "center", padding: 30 }}
                >
                  {group.emptyText}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function DashboardRequestSearch({
  groups,
  archiveGroups,
  children,
}: {
  groups: DashboardRequestGroup[];
  archiveGroups: DashboardRequestGroup[];
  children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const searching = query.trim().length > 0;

  const filterGroups = (list: DashboardRequestGroup[]) =>
    list
      .map((group) => ({
        ...group,
        rows: group.rows.filter((r) =>
          matchesCompanySearch(query, [r.companyName, r.linkedCompanyName]),
        ),
      }))
      .filter((group) => group.rows.length > 0);

  const visibleGroups = searching ? filterGroups(groups) : groups;
  const visibleArchiveGroups = searching
    ? filterGroups(archiveGroups)
    : archiveGroups;
  const resultCount =
    visibleGroups.reduce((sum, g) => sum + g.rows.length, 0) +
    visibleArchiveGroups.reduce((sum, g) => sum + g.rows.length, 0);
  const noResults = searching && resultCount === 0;

  return (
    <>
      <section className="panel" style={{ marginTop: 0 }}>
        <div
          style={{
            display: "flex",
            gap: 10,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <label htmlFor="dashboard-company-search" style={{ fontWeight: 700 }}>
            🔍 بحث عن شركة
          </label>
          <input
            id="dashboard-company-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="اكتب اسم الشركة ويطلع طلبها بكامل تفاصيله"
            style={{
              flex: "1 1 260px",
              border: "1px solid #dce5f0",
              borderRadius: 9,
              padding: "11px 13px",
              background: "white",
              minWidth: 0,
            }}
          />
          {searching && (
            <button
              type="button"
              className="btn secondary"
              onClick={() => setQuery("")}
            >
              مسح البحث
            </button>
          )}
        </div>
        {searching && !noResults && (
          <div className="muted" style={{ marginTop: 8 }}>
            {resultCount === 1
              ? "طلع طلب واحد مطابق"
              : `طلعت ${resultCount} طلبات مطابقة`}
          </div>
        )}
      </section>
      {noResults ? (
        <section
          className="panel"
          style={{ textAlign: "center", padding: 36 }}
        >
          <div style={{ fontWeight: 700, marginBottom: 6 }}>
            ما لكينا طلب بهذا الاسم
          </div>
          <div className="muted" style={{ marginBottom: 14 }}>
            جرّب تكتب جزءاً من اسم الشركة، أو امسح البحث حتى ترجع كل الطلبات
          </div>
          <button
            type="button"
            className="btn secondary"
            onClick={() => setQuery("")}
          >
            مسح البحث وعرض الكل
          </button>
        </section>
      ) : (
        <>
          <div className="layout2">
            <div className="mallgrid">
              {visibleGroups.map((g) => (
                <RequestsPanel key={g.key} group={g} searching={searching} />
              ))}
            </div>
            {children}
          </div>
          {visibleArchiveGroups.length > 0 && (
            <div className="mallgrid" style={{ marginTop: 16 }}>
              {visibleArchiveGroups.map((g) => (
                <RequestsPanel key={g.key} group={g} searching={searching} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
