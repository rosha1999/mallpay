import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { sortRequestsForDashboard } from "@/lib/request-order";
import DashboardRequestSearch, {
  type DashboardRequestGroup,
  type DashboardRequestRow,
} from "./DashboardRequestSearch";
import { formatMoney } from "@/lib/money";
export const dynamic = "force-dynamic";
const money = (n: number) => `${formatMoney(n)} د.ع`;
const latestFor = (where: Prisma.PaymentRequestWhereInput) =>
  prisma.paymentRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      company: true,
      mall: true,
      payments: { select: { amount: true } },
    },
  });
// الطلبات الجديدة باللوحة الرئيسية: «الرياح والقواس» مثبتة بالأعلى دائماً،
// وبعدها القديم فوق والجديد جوه.
const pendingFor = async (where: Prisma.PaymentRequestWhereInput) =>
  sortRequestsForDashboard(
    await prisma.paymentRequest.findMany({
      where,
      orderBy: { createdAt: "asc" },
      include: {
        company: true,
        mall: true,
        payments: { select: { amount: true } },
      },
    }),
  );
type RequestRow = Awaited<ReturnType<typeof latestFor>>[number];
// تحويل صف الطلب لبيانات بسيطة تمر لمكوّن البحث بالواجهة
const toRow = (r: RequestRow): DashboardRequestRow => ({
  id: r.id,
  companyName: r.companyName,
  linkedCompanyName: r.company?.name ?? null,
  mallName: r.mall?.name ?? null,
  amount: r.amount.toString(),
  dueAt: r.dueAt?.toISOString() ?? null,
  appointmentAt: r.appointmentAt?.toISOString() ?? null,
  note: r.note,
  representativeNote: r.representativeNote,
  payments: r.payments.map((payment) => ({
    amount: payment.amount.toString(),
  })),
  createdAt: r.createdAt.toISOString(),
  status: r.status,
  representativeName: r.representativeName,
  representativePhone: r.representativePhone,
});
const toGroup = (
  key: string,
  title: string,
  rows: RequestRow[],
  showMall: boolean,
  emptyText: string,
): DashboardRequestGroup => ({
  key,
  title,
  rows: rows.map(toRow),
  showMall,
  emptyText,
});
export default async function Dashboard() {
  const [requests, companies, malls, payments, pending, mallList] =
    await Promise.all([
      prisma.paymentRequest.aggregate({
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.company.count(),
      prisma.mall.count(),
      prisma.payment.aggregate({ _sum: { amount: true } }),
      prisma.paymentRequest.count({ where: { status: "PENDING" } }),
      prisma.mall.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
    ]);
  let groups: DashboardRequestGroup[];
  if (mallList.length) {
    const [perMall, unassigned] = await Promise.all([
      Promise.all(
        mallList.map((m) => pendingFor({ mallId: m.id, status: "PENDING" })),
      ),
      pendingFor({ mallId: null, status: "PENDING" }),
    ]);
    groups = mallList.map((m, i) =>
      toGroup(
        m.id,
        `طلبات ${m.name}`,
        perMall[i],
        false,
        "لا توجد طلبات جديدة لهذا المول",
      ),
    );
    if (unassigned.length) {
      groups.push(
        toGroup(
          "unassigned",
          "طلبات بدون مول محدد",
          unassigned,
          false,
          "لا توجد طلبات جديدة",
        ),
      );
    }
  } else {
    groups = [
      toGroup(
        "all",
        "طلبات التسديد الجديدة",
        await pendingFor({ status: "PENDING" }),
        true,
        "لا توجد طلبات جديدة حتى الآن",
      ),
    ];
  }
  const [completed, cancelled] = await Promise.all([
    latestFor({
      status: { in: ["APPROVED", "RESCHEDULED", "PAID"] },
    }),
    latestFor({ status: { in: ["REJECTED", "CANCELLED"] } }),
  ]);
  const archiveGroups: DashboardRequestGroup[] = [
    toGroup(
      "completed",
      "الطلبات المكتملة",
      completed,
      true,
      "لا توجد طلبات مكتملة حتى الآن",
    ),
    toGroup(
      "cancelled",
      "الطلبات الملغية",
      cancelled,
      true,
      "لا توجد طلبات ملغية حتى الآن",
    ),
  ];
  const paid = Number(payments._sum.amount || 0),
    requested = Number(requests._sum.amount || 0);
  return (
    <>
      <section className="cards">
        <div className="card">
          <span className="metric-icon">▣</span>
          <div className="metric-label">إجمالي الطلبات</div>
          <div className="metric">{requests._count._all}</div>
        </div>
        <div className="card">
          <span
            className="metric-icon"
            style={{ background: "#e1f8ed", color: "#159768" }}
          >
            ▦
          </span>
          <div className="metric-label">مواعيد قيد الانتظار</div>
          <div className="metric">{pending}</div>
        </div>
        <div className="card">
          <span
            className="metric-icon"
            style={{ background: "#fff0d9", color: "#bd7808" }}
          >
            ▤
          </span>
          <div className="metric-label">إجمالي المبالغ المطلوبة</div>
          <div className="metric" style={{ fontSize: 19 }}>
            {money(requested)}
          </div>
        </div>
        <div className="card">
          <span
            className="metric-icon"
            style={{ background: "#eee8ff", color: "#7650cf" }}
          >
            ✓
          </span>
          <div className="metric-label">إجمالي المبالغ المستلمة</div>
          <div className="metric" style={{ fontSize: 19 }}>
            {money(paid)}
          </div>
        </div>
      </section>
      <DashboardRequestSearch groups={groups} archiveGroups={archiveGroups}>
        <section className="panel">
          <div className="panelhead">
            <h2>إجراءات سريعة</h2>
          </div>
          <div className="quick">
            <a href="/dashboard/requests">
              <span>📝</span>
              <div>
                <b>طلبات التسديد</b>
                <span className="muted">مراجعة وتحديث الطلبات</span>
              </div>
            </a>
            <a href="/dashboard/companies">
              <span>🏢</span>
              <div>
                <b>الشركات</b>
                <span className="muted">ملفات الشركات وسجلها المالي</span>
              </div>
            </a>
            <a href="/dashboard/malls">
              <span>🏬</span>
              <div>
                <b>المولات</b>
                <span className="muted">إدارة المولات</span>
              </div>
            </a>
            <a href="/dashboard/reports">
              <span>📊</span>
              <div>
                <b>التقارير</b>
                <span className="muted">تصفية وتصدير CSV</span>
              </div>
            </a>
          </div>
          <div
            className="cards"
            style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}
          >
            <div>
              <div className="metric-label">الشركات</div>
              <div className="metric">{companies}</div>
            </div>
            <div>
              <div className="metric-label">المولات</div>
              <div className="metric">{malls}</div>
            </div>
          </div>
        </section>
      </DashboardRequestSearch>
    </>
  );
}
