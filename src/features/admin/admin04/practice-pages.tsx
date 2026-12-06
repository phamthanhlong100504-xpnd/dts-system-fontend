"use client";
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {AlertTriangle,CheckCircle2,ChevronDown,Loader2,Plus,Search,Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {useAdminAccess} from '../foundation/admin-access-provider';
import {AdminPageState} from '../foundation/components/admin-page-state';
import {AdminPageHeader} from '../foundation/components/admin-page-header';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Badge} from '@/components/ui/badge';
import {useLicenseCatalog} from '@/features/license/use-license';
import {listPractice,detailPractice} from './read-api';
import {deletePreset,getAffectedPresets,getPresetBatch,resolveAffectedPreset,startPresetBatch} from './write-api';
import {canReplaceAffectedPreset,type PresetBatch} from './write-contract';
import {PresetWorkflow} from './preset-workflow';
import styles from '@/features/admin/admin-business-pages.module.css';
import examStyles from './admin-exam-visual.module.css';

type Filter={licenseClass:string;bankVersion:string;status:string;search:string;page:number};
const initial:Filter={licenseClass:'',bankVersion:'',status:'',search:'',page:0};
const format=(value:string|null)=>value?new Date(value).toLocaleString('vi-VN'):'Chưa có';
const labels: Record<string, string> = { DRAFT: 'Bản nháp', REJECTED: 'Đã từ chối', IN_REVIEW: 'Đang xem xét', APPROVED: 'Đã duyệt', PUBLISHED: 'Đã công bố', ARCHIVED: 'Đã lưu trữ' };

function PresetBatchProgress({batch}: {batch: PresetBatch}) {
 const updated = batch.items.filter(item => item.outcome === 'UPDATED').length;
 const skipped = batch.items.filter(item => item.outcome === 'SKIPPED').length;
 const failed = batch.items.filter(item => item.outcome === 'FAILED').length;
 const completed = updated + skipped + failed;
 const outcomes = {PENDING: 'Đang chờ', UPDATED: 'Đã cập nhật', SKIPPED: 'Đã bỏ qua', FAILED: 'Thất bại'};
 return <div className="space-y-2 rounded-xl border bg-card p-3 text-sm text-card-foreground">
  <div role="status" className="space-y-1">
   <p className="font-semibold">{batch.running ? 'Đang cập nhật' : 'Đã xử lý'} {completed}/{batch.items.length} bộ đề</p>
   <p className="text-muted-foreground">{updated} cập nhật · {skipped} bỏ qua · {failed} thất bại</p>
  </div>
  <progress className="block h-2 w-full accent-primary" aria-label="Tiến độ cập nhật bộ đề" value={completed} max={batch.items.length}/>
  <details>
   <summary className="cursor-pointer font-medium text-primary">Kết quả từng bộ đề</summary>
   <ul className="mt-2 max-h-72 divide-y overflow-y-auto">
    {batch.items.map(item => <li key={item.presetId} className="flex flex-wrap items-start justify-between gap-2 py-2">
     <div>
      <p>[{item.code}] {item.title}</p>
      {item.message && <p className="text-muted-foreground">{item.message}</p>}
     </div>
     <div className="flex items-center gap-2">
      <Badge variant={item.outcome === 'FAILED' ? 'destructive' : 'secondary'}>{outcomes[item.outcome]}</Badge>
      {(item.newVersionId || item.outcome === 'FAILED') &&
       <Link className="font-medium text-primary hover:underline" href={`/admin/practice-exam-sets/${encodeURIComponent(item.newVersionId ?? item.presetId)}`}>
        {item.newVersionId ? 'Xem bản mới' : 'Xử lý chi tiết'}
       </Link>}
     </div>
    </li>)}
   </ul>
  </details>
 </div>;
}

export function PracticeAdmin04List({ initialLicense = '' }: { initialLicense?: string }) {
 const { access, can, loading, error } = useAdminAccess();
 const qc = useQueryClient();
 const catalog = useLicenseCatalog();
 const [tab, setTab] = useState<'presets' | 'archived'>('presets');
 const [draft, setDraft] = useState<Filter>({ ...initial, licenseClass: initialLicense });
 const [filter, setFilter] = useState<Filter>({ ...initial, licenseClass: initialLicense });
 const [archivedDraft, setArchivedDraft] = useState<Filter>({ ...initial, licenseClass: initialLicense, status: 'ARCHIVED' });
 const [archivedFilter, setArchivedFilter] = useState<Filter>({ ...initial, licenseClass: initialLicense, status: 'ARCHIVED' });
 const [resolvingId, setResolvingId] = useState<string | null>(null);
 const [deletingId, setDeletingId] = useState<string | null>(null);
 const [resolveError, setResolveError] = useState('');
 const [showAffected, setShowAffected] = useState(false);
 const permitted = Boolean(access && !error && can('practice-exam-sets', 'read'));
 const who = access?.actorId ?? '';
 const list = useQuery({ queryKey: ['admin', 'admin04', 'practice', 'active', who, filter], queryFn: ({ signal }) => listPractice(who, { ...filter, scope: 'ACTIVE' }, signal), enabled: permitted && tab === 'presets', retry: false });
 const archivedList = useQuery({ queryKey: ['admin', 'admin04', 'practice', 'archived', who, archivedFilter], queryFn: ({ signal }) => listPractice(who, { ...archivedFilter, status: 'ARCHIVED', scope: 'ARCHIVED' }, signal), enabled: permitted && tab === 'archived', retry: false });
 const affected = useQuery({ queryKey: ['admin', 'admin04', 'affected-presets', who], queryFn: ({ signal }) => getAffectedPresets(who, signal), enabled: permitted && tab === 'presets', retry: false });
 const batchKey = ['admin', 'admin04', 'preset-batch', who];
 const batch = useQuery({
  queryKey: batchKey,
  queryFn: ({signal}) => getPresetBatch(who, signal),
  enabled: permitted && tab === 'presets',
  refetchInterval: query => query.state.data?.running ? 2000 : false,
  retry: false,
 });
 const startBatch = useMutation({
  mutationFn: (actorId: string) => startPresetBatch(actorId),
  onSuccess: (result, actorId) => {
   qc.setQueryData(['admin', 'admin04', 'preset-batch', actorId], result);
   void qc.invalidateQueries({queryKey: ['admin', 'admin04', 'preset-batch', actorId]});
  },
  onError: (_error, actorId) => {
   void qc.invalidateQueries({queryKey: ['admin', 'admin04', 'preset-batch', actorId]});
   void qc.invalidateQueries({queryKey: ['admin', 'admin04', 'affected-presets', actorId]});
  },
 });
 const eligible = affected.data?.filter(canReplaceAffectedPreset).length ?? 0;
 const lastBatch = useRef<{actor: string; running: boolean}>({actor: '', running: false});
 const batchId = batch.data?.id;
 const batchRunning = batch.data?.running;

 useEffect(() => {
  if (batchRunning === undefined || tab !== 'presets') return;
  const previous = lastBatch.current;
  lastBatch.current = {actor: who, running: batchRunning};
  if (!batchRunning && (batchId || (previous.actor === who && previous.running))) {
   void qc.invalidateQueries({queryKey: ['admin', 'admin04', 'practice']});
   void qc.invalidateQueries({queryKey: ['admin', 'admin04', 'affected-presets', who]});
  }
 }, [batchId, batchRunning, qc, tab, who]);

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

 const handleDeleteDraft = async (presetId: string, presetTitle: string) => {
  if (!who || deletingId) return;
  if (!window.confirm(`Xóa bản nháp "${presetTitle}"? Hành động này không thể hoàn tác.`)) return;
  setDeletingId(presetId);
  try {
   await deletePreset(who, presetId);
   toast.success('Đã xóa bản nháp bộ đề.');
   await Promise.all([
    qc.invalidateQueries({ queryKey: ['admin', 'admin04', 'practice'] }),
    qc.invalidateQueries({ queryKey: ['admin', 'admin04', 'affected-presets'] }),
   ]);
  } catch (err) {
   toast.error(err instanceof Error ? err.message : 'Xóa bản nháp thất bại.');
  } finally {
   setDeletingId(null);
  }
 };

 return <div className={styles.page} data-testid="admin-practice-sets-page">
  <AdminPageHeader title="Bộ đề luyện tập" actions={can('practice-exam-sets', 'create') ? <Button asChild><Link href="/admin/practice-exam-sets/create"><Plus aria-hidden="true" /> Tạo bộ đề</Link></Button> : undefined}/>
  <div className={styles.tabs} data-theory-tabs role="group" aria-label="Nội dung bộ đề">
   <Button className={styles.tabButton} variant={tab === 'presets' ? 'default' : 'outline'} aria-pressed={tab === 'presets'} onClick={() => setTab('presets')}>Hiện hành</Button>
   <Button className={styles.tabButton} variant={tab === 'archived' ? 'default' : 'outline'} aria-pressed={tab === 'archived'} onClick={() => setTab('archived')}>Lưu trữ</Button>
  </div>
  {loading ? <AdminPageState state="loading"/> : !permitted ? <AdminPageState state="forbidden" title="Bạn chưa được cấp quyền xem bộ đề luyện tập"/> : tab === 'archived' ? <>
   <section className="rounded-2xl border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
    <strong>Chỉ xem.</strong> Mở tab Hiện hành để chỉnh sửa bộ đề.
   </section>
   <form className={`${styles.panel} ${examStyles.listFilterPanel}`} onSubmit={e => { e.preventDefault(); setArchivedFilter({ ...archivedDraft, status: 'ARCHIVED', page: 0 }); }}>
    <div className={examStyles.listFilters}>
     <label className="flex flex-col gap-2 font-semibold">Tìm bộ đề
      <Input value={archivedDraft.search} onChange={e => setArchivedDraft(x => ({ ...x, search: e.target.value }))} placeholder="Tên hoặc mã bộ đề" />
     </label>
     <label className="flex flex-col gap-2 font-semibold">Hạng GPLX
      <select className="w-full rounded-xl border bg-background px-3" value={archivedDraft.licenseClass} onChange={e => setArchivedDraft(x => ({ ...x, licenseClass: e.target.value }))}><option value="">Tất cả hạng</option>{catalog.data?.map(l => <option key={l.code} value={l.code}>{l.code} — {l.title}</option>)}</select>
     </label>
     <Button type="submit" disabled={archivedList.isFetching}><Search aria-hidden="true" /> Tìm kiếm</Button>
    </div>
    <details className={examStyles.advancedFilters}>
     <summary className={examStyles.disclosureSummary}>Lọc theo ngân hàng{archivedDraft.bankVersion&&<Badge variant="secondary" className="max-w-40 truncate">{archivedDraft.bankVersion}</Badge>} <ChevronDown aria-hidden="true" /></summary>
     <label className="flex flex-col gap-2 font-semibold">Phiên bản ngân hàng
      <Input value={archivedDraft.bankVersion} onChange={e => setArchivedDraft(x => ({ ...x, bankVersion: e.target.value }))} placeholder="Tất cả phiên bản" />
     </label>
    </details>
   </form>
   <section className={styles.tableCard}>
    <div className={styles.tableWrap}>
     <table className={styles.table} data-theory-list role="table"><thead role="rowgroup"><tr role="row">{['Bộ đề', 'Hạng', 'Ngân hàng câu hỏi', 'Cấu hình và phiên bản', 'Trạng thái', 'Cập nhật', 'Thao tác'].map(x => <th role="columnheader" key={x}>{x}</th>)}</tr></thead>
      <tbody role="rowgroup">{archivedList.data?.items.map(x => <tr key={x.id} role="row">
       <td role="cell">
        <p className={styles.tableTitle}>{x.title}</p>
        <span className={styles.tableSecondary + " break-all"}>{x.code}</span>
       </td>
       <td role="cell" data-label="Hạng">{x.licenseClass}</td>
       <td role="cell" data-label="Ngân hàng">{x.bankVersion}</td>
       <td role="cell" data-label="Cấu hình và phiên bản">
        <p>{x.totalQuestions} câu · {x.durationMinutes} phút</p>
        <span className="font-semibold">Phiên bản {x.versionNumber}</span>
        {x.versionNumbers.length > 1 && <span className="block text-xs text-muted-foreground">Tất cả: {x.versionNumbers.join(', ')}</span>}
       </td>
       <td role="cell" data-label="Trạng thái"><Badge variant="secondary">Đã lưu trữ · Chỉ xem</Badge></td><td role="cell" data-label="Cập nhật">{format(x.updatedAt)}</td>
       <td role="cell" className="space-x-2">
        <Link className="font-semibold text-primary hover:underline" href={`/admin/practice-exam-sets/${encodeURIComponent(x.id)}`}>Xem lại</Link>
        {x.latestVersionId && x.latestVersionId !== x.id && x.latestVersionNumber > x.versionNumber && (
         <Link className="text-xs font-medium text-muted-foreground hover:underline" href={`/admin/practice-exam-sets/${encodeURIComponent(x.latestVersionId)}`}>· Bản mới nhất ({x.latestVersionNumber})</Link>
        )}
       </td>
      </tr>)}
      {archivedList.isSuccess && !archivedList.data?.items.length && <tr role="row"><td role="cell" colSpan={7} className={styles.emptyPanel}>Chưa có bộ đề đã lưu trữ nào phù hợp bộ lọc.</td></tr>}</tbody>
     </table>
    </div>
    {archivedList.data && <div className={styles.toolbarFooter}>
      <span>{archivedList.data.total} bản lưu trữ · Trang {archivedFilter.page + 1}</span>
      <div className="flex gap-2"><Button variant="outline" disabled={archivedFilter.page === 0 || archivedList.isFetching} onClick={() => setArchivedFilter(x => ({ ...x, page: x.page - 1 }))}>Trước</Button><Button variant="outline" disabled={(archivedFilter.page + 1) * archivedList.data.limit >= archivedList.data.total || archivedList.isFetching} onClick={() => setArchivedFilter(x => ({ ...x, page: x.page + 1 }))}>Sau</Button></div>
    </div>}
   </section>
   {archivedList.isPending ? <AdminPageState state="loading" /> : archivedList.isError ? <AdminPageState state="error" error={archivedList.error} onRetry={() => void archivedList.refetch()} /> : null}
  </> : <>
   {(Boolean(affected.data?.length) || batchId) && (
    <section className={styles.affectedPresets} aria-label="Bộ đề cần cập nhật">
     <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="flex items-center gap-2 font-semibold" role="status">
       <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
       {affected.data?.length ? `${affected.data.length} bộ đề cần cập nhật câu hỏi` : 'Cập nhật hàng loạt bộ đề'}
      </p>
      <div className="flex flex-wrap items-center gap-2">
      {!!eligible && can('practice-exam-sets', 'publish') && <Button
       type="button"
       size="sm"
       disabled={startBatch.isPending || batchRunning || resolvingId !== null}
       onClick={() => startBatch.mutate(who)}
      >
       {startBatch.isPending ? 'Đang gửi yêu cầu…' : `Cập nhật ${eligible} bộ đề`}
      </Button>}
      {!!affected.data?.length && <Button
       type="button"
       size="sm"
       variant="outline"
       aria-expanded={showAffected}
       aria-controls="affected-practice-presets"
       onClick={() => setShowAffected(!showAffected)}
      >
       {showAffected ? 'Thu gọn' : 'Xem bộ đề cần cập nhật'}
      </Button>}
      </div>
     </div>
     {startBatch.isError && startBatch.variables === who && <p role="alert" className="text-sm text-destructive">{startBatch.error.message}</p>}
     {batch.isError && <div className="flex items-center gap-2 text-sm">
      <p role="alert" className="text-destructive">Không tải được tiến độ cập nhật bộ đề.</p>
      <Button type="button" size="sm" variant="outline" onClick={() => void batch.refetch()}>Tải lại tiến độ</Button>
     </div>}
     {batch.data?.id && <PresetBatchProgress batch={batch.data}/>}
     {resolveError && <p role="alert" className="text-sm text-destructive">{resolveError}</p>}
     <div id="affected-practice-presets" hidden={!showAffected} className="space-y-2">
      {showAffected && affected.data?.map(item => {
       const allReplaced = item.missingQuestions.length > 0
        && item.missingQuestions.every(m => m.resolutionType === 'REPLACED' && m.suggestedQuestionId != null);
       return (
        <div key={item.presetId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3.5 text-sm text-card-foreground">
         <div className="space-y-0.5">
          <p className="font-semibold">
           [{item.code}] {item.title} · Phiên bản {item.versionNumber} · Hạng {item.licenseClass} ({labels[item.status] ?? item.status})
          </p>
          <p className="text-muted-foreground">
           Thiếu {item.missingCount} câu — {allReplaced ? 'Đã có câu hỏi phiên bản mới thay thế sẵn.' : 'Có câu chưa có phiên bản thay thế hợp lệ. Hãy chọn câu thay thế trong phần chi tiết.'}
          </p>
         </div>
         <div className="flex flex-wrap items-center gap-2">
          {canReplaceAffectedPreset(item) && can('practice-exam-sets', 'publish') && (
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
    </section>
   )}
   <form className={`${styles.panel} ${examStyles.listFilterPanel}`} onSubmit={e => { e.preventDefault(); setFilter({ ...draft, page: 0 }); }}>
    <div className={examStyles.listFilters}>
     <label className="flex flex-col gap-2 font-semibold">Tìm bộ đề
      <Input value={draft.search} onChange={e => setDraft(x => ({ ...x, search: e.target.value }))} placeholder="Tên hoặc mã bộ đề" />
     </label>
     <label className="flex flex-col gap-2 font-semibold">Hạng GPLX
      <select className="w-full rounded-xl border bg-background px-3" value={draft.licenseClass} onChange={e => setDraft(x => ({ ...x, licenseClass: e.target.value }))}><option value="">Tất cả hạng</option>{catalog.data?.map(l => <option key={l.code} value={l.code}>{l.code} — {l.title}</option>)}</select>
     </label>
     <label className="flex flex-col gap-2 font-semibold">Trạng thái
      <select className="w-full rounded-xl border bg-background px-3" value={draft.status} onChange={e => setDraft(x => ({ ...x, status: e.target.value }))}>{['', 'PUBLISHED', 'DRAFT'].map(s => <option key={s} value={s}>{s ? labels[s] : 'Tất cả hiện hành'}</option>)}</select>
     </label>
     <Button type="submit" disabled={list.isFetching}><Search aria-hidden="true" /> Tìm kiếm</Button>
    </div>
    <details className={examStyles.advancedFilters}>
     <summary className={examStyles.disclosureSummary}>Lọc theo ngân hàng{draft.bankVersion&&<Badge variant="secondary" className="max-w-40 truncate">{draft.bankVersion}</Badge>} <ChevronDown aria-hidden="true" /></summary>
     <label className="flex flex-col gap-2 font-semibold">Phiên bản ngân hàng
      <Input value={draft.bankVersion} onChange={e => setDraft(x => ({ ...x, bankVersion: e.target.value }))} placeholder="Tất cả phiên bản" />
     </label>
    </details>
   </form>
   <section className={styles.tableCard}>
    <div className={styles.tableWrap}>
     <table className={styles.table} data-theory-list role="table"><thead role="rowgroup"><tr role="row">{['Bộ đề', 'Hạng GPLX', 'Trạng thái', 'Nội dung đề', 'Cập nhật', 'Thao tác'].map(x => <th role="columnheader" key={x}>{x}</th>)}</tr></thead>
      <tbody role="rowgroup">{list.data?.items.map(x => <tr key={x.id} role="row">
       <td role="cell">
        <p className={styles.tableTitle}>{x.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
         <span className={styles.tableSecondary + " break-all"}>{x.code}</span>
         {x.hasMissingQuestions && <Badge variant="destructive" className="text-[11px]">Cần cập nhật câu</Badge>}
        </div>
       </td>
       <td role="cell" data-label="Hạng">{x.licenseClass}</td>
       <td role="cell" data-label="Trạng thái"><Badge variant={x.status==='PUBLISHED'?'default':'secondary'}>{labels[x.status] ?? x.status}</Badge></td>
       <td role="cell" data-label="Nội dung đề">
        <p>{x.totalQuestions} câu · {x.durationMinutes} phút</p>
        <span className="font-semibold">Phiên bản {x.versionNumber}</span>
        {x.versionNumbers.length > 1 && <span className="block text-xs text-muted-foreground">Các bản: {x.versionNumbers.join(', ')}</span>}
       </td>
       <td role="cell" data-label="Cập nhật">{format(x.updatedAt)}</td>
       <td role="cell">
        <div className="flex items-center gap-3">
         <Link className="font-semibold text-primary hover:underline" href={`/admin/practice-exam-sets/${encodeURIComponent(x.id)}`}>Chi tiết</Link>
         {x.status === 'DRAFT' && can('practice-exam-sets', 'update') && (
          <button
           type="button"
           disabled={deletingId === x.id}
           onClick={() => void handleDeleteDraft(x.id, x.title)}
           className="inline-flex items-center gap-1 text-xs font-semibold text-destructive hover:underline disabled:opacity-50 cursor-pointer"
          >
           <Trash2 className="size-3.5" aria-hidden="true" />
           {deletingId === x.id ? 'Đang xóa…' : 'Xóa'}
          </button>
         )}
        </div>
       </td>
      </tr>)}
      {list.isSuccess && !list.data?.items.length && <tr role="row"><td role="cell" colSpan={6} className={styles.emptyPanel}>Không có bộ đề hiện hành phù hợp với bộ lọc.</td></tr>}</tbody>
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
  {!detail.data&&<AdminPageHeader title="Chi tiết bộ đề luyện tập" actions={<Button asChild variant="outline"><Link href="/admin/practice-exam-sets">Quay lại danh sách</Link></Button>} />}
  {loading?<AdminPageState state="loading"/>:!permitted?<AdminPageState state="forbidden" title="Bạn chưa được cấp quyền xem bộ đề luyện tập"/>:detail.isPending?<AdminPageState state="loading"/>:detail.isError?<AdminPageState state="error" error={detail.error} onRetry={()=>void detail.refetch()}/>:detail.data&&<PresetWorkflow value={detail.data} statusLabel={labels[detail.data.metadata.status]??detail.data.metadata.status}/>}
 </div>;
}
