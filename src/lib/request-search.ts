// بحث اللوحة الرئيسية عن طلبات شركة بالاسم:
// مطابقة جزئية أثناء الكتابة، متسامحة مع صيغ العربية الشائعة
// (الهمزات، ة/ه، ي/ى، المسافات الزائدة، وجود/غياب «شركة» و«ال»).

export function normalizeArabicSearchText(value: string): string {
  const cleaned = value
    .normalize("NFKC")
    // إزالة التشكيل والتطويل
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .toLowerCase()
    // إبقاء الحروف والأرقام والمسافات فقط
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  return cleaned
    .split(" ")
    .filter(Boolean)
    // «شركة» وحدها لا تميّز اسماً عن آخر
    .filter((token) => token !== "شركه")
    .map((token) => {
      let value = token;
      // «والقواس» ← «قواس»، و«الرياح» ← «رياح»
      if (value.length > 4) value = value.replace(/^وال/, "");
      if (value.length > 3) value = value.replace(/^ال/, "");
      return value;
    })
    .join(" ");
}

export type SearchableRequest = {
  companyName?: string | null;
  company?: { name: string } | null;
};

// كل كلمة مكتوبة لازم تظهر جزئياً داخل الاسم،
// ويكفي أن تطابق اسم الشركة المسجل أو اسم الشركة المرتبطة.
export function matchesCompanySearch(
  query: string,
  names: ReadonlyArray<string | null | undefined>,
): boolean {
  const queryTokens = normalizeArabicSearchText(query)
    .split(" ")
    .filter(Boolean);
  if (!queryTokens.length) return true;

  return names.some((name) => {
    if (!name) return false;
    const normalizedName = normalizeArabicSearchText(name);
    if (!normalizedName) return false;
    return queryTokens.every((token) => normalizedName.includes(token));
  });
}

export function requestMatchesSearch(
  query: string,
  request: SearchableRequest,
): boolean {
  return matchesCompanySearch(query, [
    request.companyName,
    request.company?.name,
  ]);
}
