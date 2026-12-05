'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import styles from './admin-simulation-pages.module.css';
import {useState,type ReactNode} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useAdminAccess} from '../foundation/admin-access-provider';
import {AdminPageState} from '../foundation/components/admin-page-state';
import {AdminPageHeader} from '../foundation/components/admin-page-header';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {simulationChapterLabel} from '@/features/simulations/components/simulation-presentation';
import {banks,chapters,scenarios,scenarioDetail,presets,presetDetail} from './read-api';
import {ScenarioMediaPreview} from './scenario-media-preview';
import type {Bank,Scenario} from './read-contract';
const root='/admin/simulations';
const scenarioBase=`${root}/scenarios`,presetBase=`${root}/exam-sets`;
const a=(label:string,href:string)=><Link href={href} className={styles.actionLink}>{label}</Link>;
const statusLabels:Record<string,string>={
 PUBLISHED:'Đã công bố',DRAFT:'Bản nháp',ARCHIVED:'Đã lưu trữ',STAGED:'Chờ phê duyệt',
};
const displayStatus=(value:string)=>statusLabels[value]??'Chưa xác định';
const seconds=(value:number)=>`${(value/1000).toLocaleString('vi-VN', {maximumFractionDigits:3})} giây`;
function Gate({resource,children}:{resource:string;children:(actor:string)=>ReactNode}){
 const {access,can,loading,error}=useAdminAccess();
 if(loading)return <AdminPageState state="loading"/>;
 if(error)return <AdminPageState state="error" error={error}/>;
 if(!access||!can(resource,'read'))return <AdminPageState state="forbidden" description="Bạn không có quyền xem nội dung này."/>;
 return children(access.actorId);
}
function Sheet({children}:{children:ReactNode}){return <section className={styles.sheet}>{children}</section>}
function Tiles({items}:{items:Array<[string,ReactNode]>}){return <div className={styles.tiles}>{items.map(([label,value])=><div className={styles.tile} key={label}><p className={styles.tileLabel}>{label}</p><div className={styles.tileValue}>{value}</div></div>)}</div>}
function QueryView<T>({query,children}:{query:{isPending:boolean;isError:boolean;error:unknown;refetch:()=>unknown;data:T|undefined};children:(v:T)=>ReactNode}){if(query.isPending)return <AdminPageState state="loading"/>;if(query.isError)return <AdminPageState state="error" error={query.error} onRetry={()=>void query.refetch()}/>;if(query.data===undefined)return <AdminPageState state="empty"/>;return children(query.data)}
function Nav(){const path=usePathname();return <nav className={styles.nav} aria-label="Quản lý mô phỏng">{[[scenarioBase,'Tình huống mô phỏng'],[`${scenarioBase}/chapters`,'Chương mô phỏng'],[`${scenarioBase}/banks`,'Ngân hàng mô phỏng'],[presetBase,'Bộ đề mô phỏng'],['/admin/simulation-guide','Hướng dẫn mô phỏng']].map(([url,name])=><Link href={url} key={url} aria-current={path===url?'page':undefined} className={`${styles.navLink} ${path===url?styles.navActive:''}`}>{name}</Link>)}</nav>}
const blank={bankVersion:'',chapterId:'',query:'',page:0};
export function ScenarioList({bankVersion='',chapterId=''}:{bankVersion?:string;chapterId?:string}){return <Gate resource="simulation-scenarios">{actor=><ScenarioContent key={`${bankVersion}:${chapterId}`} actor={actor} initial={{...blank,bankVersion,chapterId}}/>}</Gate>}
function ScenarioContent({actor,initial}:{actor:string;initial:typeof blank}){
 const [draft,setDraft]=useState(initial),[filters,setFilters]=useState(initial);
 const bankQuery=useQuery({queryKey:['admin','admin05','banks',actor],queryFn:({signal})=>banks(actor,signal),retry:false});
 const list=useQuery({queryKey:['admin','admin05','scenarios',actor,filters],queryFn:({signal})=>scenarios(actor,filters,signal),retry:false});
 const chapterQuery=useQuery({queryKey:['admin','admin05','chapters',actor,filters.bankVersion],queryFn:({signal})=>chapters(actor,filters.bankVersion,signal),retry:false});
 return <div className={styles.page}><AdminPageHeader title="Ngân hàng tình huống mô phỏng" description="Tra cứu tình huống, chương và phiên bản đang quản lý."/><Nav/>
 <form className={styles.filterForm} onSubmit={e=>{e.preventDefault();setFilters({...draft,page:0})}}>
 <label className={styles.field}><span className="block font-medium">Phiên bản ngân hàng</span><select className={styles.select} value={draft.bankVersion} onChange={e=>setDraft(s=>({...s,bankVersion:e.target.value,chapterId:''}))}><option value="">Đang công bố</option>{bankQuery.data?.map(b=><option key={b.bankVersion} value={b.bankVersion}>{b.bankVersion} · {displayStatus(b.status)}</option>)}</select></label>
 <label className={styles.field}><span className="block font-medium">Chương mô phỏng</span><select className={styles.select} value={draft.chapterId} onChange={e=>setDraft(s=>({...s,chapterId:e.target.value}))}><option value="">Tất cả chương</option>{(bankQuery.data?.find(x=>x.bankVersion===draft.bankVersion)||bankQuery.data?.find(x=>x.current))?.chapters.map(c=><option key={c.chapterId} value={c.chapterId}>{simulationChapterLabel(c.name,c.chapterId)}</option>)}</select></label>
 <label className={styles.field}><span className="block font-medium">Mã hoặc tên tình huống</span><Input value={draft.query} maxLength={200} onChange={e=>setDraft(s=>({...s,query:e.target.value}))} placeholder="Ví dụ: 120 hoặc giao lộ"/></label>
 <Button type="submit" className={styles.searchButton} disabled={list.isFetching}>Tìm kiếm</Button></form>
 {bankQuery.isError&&<AdminPageState state="error" title="Không đọc được phiên bản ngân hàng" error={bankQuery.error} onRetry={()=>void bankQuery.refetch()}/>}
 {chapterQuery.isError&&<AdminPageState state="error" title="Không tải được danh mục chương" error={chapterQuery.error} onRetry={()=>void chapterQuery.refetch()}/>}
 <QueryView query={list}>{data => <>
  <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Danh sách tình huống mô phỏng">
    <table className={styles.table}>
      <thead className="border-b bg-muted/30">
        <tr>{['Số câu','Tên tình huống','Chương','Thời lượng','Video','Trạng thái','Thao tác'].map(label => <th key={label} className="p-4">{label}</th>)}</tr>
      </thead>
      <tbody>
        {data.content.map(scenario => (
          <tr key={`${scenario.bankVersion}:${scenario.scenarioId}`} className="border-b last:border-0">
            <td className="p-4">{scenario.sourceScenarioId}</td>
            <td className="p-4 font-medium">{scenario.title}</td>
            <td className="p-4">{simulationChapterLabel(scenario.chapterName, scenario.chapterId)}</td>
            <td className="p-4">{seconds(scenario.durationMs)}</td>
            <td className="p-4"><ScenarioMediaPreview scenario={scenario} compact /></td>
            <td className="p-4">{displayStatus(scenario.status)}</td>
            <td className="p-4">{a('Xem chi tiết', `${scenarioBase}/${encodeURIComponent(scenario.scenarioId)}?bankVersion=${encodeURIComponent(scenario.bankVersion)}`)}</td>
          </tr>
        ))}
        {data.content.length === 0 && <tr><td colSpan={7} className="p-8 text-center">Không có tình huống theo bộ lọc.</td></tr>}
      </tbody>
    </table>
  </div>
  <Pager page={filters.page} total={data.totalElements} size={data.size} disabled={list.isFetching} onChange={page=>setFilters(s=>({...s,page}))}/>
 </>}</QueryView>
 </div>
}
function Pager({page,total,size,disabled,onChange}:{page:number;total:number;size:number;disabled:boolean;onChange:(p:number)=>void}){return <div className={styles.pager}><span>{total} nội dung · Trang {page+1}</span><div className="flex items-center gap-2"><Button variant="outline" disabled={page===0||disabled} onClick={()=>onChange(page-1)}>Trang trước</Button><Button variant="outline" disabled={(page+1)*size>=total||disabled} onClick={()=>onChange(page+1)}>Trang sau</Button></div></div>}
export function SimulationBanks(){return <Gate resource="simulation-scenarios">{actor=><BanksContent actor={actor}/>}</Gate>}
function BanksContent({actor}:{actor:string}){const q=useQuery({queryKey:['admin','admin05','banks',actor],queryFn:({signal})=>banks(actor,signal),retry:false});return <div className={styles.page}><AdminPageHeader title="Phiên bản ngân hàng mô phỏng" description="Quản lý các phiên bản và tra cứu nội dung theo từng ngân hàng."/><Nav/><p className="text-sm">{a('Quản lý bản nháp ngân hàng',`${scenarioBase}/banks/create`)}</p><QueryView query={q}>{list=><div className="space-y-4">{list.length===0?<AdminPageState state="empty" title="Chưa có phiên bản ngân hàng"/>:list.map(b=><BankCard key={b.bankVersion} bank={b}/>)}</div>}</QueryView></div>}
function BankCard({bank:b}:{bank:Bank}){return <Sheet><h2 className="text-lg font-semibold">{b.bankVersion} · {displayStatus(b.status)}{b.current?' · Đang áp dụng':''}</h2><p className={styles.subtleText}>{b.totalScenarios} tình huống trong {b.chapters.length} chương</p><div className="mt-4 grid gap-2 md:grid-cols-3">{b.chapters.map(c=><div key={c.chapterId} className={styles.chapterStat}>{simulationChapterLabel(c.name,c.chapterId)} · <strong>{c.totalScenarios}</strong></div>)}</div><p className="mt-4 text-sm">{a('Xem danh sách tình huống',`${scenarioBase}?bankVersion=${encodeURIComponent(b.bankVersion)}`)}</p></Sheet>}
export function SimulationChapters(){return <Gate resource="simulation-scenarios">{actor=><ChapterContent actor={actor}/>}</Gate>}
function ChapterContent({actor}:{actor:string}){const [selected,setSelected]=useState('');const q=useQuery({queryKey:['admin','admin05','chapters',actor,selected],queryFn:({signal})=>chapters(actor,selected,signal),retry:false});const b=useQuery({queryKey:['admin','admin05','banks',actor],queryFn:({signal})=>banks(actor,signal),retry:false});return <div className={styles.page}><AdminPageHeader title="Chương mô phỏng" description="Theo dõi tình huống thuộc từng chương mô phỏng."/><Nav/><Sheet><label className="text-sm font-medium">Phiên bản ngân hàng<select value={selected} className="mt-2 block h-10 w-full max-w-lg rounded-lg border bg-background px-3" onChange={e=>setSelected(e.target.value)}><option value="">Đang công bố</option>{b.data?.map(x=><option value={x.bankVersion} key={x.bankVersion}>{x.bankVersion}</option>)}</select></label></Sheet><QueryView query={q}>{items=><div className={styles.chapterGrid}>{items.map(c=><Sheet key={c.chapterId}><h2 className="font-semibold">{simulationChapterLabel(c.name,c.chapterId)}</h2><p className="mt-2 text-sm">{c.totalScenarios} tình huống</p><p className="mt-3 text-sm">{a('Xem tình huống thuộc chương',`${scenarioBase}?chapterId=${c.chapterId}${selected?'&bankVersion='+encodeURIComponent(selected):''}`)}</p></Sheet>)}{items.length===0&&<AdminPageState state="empty"/>}</div>}</QueryView></div>}
export function SimulationScenarioDetail({id,bankVersion=''}:{id:string;bankVersion?:string}){return <Gate resource="simulation-scenarios">{actor=><ScenarioDetailContent actor={actor} id={id} bankVersion={bankVersion}/>}</Gate>}
function ScenarioDetailContent({actor,id,bankVersion}:{actor:string;id:string;bankVersion:string}){const q=useQuery({queryKey:['admin','admin05','scenario',actor,id,bankVersion],queryFn:({signal})=>scenarioDetail(actor,id,bankVersion,signal),retry:false});return <div className={styles.page}><AdminPageHeader title="Chi tiết tình huống mô phỏng" description="Thông tin, nội dung và mốc chấm điểm của tình huống." actions={<Button variant="outline" asChild><Link href={scenarioBase}>Quay lại danh sách</Link></Button>}/><QueryView query={q}>{s=><ScenarioContentDetail s={s}/>}</QueryView></div>}
function ScenarioContentDetail({s}: {s: Scenario}) {
 const t = s.scoringTimeline;
 return <>
  <Sheet>
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_15rem]">
      <Tiles items={[
        ["Tình huống", `${s.sourceScenarioId} — ${s.title}`],
        ["Chương", simulationChapterLabel(s.chapterName, s.chapterId)],
        ["Phiên bản ngân hàng", s.bankVersion],
        ["Trạng thái", displayStatus(s.status)],
        ["Thời lượng", seconds(s.durationMs)],
      ]} />
      <ScenarioMediaPreview key={`${s.bankVersion}:${s.scenarioId}`} scenario={s} />
    </div>
  </Sheet>
  <Sheet>
    <h2>Dấu hiệu nguy hiểm và mẹo nhận biết</h2>
    <div className={styles.proseGroup}>
      <div><h3>Dấu hiệu nguy hiểm</h3><p className="whitespace-pre-wrap">{s.hazardSign || 'Chưa có nội dung'}</p></div>
      <div><h3>Mẹo nhận biết</h3><p className="whitespace-pre-wrap">{s.recognitionTip || 'Chưa có nội dung'}</p></div>
    </div>
  </Sheet>
  <Sheet>
    <h2>Các mốc chấm điểm</h2>
    <Tiles items={[
      ["Bắt đầu 5 điểm", seconds(t.t5StartMs)],
      ["Bắt đầu 4 điểm", seconds(t.t4StartMs)],
      ["Bắt đầu 3 điểm", seconds(t.t3StartMs)],
      ["Bắt đầu 2 điểm", seconds(t.t2StartMs)],
      ["Bắt đầu 1 điểm", seconds(t.t1StartMs)],
      ["Kết thúc 0 điểm", seconds(t.t0EndMs)],
    ]} />
  </Sheet>
 </>;
}
export function SimulationPresets(){return <Gate resource="simulation-exam-sets">{actor=><PresetsContent actor={actor}/>}</Gate>}
function PresetsContent({actor}:{actor:string}){const blank={bankVersion:'',status:'',page:0};const [draft,setDraft]=useState(blank),[filter,setFilter]=useState(blank);const b=useQuery({queryKey:['admin','admin05','banks',actor],queryFn:({signal})=>banks(actor,signal),retry:false});const q=useQuery({queryKey:['admin','admin05','presets',actor,filter],queryFn:({signal})=>presets(actor,filter,signal),retry:false});return <div className={styles.page}><AdminPageHeader title="Bộ đề thi thử mô phỏng" description="Tra cứu bộ đề mô phỏng và theo dõi phiên bản được công bố." actions={<Button asChild variant="outline" className={styles.headerAction}><Link href={`${presetBase}/create`}>Quản lý bản nháp bộ đề</Link></Button>}/><Nav/><form className={styles.filterForm} onSubmit={e=>{e.preventDefault();setFilter({...draft,page:0})}}><label className={styles.field}>Phiên bản ngân hàng<select className="block h-10 w-full rounded-lg border bg-background px-3" value={draft.bankVersion} onChange={e=>setDraft(x=>({...x,bankVersion:e.target.value}))}><option value="">Tất cả</option>{b.data?.map(x=><option key={x.bankVersion} value={x.bankVersion}>{x.bankVersion}</option>)}</select></label><label className={styles.field}>Trạng thái<select className="block h-10 w-full rounded-lg border bg-background px-3" value={draft.status} onChange={e=>setDraft(x=>({...x,status:e.target.value}))}>{['','DRAFT','PUBLISHED','ARCHIVED'].map(x=><option key={x} value={x}>{x?displayStatus(x):'Tất cả'}</option>)}</select></label><Button className="self-end" type="submit">Tìm kiếm</Button></form><QueryView query={q}>{r=><><div className={styles.tableWrap}><table className={styles.table}><thead className="border-b bg-muted/30"><tr>{['Bộ đề','Mã đề','Phiên bản','Tình huống','Điểm tối đa / đạt','Trạng thái','Thao tác'].map(x=><th className="p-4" key={x}>{x}</th>)}</tr></thead><tbody>{r.content.map(x=><tr key={x.presetVersionId} className="border-b last:border-0"><td className="p-4 font-medium">{x.title}</td><td className="p-4">{x.code}</td><td className="p-4">{x.bankVersion}</td><td className="p-4">{x.totalScenarios}</td><td className="p-4">{x.maxTotalScore} / {x.passingScore}</td><td className="p-4">{displayStatus(x.status)}{x.current?' · Hiện hành':''}</td><td className="p-4">{a('Chi tiết',`${presetBase}/${x.presetVersionId}`)}</td></tr>)}{r.content.length===0&&<tr><td className="p-8 text-center" colSpan={7}>Chưa có bộ đề theo bộ lọc.</td></tr>}</tbody></table></div><Pager page={filter.page} total={r.totalElements} size={r.size} disabled={q.isFetching} onChange={page=>setFilter(x=>({...x,page}))}/></>}</QueryView></div>}
export function SimulationPresetDetail({id}:{id:string}){return <Gate resource="simulation-exam-sets">{actor=><PresetContent actor={actor} id={id}/>}</Gate>}
function PresetContent({actor,id}:{actor:string;id:string}){const q=useQuery({queryKey:['admin','admin05','preset',actor,id],queryFn:({signal})=>presetDetail(actor,id,signal),retry:false});return <div className={styles.page}><AdminPageHeader title="Chi tiết bộ đề mô phỏng" description="Thông tin bộ đề, điểm đạt và thứ tự tình huống." actions={<Button asChild variant="outline"><Link href={presetBase}>Quay lại danh sách</Link></Button>}/><QueryView query={q}>{p=><><Sheet><Tiles items={[["Tên bộ đề",p.title],["Mã đề",p.code],["Phiên bản ngân hàng",p.bankVersion],["Trạng thái",displayStatus(p.status)],["Số tình huống",p.totalScenarios],["Điểm tối đa",p.maxTotalScore],["Điểm đạt",p.passingScore]]}/></Sheet><Sheet><h2>Danh sách tình huống ({p.orderedScenarioIds.length})</h2><div className={styles.scenarioOrder}>{p.orderedScenarioIds.map((sid,i)=><div className={styles.orderItem} key={`${i}:${sid}`}><span className={styles.orderNumber}>{i+1}</span>{a(`Xem tình huống ${i+1}`,`${scenarioBase}/${sid}?bankVersion=${encodeURIComponent(p.bankVersion)}`)}</div>)}</div></Sheet></>}</QueryView></div>}
