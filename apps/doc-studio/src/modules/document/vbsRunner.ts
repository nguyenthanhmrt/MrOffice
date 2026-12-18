import { Editor } from "@tiptap/react";
import { UserScript } from "./scriptTemplates";

export interface VbsDocApi {
  getText: () => string;
  getHtml: () => string;
  setHtml: (html: string) => void;
  insertText: (text: string) => void;
  getSelectedText: () => string;
  replaceSelection: (text: string) => void;
  replaceAll: (from: string, to: string) => void;
  log: (msg: unknown) => void;
}

/** Auto-detects whether a macro snippet is VBScript / Office VBA. */
export function isVbsMacro(code: string): boolean {
  const s = code.trim();
  if (!s) return false;
  return (
    /^\s*(Sub|Function|Dim|Option\s+Explicit|With|MsgBox|WScript\.)\b/im.test(s) ||
    /\b(ActiveDocument|Selection\.Find|Selection\.Font|Selection\.ParagraphFormat|Selection\.TypeText|wdReplaceAll|wdAlignParagraph|End\s+Sub)\b/i.test(s) ||
    /^\s*'/m.test(s)
  );
}

function stripVbsComment(line: string): string {
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') inQuotes = !inQuotes;
    if (!inQuotes && ch === "'") return line.slice(0, i).trim();
  }
  const t = line.trim();
  if (/^rem\s+/i.test(t)) return "";
  return t;
}

function splitTopLevel(expr: string, sep: string): string[] {
  const parts: string[] = [];
  let cur = "";
  let inQuotes = false;
  let depth = 0;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '"') inQuotes = !inQuotes;
    if (!inQuotes) {
      if (ch === "(") depth++;
      else if (ch === ")") depth = Math.max(0, depth - 1);
      if (depth === 0 && expr.slice(i, i + sep.length) === sep) {
        parts.push(cur.trim());
        cur = "";
        i += sep.length - 1;
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim() || parts.length > 0) parts.push(cur.trim());
  return parts;
}

function mapWdColor(raw: string): string | null {
  const t = raw.trim();
  const rgb = t.match(/^RGB\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i);
  if (rgb) {
    const hex = [rgb[1], rgb[2], rgb[3]]
      .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, "0"))
      .join("");
    return `#${hex}`;
  }
  const map: Record<string, string> = {
    wdcolorred: "#dc2626",
    wdcolordarkred: "#991b1b",
    wdcolorblue: "#2563eb",
    wdcolordarkblue: "#1e3a8a",
    wdcolorgreen: "#16a34a",
    wdcolorblack: "#111827",
    wdcolorwhite: "#ffffff",
    wdcolororange: "#ea580c",
    wdcolorgray50: "#64748b",
  };
  return map[t.toLowerCase()] ?? null;
}

/**
 * Built-in Microsoft Word / WPS Office VBA & VBScript interpreter.
 * Executes real Office VBA/VBS commands directly on the open MrOffice document.
 */
export function runVbsDocumentMacro(
  code: string,
  editor: Editor,
  doc: VbsDocApi
): { ok: boolean; logs: string[] } {
  const logs: string[] = [];
  const vars: Record<string, string | number | boolean> = {};
  const withStack: string[] = [];
  let findText = "";
  let replaceText = "";

  const log = (m: string) => {
    logs.push(m);
    doc.log(m);
  };

  const evalAtom = (raw: string): string | number | boolean => {
    const s = raw.trim();
    if (!s) return "";
    if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
      return s.slice(1, -1).replace(/""/g, '"');
    }
    const low = s.toLowerCase();
    if (low === "true") return true;
    if (low === "false") return false;
    if (low === "vbcrlf" || low === "vbnewline" || low === "vblf") return "\n";
    if (low === "vbtab") return "    ";
    if (low === "now" || low === "now()") return new Date().toLocaleString("vi-VN");
    if (low === "date" || low === "date()") {
      const d = new Date();
      return `ngày ${String(d.getDate()).padStart(2, "0")} tháng ${String(d.getMonth() + 1).padStart(2, "0")} năm ${d.getFullYear()}`;
    }
    if (low === "selection.text") return doc.getSelectedText();
    if (low === "activedocument.content.text" || low === "activedocument.range.text") return doc.getText();
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);

    // Built-in VBS functions
    const fnM = s.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*\(([\s\S]*)\)$/);
    if (fnM) {
      const fn = fnM[1].toLowerCase();
      const args = splitTopLevel(fnM[2], ",").map((a) => evalExpr(a));
      if (fn === "ucase") return String(args[0] ?? "").toUpperCase();
      if (fn === "lcase") return String(args[0] ?? "").toLowerCase();
      if (fn === "trim") return String(args[0] ?? "").trim();
      if (fn === "len") return String(args[0] ?? "").length;
      if (fn === "replace") return String(args[0] ?? "").split(String(args[1] ?? "")).join(String(args[2] ?? ""));
      if (fn === "left") return String(args[0] ?? "").slice(0, Number(args[1] ?? 0));
      if (fn === "right") {
        const str = String(args[0] ?? "");
        const n = Number(args[1] ?? 0);
        return n <= 0 ? "" : str.slice(-n);
      }
      if (fn === "cstr") return String(args[0] ?? "");
      if (fn === "cint" || fn === "clng") return Math.round(Number(args[0] ?? 0));
      if (fn === "rgb") return `RGB(${args.join(",")})`;
    }

    if (low in vars) return vars[low];
    return s;
  };

  const evalExpr = (raw: string): string | number | boolean => {
    const concatParts = splitTopLevel(raw, "&");
    if (concatParts.length > 1) {
      return concatParts.map((p) => String(evalExpr(p))).join("");
    }
    const plusParts = splitTopLevel(raw, "+");
    if (plusParts.length > 1) {
      const vals = plusParts.map((p) => evalAtom(p));
      if (vals.every((v) => typeof v === "number")) {
        return (vals as number[]).reduce((a, b) => a + b, 0);
      }
      return vals.map(String).join("");
    }
    return evalAtom(raw);
  };

  const evalCondition = (cond: string): boolean => {
    const ops = ["<>", ">=", "<=", "=", ">", "<"];
    for (const op of ops) {
      const parts = splitTopLevel(cond, op);
      if (parts.length === 2) {
        const a = evalExpr(parts[0]);
        const b = evalExpr(parts[1]);
        if (op === "=") return String(a) === String(b);
        if (op === "<>") return String(a) !== String(b);
        if (op === ">") return Number(a) > Number(b);
        if (op === "<") return Number(a) < Number(b);
        if (op === ">=") return Number(a) >= Number(b);
        if (op === "<=") return Number(a) <= Number(b);
      }
    }
    return Boolean(evalExpr(cond));
  };

  const resolveTarget = (stmt: string): string => {
    if (stmt.startsWith(".") && withStack.length > 0) {
      return `${withStack[withStack.length - 1]}${stmt}`;
    }
    return stmt;
  };

  const rawLines = code.replace(/\r\n/g, "\n").split("\n").map(stripVbsComment).filter(Boolean);

  const execBlock = (lines: string[]) => {
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];

      // Skip Sub / End Sub / Option Explicit
      if (/^(Sub|End\s+Sub|Function|End\s+Function|Option\s+Explicit|On\s+Error)\b/i.test(line)) {
        i++;
        continue;
      }

      // Dim x, y
      if (/^Dim\s+/i.test(line)) {
        const decls = line.replace(/^Dim\s+/i, "").split(",");
        for (const d of decls) {
          const name = d.trim().split(/\s+/)[0]?.toLowerCase();
          if (name) vars[name] = "";
        }
        i++;
        continue;
      }

      // With ... / End With
      const withM = line.match(/^With\s+(.+)$/i);
      if (withM) {
        withStack.push(resolveTarget(withM[1].trim()));
        i++;
        continue;
      }
      if (/^End\s+With$/i.test(line)) {
        withStack.pop();
        i++;
        continue;
      }

      // For i = a To b ... Next
      const forM = line.match(/^For\s+([A-Za-z_]\w*)\s*=\s*(.+?)\s+To\s+(.+)$/i);
      if (forM) {
        const varName = forM[1].toLowerCase();
        const startVal = Number(evalExpr(forM[2]));
        const endVal = Number(evalExpr(forM[3]));
        const body: string[] = [];
        let depth = 1;
        i++;
        while (i < lines.length && depth > 0) {
          if (/^For\s+/i.test(lines[i])) depth++;
          else if (/^Next\b/i.test(lines[i])) {
            depth--;
            if (depth === 0) break;
          }
          body.push(lines[i]);
          i++;
        }
        const limit = Math.min(endVal, startVal + 200);
        for (let v = startVal; v <= limit; v++) {
          vars[varName] = v;
          execBlock(body);
        }
        i++;
        continue;
      }

      // If ... Then ... (single-line or block)
      const ifM = line.match(/^If\s+(.+?)\s+Then(?:\s+(.*))?$/i);
      if (ifM) {
        const condOk = evalCondition(ifM[1]);
        const inlineThen = (ifM[2] || "").trim();
        if (inlineThen) {
          if (condOk) execBlock([inlineThen]);
          i++;
          continue;
        }
        const thenLines: string[] = [];
        const elseLines: string[] = [];
        let inElse = false;
        let depth = 1;
        i++;
        while (i < lines.length && depth > 0) {
          if (/^If\s+.+\s+Then\s*$/i.test(lines[i])) depth++;
          else if (/^End\s+If$/i.test(lines[i])) {
            depth--;
            if (depth === 0) break;
          } else if (depth === 1 && /^Else$/i.test(lines[i])) {
            inElse = true;
            i++;
            continue;
          }
          if (inElse) elseLines.push(lines[i]);
          else thenLines.push(lines[i]);
          i++;
        }
        execBlock(condOk ? thenLines : elseLines);
        i++;
        continue;
      }

      const stmt = resolveTarget(line);

      // MsgBox / Debug.Print / WScript.Echo
      const msgM = stmt.match(/^(?:MsgBox|Debug\.Print|WScript\.Echo)\s*\(?([\s\S]+?)\)?$/i);
      if (msgM) {
        const argParts = splitTopLevel(msgM[1], ",");
        log(`[VBS] ${String(evalExpr(argParts[0]))}`);
        i++;
        continue;
      }

      // Selection.WholeStory
      if (/^Selection\.WholeStory$/i.test(stmt)) {
        editor.commands.selectAll();
        i++;
        continue;
      }

      // Selection.TypeParagraph
      if (/^Selection\.TypeParagraph$/i.test(stmt)) {
        editor.chain().focus().insertContent("<p></p>").run();
        i++;
        continue;
      }

      // Selection.TypeText "..."
      const typeM = stmt.match(/^Selection\.TypeText(?:\s+Text:=|\s+)(.+)$/i);
      if (typeM) {
        doc.insertText(String(evalExpr(typeM[1])));
        i++;
        continue;
      }

      // Find.Execute (supports named args FindText:="...", ReplaceWith:="...")
      const findExecM = stmt.match(/\.Find\.Execute\b(.*)$/i);
      if (findExecM) {
        const argStr = findExecM[1] || "";
        const ft = argStr.match(/FindText\s*:=\s*("[^"]*"|[^,]+)/i);
        const rw = argStr.match(/ReplaceWith\s*:=\s*("[^"]*"|[^,]+)/i);
        const fVal = ft ? String(evalExpr(ft[1])) : findText;
        const rVal = rw ? String(evalExpr(rw[1])) : replaceText;
        if (fVal) {
          doc.replaceAll(fVal, rVal);
          log(`[VBS Find.Execute] "${fVal}" → "${rVal}"`);
        }
        i++;
        continue;
      }

      // ClearFormatting (no-op helper)
      if (/\.ClearFormatting$/i.test(stmt)) {
        i++;
        continue;
      }

      // Property assignment: lhs = rhs
      const assignIdx = stmt.indexOf("=");
      if (assignIdx > 0 && stmt[assignIdx - 1] !== ":" && stmt[assignIdx + 1] !== "=") {
        const lhs = stmt.slice(0, assignIdx).trim();
        const rhsRaw = stmt.slice(assignIdx + 1).trim();
        const rhsVal = evalExpr(rhsRaw);
        const lhsLow = lhs.toLowerCase();

        if (lhsLow.endsWith(".find.text")) {
          findText = String(rhsVal);
        } else if (lhsLow.endsWith(".find.replacement.text") || lhsLow.endsWith(".replacement.text")) {
          replaceText = String(rhsVal);
        } else if (lhsLow === "selection.text") {
          doc.replaceSelection(String(rhsVal));
        } else if (lhsLow.endsWith(".font.name")) {
          editor.chain().focus().setFontFamily(String(rhsVal)).run();
        } else if (lhsLow.endsWith(".font.size")) {
          editor.chain().focus().setFontSize(`${Number(rhsVal) || 13}pt`).run();
        } else if (lhsLow.endsWith(".font.bold")) {
          if (Boolean(rhsVal)) editor.chain().focus().setBold().run();
          else editor.chain().focus().unsetBold().run();
        } else if (lhsLow.endsWith(".font.italic")) {
          if (Boolean(rhsVal)) editor.chain().focus().setItalic().run();
          else editor.chain().focus().unsetItalic().run();
        } else if (lhsLow.endsWith(".font.underline")) {
          if (Boolean(rhsVal)) editor.chain().focus().setUnderline().run();
          else editor.chain().focus().unsetUnderline().run();
        } else if (lhsLow.endsWith(".font.color")) {
          const hex = mapWdColor(rhsRaw) || String(rhsVal);
          if (hex.startsWith("#")) editor.chain().focus().setColor(hex).run();
        } else if (lhsLow.endsWith(".paragraphformat.alignment")) {
          const v = rhsRaw.toLowerCase();
          const al = v.includes("center") ? "center" : v.includes("right") ? "right" : v.includes("justify") ? "justify" : "left";
          editor.chain().focus().setTextAlign(al).run();
        } else if (lhsLow.endsWith(".paragraphformat.linespacing")) {
          const lh = Number(rhsVal);
          if (lh >= 0.8 && lh <= 3.0) editor.chain().focus().setLineHeight(String(lh)).run();
        } else if (lhsLow.endsWith(".paragraphformat.firstlineindent")) {
          editor.chain().focus().toggleFirstLineIndent().run();
        } else if (/^[a-z_][a-z0-9_]*$/i.test(lhs)) {
          vars[lhsLow] = rhsVal;
        }
      }

      i++;
    }
  };

  try {
    execBlock(rawLines);
    if (logs.length === 0) {
      log("[VBS] Đã áp dụng Macro VBS/VBA thành công lên tài liệu.");
    }
    return { ok: true, logs };
  } catch (err) {
    const msg = `Lỗi thực thi VBS/VBA: ${String(err)}`;
    logs.push(msg);
    return { ok: false, logs };
  }
}

export const VBS_MACRO_TEMPLATES: UserScript[] = [
  {
    id: "vbs-nd30-wps",
    name: "VBS: Chuẩn hóa toàn văn bản NĐ30 / WPS Office",
    category: "vbs",
    description: "Macro VBA/VBS chọn toàn văn bản, đặt Times New Roman 13pt, giãn dòng 1.3, căn đều 2 bên.",
    builtin: true,
    tags: ["vbs", "vba", "wps", "office", "nd30"],
    code: `Sub ChuanHoa_ND30_WPS()
  ' Chuẩn hóa toàn bộ văn bản theo Nghị định 30/2020 & WPS Office
  Selection.WholeStory
  With Selection.Font
    .Name = "Times New Roman"
    .Size = 13
  End With
  With Selection.ParagraphFormat
    .Alignment = wdAlignParagraphJustify
    .LineSpacing = 1.3
  End With
  MsgBox "Đã chuẩn hóa Times New Roman 13pt, giãn dòng 1.3!"
End Sub`,
  },
  {
    id: "vbs-find-replace",
    name: "VBS: Tìm & Thay thế hàng loạt (Find.Execute)",
    category: "vbs",
    description: "Macro VBA chuẩn Microsoft Word tìm và thay thế từ khóa trên toàn tài liệu.",
    builtin: true,
    tags: ["vbs", "vba", "replace", "find"],
    code: `Sub TimVaThayThe()
  ' Thay thế hàng loạt chuẩn Word VBA
  ActiveDocument.Content.Find.Execute FindText:="Cộng hòa", ReplaceWith:="CỘNG HÒA", Replace:=wdReplaceAll
  ActiveDocument.Content.Find.Execute FindText:="  ", ReplaceWith:=" ", Replace:=wdReplaceAll
  MsgBox "Đã thay thế xong toàn văn bản!"
End Sub`,
  },
  {
    id: "vbs-uppercase-sel",
    name: "VBS: Chuyển vùng đang bôi đen sang IN HOA",
    category: "vbs",
    description: "Chuyển đoạn văn bản đang chọn sang chữ IN HOA và in đậm bằng hàm UCase().",
    builtin: true,
    tags: ["vbs", "vba", "uppercase"],
    code: `Sub InHoaVungChon()
  Dim s
  s = Selection.Text
  If Len(Trim(s)) > 0 Then
    Selection.Text = UCase(s)
    Selection.Font.Bold = True
    MsgBox "Đã chuyển sang IN HOA!"
  Else
    MsgBox "Hãy bôi đen đoạn chữ trước khi chạy Macro."
  End If
End Sub`,
  },
  {
    id: "vbs-insert-date",
    name: "VBS: Chèn ngày tháng hành chính Việt Nam",
    category: "vbs",
    description: "Chèn dòng 'Hà Nội, ngày ... tháng ... năm ...' in nghiêng, căn phải chuẩn công văn.",
    builtin: true,
    tags: ["vbs", "vba", "date", "cong van"],
    code: `Sub ChenNgayThangVN()
  Selection.ParagraphFormat.Alignment = wdAlignParagraphRight
  Selection.Font.Italic = True
  Selection.TypeText "Hà Nội, " & Date()
  Selection.TypeParagraph
  MsgBox "Đã chèn ngày tháng chuẩn hành chính!"
End Sub`,
  },
  {
    id: "vbs-title-style",
    name: "VBS: Định dạng Tiêu đề chuẩn Office (Đậm, Giữa, Xanh)",
    category: "vbs",
    description: "Định dạng đoạn đang chọn thành tiêu đề nổi bật 16pt, in đậm, căn giữa, màu xanh đậm.",
    builtin: true,
    tags: ["vbs", "vba", "title", "heading"],
    code: `Sub DinhDangTieuDe()
  With Selection.Font
    .Name = "Times New Roman"
    .Size = 16
    .Bold = True
    .Color = wdColorDarkBlue
  End With
  Selection.ParagraphFormat.Alignment = wdAlignParagraphCenter
  MsgBox "Đã định dạng tiêu đề chuẩn Office!"
End Sub`,
  },
  {
    id: "vbs-stats-msgbox",
    name: "VBS: Thống kê ký tự tài liệu (MsgBox)",
    category: "vbs",
    description: "Đọc nội dung tài liệu hiện tại và hiển thị tổng số ký tự qua MsgBox.",
    builtin: true,
    tags: ["vbs", "vba", "stats"],
    code: `Sub ThongKeTaiLieu()
  Dim content, totalChars
  content = ActiveDocument.Content.Text
  totalChars = Len(Trim(content))
  MsgBox "Tổng số ký tự hiện tại: " & totalChars & " ký tự."
End Sub`,
  },
];
