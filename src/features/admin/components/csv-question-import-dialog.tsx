"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileJson2, FileSpreadsheet, HelpCircle, Loader2, Upload } from "lucide-react";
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
import {
  downloadQuestionCsvTemplate,
  downloadQuestionJsonTemplate,
  parseQuestionImportFile,
  type QuestionImportMode,
} from "./question-import-utils";

interface Props {
  mode: QuestionImportMode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suggestedBankVersion?: string;
  onImported?: (result: BulkQuestionImportResult) => void;
  onOpenGuide?: () => void;
}

export function CsvQuestionImportDialog({
  mode,
  open,
  onOpenChange,
  suggestedBankVersion = "dts-2026-600-v2",
  onImported,
  onOpenGuide,
}: Props) {
  const isOfficial = mode === "OFFICIAL";
  const importMutation = useBulkImportQuestions();

  const [fileName, setFileName] = useState("");
  const [rawContent, setRawContent] = useState("");
  const [bankVersion, setBankVersion] = useState(suggestedBankVersion);
  const [archivePrevious, setArchivePrevious] = useState(false);
  const [onDuplicate, setOnDuplicate] = useState<"REVISE" | "SKIP">("REVISE");
  const [publishCustomNow, setPublishCustomNow] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!importMutation.isPending) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [importMutation.isPending]);

  const parsedFile = useMemo(
    () => (rawContent ? parseQuestionImportFile(rawContent, fileName, mode) : null),
    [rawContent, fileName, mode]
  );

  const parsedRows = useMemo(() => parsedFile?.rows ?? [], [parsedFile]);
  const validItems = useMemo(
    () =>
      parsedRows
        .filter((r): r is { rowLabel: string; item: BulkQuestionImportItemPayload } => Boolean(r.item))
        .map((r) => r.item),
    [parsedRows]
  );
  const errorRows = useMemo(() => parsedRows.filter((r) => Boolean(r.error)), [parsedRows]);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    setRawContent(text);
  };

  const handleSubmit = () => {
    if (importMutation.isPending) return;
    if (validItems.length === 0 || errorRows.length > 0) {
      toast.error("Vui lòng chọn file JSON hoặc CSV sạch không có dòng lỗi trước khi nhập.");
      return;
    }
    if (isOfficial && !/^[A-Za-z0-9._:-]{2,128}$/.test(bankVersion.trim())) {
      toast.error("Mã phiên bản ngân hàng (bank_version) không hợp lệ.");
      return;
    }

    setElapsedSeconds(0);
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
          setRawContent("");
          setFileName("");
        },
        onError: (err) => {
          toast.error(adminFailure(err, "Nhập câu hỏi thất bại.").message);
        },
        onSettled: () => {
          setElapsedSeconds(0);
        },
      }
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && importMutation.isPending) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <FileJson2 className="size-5 text-primary" />
            {isOfficial
              ? "Nhập hàng loạt Ngân hàng chuẩn (JSON / CSV)"
              : "Nhập hàng loạt Câu hỏi tự biên soạn (JSON / CSV)"}
          </DialogTitle>
          <DialogDescription>
            {isOfficial
              ? "Tải lên file JSON hoặc CSV đã chuẩn hóa để tạo hoặc cập nhật phiên bản ngân hàng chuẩn (bank_version) và đồng bộ dữ liệu sang Practice."
              : "Tải lên file JSON hoặc CSV cho câu hỏi biên soạn riêng (không gắn phiên bản ngân hàng và có thể phân vào nhiều chương sau)."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 p-3.5">
            <div className="space-y-1 text-sm">
              <p className="font-semibold">Bước 1: Chuẩn bị file JSON (khuyên dùng) hoặc CSV</p>
              <p className="text-xs text-muted-foreground">
                {isOfficial
                  ? "Hỗ trợ JSON mảng câu hỏi ([...]) hoặc file CSV chuẩn gồm chapterNumber (1-6), content, options, applicableLicenses, isCritical, explanation."
                  : "Hỗ trợ JSON mảng câu hỏi ([...]) hoặc file CSV chuẩn gồm content, options, explanation, isCritical, mediaFileId."}
              </p>
              {onOpenGuide && (
                <button
                  type="button"
                  disabled={importMutation.isPending}
                  onClick={() => {
                    onOpenChange(false);
                    onOpenGuide();
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary underline underline-offset-2 hover:text-primary/80 disabled:opacity-50"
                >
                  <HelpCircle className="size-3.5" />
                  Xem hướng dẫn chi tiết &amp; bảng quy chuẩn trường dữ liệu
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={importMutation.isPending}
                onClick={() => downloadQuestionJsonTemplate(mode)}
                className="gap-1.5"
              >
                <Download className="size-4" /> Mẫu .json
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={importMutation.isPending}
                onClick={() => downloadQuestionCsvTemplate(mode)}
                className="gap-1.5"
              >
                <FileSpreadsheet className="size-4" /> Mẫu .csv
              </Button>
            </div>
          </div>

          {isOfficial ? (
            <div className="space-y-3 rounded-xl border p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm font-medium">
                  <span>Phiên bản ngân hàng áp dụng (bank_version)</span>
                  <Input
                    value={bankVersion}
                    disabled={importMutation.isPending}
                    onChange={(e) => setBankVersion(e.target.value)}
                    placeholder="Ví dụ: dts-2026-test-30"
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  <span>Nếu trùng câu trong cùng bank_version</span>
                  <select
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                    value={onDuplicate}
                    disabled={importMutation.isPending}
                    onChange={(e) => setOnDuplicate(e.target.value === "SKIP" ? "SKIP" : "REVISE")}
                  >
                    <option value="REVISE">Cập nhật câu cũ theo dữ liệu mới (tăng questionVersion)</option>
                    <option value="SKIP">Bỏ qua câu đã tồn tại</option>
                  </select>
                </label>
              </div>
              <label className="flex items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={archivePrevious}
                  disabled={importMutation.isPending}
                  onChange={(e) => setArchivePrevious(e.target.checked)}
                  className="mt-1"
                />
                <span>
                  Chuyển các phiên bản ngân hàng chuẩn trước đó sang <strong>Lưu trữ</strong> (chỉ tích khi thay thế hoàn toàn bộ 600 câu hiện hành; <strong>nên bỏ tích</strong> khi nhập thử nghiệm).
                </span>
              </label>
              {archivePrevious ? (
                <div className="flex items-start gap-2 rounded-lg border border-orange-300 bg-orange-50 p-2.5 text-xs text-orange-950">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-orange-600" />
                  <span>
                    <strong>Cảnh báo:</strong> Bạn đang chọn lưu trữ các phiên bản ngân hàng cũ. Nếu file này chỉ có ít câu hỏi để test, bộ 600 câu hiện hành sẽ bị chuyển sang Lưu trữ.
                  </span>
                </div>
              ) : (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  <span>
                    Quá trình nhập chỉ đồng bộ ngân hàng câu hỏi sang Practice và giữ nguyên các phiên bản ngân hàng trước đó cũng như các <strong>Bộ đề luyện tập cũ</strong>.
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border p-3.5 text-sm">
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={publishCustomNow}
                  disabled={importMutation.isPending}
                  onChange={(e) => setPublishCustomNow(e.target.checked)}
                />
                <span>
                  Xuất bản &amp; đồng bộ dữ liệu sang Practice ngay sau khi nhập (bỏ chọn nếu muốn lưu Bản nháp để rà soát hoặc xóa gọn sau khi test)
                </span>
              </label>
            </div>
          )}

          <div className="rounded-xl border border-dashed border-primary/40 bg-background p-4">
            <label
              className={`flex flex-col items-center justify-center gap-2 text-center ${
                importMutation.isPending ? "cursor-not-allowed opacity-60" : "cursor-pointer"
              }`}
            >
              <Upload className="size-6 text-primary" />
              <span className="text-sm font-medium">
                {fileName ? `Đã chọn file: ${fileName}` : "Chọn file .json hoặc .csv từ máy tính"}
              </span>
              <span className="text-xs text-muted-foreground">
                Hỗ trợ .json (mảng câu hỏi hoặc object {"{ items: [...] }"}) và .csv (UTF-8)
              </span>
              <input
                type="file"
                accept=".json,.csv,application/json,text/csv"
                disabled={importMutation.isPending}
                className="sr-only"
                onChange={(e) => void handleFileChange(e.target.files?.[0])}
              />
            </label>
          </div>

          {importMutation.isPending && (
            <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/90 p-3 text-xs text-blue-900">
              <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-blue-600" />
              <div className="space-y-0.5">
                <p className="font-semibold">
                  Đang nhập {validItems.length} câu hỏi &amp; đồng bộ sang Practice... ({elapsedSeconds}s)
                </p>
                <p className="text-blue-700/90">
                  Vui lòng giữ nguyên cửa sổ cho đến khi hệ thống xác nhận hoàn tất.
                </p>
              </div>
            </div>
          )}

          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {parsedFile && (
                  <Badge variant="secondary" className="font-mono text-xs">
                    Định dạng: {parsedFile.format}
                  </Badge>
                )}
                <Badge variant="outline" className="gap-1">
                  <CheckCircle2 className="size-3.5 text-emerald-600" /> Hợp lệ: {validItems.length} câu
                </Badge>
                {errorRows.length > 0 && (
                  <Badge variant="destructive" className="gap-1">
                    <AlertTriangle className="size-3.5" /> Lỗi cấu trúc: {errorRows.length} mục
                  </Badge>
                )}
              </div>

              {errorRows.length > 0 && (
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                  {errorRows.slice(0, 20).map((r, idx) => (
                    <p key={`${r.rowLabel}-${idx}`}>
                      <strong>{r.rowLabel}:</strong> {r.error}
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
                          {isOfficial && <td className="px-3 py-2 whitespace-nowrap">Chương {item.chapterNumber}</td>}
                          <td className="max-w-md truncate px-3 py-2">{item.content}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {item.options.length} đáp án (Đúng:{" "}
                            {String.fromCharCode(65 + Math.max(0, item.options.findIndex((o) => o.isCorrect)))})
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">{item.isCritical ? "Có" : "Không"}</td>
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
          <Button
            type="button"
            variant="outline"
            disabled={importMutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={importMutation.isPending || validItems.length === 0 || errorRows.length > 0}
          >
            {importMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            {importMutation.isPending
              ? `Đang nhập (${elapsedSeconds}s)...`
              : `Nhập ${validItems.length} câu hỏi & Đồng bộ dữ liệu`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
