'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {ArrowDown, ArrowUp, Plus, Shuffle, Trash2, X} from 'lucide-react';
import {toast} from 'sonner';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {simulationChapterLabel} from '@/features/simulations/components/simulation-presentation';
import {useAdminAccess} from '../foundation/admin-access-provider';
import {AdminPageHeader} from '../foundation/components/admin-page-header';
import {AdminPageState} from '../foundation/components/admin-page-state';
import {Gate, Nav, Pager, QueryView} from './read-pages';
import {
  changeSimulationPreset, chapters, current, deleteSimulationDraft, pickerScenarios, presetDetail, presets, saveSimulationDraft,
} from './read-api';
import {DEFAULT_PRESET_QUOTA, type Bank, type Preset, type Scenario} from './read-contract';
import {fillSimulationPreset} from './simulation-preset-picker';
import styles from './admin-simulation-pages.module.css';

const resource = 'simulation-exam-sets';
const base = '/admin/simulations/exam-sets';
const namespace = ['admin', 'admin05'] as const;
const statuses: Record<string, string> = {
  DRAFT: 'Bản nháp', PUBLISHED: 'Đang công bố', ARCHIVED: 'Đã lưu trữ',
};
const label = (status: string) => statuses[status] ?? 'Chưa xác định';
const message = (error: unknown) => error instanceof Error ? error.message : 'Thao tác chưa hoàn tất. Vui lòng thử lại.';

export function SimulationPresets() {
  return <Gate resource={resource}>{actor => <PresetList actor={actor}/>}</Gate>;
}

function PresetList({actor}: {actor: string}) {
  const {can} = useAdminAccess();
  const cache = useQueryClient();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState({bankVersion: '', status: 'PUBLISHED', query: '', page: 0});
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const list = useQuery({
    queryKey: [...namespace, 'presets', actor, filter],
    queryFn: ({signal}) => presets(actor, filter, signal), retry: false,
  });

  async function removeDraft(item: Preset) {
    if (deletingId || !window.confirm(`Xóa bản nháp "${item.title}"? Hành động này không thể hoàn tác.`)) return;
    setDeletingId(item.presetVersionId);
    try {
      await deleteSimulationDraft(actor, item.presetVersionId);
      await cache.invalidateQueries({queryKey: [...namespace, 'presets', actor]});
      toast.success('Đã xóa bản nháp đề thi mô phỏng.');
    } catch (cause) {
      toast.error(message(cause));
    } finally {
      setDeletingId(null);
    }
  }
  return <div className={styles.page}>
    <AdminPageHeader title="Quản lý đề thi mô phỏng" actions={can(resource, 'create') &&
      <Button asChild><Link href={`${base}/create`}><Plus aria-hidden="true"/>Tạo đề thi mới</Link></Button>}/>
    <Nav/>
    <form className={`${styles.filterForm} ${styles.scenarioFilters}`} onSubmit={event => {
      event.preventDefault();
      setFilter(previous => ({...previous, query: search.trim(), page: 0}));
    }}>
      <label className={styles.field}>Tên hoặc mã đề
        <Input type="search" value={search} maxLength={200} onChange={event => setSearch(event.target.value)}/>
      </label>
      <label className={styles.field}>Trạng thái
        <select className={styles.select} value={filter.status}
          onChange={event => setFilter(previous => ({...previous, status: event.target.value, page: 0}))}>
          <option value="">Tất cả</option>
          {Object.entries(statuses).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
      </label>
      <Button className="self-end" type="submit">Tìm kiếm</Button>
    </form>
    <QueryView query={list}>{result => <section className={styles.scenarioResults} aria-label="Danh sách đề thi">
      <div className={styles.scenarioResultsHeader}><h2 aria-live="polite">{result.totalElements} bộ đề</h2></div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead className="border-b bg-muted/30"><tr>
            {['Bộ đề', 'Tình huống', 'Điểm tối đa / đạt', 'Trạng thái', 'Thao tác'].map(text =>
              <th scope="col" className="p-4" key={text}>{text}</th>)}
          </tr></thead>
          <tbody>{result.content.map(item => <tr className="border-b last:border-0" key={item.presetVersionId}>
            <td className="p-4"><div className="font-semibold">{item.title}</div><small className="text-muted-foreground">{item.code}</small></td>
            <td className="p-4">{item.totalScenarios}/10</td>
            <td className="p-4">{item.maxTotalScore} / {item.passingScore}</td>
            <td className="p-4">{label(item.status)}{item.current ? ' · Đang áp dụng' : ''}</td>
            <td className="p-4">
              <div className="flex items-center gap-3">
                <Link className={styles.actionLink} href={`${base}/${item.presetVersionId}`}>
                  {item.status === 'DRAFT' && can(resource, 'update') ? 'Biên tập' : 'Chi tiết'}
                </Link>
                {item.status === 'DRAFT' && can(resource, 'update') && (
                  <button
                    type="button"
                    disabled={deletingId === item.presetVersionId}
                    onClick={() => void removeDraft(item)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-destructive hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    {deletingId === item.presetVersionId ? 'Đang xóa…' : 'Xóa'}
                  </button>
                )}
              </div>
            </td>
          </tr>)}
          {!result.content.length && <tr><td colSpan={5} className="p-8 text-center">Không có bộ đề theo bộ lọc.</td></tr>}</tbody>
        </table>
      </div>
      {result.totalElements > result.size && <Pager page={filter.page} total={result.totalElements} size={result.size}
        disabled={list.isFetching} onChange={page => setFilter(previous => ({...previous, page}))}/>}
    </section>}</QueryView>
  </div>;
}

export function SimulationPresetCreate() {
  return <Gate resource={resource}>{actor => <CreatePreset actor={actor}/>}</Gate>;
}

function CreatePreset({actor}: {actor: string}) {
  const {can} = useAdminAccess();
  const allowed = can(resource, 'create') && can('simulation-scenarios', 'read');
  const bank = useQuery({
    queryKey: [...namespace, 'current-bank', actor], queryFn: ({signal}) => current(actor, signal),
    enabled: allowed, retry: false,
  });
  if (!allowed) return <AdminPageState state="forbidden" description="Bạn cần quyền tạo bộ đề và xem ngân hàng tình huống."/>;
  return <div className={styles.page}>
    <AdminPageHeader title="Tạo đề thi mô phỏng" actions={<Back/>}/>
    <QueryView query={bank}>{data => <Editor actor={actor} bank={data}/>}</QueryView>
  </div>;
}

export function SimulationPresetDetail({id}: {id: string}) {
  return <Gate resource={resource}>{actor => <PresetDetail actor={actor} id={id}/>}</Gate>;
}

function Back() {
  return <Button asChild variant="outline"><Link href={base}>Về danh sách</Link></Button>;
}

function PresetDetail({actor, id}: {actor: string; id: string}) {
  const query = useQuery({
    queryKey: [...namespace, 'preset', actor, id],
    queryFn: ({signal}) => presetDetail(actor, id, signal), retry: false,
  });
  return <div className={styles.page}>
    <AdminPageHeader title="Chi tiết đề thi mô phỏng" actions={<Back/>}/>
    <QueryView query={query}>{item => <PresetVersion key={`${item.presetVersionId}:${item.editHash}:${item.status}`}
      actor={actor} item={item} reload={() => void query.refetch()}/>}</QueryView>
  </div>;
}

function PresetVersion({actor, item, reload}: {actor: string; item: Preset; reload: () => void}) {
  const {can} = useAdminAccess();
  const router = useRouter();
  const cache = useQueryClient();
  const canReadBank = can('simulation-scenarios', 'read');
  const canUpdate = can(resource, 'update');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canRevise = canUpdate && canReadBank && item.status === 'PUBLISHED' && item.current;
  const showEditor = item.status === 'DRAFT' && ((canUpdate && canReadBank) || can(resource, 'publish'));
  const candidates = useCandidates(actor, item.bankVersion, canReadBank && !showEditor);
  const byId = new Map(candidates.data?.map(row => [row.scenarioId, row]));

  async function revise() {
    setBusy(true);
    setError('');
    try {
      const draft = await changeSimulationPreset(actor, item.presetVersionId, 'draft');
      await cache.invalidateQueries({queryKey: [...namespace, 'presets', actor]});
      router.push(`${base}/${draft.presetVersionId}`);
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!item || !window.confirm(`Xóa bản nháp "${item.title}"? Hành động này không thể hoàn tác.`)) return;
    setError('');
    setBusy(true);
    try {
      await deleteSimulationDraft(actor, item.presetVersionId);
      await cache.invalidateQueries({queryKey: [...namespace, 'presets', actor]});
      toast.success('Đã xóa bản nháp đề thi mô phỏng.');
      router.push(base);
    } catch (cause) {
      setError(message(cause));
      setBusy(false);
    }
  }

  return <>
    <section className={styles.sheet}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2>{item.title}</h2><p className="text-sm text-muted-foreground">{item.code} · {label(item.status)}{item.current ? ' · Đang áp dụng' : ''}</p></div>
        {canRevise && <Button disabled={busy} onClick={() => void revise()}>Biên tập phiên bản mới</Button>}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
    {showEditor ? <Editor actor={actor} item={item} reload={reload}/> :
      <section className={styles.sheet}>
        <h2>{item.totalScenarios}/10 tình huống · Điểm đạt {item.passingScore}/{item.maxTotalScore}</h2>
        <ol className={styles.scenarioOrder}>{item.orderedScenarioIds.map((id, index) => {
          const row = byId.get(id);
          return <li className={styles.orderItem} key={id}><span className={styles.orderNumber}>{index + 1}</span>
            {canReadBank ? <Link className={styles.actionLink}
              href={`/admin/simulations/scenarios/${id}?bankVersion=${encodeURIComponent(item.bankVersion)}`}>
              {row ? `${row.sourceScenarioId} — ${row.title}` : `Xem tình huống ${index + 1}`}
            </Link> : <span>Tình huống {index + 1}</span>}
          </li>;
        })}</ol>
      </section>}
  </>;
}

function useCandidates(actor: string, bankVersion: string, enabled: boolean) {
  return useQuery({
    queryKey: [...namespace, 'picker', actor, bankVersion],
    queryFn: ({signal}) => pickerScenarios(actor, bankVersion, signal), enabled, retry: false,
  });
}

function Editor({actor, bank, item, reload}: {actor: string; bank?: Bank; item?: Preset; reload?: () => void}) {
  const router = useRouter();
  const cache = useQueryClient();
  const {can} = useAdminAccess();
  const canReadBank = can('simulation-scenarios', 'read');
  const canEdit = canReadBank && can(resource, item ? 'update' : 'create');
  const canPublish = item && can(resource, 'publish');
  const bankVersion = item?.bankVersion ?? bank?.bankVersion ?? '';
  const initialQuota = item?.chapterQuota ?? DEFAULT_PRESET_QUOTA;
  const initialSelection = item?.orderedScenarioIds ?? [];
  const [title, setTitle] = useState(item?.title ?? '');
  const [quotaFields, setQuotaFields] = useState(initialQuota.map(String));
  const [selected, setSelected] = useState(initialSelection);
  const [search, setSearch] = useState('');
  const [chapter, setChapter] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const candidates = useCandidates(actor, bankVersion, canReadBank);
  const chapterQuery = useQuery({
    queryKey: [...namespace, 'chapters', actor, bankVersion],
    queryFn: ({signal}) => chapters(actor, bankVersion, signal), enabled: canReadBank, retry: false,
  });
  const rows = candidates.data ?? [];
  const byId = new Map(rows.map(row => [row.scenarioId, row]));
  const quota = quotaFields.map(Number);
  const validQuota = quotaFields.every(value => /^(?:[0-9]|10)$/.test(value)) && quota.reduce((total, n) => total + n, 0) === 10;
  const counts = quota.map((_, index) => selected.filter(id => byId.get(id)?.chapterId === index + 1).length);
  const matchesQuota = validQuota && counts.every((count, index) => count === quota[index]);
  const query = search.trim().toLocaleLowerCase('vi-VN');
  const matches = rows.filter(row => (!chapter || String(row.chapterId) === chapter)
    && (!query || String(row.sourceScenarioId).includes(query) || row.title.toLocaleLowerCase('vi-VN').includes(query)));
  const available = matches.filter(row => !selected.includes(row.scenarioId));
  const bulk = available.slice(0, 10 - selected.length);
  const dirty = title.trim() !== (item?.title ?? '') || selected.join() !== initialSelection.join()
    || quotaFields.join() !== initialQuota.map(String).join();
  const ready = Boolean(candidates.data) && !candidates.isError;
  const mayPublish = !dirty && selected.length === 10 && (!canReadBank || (ready && matchesQuota));

  function add(ids: string[]) {
    if (selected.length + ids.length > 10) {
      setError(`Đề chỉ có 10 vị trí. Hãy thu hẹp bộ lọc hoặc bỏ bớt tình huống trước khi chọn ${ids.length} mục.`);
      return;
    }
    setError('');
    setSelected(previous => [...new Set([...previous, ...ids])]);
  }

  function move(index: number, direction: number) {
    setSelected(previous => {
      const next = [...previous];
      [next[index], next[index + direction]] = [next[index + direction], next[index]];
      return next;
    });
  }

  function randomize() {
    try {
      setSelected(fillSimulationPreset(rows, selected, quota));
      setError('');
    } catch (cause) {
      setError(message(cause));
    }
  }

  async function save() {
    setError('');
    setBusy(true);
    try {
      const result = await saveSimulationDraft(actor, item?.presetVersionId ?? null, {
        bankVersion, title: title.trim(), chapterQuota: quota, orderedScenarioIds: selected,
        expectedHash: item?.editHash ?? undefined,
      });
      cache.setQueryData([...namespace, 'preset', actor, result.presetVersionId], result);
      await cache.invalidateQueries({queryKey: [...namespace, 'presets', actor]});
      toast.success('Đã lưu bản nháp.');
      if (!item) router.push(`${base}/${result.presetVersionId}`);
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (!item?.editHash || !window.confirm('Công bố đề này cho học viên?')) return;
    setError('');
    setBusy(true);
    try {
      const result = await changeSimulationPreset(actor, item.presetVersionId, 'publish', item.editHash);
      cache.setQueryData([...namespace, 'preset', actor, item.presetVersionId], result);
      await cache.invalidateQueries({queryKey: [...namespace, 'presets', actor]});
      toast.success('Đã công bố đề thi mô phỏng.');
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!item || !window.confirm(`Xóa bản nháp "${item.title}"? Hành động này không thể hoàn tác.`)) return;
    setError('');
    setBusy(true);
    try {
      await deleteSimulationDraft(actor, item.presetVersionId);
      await cache.invalidateQueries({queryKey: [...namespace, 'presets', actor]});
      toast.success('Đã xóa bản nháp đề thi mô phỏng.');
      router.push(base);
    } catch (cause) {
      setError(message(cause));
      setBusy(false);
    }
  }

  return <form className="grid gap-6" onSubmit={event => {event.preventDefault(); if (canEdit && ready && dirty && validQuota && title.trim() && !busy) void save();}}>
    <section className={styles.sheet}>
      <label className={styles.field}>Tên đề thi
        <Input value={title} maxLength={200} required disabled={!canEdit || busy}
          onChange={event => setTitle(event.target.value)}/>
      </label>
      <fieldset className="grid gap-3">
        <legend className="mb-3 font-semibold">Số tình huống theo chương</legend>
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {quotaFields.map((value, index) => {
            const chapterId = index + 1;
            const name = chapterQuery.data?.find(row => row.chapterId === chapterId)?.name;
            return <label className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm" key={chapterId}>
              <span>{name ? simulationChapterLabel(name, chapterId) : `Chương ${chapterId}`}
                {ready && <small className="block text-muted-foreground">{counts[index]} đã chọn</small>}
              </span>
              <Input type="number" min={0} max={10} step={1} value={value} disabled={!canEdit || busy}
                className="w-16" onChange={event => setQuotaFields(previous => previous.map((x, i) => i === index ? event.target.value : x))}/>
            </label>;
          })}
        </div>
        {!validQuota && <p className="text-sm text-destructive">Nhập số nguyên từ 0 đến 10 cho từng chương. Tổng phải bằng 10.</p>}
      </fieldset>
    </section>
    {canEdit && <section className={styles.sheet}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>Chọn tình huống</h2>
        <Button type="button" variant="outline" disabled={!ready || !validQuota || busy} onClick={randomize}>
          <Shuffle aria-hidden="true"/> Chọn ngẫu nhiên
        </Button>
      </div>
      <QueryView query={candidates}>{() => <>
        <div className="grid items-end gap-3 md:grid-cols-[1fr_minmax(10rem,1fr)_auto]">
          <label className={styles.field}>Mã hoặc tên tình huống
            <Input type="search" value={search} onChange={event => setSearch(event.target.value)}/>
          </label>
          <label className={styles.field}>Chương
            <select value={chapter} className={styles.select} onChange={event => setChapter(event.target.value)}>
              <option value="">Tất cả chương</option>
              {quotaFields.map((_, i) => <option key={i} value={i + 1}>{`Chương ${i + 1}`}</option>)}
            </select>
          </label>
          <Button type="button" variant="outline" disabled={!bulk.length || busy} onClick={() => add(bulk.map(row => row.scenarioId))}>
            {bulk.length < available.length ? `Chọn ${bulk.length} kết quả đầu` : `Chọn các kết quả (${bulk.length})`}
          </Button>
        </div>
        <div className="max-h-72 overflow-y-auto rounded-lg border">
          {!matches.length && <p className="p-4 text-sm text-muted-foreground">Không có tình huống phù hợp.</p>}
          {matches.map(row => <label key={row.scenarioId} className="flex items-start gap-3 border-b p-3 text-sm last:border-0">
            <input type="checkbox" className="mt-1" checked={selected.includes(row.scenarioId)}
              disabled={busy || (selected.length === 10 && !selected.includes(row.scenarioId))}
              onChange={event => event.target.checked ? add([row.scenarioId]) : setSelected(previous => previous.filter(id => id !== row.scenarioId))}/>
            <span>{row.sourceScenarioId} — {row.title}<small className="block text-muted-foreground">{simulationChapterLabel(row.chapterName, row.chapterId)}</small></span>
          </label>)}
        </div>
      </>}</QueryView>
    </section>}
    <section className={styles.sheet}>
      <h2 aria-live="polite">Đã chọn {selected.length}/10 tình huống</h2>
      {ready && selected.length === 10 && !matchesQuota && <p className="text-sm text-destructive">Điều chỉnh lựa chọn để khớp cơ cấu trước khi công bố.</p>}
      <ol className={styles.scenarioOrder}>{selected.map((id, index) => {
        const row: Scenario | undefined = byId.get(id);
        return <li key={id} className={styles.orderItem}>
          <span className={styles.orderNumber}>{index + 1}</span>
          <span className="grow">{row ? `${row.sourceScenarioId} — ${row.title}` : `Tình huống ${index + 1}`}</span>
          {canEdit && <div className="flex flex-wrap gap-1">
            <Button type="button" variant="outline" size="icon" aria-label={`Đưa tình huống ${index + 1} lên`}
              disabled={busy || index === 0} onClick={() => move(index, -1)}><ArrowUp aria-hidden="true"/></Button>
            <Button type="button" variant="outline" size="icon" aria-label={`Đưa tình huống ${index + 1} xuống`}
              disabled={busy || index === selected.length - 1} onClick={() => move(index, 1)}><ArrowDown aria-hidden="true"/></Button>
            <Button type="button" variant="outline" size="icon" aria-label={`Bỏ tình huống ${index + 1}`}
              disabled={busy} onClick={() => setSelected(previous => previous.filter(value => value !== id))}><X aria-hidden="true"/></Button>
          </div>}
        </li>;
      })}</ol>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {canEdit && <Button type="submit" variant={canPublish ? 'outline' : 'default'}
          disabled={!ready || busy || !dirty || !title.trim() || !validQuota || Boolean(item && !item.editHash)}>Lưu bản nháp</Button>}
        {canPublish && <Button type="button" disabled={busy || !mayPublish || !item.editHash} onClick={() => void publish()}>Công bố</Button>}
        {item && canEdit && <Button type="button" variant="destructive" disabled={busy} onClick={() => void remove()}><Trash2 aria-hidden="true"/> Xóa bản nháp</Button>}
        {error && reload && <Button type="button" variant="ghost" disabled={busy} onClick={reload}>Tải lại bản nháp</Button>}
      </div>
    </section>
  </form>;
}
