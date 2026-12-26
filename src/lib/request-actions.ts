// قواعد ظهور إجراءات الطلب، مشتركة بين اللوحة الرئيسية وصفحة الطلبات
// حتى تبقى نتيجة البحث بنفس أزرار البطاقة الأصلية وشروطها.
export function isRequestManageable(status: string): boolean {
  return !["PAID", "REJECTED", "CANCELLED"].includes(status);
}

export function canRejectRequest(
  status: string,
  paymentsCount: number,
): boolean {
  return status === "PENDING" && paymentsCount === 0;
}

export function scheduleActionLabel(
  appointmentAt: string | null,
): "تحديد موعد" | "تغيير الموعد" {
  return appointmentAt ? "تغيير الموعد" : "تحديد موعد";
}
