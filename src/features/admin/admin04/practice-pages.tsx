"use client";
import Link from 'next/link';
import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {AlertTriangle,CheckCircle2,Loader2} from 'lucide-react';
import {useAdminAccess} from '../foundation/admin-access-provider';
import {AdminPageState} from '../foundation/components/admin-page-state';
import {AdminPageHeader} from '../foundation/components/admin-page-header';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Badge} from '@/components/ui/badge';
import {useLicenseCatalog} from '@/features/license/use-license';
import {getMatrix,listPractice,detailPractice} from './read-api';
import type {MatrixPolicy} from './read-contract';
import {getAffectedPresets,resolveAffectedPreset} from './write-api';
import {PresetWorkflow} from './preset-workflow';
import styles from '@/features/admin/admin-business-pages.module.css';

type Filter={licenseClass:string;bankVersion:string;status:string;search:string;page:number};
const initial:Filter={licenseClass:'',bankVersion:'',status:'',search:'',page:0};
const format=(value:string|null)=>value?new Date(value).toLocaleString('vi-VN'):'Chưa có';
const labels: Record<string, string> = { DRAFT: 'Bản nháp', REJECTED: 'Đã từ chối', IN_REVIEW: 'Đang xem xét', APPROVED: 'Đã duyệt', PUBLISHED: 'Đã công bố', ARCHIVED: 'Đã lưu trữ' };

function Matrix({ value }: { value: MatrixPolicy }) {
 const metrics = [
  ['Ngân hàng câu hỏi', value.bankVersion],
  ['Số câu', value.totalQuestions],
  ['Thời gian', `${value.durationMinutes} phút`],
  ['Số câu cần đúng', value.requiredCorrect],
  ['Số câu điểm liệt', value.criticalQuestionCount],
 ] as const;
 return <section className={`${styles.panel} space-y-6`}>
  <h2 className={styles.subhead}>Cấu hình thi ngẫu nhiên — Hạng {value.licenseClass}</h2>
  <dl className={styles.matrixGrid}>{metrics.map(([name, val]) => <div key={name} className={styles.metric}><dt>{name}</dt><dd>{val}</dd></div>)}</dl>
  <div>
   <h3 className="mb-4 text-[16px] font-bold">Số câu theo chương</h3>
   <div className={styles.matrixGrid}>{Object.entries(value.chapterQuotas).map(([chapter,n]) => <div className={styles.metric} key={chapter}>Chương {chapter}: <strong>{n} câu</strong></div>)}</div>
  </div>
  {(value.effectiveFrom || value.effectiveUntil) && <p className="text-[14px] text-muted-foreground">Thời gian áp dụng: {value.effectiveFrom ? format(value.effectiveFrom) : 'Không giới hạn'} – {value.effectiveUntil ? format(value.effectiveUntil) : 'Không giới hạn'}</p>}
 </section>;
}

export function PracticeAdmin04List({ initialLicense = '' }: { initialLicense?: string }) {
 const { access, can, loading, error } = useAdminAccess();
 const qc = useQueryClient();
 const catalog = useLicenseCatalog();
 const [tab, setTab] = useState<'presets' | 'matrix'>('presets');
 const [draft, setDraft] = useState<Filter>({ ...initial, licenseClass: initialLicense });
 const [filter, setFilter] = useState<Filter>({ ...initial, licenseClass: initialLicense });
 const [matrixLicense, setMatrixLicense] = useState(initialLicense);
 const [resolvingId, setResolvingId] = useState<string | null>(null);
 const [resolveError, setResolveError] = useState('');
 const [showAllAffected, setShowAllAffected] = useState(false);
 const permitted = Boolean(access && !error && can('practice-exam-sets', 'read'));
 const who = access?.actorId ?? '';
 const list = useQuery({ queryKey: ['admin', 'admin04', 'practice', who, filter], queryFn: ({ signal }) => listPractice(who, filter, signal), enabled: permitted && tab === 'presets', retry: false });
 const affected = useQuery({ queryKey: ['admin', 'admin04', 'affected-presets', who], queryFn: ({ signal }) => getAffectedPresets(who, signal), enabled: permitted && tab === 'presets', retry: false });
 const matrix = useQuery({ queryKey: ['admin', 'admin04', 'matrix', who, matrixLicense], queryFn: ({ signal }) => getMatrix(who, matrixLicense, signal), enabled: permitted && tab === 'matrix' && Boolean(matrixLicense), retry: false });

 const handleQuickReplace = async (presetId: string) => {
  if (!who || resolvingId) return;
  setResolvingId(presetId);
  setResolveError('');
  try {
   await resolveAffectedPreset(who, presetId, { action: 'REPLACE_AND_PUBLISH', useSuggestedReplacements: true });
   await Promise.all([
    qc.invalidateQueries({ queryKey: ['admin', 'admin04', 'practice'] }),
    qc.invalidateQueries({ queryKey: ['admin', 'admin04', 'affected-presets'] }),
   ]);
  } catch (err) {
   setResolveError(err instanceof Error ? err.message : 'Xử lý bộ đề thất bại.');
  } finally {
   setResolvingId(null);
  }
 };

 return <div className={styles.page} data-testid="admin-practice-sets-page">
  <AdminPageHeader title="Bộ đề luyện tập" description="Quản lý bộ đề và xem cấu hình thi thử theo hạng GPLX." actions={can('practice-exam-sets', 'create') ? <Button asChild><Link href="/admin/practice-exam-sets/create">Tạo bộ đề</Link></Button> : undefined}/>
  <div className={styles.tabs} role="group" aria-label="Nội dung bộ đề">
   <Button className={styles.tabButton} variant={tab === 'presets' ? 'default' : 'outline'} onClick={() => setTab('presets')}>Bộ đề cố định</Button>
   <Button className={styles.tabButton} variant={tab === 'matrix' ? 'default' : 'outline'} onClick={() => setTab('matrix')}>Cấu hình thi ngẫu nhiên</Button>
  </div>
  {loading ? <AdminPageState state="loading"/> : !permitted ? <AdminPageState state="forbidden" title="Bạn chưa được cấp quyền xem bộ đề luyện tập"/> : tab === 'matrix' ? <>
   <section className={styles.panel}>
    <label className="flex max-w-sm flex-col gap-2 font-semibold">Hạng GPLX
     <select className="rounded-xl border bg-background px-3" value={matrixLicense} onChange={e => setMatrixLicense(e.target.value)}><option value="">Chọn hạng</option>{catalog.data?.map(l => <option value={l.code} key={l.code}>{l.code} — {l.title}</option>)}</select>
    </label>
   </section>
   {!matrixLicense ? <AdminPageState state="empty" title="Chọn hạng GPLX để xem cấu hình" /> : matrix.isPending ? <AdminPageState state="loading" /> : matrix.isError ? <AdminPageState state="error" error={matrix.error} onRetry={() => void matrix.refetch()} /> : matrix.data ? <Matrix value={matrix.data} /> : null}
  </> : <>
   {affected.data && affected.data.length > 0 && (
    <section role="alert" className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50/90 p-5 text-amber-950">
     <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 font-bold">
       <AlertTriangle className="size-5 text-amber-700" />
       <span>Có {affected.data.length} bộ đề cần cập nhật câu hỏi do Content Builder vừa chỉnh sửa hoặc xóa câu hỏi</span>
      </div>
      <Badge variant="outline" className="border-amber-400 bg-white text-amber-900">Tiến độ &amp; bài cũ vẫn được giữ nguyên qua snapshot</Badge>
     </div>
     {resolveError && <p className="text-sm font-medium text-destructive">{resolveError}</p>}
     <div className="space-y-2">
      {(showAllAffected ? affected.data : affected.data.slice(0, 5)).map(item => {
       const allReplaced = item.missingQuestions.every(m => m.resolutionType === 'REPLACED' && m.suggestedQuestionId != null);
       return (
        <div key={item.presetId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3.5 text-sm">
         <div className="space-y-0.5">
          <p className="font-semibold">
           [{item.code}] {item.title} · V{item.versionNumber} · Hạng {item.licenseClass} ({labels[item.status] ?? item.status})
          </p>
          <p className="text-muted-foreground">
           Thiếu {item.missingCount} câu — {allReplaced ? 'Đã có câu hỏi phiên bản mới thay thế sẵn.' : 'Có câu bị xóa hẳn, bắt buộc chọn bổ sung câu thay thế.'}
          </p>
         </div>
         <div className="flex flex-wrap items-center gap-2">
          {allReplaced && item.status === 'PUBLISHED' && can('practice-exam-sets', 'publish') && (
           <Button
            type="button"
            size="sm"
            disabled={resolvingId === item.presetId}
            onClick={() => void handleQuickReplace(item.presetId)}
            className="gap-1.5"
           >
            {resolvingId === item.presetId ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
            Lưu trữ đề cũ &amp; Tạo đề mới
           </Button>
          )}
          <Button asChild size="sm" variant="outline">
           <Link href={`/admin/practice-exam-sets/${encodeURIComponent(item.presetId)}`}>Xử lý chi tiết</Link>
          </Button>
         </div>
        </div>
       );
      })}
     </div>
     {affected.data.length > 5 && (
      <Button type="button" size="sm" variant="outline" className="bg-white" onClick={() => setShowAllAffected(x => !x)}>
       {showAllAffected ? 'Thu gọn danh sách cảnh báo' : `Xem tất cả ${affected.data.length} bộ đề cần cập nhật`}
      </Button>
     )}
    </section>
   )}
   <form className={`${styles.panel} ${styles.practiceFilterBar}`} onSubmit={e => { e.preventDefault(); setFilter({ ...draft, page: 0 }); }}>
    <div className={styles.formGridFour}>
     <label className="flex flex-col gap-2 font-semibold">Hạng GPLX
      <select className="rounded-xl border bg-background px-3" value={draft.licenseClass} onChange={e => setDraft(x => ({ ...x, licenseClass: e.target.value }))}><option value="">Tất cả hạng</option>{catalog.data?.map(l => <option key={l.code} value={l.code}>{l.code} — {l.title}</option>)}</select>
     </label>
     <label className="flex flex-col gap-2 font-semibold">Phiên bản câu hỏi
      <Input value={draft.bankVersion} onChange={e => setDraft(x => ({ ...x, bankVersion: e.target.value }))} placeholder="Tất cả phiên bản" />
     </label>
     <label className="flex flex-col gap-2 font-semibold">Trạng thái
      <select className="rounded-xl border bg-background px-3" value={draft.status} onChange={e => setDraft(x => ({ ...x, status: e.target.value }))}>{['', 'DRAFT', 'PUBLISHED', 'ARCHIVED'].map(s => <option key={s} value={s}>{s ? labels[s] : 'Tất cả trạng thái'}</option>)}</select>
     </label>
     <label className="flex flex-col gap-2 font-semibold">Tìm bộ đề
      <Input value={draft.search} onChange={e => setDraft(x => ({ ...x, search: e.target.value }))} placeholder="Tên hoặc mã bộ đề" />
     </label>
    </div>
    <div className={styles.practiceFilterAction}><Button type="submit" disabled={list.isFetching}>Tìm kiếm</Button></div>
   </form>
   <section className={styles.tableCard}>
    <div className={styles.tableWrap}>
     <table className={styles.table}><thead><tr>{['Bộ đề', 'Hạng', 'Phiên bản câu hỏi', 'Số câu / Thời gian', 'Phiên bản', 'Trạng thái', 'Cập nhật', 'Thao tác'].map(x => <th key={x}>{x}</th>)}</tr></thead>
      <tbody>{list.data?.items.map(x => <tr key={x.id}>
       <td>
        <p className={styles.tableTitle}>{x.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
         <span className={styles.tableSecondary}>{x.code}</span>
         {x.hasMissingQuestions && <Badge variant="destructive" className="text-[11px]">Cần cập nhật câu</Badge>}
        </div>
       </td>
       <td>{x.licenseClass}</td><td>{x.bankVersion}</td><td>{x.totalQuestions} câu / {x.durationMinutes} phút</td><td>V{x.versionNumber}</td>
       <td>{labels[x.status] ?? x.status}</td><td>{format(x.updatedAt)}</td>
       <td><Link className="font-semibold text-primary hover:underline" href={`/admin/practice-exam-sets/${encodeURIComponent(x.id)}`}>Chi tiết</Link></td>
      </tr>)}
      {list.isSuccess && !list.data?.items.length && <tr><td colSpan={8} className={styles.emptyPanel}>Không có bộ đề phù hợp với bộ lọc.</td></tr>}</tbody>
     </table>
    </div>
    {list.data && <div className={styles.toolbarFooter}>
      <span>{list.data.total} bộ đề · Trang {filter.page + 1}</span>
      <div className="flex gap-2"><Button variant="outline" disabled={filter.page === 0 || list.isFetching} onClick={() => setFilter(x => ({ ...x, page: x.page - 1 }))}>Trước</Button><Button variant="outline" disabled={(filter.page + 1) * list.data.limit >= list.data.total || list.isFetching} onClick={() => setFilter(x => ({ ...x, page: x.page + 1 }))}>Sau</Button></div>
    </div>}
   </section>
   {list.isPending ? <AdminPageState state="loading" /> : list.isError ? <AdminPageState state="error" error={list.error} onRetry={() => void list.refetch()} /> : null}
  </>}
 </div>;
}

export function PracticeAdmin04Detail({ id }: { id: string }) {
 const { access, can, loading, error } = useAdminAccess();
 const permitted = Boolean(access && !error && can('practice-exam-sets', 'read'));
 const detail = useQuery({ queryKey: ['admin', 'admin04', 'practice-detail', access?.actorId ?? '', id], queryFn: ({ signal }) => detailPractice(access!.actorId, id, signal), enabled: permitted, retry: false });
 return <div className={styles.page}>
  <AdminPageHeader title="Chi tiết bộ đề luyện tập" actions={<Button asChild variant="outline"><Link href="/admin/practice-exam-sets">Quay lại danh sách</Link></Button>} />
  {loading ? <AdminPageState state="loading"/> : !permitted ? <AdminPageState state="forbidden" title="Bạn chưa được cấp quyền xem bộ đề luyện tập"/> : detail.isPending ? <AdminPageState state="loading" /> : detail.isError ? <AdminPageState state="error" error={detail.error} onRetry={() => void detail.refetch()} /> : detail.data ? <>
   <section className={styles.panel}>
    <div className="flex flex-wrap items-start justify-between gap-4">
     <div>
      <h2 className="text-xl font-bold">{detail.data.metadata.title}</h2>
      <p className="mt-1 text-[14.5px] text-muted-foreground">{detail.data.metadata.code} · Hạng {detail.data.metadata.licenseClass} · Ngân hàng {detail.data.metadata.bankVersion} · V{detail.data.metadata.versionNumber}</p>
     </div>
     <span className={styles.detailPill}>{labels[detail.data.metadata.status] ?? detail.data.metadata.status} · {detail.data.metadata.totalQuestions} câu / {detail.data.metadata.durationMinutes} phút</span>
    </div>
   </section>
   <PresetWorkflow value={detail.data} />
  </> : null}
 </div>;
}
