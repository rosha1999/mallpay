// ترتيب قائمة الطلبات الجديدة في اللوحة الرئيسية:
// طلبات شركة «الرياح والقواس» مثبتة دائماً في الأعلى،
// وبعدها بقية الطلبات من الأقدم (فوق) إلى الأحدث (جوه).

export type OrderableRequest = {
  id?: string;
  createdAt: Date | string;
  companyName?: string | null;
  company?: { name: string } | null;
};

const PINNED_COMPANY_TOKENS: ReadonlyArray<readonly [string, string]> = [
  ["رياح", "قواس"],
  // صيغة كتابة شائعة بالخطأ لنفس الاسم
  ["رياخ", "قواس"],
];

function normalizeCompanyName(name: string): string[] {
  const cleaned = name
    .normalize("NFKC")
    // إزالة التشكيل والتطويل
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    // إبقاء الحروف والأرقام والمسافات فقط
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  const tokens = cleaned
    .split(" ")
    .filter(Boolean)
    // «و» وحدها بين الكلمتين لا تغيّر الاسم
    .filter((token) => token !== "و")
    .map((token, index) => {
      let value = token;
      // «والقواس» / «ولقواس» / «وقواس» ← «قواس»
      if (index > 0) value = value.replace(/^و/, "");
      // إزالة «ال» التعريف من أول الكلمة
      value = value.replace(/^ال/, "");
      // «لقواس» بعد إزالة الواو قد تبقى بلام زائدة
      if (index > 0) value = value.replace(/^ل(?=قواس$)/, "");
      return value;
    });

  // «شركة الرياح والقواس» ← «الرياح والقواس»
  if (tokens[0] === "شركه" || tokens[0] === "شركة") tokens.shift();
  return tokens;
}

export function isPinnedCompanyName(name: string | null | undefined): boolean {
  if (!name) return false;
  const tokens = normalizeCompanyName(name);
  if (tokens.length < 2) return false;
  return PINNED_COMPANY_TOKENS.some(
    ([first, second]) => tokens[0] === first && tokens[1] === second,
  );
}

export function isPinnedRequest(request: OrderableRequest): boolean {
  return (
    isPinnedCompanyName(request.companyName) ||
    isPinnedCompanyName(request.company?.name)
  );
}

function createdAtTime(value: Date | string): number {
  const time = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isNaN(time) ? 0 : time;
}

export function compareRequestsForDashboard(
  a: OrderableRequest,
  b: OrderableRequest,
): number {
  const pinnedDifference =
    Number(isPinnedRequest(b)) - Number(isPinnedRequest(a));
  if (pinnedDifference !== 0) return pinnedDifference;

  // القديم فوق والجديد جوه، داخل المثبتة وداخل البقية على حد سواء
  const dateDifference = createdAtTime(a.createdAt) - createdAtTime(b.createdAt);
  if (dateDifference !== 0) return dateDifference;

  return (a.id ?? "").localeCompare(b.id ?? "");
}

export function sortRequestsForDashboard<T extends OrderableRequest>(
  rows: readonly T[],
): T[] {
  return [...rows].sort(compareRequestsForDashboard);
}
