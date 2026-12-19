/**
 * Vietnamese number-to-words converter (chuẩn Kế toán / Hành chính Việt Nam).
 * Handles: 0, negative numbers, "linh", "mốt", "lăm", "không trăm", nghìn/triệu/tỷ.
 */

const DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];

function readThreeDigits(n: number, full: boolean): string {
  const hundreds = Math.floor(n / 100);
  const tens = Math.floor((n % 100) / 10);
  const ones = n % 10;
  const parts: string[] = [];

  if (full || hundreds > 0) {
    parts.push(`${DIGITS[hundreds]} trăm`);
  }

  if (tens > 1) {
    parts.push(`${DIGITS[tens]} mươi`);
    if (ones === 1) parts.push("mốt");
    else if (ones === 5) parts.push("lăm");
    else if (ones > 0) parts.push(DIGITS[ones]);
  } else if (tens === 1) {
    parts.push("mười");
    if (ones === 5) parts.push("lăm");
    else if (ones > 0) parts.push(DIGITS[ones]);
  } else if (ones > 0) {
    if (full || hundreds > 0) parts.push("linh");
    parts.push(DIGITS[ones]);
  }

  return parts.join(" ");
}

export function numberToVietnameseWords(rawInput: number | string): string {
  let num: number;
  if (typeof rawInput === "number") {
    num = rawInput;
  } else {
    const cleaned = rawInput
      .replace(/[₫đvndVNĐ\s]/g, "")
      .replace(/\.(?=\d{3}(\D|$))/g, "")
      .replace(/,/g, ".");
    num = Number(cleaned);
  }
  if (!Number.isFinite(num)) return "";

  const isNeg = num < 0;
  const intPart = Math.floor(Math.abs(num) + 1e-9);
  if (intPart === 0) return "Không";

  const units = ["", "nghìn", "triệu", "tỷ", "nghìn tỷ", "triệu tỷ"];
  const groups: number[] = [];
  let tmp = intPart;
  while (tmp > 0) {
    groups.push(tmp % 1000);
    tmp = Math.floor(tmp / 1000);
  }

  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (g === 0) continue;
    const isFirst = parts.length === 0;
    const text = readThreeDigits(g, !isFirst);
    const unit = units[i] ?? "";
    parts.push(unit ? `${text} ${unit}` : text);
  }

  const joined = `${isNeg ? "âm " : ""}${parts.join(" ").trim()}`;
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

export function numberToVndWords(rawInput: number | string, withChan = true): string {
  const words = numberToVietnameseWords(rawInput);
  if (!words) return "";
  return withChan ? `${words} đồng chẵn` : `${words} đồng`;
}
