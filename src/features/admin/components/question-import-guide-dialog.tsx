"use client";

import { AlertTriangle, Copy, Download, FileSpreadsheet, HelpCircle, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ALL_LICENSE_CODES,
  OFFICIAL_CHAPTER_GUIDE,
  downloadQuestionCsvTemplate,
  downloadQuestionJsonTemplate,
  getQuestionJsonTemplate,
  type QuestionImportMode,
} from "./question-import-utils";

interface Props {
  mode: QuestionImportMode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenImport?: () => void;
}

export function QuestionImportGuideDialog({ mode, open, onOpenChange, onOpenImport }: Props) {
  const isOfficial = mode === "OFFICIAL";
  const templateJson = getQuestionJsonTemplate(mode);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(templateJson);
      toast.success("Đã copy cấu trúc JSON mẫu vào bộ nhớ tạm.");
    } catch {
      toast.error("Không thể tự động copy. Vui lòng bôi đen nội dung hoặc tải file mẫu.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg w-[92vw] max-h-[82vh] overflow-y-auto overflow-x-hidden p-5">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <HelpCircle className="size-4 shrink-0 text-primary" />
            {isOfficial
              ? "Hướng dẫn chuẩn bị file Import Ngân hàng chuẩn"
              : "Hướng dẫn chuẩn bị file Import Câu hỏi biên soạn"}
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            Hỗ trợ cả định dạng <strong>JSON</strong> (khuyên dùng) và <strong>CSV</strong> (UTF-8), dùng chung cho nhiều đợt cập nhật ngân hàng câu hỏi.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
            <p className="font-semibold text-slate-900">1. Yêu cầu chung khi chuẩn bị file</p>
            <ul className="list-disc pl-4 space-y-1 text-slate-600 leading-relaxed">
              <li>
                <strong>File JSON:</strong> Hỗ trợ mảng <code className="rounded bg-white px-1 py-0.5 border">[{"{...}"}, {"{...}"}]</code> hoặc object{" "}
                <code className="rounded bg-white px-1 py-0.5 border">{"{ \"items\": [...] }"}</code>. Tương thích cả dạng chuẩn API lẫn dạng file <code className="rounded bg-white px-1 py-0.5 border">questions.json</code>.
              </li>
              <li>
                <strong>File CSV:</strong> Mã hóa UTF-8, dòng đầu là tên cột. Các mã hạng GPLX ngăn cách bởi dấu <code className="rounded bg-white px-1 py-0.5 border">|</code> (VD: <code className="rounded bg-white px-1 py-0.5 border">A1|A|B</code>).
              </li>
              <li>
                Hệ thống tự kiểm tra lỗi từng câu ngay trên trình duyệt trước khi gửi lên server và đồng bộ sang Practice.
              </li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <p className="font-semibold text-slate-900">2. Quy chuẩn các trường dữ liệu (JSON)</p>
            <div className="rounded-lg border border-slate-200 overflow-hidden">
              <table className="w-full table-fixed text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="w-[34%] px-2.5 py-2 font-semibold">Trường</th>
                    <th className="w-[18%] px-2 py-2 font-semibold">Bắt buộc</th>
                    <th className="w-[48%] px-2.5 py-2 font-semibold">Mô tả &amp; Ví dụ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600 align-top">
                  <tr>
                    <td className="px-2.5 py-2 font-mono text-[11px] text-slate-900 break-words">content</td>
                    <td className="px-2 py-2 font-semibold text-rose-600">Có</td>
                    <td className="px-2.5 py-2 break-words">
                      Nội dung câu hỏi (cũng nhận khóa <code className="font-mono text-[11px]">question</code>).
                    </td>
                  </tr>
                  <tr>
                    <td className="px-2.5 py-2 font-mono text-[11px] text-slate-900 break-words">options</td>
                    <td className="px-2 py-2 font-semibold text-rose-600">Có</td>
                    <td className="px-2.5 py-2 break-words">
                      Tối thiểu 2 đáp án: <code className="font-mono text-[11px]">[{"{ content, isCorrect }"}]</code> (đúng 1 đáp án đúng với <code className="font-mono text-[11px]">SINGLE_CHOICE</code>).
                    </td>
                  </tr>
                  {isOfficial && (
                    <tr>
                      <td className="px-2.5 py-2 font-mono text-[11px] text-slate-900 break-words">chapterNumber</td>
                      <td className="px-2 py-2 font-semibold text-rose-600">Có</td>
                      <td className="px-2.5 py-2 break-words">
                        Số nguyên từ <strong>1 đến 6</strong> (cũng nhận <code className="font-mono text-[11px]">chapter_id</code>).
                      </td>
                    </tr>
                  )}
                  {isOfficial && (
                    <tr>
                      <td className="px-2.5 py-2 font-mono text-[11px] text-slate-900 break-words">sourceQuestionId</td>
                      <td className="px-2 py-2 text-slate-500">Không</td>
                      <td className="px-2.5 py-2 break-words">
                        Số thứ tự câu hỏi gốc (VD: <code className="font-mono text-[11px]">1..600</code>). Dùng để chống trùng / cập nhật đúng câu khi nhập lại.
                      </td>
                    </tr>
                  )}
                  {isOfficial && (
                    <tr>
                      <td className="px-2.5 py-2 font-mono text-[11px] text-slate-900 break-words">applicableLicenses</td>
                      <td className="px-2 py-2 text-slate-500">Không</td>
                      <td className="px-2.5 py-2 break-words">
                        Mảng mã hạng áp dụng (bỏ trống sẽ áp dụng cho cả 15 hạng).
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="px-2.5 py-2 font-mono text-[11px] text-slate-900 break-words">isCritical</td>
                    <td className="px-2 py-2 text-slate-500">Không</td>
                    <td className="px-2.5 py-2 break-words">
                      <code className="font-mono text-[11px]">true</code> nếu là câu điểm liệt (mặc định <code className="font-mono text-[11px]">false</code>).
                      {isOfficial && " Có thể kèm criticalLicenses."}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-2.5 py-2 font-mono text-[11px] text-slate-900 break-words">explanation</td>
                    <td className="px-2 py-2 text-slate-500">Không</td>
                    <td className="px-2.5 py-2 break-words">Giải thích đáp án đúng hiển thị khi ôn tập.</td>
                  </tr>
                  <tr>
                    <td className="px-2.5 py-2 font-mono text-[11px] text-slate-900 break-words">mediaFileId</td>
                    <td className="px-2 py-2 text-slate-500">Không</td>
                    <td className="px-2.5 py-2 break-words">
                      UUID ảnh đã tải lên trong mục <strong>Thư viện tài nguyên</strong> (bỏ trống nếu câu không có ảnh).
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {isOfficial && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
              <div>
                <p className="font-semibold text-slate-900">Bảng mã 6 chương chuẩn (chapterNumber)</p>
                <ul className="mt-1 space-y-0.5 text-[11px] text-slate-600">
                  {OFFICIAL_CHAPTER_GUIDE.map((ch) => (
                    <li key={ch.number}>
                      <strong>Chương {ch.number}:</strong> {ch.title}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-slate-900">15 mã hạng GPLX hợp lệ</p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-700 break-words">
                  {ALL_LICENSE_CODES.join(", ")}
                </p>
              </div>
            </div>
          )}

          {isOfficial && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 p-2.5 text-[11px] text-amber-900">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <p className="leading-relaxed">
                <strong>Lưu ý an toàn khi test:</strong> Nếu chỉ nhập bộ câu hỏi nhỏ để thử nghiệm (ví dụ 30 câu), hãy đặt mã <code className="font-mono">bank_version</code> riêng (VD: <code className="font-mono">dts-2026-test-30</code>) và <strong>không tích</strong> ô <em>&quot;Chuyển các phiên bản ngân hàng cũ sang Lưu trữ&quot;</em> để giữ nguyên bộ 600 câu hiện hành.
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-slate-900">3. File mẫu tải nhanh</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button type="button" variant="outline" size="sm" onClick={() => void handleCopyJson()} className="h-7 gap-1 px-2 text-xs">
                  <Copy className="size-3" />
                  Copy JSON
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => downloadQuestionJsonTemplate(mode)}
                  className="h-7 gap-1 px-2 text-xs"
                >
                  <Download className="size-3" />
                  Mẫu .json
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => downloadQuestionCsvTemplate(mode)}
                  className="h-7 gap-1 px-2 text-xs"
                >
                  <FileSpreadsheet className="size-3" />
                  Mẫu .csv
                </Button>
              </div>
            </div>
            <pre className="max-h-48 overflow-y-auto overflow-x-hidden rounded-lg border border-slate-200 bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-100 whitespace-pre-wrap break-words">
              {templateJson}
            </pre>
          </div>
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
          {onOpenImport && (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onOpenImport();
              }}
              className="gap-1.5"
            >
              <Upload className="size-3.5" />
              Mở hộp thoại Nhập file
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
