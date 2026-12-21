import { z } from "zod";

const MAX_AMOUNT_CENTS = 99_999_999_999_999n;

export function toCents(value: unknown): bigint | null {
  const raw = value === null || value === undefined ? "" : String(value);
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) return null;

  const cents =
    BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
  return cents > 0n && cents <= MAX_AMOUNT_CENTS ? cents : null;
}

export function fromCents(cents: bigint): string {
  const whole = cents / 100n;
  const fraction = (cents % 100n).toString().padStart(2, "0");
  return `${whole}.${fraction}`;
}

export function remainingBalanceCents(
  amount: unknown,
  payments: unknown[],
): bigint | null {
  const total = toCents(amount);
  if (total === null) return null;

  let paid = 0n;
  for (const payment of payments) {
    const cents = toCents(payment);
    if (cents === null) return null;
    paid += cents;
  }
  return total > paid ? total - paid : 0n;
}

export const moneyAmountSchema = z
  .union([z.number().finite(), z.string().max(15)])
  .transform((value) => {
    const cents = toCents(value);
    return cents === null ? null : fromCents(cents);
  })
  .refine((value): value is string => value !== null, {
    message: "أدخل مبلغاً موجباً بدقتين عشريتين كحد أقصى",
  });

// Display formatting for Iraqi dinar amounts: Latin digits with a dot as
// the thousands separator, exactly as the owner asked (100.000, 1.000.000).
// A fraction, when present, follows a comma (123,45) so it can never be
// confused with a thousands group. Stored/calculated values never change.
function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatMoney(value: unknown): string {
  const raw =
    typeof value === "number"
      ? Number.isFinite(value)
        ? value.toFixed(2)
        : ""
      : String(value ?? "").trim();
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match) return raw || "0";
  const whole = match[2].replace(/^0+(?=\d)/, "");
  const fraction = (match[3] ?? "").replace(/0+$/, "");
  return `${match[1]}${groupThousands(whole)}${fraction ? `,${fraction}` : ""}`;
}

const ARABIC_INDIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const EASTERN_ARABIC_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

function normalizeDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (digit) => {
    const arabic = ARABIC_INDIC_DIGITS.indexOf(digit);
    return String(
      arabic >= 0 ? arabic : EASTERN_ARABIC_DIGITS.indexOf(digit),
    );
  });
}

// Turns what the user typed/pasted in an amount field (1.000.000, 100.000,
// 1,000,000, Arabic digits, or a decimal fraction such as 123,45 / 123.45)
// into the plain decimal string the server already accepts (1000000,
// 123.45). Returns "" for empty or unusable input.
export function parseMoneyInput(value: string): string {
  const cleaned = normalizeDigits(value).replace(/[\s٬]/g, "");
  if (!cleaned) return "";

  const commaParts = cleaned.split(",");
  if (commaParts.length === 2) {
    const [wholePart, fractionPart] = commaParts;
    const wholeDigits = wholePart.replace(/\./g, "");
    if (/^\d+$/.test(wholeDigits) && /^\d{1,2}$/.test(fractionPart)) {
      return `${wholeDigits.replace(/^0+(?=\d)/, "")}.${fractionPart}`;
    }
    if (
      /^\d+$/.test(wholeDigits) &&
      /^\d{3,}$/.test(fractionPart) &&
      (wholePart.includes(".") || wholeDigits.length > 3)
    ) {
      return `${wholeDigits.replace(/^0+(?=\d)/, "")}.${fractionPart.slice(0, 2)}`;
    }
  }
  const withoutCommas = cleaned.replace(/,/g, "");

  const dotParts = withoutCommas.split(".");
  if (dotParts.length === 1) {
    return /^\d+$/.test(dotParts[0])
      ? dotParts[0].replace(/^0+(?=\d)/, "")
      : "";
  }
  const last = dotParts[dotParts.length - 1];
  const head = dotParts.slice(0, -1);
  // A final group of 1-2 digits is a fraction (123.45); a final group of
  // exactly 3 digits is a thousands group (100.000 means 100000).
  if (
    /^\d{1,2}$/.test(last) &&
    head.every((part) => /^\d+$/.test(part))
  ) {
    const whole = head.join("").replace(/^0+(?=\d)/, "") || "0";
    return `${whole}.${last}`;
  }
  const digits = dotParts.join("");
  return /^\d+$/.test(digits) ? digits.replace(/^0+(?=\d)/, "") : "";
}

// Formats an amount field while typing: 1000000 shows as 1.000.000 and a
// fraction shows after a comma (123,45). Pair with parseMoneyInput before
// validating or sending the value.
export function formatMoneyInput(value: string): string {
  const cleaned = normalizeDigits(value).replace(/[\s٬]/g, "");
  if (!cleaned) return "";
  const parsed = parseMoneyInput(cleaned);
  if (!parsed) return "";
  const [whole, fraction] = parsed.split(".");
  const grouped = groupThousands(whole);
  if (fraction !== undefined) return `${grouped},${fraction}`;
  if (cleaned.endsWith(",")) return `${grouped},`;
  if (cleaned.endsWith(".")) return `${grouped}.`;
  return grouped;
}
