import type { BulkQuestionImportItemPayload } from "@/features/admin/admin-content-service";

export type QuestionImportMode = "OFFICIAL" | "CUSTOM";
export type QuestionImportFormat = "JSON" | "CSV";

export interface ParsedQuestionRow {
  rowLabel: string;
  item?: BulkQuestionImportItemPayload;
  error?: string;
}

export interface ParsedQuestionFileResult {
  format: QuestionImportFormat;
  rows: ParsedQuestionRow[];
}

export const QUESTION_IMPORT_UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ALL_LICENSE_CODES = [
  "A1",
  "A",
  "B1",
  "B",
  "C1",
  "C",
  "D1",
  "D2",
  "D",
  "BE",
  "C1E",
  "CE",
  "D1E",
  "D2E",
  "DE",
] as const;

export const OFFICIAL_CHAPTER_GUIDE = [
  { number: 1, title: "Quy định chung và quy tắc giao thông đường bộ" },
  { number: 2, title: "Văn hóa giao thông, đạo đức người lái xe, PCCC và cứu nạn cứu hộ" },
  { number: 3, title: "Kỹ thuật lái xe" },
  { number: 4, title: "Cấu tạo và sửa chữa" },
  { number: 5, title: "Báo hiệu đường bộ" },
  { number: 6, title: "Giải các thế sa hình và kỹ năng xử lý tình huống giao thông" },
] as const;

const LICENSE_SET = new Set<string>(ALL_LICENSE_CODES);

function parseCsvMatrix(raw: string): string[][] {
  const input = raw.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r") {
      if (input[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((v) => v.trim().length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      if (row.some((v) => v.trim().length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((v) => v.trim().length > 0)) rows.push(row);
  return rows;
}

function parseBool(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value !== "string") return false;
  const norm = value.trim().toLowerCase();
  return norm === "true" || norm === "1" || norm === "yes" || norm === "co" || norm === "có" || norm === "x";
}

function parseLicensesValue(value: unknown): { licenses: string[]; invalid: string[] } {
  let tokens: string[] = [];
  if (Array.isArray(value)) {
    tokens = value
      .filter((v): v is string => typeof v === "string")
      .map((s) => s.trim().toUpperCase())
      .filter((s) => s.length > 0);
  } else if (typeof value === "string" && value.trim()) {
    tokens = value
      .trim()
      .split(/[|;,/\s]+/)
      .map((s) => s.trim().toUpperCase())
      .filter((s) => s.length > 0);
  }
  const unique = Array.from(new Set(tokens));
  const invalid = unique.filter((code) => !LICENSE_SET.has(code));
  const licenses = unique.filter((code) => LICENSE_SET.has(code));
  return { licenses, invalid };
}

function resolveCorrectIndex(raw: unknown, optionCount: number): number {
  if (typeof raw === "number" && Number.isInteger(raw)) {
    const idx = raw - 1;
    return idx >= 0 && idx < optionCount ? idx : -1;
  }
  if (typeof raw !== "string") return -1;
  const norm = raw.trim().toUpperCase();
  if (/^[A-D]$/.test(norm)) {
    const idx = norm.charCodeAt(0) - 65;
    return idx < optionCount ? idx : -1;
  }
  if (/^[1-4]$/.test(norm)) {
    const idx = Number(norm) - 1;
    return idx < optionCount ? idx : -1;
  }
  return -1;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function parseOptionalPositiveInt(value: unknown): { value?: number; valid: boolean } {
  if (value === undefined || value === null || value === "") {
    return { value: undefined, valid: true };
  }
  const parsed = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isInteger(parsed) || parsed < 1) {
    return { valid: false };
  }
  return { value: parsed, valid: true };
}

function parseCsvRows(rawCsv: string, mode: QuestionImportMode): ParsedQuestionRow[] {
  const matrix = parseCsvMatrix(rawCsv);
  if (matrix.length < 2) {
    return [{ rowLabel: "Dòng 1", error: "File CSV cần có dòng tiêu đề và ít nhất 1 dòng dữ liệu." }];
  }

  const headers = matrix[0].map((h) => h.trim().toLowerCase());
  const indexOf = (name: string) => headers.indexOf(name);

  const iSourceId = indexOf("source_question_id");
  const iChapter = indexOf("chapter_number");
  const iContent = indexOf("content");
  const iOptA = indexOf("option_a");
  const iOptB = indexOf("option_b");
  const iOptC = indexOf("option_c");
  const iOptD = indexOf("option_d");
  const iCorrect = indexOf("correct_option");
  const iApplicable = indexOf("applicable_licenses");
  const iIsCritical = indexOf("is_critical");
  const iCriticalLic = indexOf("critical_licenses");
  const iExplanation = indexOf("explanation");
  const iMediaId = indexOf("media_file_id");

  if (iContent < 0 || iOptA < 0 || iOptB < 0 || iCorrect < 0) {
    return [
      {
        rowLabel: "Dòng 1",
        error: "Thiếu cột bắt buộc (cần tối thiểu: content, option_a, option_b, correct_option).",
      },
    ];
  }
  if (mode === "OFFICIAL" && iChapter < 0) {
    return [
      {
        rowLabel: "Dòng 1",
        error: "CSV Ngân hàng chuẩn bắt buộc có cột chapter_number (từ 1 đến 6).",
      },
    ];
  }

  const getCell = (row: string[], idx: number) => (idx >= 0 && idx < row.length ? row[idx].trim() : "");

  return matrix.slice(1).map((row, idx) => {
    const rowLabel = `Dòng ${idx + 2}`;
    const content = getCell(row, iContent);
    if (!content) {
      return { rowLabel, error: "Thiếu nội dung câu hỏi (content)." };
    }

    let chapterNumber: number | undefined;
    const rawChapter = getCell(row, iChapter);
    if (rawChapter) {
      const parsedCh = Number(rawChapter);
      if (!Number.isInteger(parsedCh) || parsedCh < 1 || parsedCh > 6) {
        return { rowLabel, error: "chapter_number phải là số nguyên từ 1 đến 6." };
      }
      chapterNumber = parsedCh;
    } else if (mode === "OFFICIAL") {
      return { rowLabel, error: "Ngân hàng chuẩn bắt buộc có chapter_number từ 1 đến 6." };
    }

    const sourceIdParsed = parseOptionalPositiveInt(getCell(row, iSourceId));
    if (!sourceIdParsed.valid) {
      return { rowLabel, error: "source_question_id phải là số nguyên dương." };
    }

    const rawOptions = [
      getCell(row, iOptA),
      getCell(row, iOptB),
      getCell(row, iOptC),
      getCell(row, iOptD),
    ].filter((text) => text.length > 0);

    if (rawOptions.length < 2) {
      return { rowLabel, error: "Cần ít nhất 2 đáp án hợp lệ (option_a, option_b)." };
    }

    const correctIdx = resolveCorrectIndex(getCell(row, iCorrect), rawOptions.length);
    if (correctIdx < 0) {
      return {
        rowLabel,
        error: "correct_option không hợp lệ (nhập A, B, C, D hoặc 1..4 tương ứng số đáp án).",
      };
    }

    const mediaFileId = getCell(row, iMediaId);
    if (mediaFileId && !QUESTION_IMPORT_UUID_REGEX.test(mediaFileId)) {
      return { rowLabel, error: "media_file_id không phải UUID hợp lệ." };
    }

    const isCritical = iIsCritical >= 0 ? parseBool(getCell(row, iIsCritical)) : false;
    const applicableParsed = iApplicable >= 0 ? parseLicensesValue(getCell(row, iApplicable)) : { licenses: [], invalid: [] };
    if (applicableParsed.invalid.length > 0) {
      return { rowLabel, error: `Hạng GPLX không hợp lệ: ${applicableParsed.invalid.join(", ")}.` };
    }
    const criticalParsed = iCriticalLic >= 0 ? parseLicensesValue(getCell(row, iCriticalLic)) : { licenses: [], invalid: [] };
    if (criticalParsed.invalid.length > 0) {
      return { rowLabel, error: `critical_licenses không hợp lệ: ${criticalParsed.invalid.join(", ")}.` };
    }

    const finalApplicable = applicableParsed.licenses.length ? applicableParsed.licenses : [...ALL_LICENSE_CODES];
    const finalCritical = isCritical
      ? criticalParsed.licenses.length
        ? criticalParsed.licenses
        : finalApplicable
      : [];

    return {
      rowLabel,
      item: {
        sourceQuestionId: sourceIdParsed.value,
        chapterNumber,
        content,
        questionType: "SINGLE_CHOICE",
        options: rawOptions.map((text, optIdx) => ({
          content: text,
          isCorrect: optIdx === correctIdx,
          sortOrder: optIdx + 1,
        })),
        explanation: getCell(row, iExplanation) || undefined,
        isCritical,
        applicableLicenses: mode === "OFFICIAL" ? finalApplicable : undefined,
        criticalLicenses: mode === "OFFICIAL" && isCritical ? finalCritical : undefined,
        mediaFileId: mediaFileId || undefined,
      },
    };
  });
}

function parseJsonRows(rawJson: string, mode: QuestionImportMode): ParsedQuestionRow[] {
  const cleaned = rawJson.replace(/^\uFEFF/, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return [
      {
        rowLabel: "Tệp JSON",
        error: "File JSON không đúng cú pháp. Hãy kiểm tra dấu ngoặc, dấu phẩy hoặc dùng file mẫu.",
      },
    ];
  }

  let list: unknown[];
  if (Array.isArray(parsed)) {
    list = parsed;
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.items)) {
      list = obj.items;
    } else if (Array.isArray(obj.questions)) {
      list = obj.questions;
    } else {
      return [
        {
          rowLabel: "Tệp JSON",
          error: 'JSON phải là mảng [ {...}, ... ] hoặc object chứa mảng "items" hoặc "questions".',
        },
      ];
    }
  } else {
    return [
      {
        rowLabel: "Tệp JSON",
        error: 'JSON phải là mảng [ {...}, ... ] hoặc object chứa mảng "items".',
      },
    ];
  }

  if (list.length === 0) {
    return [{ rowLabel: "Tệp JSON", error: "Danh sách câu hỏi trong file JSON đang trống." }];
  }

  return list.map((entry, idx) => {
    const rowLabel = `Câu #${idx + 1}`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return { rowLabel, error: "Mỗi phần tử phải là một JSON object hợp lệ." };
    }
    const obj = entry as Record<string, unknown>;

    const content = asString(obj.content ?? obj.question);
    if (!content) {
      return { rowLabel, error: "Thiếu nội dung câu hỏi (content hoặc question)." };
    }

    const rawType = asString(obj.questionType ?? obj.question_type).toUpperCase();
    const questionType: "SINGLE_CHOICE" | "MULTIPLE_CHOICE" =
      rawType === "MULTIPLE_CHOICE" ? "MULTIPLE_CHOICE" : "SINGLE_CHOICE";
    if (rawType && rawType !== "SINGLE_CHOICE" && rawType !== "MULTIPLE_CHOICE") {
      return {
        rowLabel,
        error: `questionType "${rawType}" không hợp lệ (chỉ hỗ trợ SINGLE_CHOICE hoặc MULTIPLE_CHOICE).`,
      };
    }

    const rawChapter = obj.chapterNumber ?? obj.chapter_number ?? obj.chapter_id ?? obj.chapter;
    let chapterNumber: number | undefined;
    if (rawChapter !== undefined && rawChapter !== null && rawChapter !== "") {
      const parsedCh = typeof rawChapter === "number" ? rawChapter : Number(String(rawChapter).trim());
      if (!Number.isInteger(parsedCh) || parsedCh < 1 || parsedCh > 6) {
        return { rowLabel, error: "chapterNumber phải là số nguyên từ 1 đến 6." };
      }
      chapterNumber = parsedCh;
    } else if (mode === "OFFICIAL") {
      return { rowLabel, error: "Ngân hàng chuẩn bắt buộc có chapterNumber từ 1 đến 6." };
    }

    const sourceIdParsed = parseOptionalPositiveInt(obj.sourceQuestionId ?? obj.source_question_id ?? obj.id);
    if (!sourceIdParsed.valid) {
      return { rowLabel, error: "sourceQuestionId (hoặc id) phải là số nguyên dương." };
    }

    // Parse options (supports: object array [{ content, isCorrect }], questions.json [{ id, text }] + correct_option, string[] + correctOption, or flat option_a..d)
    let normalizedOptions: Array<{ content: string; isCorrect: boolean; sortOrder: number }> = [];
    const correctRef = obj.correctOption ?? obj.correct_option;

    if (Array.isArray(obj.options)) {
      const rawList = obj.options;
      if (rawList.every((o) => typeof o === "string")) {
        const texts = (rawList as string[]).map((s) => s.trim()).filter((s) => s.length > 0);
        const correctIdx = resolveCorrectIndex(correctRef, texts.length);
        normalizedOptions = texts.map((text, optIdx) => ({
          content: text,
          isCorrect: optIdx === correctIdx,
          sortOrder: optIdx + 1,
        }));
      } else {
        const objOptions = rawList
          .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === "object" && !Array.isArray(o)))
          .map((o, optIdx) => ({
            content: asString(o.content ?? o.text),
            explicitCorrect:
              o.isCorrect !== undefined || o.is_correct !== undefined || o.correct !== undefined
                ? parseBool(o.isCorrect ?? o.is_correct ?? o.correct)
                : undefined,
            sortOrder:
              typeof o.sortOrder === "number" && Number.isInteger(o.sortOrder)
                ? o.sortOrder
                : typeof o.id === "number" && Number.isInteger(o.id)
                  ? o.id
                  : optIdx + 1,
          }))
          .filter((o) => o.content.length > 0);

        const hasExplicitFlags = objOptions.some((o) => o.explicitCorrect !== undefined);
        const fallbackCorrectIdx = hasExplicitFlags ? -1 : resolveCorrectIndex(correctRef, objOptions.length);

        normalizedOptions = objOptions.map((o, optIdx) => ({
          content: o.content,
          isCorrect: hasExplicitFlags ? Boolean(o.explicitCorrect) : optIdx === fallbackCorrectIdx,
          sortOrder: o.sortOrder,
        }));
      }
    } else {
      const flatTexts = [
        asString(obj.option_a ?? obj.optionA),
        asString(obj.option_b ?? obj.optionB),
        asString(obj.option_c ?? obj.optionC),
        asString(obj.option_d ?? obj.optionD),
      ].filter((t) => t.length > 0);

      if (flatTexts.length > 0) {
        const correctIdx = resolveCorrectIndex(correctRef, flatTexts.length);
        normalizedOptions = flatTexts.map((text, optIdx) => ({
          content: text,
          isCorrect: optIdx === correctIdx,
          sortOrder: optIdx + 1,
        }));
      }
    }

    if (normalizedOptions.length < 2) {
      return { rowLabel, error: "Cần ít nhất 2 đáp án hợp lệ trong mảng options." };
    }

    const correctCount = normalizedOptions.filter((o) => o.isCorrect).length;
    if (questionType === "SINGLE_CHOICE" && correctCount !== 1) {
      return {
        rowLabel,
        error: "Câu SINGLE_CHOICE phải có đúng 1 đáp án đúng (isCorrect: true hoặc correctOption hợp lệ).",
      };
    }
    if (questionType === "MULTIPLE_CHOICE" && correctCount < 1) {
      return { rowLabel, error: "Câu MULTIPLE_CHOICE phải có ít nhất 1 đáp án đúng." };
    }

    const mediaFileId = asString(obj.mediaFileId ?? obj.media_file_id);
    if (mediaFileId && !QUESTION_IMPORT_UUID_REGEX.test(mediaFileId)) {
      return { rowLabel, error: "mediaFileId không phải UUID hợp lệ." };
    }

    const isCritical = parseBool(obj.isCritical ?? obj.is_critical);
    const applicableParsed = parseLicensesValue(obj.applicableLicenses ?? obj.applicable_licenses);
    if (applicableParsed.invalid.length > 0) {
      return { rowLabel, error: `Hạng GPLX không hợp lệ: ${applicableParsed.invalid.join(", ")}.` };
    }
    const criticalParsed = parseLicensesValue(obj.criticalLicenses ?? obj.critical_licenses);
    if (criticalParsed.invalid.length > 0) {
      return { rowLabel, error: `criticalLicenses không hợp lệ: ${criticalParsed.invalid.join(", ")}.` };
    }

    const finalApplicable = applicableParsed.licenses.length ? applicableParsed.licenses : [...ALL_LICENSE_CODES];
    const finalCritical = isCritical
      ? criticalParsed.licenses.length
        ? criticalParsed.licenses
        : finalApplicable
      : [];
    const explanation = asString(obj.explanation);

    return {
      rowLabel,
      item: {
        sourceQuestionId: sourceIdParsed.value,
        chapterNumber,
        content,
        questionType,
        options: normalizedOptions,
        explanation: explanation || undefined,
        isCritical,
        applicableLicenses: mode === "OFFICIAL" ? finalApplicable : undefined,
        criticalLicenses: mode === "OFFICIAL" && isCritical ? finalCritical : undefined,
        mediaFileId: mediaFileId || undefined,
      },
    };
  });
}

export function detectQuestionFileFormat(rawText: string, fileName: string): QuestionImportFormat {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith(".json")) return "JSON";
  if (lower.endsWith(".csv")) return "CSV";
  const trimmed = rawText.replace(/^\uFEFF/, "").trim();
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) return "JSON";
  return "CSV";
}

export function parseQuestionImportFile(
  rawText: string,
  fileName: string,
  mode: QuestionImportMode
): ParsedQuestionFileResult {
  const format = detectQuestionFileFormat(rawText, fileName);
  const rows = format === "JSON" ? parseJsonRows(rawText, mode) : parseCsvRows(rawText, mode);
  return { format, rows };
}

export function getQuestionJsonTemplate(mode: QuestionImportMode): string {
  const sample =
    mode === "OFFICIAL"
      ? [
          {
            sourceQuestionId: 1,
            chapterNumber: 1,
            content:
              "Phần của đường bộ được sử dụng cho phương tiện giao thông đường bộ đi lại là gì?",
            questionType: "SINGLE_CHOICE",
            options: [
              { content: "Phần mặt đường và lề đường.", isCorrect: false, sortOrder: 1 },
              { content: "Phần đường xe chạy.", isCorrect: true, sortOrder: 2 },
              { content: "Phần đường xe cơ giới.", isCorrect: false, sortOrder: 3 },
            ],
            explanation:
              "Phần đường xe chạy là phần của đường bộ được sử dụng cho phương tiện giao thông qua lại.",
            isCritical: false,
            applicableLicenses: ["A1", "A", "B1", "B", "C1", "C", "D1", "D2", "D", "BE", "C1E", "CE", "D1E", "D2E", "DE"],
            criticalLicenses: [],
          },
          {
            sourceQuestionId: 19,
            chapterNumber: 1,
            content:
              "Hành vi điều khiển xe cơ giới chạy quá tốc độ quy định, giành đường, vượt ẩu có bị nghiêm cấm hay không?",
            questionType: "SINGLE_CHOICE",
            options: [
              { content: "Bị nghiêm cấm.", isCorrect: true, sortOrder: 1 },
              { content: "Không bị nghiêm cấm.", isCorrect: false, sortOrder: 2 },
              { content: "Bị nghiêm cấm tùy từng trường hợp.", isCorrect: false, sortOrder: 3 },
            ],
            explanation:
              "Câu điểm liệt: Mọi hành vi chạy quá tốc độ quy định, giành đường, vượt ẩu đều bị nghiêm cấm.",
            isCritical: true,
            applicableLicenses: ["A1", "A", "B1", "B", "C1", "C"],
            criticalLicenses: ["A1", "A", "B1", "B", "C1", "C"],
          },
        ]
      : [
          {
            content:
              "Người điều khiển xe mô tô hai bánh, xe gắn máy có được phép sử dụng xe để kéo, đẩy xe khác không?",
            questionType: "SINGLE_CHOICE",
            options: [
              { content: "Được phép nếu xe kia bị hỏng.", isCorrect: false, sortOrder: 1 },
              { content: "Không được phép.", isCorrect: true, sortOrder: 2 },
              { content: "Được phép trên đường vắng.", isCorrect: false, sortOrder: 3 },
            ],
            explanation: "Nghiêm cấm người lái xe hai bánh kéo, đẩy xe khác khi tham gia giao thông.",
            isCritical: true,
          },
          {
            content: "Khi gặp biển báo hình tam giác đều, viền đỏ, nền vàng, hình vẽ màu đen là nhóm biển báo nào?",
            questionType: "SINGLE_CHOICE",
            options: [
              { content: "Biển báo cấm.", isCorrect: false, sortOrder: 1 },
              { content: "Biển báo nguy hiểm.", isCorrect: true, sortOrder: 2 },
              { content: "Biển hiệu lệnh.", isCorrect: false, sortOrder: 3 },
            ],
            explanation: "Biển báo nguy hiểm theo QCVN 41:2024/BGTVT có dạng hình tam giác đều, viền đỏ, nền vàng.",
            isCritical: false,
          },
        ];

  return JSON.stringify(sample, null, 2);
}

export function downloadQuestionJsonTemplate(mode: QuestionImportMode): void {
  const json = getQuestionJsonTemplate(mode);
  const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = mode === "OFFICIAL" ? "mau_ngan_hang_chuan.json" : "mau_cau_hoi_tu_bien_soan.json";
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadQuestionCsvTemplate(mode: QuestionImportMode): void {
  const csv =
    mode === "OFFICIAL"
      ? [
          "source_question_id,chapter_number,content,option_a,option_b,option_c,option_d,correct_option,applicable_licenses,is_critical,critical_licenses,explanation,media_file_id",
          '1,1,"Phần của đường bộ được sử dụng cho các phương tiện giao thông qua lại là gì?","Là phần mặt đường và lề đường.","Là phần đường xe chạy.","Là phần đường xe cơ giới.","",B,"A1|A|B1|B|C1|C|D1|D2|D|BE|C1E|CE|D1E|D2E|DE",false,"","Phần đường xe chạy là phần của đường bộ được sử dụng cho phương tiện giao thông qua lại.",',
          '19,1,"Hành vi điều khiển xe cơ giới chạy quá tốc độ quy định, giành đường, vượt ẩu có bị nghiêm cấm hay không?","Bị nghiêm cấm.","Không bị nghiêm cấm.","Bị nghiêm cấm tùy trường hợp.","",A,"A1|A|B1|B|C1|C",true,"A1|A|B1|B|C1|C","Câu điểm liệt: Mọi hành vi chạy quá tốc độ quy định, vượt ẩu đều bị nghiêm cấm.",',
        ].join("\r\n")
      : [
          "content,option_a,option_b,option_c,option_d,correct_option,explanation,is_critical,media_file_id",
          '"Biển nào báo hiệu giao nhau với đường ưu tiên?","Biển 1","Biển 2","Biển 3","",B,"Biển W.208 báo hiệu giao nhau với đường ưu tiên.",false,',
          '"Người điều khiển xe mô tô hai bánh, xe gắn máy có được phép sử dụng xe để kéo, đẩy xe khác không?","Được phép nếu xe kia bị hỏng","Không được phép","Được phép trên đường vắng","",B,"Nghiêm cấm người lái xe hai bánh kéo, đẩy xe khác.",true,',
        ].join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = mode === "OFFICIAL" ? "mau_ngan_hang_chuan.csv" : "mau_cau_hoi_tu_bien_soan.csv";
  link.click();
  URL.revokeObjectURL(url);
}
