"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  type BulkQuestionImportItemPayload,
  type BulkQuestionImportResult,
} from "@/features/admin/admin-content-service";
import { useBulkImportQuestions } from "@/features/admin/use-admin-content";
import { adminFailure } from "@/features/admin/foundation/admin-errors";

interface Props {
  mode: "OFFICIAL" | "CUSTOM";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suggestedBankVersion?: string;
  onImported?: (result: BulkQuestionImportResult) => void;
}

interface ParsedCsvRow {
  lineNumber: number;
  item?: BulkQuestionImportItemPayload;
  error?: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALL_LICENSES = ["A1", "A", "B1", "B", "C1", "C", "D1", "D2", "D", "BE", "C1E", "CE", "D1E", "D2E", "DE"];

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

function parseBool(value: string): boolean {
  const norm = value.trim().toLowerCase();
  return norm === "true" || norm === "1" || norm === "yes" || norm === "co" || norm === "có" || norm === "x";
}

function parseLicenses(value: string): string[] {
  const trimmed = value.trim();
  if (!trimmed) return [];
  return Array.from(
    new Set(
      trimmed
        .split(/[|;,/\s]+/)
        .map((s) => s.trim().toUpperCase())
        .filter((s) => s.length > 0)
    )
  );
}

function resolveCorrectLetter(raw: string, optionCount: number): number {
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

function buildRows(rawCsv: string, mode: "OFFICIAL" | "CUSTOM"): ParsedCsvRow[] {
  const matrix = parseCsvMatrix(rawCsv);
  if (matrix.length < 2) {
    return [{ lineNumber: 1, error: "File CSV cần có dòng tiêu đề và ít nhất 1 dòng dữ liệu." }];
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
        lineNumber: 1,
        error: "Thiếu cột bắt buộc (cần tối thiểu: content, option_a, option_b, correct_option).",
      },
    ];
  }
  if (mode === "OFFICIAL" && iChapter < 0) {
    return [
      {
        lineNumber: 1,
        error: "CSV Ngân hàng chuẩn bắt buộc có cột chapter_number (từ 1 đến 6).",
      },
    ];
  }

  const getCell = (row: string[], idx: number) => (idx >= 0 && idx < row.length ? row[idx].trim() : "");

  return matrix.slice(1).map((row, idx) => {
    const lineNumber = idx + 2;
    const content = getCell(row, iContent);
    if (!content) {
      return { lineNumber, error: "Thiếu nội dung câu hỏi (content)." };
    }

    let chapterNumber: number | undefined;
    const rawChapter = getCell(row, iChapter);
    if (rawChapter) {
      const parsedCh = Number(rawChapter);
      if (!Number.isInteger(parsedCh) || parsedCh < 1 || parsedCh > 6) {
        return { lineNumber, error: "chapter_number phải là số nguyên từ 1 đến 6." };
      }
      chapterNumber = parsedCh;
    } else if (mode === "OFFICIAL") {
      return { lineNumber, error: "Ngân hàng chuẩn bắt buộc có chapter_number từ 1 đến 6." };
    }

    let sourceQuestionId: number | undefined;
    const rawSourceId = getCell(row, iSourceId);
    if (rawSourceId) {
      const parsedSid = Number(rawSourceId);
      if (!Number.isInteger(parsedSid) || parsedSid < 1) {
        return { lineNumber, error: "source_question_id phải là số nguyên dương." };
      }
      sourceQuestionId = parsedSid;
    }

    const rawOptions = [
      getCell(row, iOptA),
      getCell(row, iOptB),
      getCell(row, iOptC),
      getCell(row, iOptD),
    ].filter((text) => text.length > 0);

    if (rawOptions.length < 2) {
      return { lineNumber, error: "Cần ít nhất 2 đáp án hợp lệ (option_a, option_b)." };
    }

    const correctIdx = resolveCorrectLetter(getCell(row, iCorrect), rawOptions.length);
    if (correctIdx < 0) {
      return {
        lineNumber,
        error: "correct_option không hợp lệ (nhập A, B, C, D hoặc 1..4 tương ứng số đáp án).",
      };
    }

    const mediaFileId = getCell(row, iMediaId);
    if (mediaFileId && !UUID_REGEX.test(mediaFileId)) {
      return { lineNumber, error: "media_file_id không phải UUID hợp lệ." };
    }

    const isCritical = iIsCritical >= 0 ? parseBool(getCell(row, iIsCritical)) : false;
    const applicable = iApplicable >= 0 ? parseLicenses(getCell(row, iApplicable)) : [];
    const criticalLicenses = iCriticalLic >= 0 ? parseLicenses(getCell(row, iCriticalLic)) : [];

    return {
      lineNumber,
      item: {
        sourceQuestionId,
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
        applicableLicenses: mode === "OFFICIAL" ? (applicable.length ? applicable : ALL_LICENSES) : undefined,
        criticalLicenses: mode === "OFFICIAL" && isCritical ? (criticalLicenses.length ? criticalLicenses : applicable) : undefined,
        mediaFileId: mediaFileId || undefined,
      },
    };
  });
}

function downloadTemplate(mode: "OFFICIAL" | "CUSTOM") {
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

export function CsvQuestionImportDialog({
  mode,
  open,
  onOpenChange,
  suggestedBankVersion = "dts-2026-600-v2",
  onImported,
}: Props) {
  const isOfficial = mode === "OFFICIAL";
  const importMutation = useBulkImportQuestions();

  const [fileName, setFileName] = useState("");
  const [rawCsv, setRawCsv] = useState("");
  const [bankVersion, setBankVersion] = useState(suggestedBankVersion);
  const [archivePrevious, setArchivePrevious] = useState(true);
  const [onDuplicate, setOnDuplicate] = useState<"REVISE" | "SKIP">("REVISE");
  const [publishCustomNow, setPublishCustomNow] = useState(true);

  const parsedRows = useMemo(() => (rawCsv ? buildRows(rawCsv, mode) : []), [rawCsv, mode]);
  const validItems = useMemo(
    () => parsedRows.filter((r): r is { lineNumber: number; item: BulkQuestionImportItemPayload } => Boolean(r.item)).map((r) => r.item),
    [parsedRows]
  );
  const errorRows = useMemo(() => parsedRows.filter((r) => Boolean(r.error)), [parsedRows]);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    setRawCsv(text);
  };

  const handleSubmit = () => {
    if (importMutation.isPending) return;
    if (validItems.length === 0 || errorRows.length > 0) {
      toast.error("Vui lòng chọn file CSV sạch không có dòng lỗi trước khi nhập.");
      return;
    }
    if (isOfficial && !/^[A-Za-z0-9._:-]{2,128}$/.test(bankVersion.trim())) {
      toast.error("Mã phiên bản ngân hàng (bank_version) không hợp lệ.");
      return;
    }

    importMutation.mutate(
      isOfficial
        ? {
            mode: "OFFICIAL",
            bankVersion: bankVersion.trim(),
            archivePreviousBankVersion: archivePrevious,
            publishImmediately: true,
            onDuplicate,
            items: validItems,
          }
        : {
            mode: "CUSTOM",
            publishImmediately: publishCustomNow,
            items: validItems,
          },
      {
        onSuccess: (result) => {
          toast.success(
            isOfficial
              ? `Đã nhập ${result.createdCount} câu mới, cập nhật ${result.revisedCount} câu vào phiên bản ${result.bankVersion} và đồng bộ dữ liệu sang Practice.`
              : `Đã nhập ${result.createdCount} câu hỏi tự biên soạn (${publishCustomNow ? "đã xuất bản & đồng bộ dữ liệu" : "lưu Bản nháp"}).`
          );
          onImported?.(result);
          onOpenChange(false);
          setRawCsv("");
          setFileName("");
        },
        onError: (err) => {
          toast.error(adminFailure(err, "Nhập CSV câu hỏi thất bại.").message);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <FileSpreadsheet className="size-5 text-primary" />
            {isOfficial ? "Nhập hàng loạt Ngân hàng chuẩn từ CSV" : "Nhập hàng loạt Câu hỏi tự biên soạn từ CSV"}
          </DialogTitle>
          <DialogDescription>
            {isOfficial
              ? "Tải lên file CSV đã làm sạch để tạo hoặc cập nhật phiên bản ngân hàng chuẩn (bank_version) và đồng bộ dữ liệu sang Practice."
              : "Tải lên file CSV cho câu hỏi biên soạn riêng (không gắn phiên bản ngân hàng và có thể phân vào nhiều chương sau)."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 p-3.5">
            <div className="space-y-0.5 text-sm">
              <p className="font-semibold">Bước 1: Chuẩn bị file CSV đúng cấu trúc</p>
              <p className="text-xs text-muted-foreground">
                {isOfficial
                  ? "Cột chuẩn: source_question_id, chapter_number (1-6), content, option_a..d, correct_option (A-D), applicable_licenses (vd A1|A|B), is_critical, critical_licenses, explanation."
                  : "Cột chuẩn: content, option_a, option_b, option_c, option_d, correct_option (A-D), explanation, is_critical, media_file_id."}
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => downloadTemplate(mode)} className="gap-1.5">
              <Download className="size-4" /> Tải file CSV mẫu
            </Button>
          </div>

          {isOfficial ? (
            <div className="space-y-3 rounded-xl border p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm font-medium">
                  <span>Phiên bản ngân hàng áp dụng (bank_version)</span>
                  <Input
                    value={bankVersion}
                    onChange={(e) => setBankVersion(e.target.value)}
                    placeholder="Ví dụ: dts-2026-600-v2"
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  <span>Nếu trùng câu trong cùng bank_version</span>
                  <select
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                    value={onDuplicate}
                    onChange={(e) => setOnDuplicate(e.target.value === "SKIP" ? "SKIP" : "REVISE")}
                  >
                    <option value="REVISE">Cập nhật câu cũ theo dữ liệu CSV (tăng questionVersion)</option>
                    <option value="SKIP">Bỏ qua câu đã tồn tại</option>
                  </select>
                </label>
              </div>
              <label className="flex items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={archivePrevious}
                  onChange={(e) => setArchivePrevious(e.target.checked)}
                  className="mt-1"
                />
                <span>
                  Chuyển các phiên bản ngân hàng chuẩn trước đó sang <strong>Lưu trữ</strong> (khuyên dùng khi thay đổi lớn toàn bộ ngân hàng để giao diện mặc định hiển thị phiên bản mới nhất).
                </span>
              </label>
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                <span>
                  Quá trình nhập chỉ đồng bộ ngân hàng câu hỏi sang Practice. Các <strong>Bộ đề luyện tập cũ</strong> đang có vẫn được giữ nguyên; Admin tự tạo hoặc xóa bộ đề tại mục Bộ đề luyện tập.
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border p-3.5 text-sm">
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={publishCustomNow}
                  onChange={(e) => setPublishCustomNow(e.target.checked)}
                />
                <span>Xuất bản &amp; đồng bộ dữ liệu sang Practice ngay sau khi nhập (bỏ chọn nếu muốn lưu Bản nháp để rà soát thêm)</span>
              </label>
            </div>
          )}

          <div className="rounded-xl border border-dashed border-primary/40 bg-background p-4">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 text-center">
              <Upload className="size-6 text-primary" />
              <span className="text-sm font-medium">
                {fileName ? `Đã chọn file: ${fileName}` : "Chọn file .csv từ máy tính"}
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => void handleFileChange(e.target.files?.[0])}
              />
            </label>
          </div>

          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant="outline" className="gap-1">
                  <CheckCircle2 className="size-3.5 text-emerald-600" /> Hợp lệ: {validItems.length} dòng
                </Badge>
                {errorRows.length > 0 && (
                  <Badge variant="destructive" className="gap-1">
                    <AlertTriangle className="size-3.5" /> Lỗi cấu trúc: {errorRows.length} dòng
                  </Badge>
                )}
              </div>

              {errorRows.length > 0 && (
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                  {errorRows.slice(0, 20).map((r) => (
                    <p key={r.lineNumber}>
                      <strong>Dòng {r.lineNumber}:</strong> {r.error}
                    </p>
                  ))}
                  {errorRows.length > 20 && <p>...và {errorRows.length - 20} lỗi khác.</p>}
                </div>
              )}

              {validItems.length > 0 && (
                <div className="max-h-56 overflow-auto rounded-lg border">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-muted">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        {isOfficial && <th className="px-3 py-2">Chương</th>}
                        <th className="px-3 py-2">Nội dung câu hỏi</th>
                        <th className="px-3 py-2">Đáp án</th>
                        <th className="px-3 py-2">Điểm liệt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {validItems.slice(0, 30).map((item, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-mono">{item.sourceQuestionId ?? idx + 1}</td>
                          {isOfficial && <td className="px-3 py-2">Chương {item.chapterNumber}</td>}
                          <td className="max-w-md truncate px-3 py-2">{item.content}</td>
                          <td className="px-3 py-2">
                            {item.options.length} đáp án (Đúng:{" "}
                            {String.fromCharCode(65 + Math.max(0, item.options.findIndex((o) => o.isCorrect)))})
                          </td>
                          <td className="px-3 py-2">{item.isCritical ? "Có" : "Không"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={importMutation.isPending || validItems.length === 0 || errorRows.length > 0}
          >
            {importMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Nhập {validItems.length} câu hỏi &amp; Đồng bộ dữ liệu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
