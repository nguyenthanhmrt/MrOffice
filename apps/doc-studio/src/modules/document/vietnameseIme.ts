export type VnImeMode = "off" | "telex" | "vni";

// Tone table: [base, sắc, huyền, hỏi, ngã, nặng]
const TONE_ROWS: string[] = [
  "aáàảãạ",
  "ăắằẳẵặ",
  "âấầẩẫậ",
  "eéèẻẽẹ",
  "êếềểễệ",
  "iíìỉĩị",
  "oóòỏõọ",
  "ôốồổỗộ",
  "ơớờởỡợ",
  "uúùủũụ",
  "ưứừửữự",
  "yýỳỷỹỵ",
];

const CHAR_TO_ROW_TONE = new Map<string, { row: number; tone: number; upper: boolean }>();
TONE_ROWS.forEach((rowStr, rowIdx) => {
  const chars = [...rowStr];
  chars.forEach((ch, toneIdx) => {
    CHAR_TO_ROW_TONE.set(ch, { row: rowIdx, tone: toneIdx, upper: false });
    CHAR_TO_ROW_TONE.set(ch.toUpperCase(), { row: rowIdx, tone: toneIdx, upper: true });
  });
});

function buildChar(row: number, tone: number, upper: boolean): string {
  const ch = [...TONE_ROWS[row]][tone];
  return upper ? ch.toUpperCase() : ch;
}

function findVowelIndices(chars: string[]): number[] {
  const res: number[] = [];
  for (let i = 0; i < chars.length; i++) {
    if (CHAR_TO_ROW_TONE.has(chars[i])) res.push(i);
  }
  return res;
}

function chooseToneTarget(chars: string[]): number {
  const vowels = findVowelIndices(chars);
  if (vowels.length === 0) return -1;
  if (vowels.length === 1) return vowels[0];

  // Prefer modified vowels (ă, â, ê, ô, ơ, ư)
  for (const idx of vowels) {
    const info = CHAR_TO_ROW_TONE.get(chars[idx])!;
    if ([1, 2, 4, 7, 8, 10].includes(info.row)) return idx;
  }

  // Handle "qu" / "gi" initial clusters
  if (vowels.length >= 2) {
    const first = chars[vowels[0]].toLowerCase();
    const prev = vowels[0] > 0 ? chars[vowels[0] - 1].toLowerCase() : "";
    if ((prev === "q" && first === "u") || (prev === "g" && first === "i")) {
      return vowels[1];
    }
  }

  // If word ends with a consonant after the last vowel, put tone on the last vowel (new orthography)
  const lastVowel = vowels[vowels.length - 1];
  if (lastVowel < chars.length - 1) return lastVowel;
  return vowels.length === 2 ? vowels[0] : vowels[1];
}

function applyTone(word: string, tone: number): string | null {
  const chars = [...word];
  const target = chooseToneTarget(chars);
  if (target < 0) return null;

  const info = CHAR_TO_ROW_TONE.get(chars[target])!;
  // If same tone already exists, remove tone (undo)
  const nextTone = info.tone === tone ? 0 : tone;
  if (tone === 0) {
    // Remove tone from any vowel in word
    let changed = false;
    for (let i = 0; i < chars.length; i++) {
      const ci = CHAR_TO_ROW_TONE.get(chars[i]);
      if (ci && ci.tone !== 0) {
        chars[i] = buildChar(ci.row, 0, ci.upper);
        changed = true;
      }
    }
    return changed ? chars.join("") : null;
  }

  // Clear tone from other vowels first
  for (let i = 0; i < chars.length; i++) {
    if (i !== target) {
      const ci = CHAR_TO_ROW_TONE.get(chars[i]);
      if (ci && ci.tone !== 0) {
        chars[i] = buildChar(ci.row, 0, ci.upper);
      }
    }
  }
  chars[target] = buildChar(info.row, nextTone, info.upper);
  return chars.join("");
}

function replaceLastRow(word: string, fromRows: number[], toRow: number): string | null {
  const chars = [...word];
  for (let i = chars.length - 1; i >= 0; i--) {
    const info = CHAR_TO_ROW_TONE.get(chars[i]);
    if (info && fromRows.includes(info.row)) {
      chars[i] = buildChar(toRow, info.tone, info.upper);
      return chars.join("");
    }
  }
  return null;
}

function toggleD(word: string): string | null {
  const chars = [...word];
  for (let i = chars.length - 1; i >= 0; i--) {
    if (chars[i] === "d") {
      chars[i] = "đ";
      return chars.join("");
    }
    if (chars[i] === "D") {
      chars[i] = "Đ";
      return chars.join("");
    }
  }
  return null;
}

/**
 * Given the Vietnamese word immediately before the caret and the newly typed single character,
 * returns the transformed word if IME transformed it, or `null` to insert the key normally.
 */
export function transformVietnameseWord(
  word: string,
  key: string,
  mode: VnImeMode
): string | null {
  if (mode === "off" || !word || key.length !== 1) return null;
  const k = key.toLowerCase();

  if (mode === "telex") {
    // Tones
    if (k === "s") return applyTone(word, 1);
    if (k === "f") return applyTone(word, 2);
    if (k === "r") return applyTone(word, 3);
    if (k === "x") return applyTone(word, 4);
    if (k === "j") return applyTone(word, 5);
    if (k === "z") return applyTone(word, 0);

    // Vowel & consonant modifiers
    if (k === "a") return replaceLastRow(word, [0, 1], 2); // a -> â
    if (k === "e") return replaceLastRow(word, [3], 4); // e -> ê
    if (k === "o") return replaceLastRow(word, [6, 8], 7); // o -> ô
    if (k === "d") return toggleD(word);
    if (k === "w") {
      // Check uo -> ươ, u -> ư, o -> ơ, a -> ă
      const chars = [...word];
      let changed = false;
      for (let i = chars.length - 1; i >= 0; i--) {
        const info = CHAR_TO_ROW_TONE.get(chars[i]);
        if (!info) continue;
        if (info.row === 9) {
          chars[i] = buildChar(10, info.tone, info.upper); // u -> ư
          changed = true;
          break;
        }
        if (info.row === 6) {
          chars[i] = buildChar(8, info.tone, info.upper); // o -> ơ
          // Also handle uo -> ươ
          if (i > 0) {
            const prev = CHAR_TO_ROW_TONE.get(chars[i - 1]);
            if (prev && prev.row === 9) {
              chars[i - 1] = buildChar(10, prev.tone, prev.upper);
            }
          }
          changed = true;
          break;
        }
        if (info.row === 0) {
          chars[i] = buildChar(1, info.tone, info.upper); // a -> ă
          changed = true;
          break;
        }
      }
      return changed ? chars.join("") : null;
    }
    return null;
  }

  if (mode === "vni") {
    if (k === "1") return applyTone(word, 1);
    if (k === "2") return applyTone(word, 2);
    if (k === "3") return applyTone(word, 3);
    if (k === "4") return applyTone(word, 4);
    if (k === "5") return applyTone(word, 5);
    if (k === "0") return applyTone(word, 0);
    if (k === "9") return toggleD(word);
    if (k === "8") return replaceLastRow(word, [0], 1); // a -> ă
    if (k === "6") {
      return (
        replaceLastRow(word, [0], 2) ||
        replaceLastRow(word, [3], 4) ||
        replaceLastRow(word, [6], 7)
      );
    }
    if (k === "7") {
      return replaceLastRow(word, [6], 8) || replaceLastRow(word, [9], 10);
    }
  }

  return null;
}
