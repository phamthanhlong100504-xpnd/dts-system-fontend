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
import {chapters,scenarios,scenarioDetail} from './read-api';
import {ScenarioMediaPreview} from './scenario-media-preview';
import {EditSimulationDialog} from './rename-simulation-dialog';
import type {Scenario} from './read-contract';
const root='/admin/simulations';
const scenarioBase=`${root}/scenarios`,presetBase=`${root}/exam-sets`;
const a=(label:string,href:string)=><Link href={href} className={styles.actionLink}>{label}</Link>;
const seconds=(value:number)=>`${(value/1000).toLocaleString('vi-VN', {maximumFractionDigits:3})} giây`;
export function Gate({resource,children}:{resource:string;children:(actor:string)=>ReactNode}){
 const {access,can,loading,error}=useAdminAccess();
 if(loading)return <AdminPageState state="loading"/>;
 if(error)return <AdminPageState state="error" error={error}/>;
 if(!access||!can(resource,'read'))return <AdminPageState state="forbidden" description="Bạn không có quyền xem nội dung này."/>;
 return children(access.actorId);
}
function Sheet({children}:{children:ReactNode}){return <section className={styles.sheet}>{children}</section>}
function Tiles({items}:{items:Array<[string,ReactNode]>}){return <div className={styles.tiles}>{items.map(([label,value])=><div className={styles.tile} key={label}><p className={styles.tileLabel}>{label}</p><div className={styles.tileValue}>{value}</div></div>)}</div>}
export function QueryView<T>({query,children}:{query:{isPending:boolean;isError:boolean;error:unknown;refetch:()=>unknown;data:T|undefined};children:(v:T)=>ReactNode}){if(query.isPending)return <AdminPageState state="loading"/>;if(query.isError)return <AdminPageState state="error" error={query.error} onRetry={()=>void query.refetch()}/>;if(query.data===undefined)return <AdminPageState state="empty"/>;return children(query.data)}
export function Nav(){const path=usePathname();return <nav className={styles.nav} aria-label="Quản lý mô phỏng">{[[scenarioBase,'Tình huống mô phỏng'],[presetBase,'Bộ đề mô phỏng'],['/admin/simulation-guide','Hướng dẫn mô phỏng']].map(([url,name])=><Link href={url} key={url} aria-current={path===url?'page':undefined} className={`${styles.navLink} ${path===url?styles.navActive:''}`}>{name}</Link>)}</nav>}
const blank={bankVersion:'',chapterId:'',query:'',page:0};
export function ScenarioList({bankVersion='',chapterId=''}:{bankVersion?:string;chapterId?:string}){return <Gate resource="simulation-scenarios">{actor=><ScenarioContent key={`${bankVersion}:${chapterId}`} actor={actor} initial={{...blank,bankVersion,chapterId}}/>}</Gate>}
function ScenarioContent({actor,initial}:{actor:string;initial:typeof blank}){
 const {can}=useAdminAccess();
 const canEdit=!initial.bankVersion&&can('simulation-scenarios','update');
 const [draft,setDraft]=useState(initial),[filters,setFilters]=useState(initial);
 const list=useQuery({queryKey:['admin','admin05','scenarios',actor,filters],queryFn:({signal})=>scenarios(actor,filters,signal),retry:false});
 const chapterQuery=useQuery({queryKey:['admin','admin05','chapters',actor,filters.bankVersion],queryFn:({signal})=>chapters(actor,filters.bankVersion,signal),retry:false});
 return <div className={`${styles.page} ${styles.scenarioPage}`}><AdminPageHeader title="Ngân hàng tình huống mô phỏng"/><Nav/>
 <form className={`${styles.filterForm} ${styles.scenarioFilters}`} onSubmit={e=>{e.preventDefault();setFilters({...draft,page:0})}}>
 <label className={styles.field}><span>Mã hoặc tên tình huống</span><Input type="search" value={draft.query} maxLength={200} onChange={e=>setDraft(s=>({...s,query:e.target.value}))} placeholder="Ví dụ: 120 hoặc giao lộ"/></label>
 <label className={styles.field}><span>Chương mô phỏng</span><select className={styles.select} value={draft.chapterId} onChange={e=>setDraft(s=>({...s,chapterId:e.target.value}))}><option value="">Tất cả chương</option>{chapterQuery.data?.map(c=><option key={c.chapterId} value={c.chapterId}>{simulationChapterLabel(c.name,c.chapterId)}</option>)}</select></label>
 <Button type="submit" className={styles.scenarioSearch} disabled={list.isFetching}>Tìm kiếm</Button></form>
 {chapterQuery.isError&&<AdminPageState state="error" title="Không tải được danh mục chương" error={chapterQuery.error} onRetry={()=>void chapterQuery.refetch()}/>}
 <QueryView query={list}>{data => <section className={styles.scenarioResults} aria-label="Danh sách tình huống mô phỏng">
  <div className={styles.scenarioResultsHeader}>
    <h2 aria-live="polite">{data.totalElements.toLocaleString('vi-VN')} tình huống</h2>
  </div>
  <div className={styles.scenarioTableWrap}>
    <table className={`${styles.table} ${styles.scenarioTable}`} role="table" aria-label="Tình huống mô phỏng">
      <thead className="border-b bg-muted/30">
        <tr>{['STT','Tên tình huống','Chương','Thời lượng video','Video',...(canEdit?['Thao tác']:[])].map(label => <th key={label} scope="col">{label}</th>)}</tr>
      </thead>
      <tbody role="rowgroup">
        {data.content.map((scenario,index) => (
          <tr key={scenario.scenarioId} role="row">
            <td role="cell" className={styles.scenarioNumber}>{data.page*data.size+index+1}</td>
            <td role="cell" className={styles.scenarioTitle}>
              {a(scenario.title, `${scenarioBase}/${encodeURIComponent(scenario.scenarioId)}${initial.bankVersion?`?bankVersion=${encodeURIComponent(initial.bankVersion)}`:''}`)}
              <small>Mã tình huống {scenario.sourceScenarioId}</small>
            </td>
            <td role="cell" className={styles.scenarioChapter}>{simulationChapterLabel(scenario.chapterName, scenario.chapterId)}</td>
            <td role="cell" className={styles.scenarioDuration}>{seconds(scenario.durationMs)}</td>
            <td role="cell" className={styles.scenarioVideo}><ScenarioMediaPreview scenario={scenario} compact /></td>
            {canEdit&&<td role="cell" className={styles.scenarioActions}>
              <EditSimulationDialog actor={actor} scenario={scenario}/>
            </td>}
          </tr>
        ))}
        {data.content.length === 0 && <tr role="row"><td colSpan={canEdit?6:5} role="cell" className={styles.scenarioEmpty}>Không có tình huống theo bộ lọc.</td></tr>}
      </tbody>
    </table>
  </div>
  {data.totalElements>data.size&&<Pager page={filters.page} total={data.totalElements} size={data.size} disabled={list.isFetching} onChange={page=>setFilters(s=>({...s,page}))}/>}
 </section>}</QueryView>
 </div>
}
export function Pager({page,total,size,disabled,onChange}:{page:number;total:number;size:number;disabled:boolean;onChange:(p:number)=>void}){return <div className={styles.pager}><span>{total} nội dung · Trang {page+1}</span><div className="flex items-center gap-2"><Button variant="outline" disabled={page===0||disabled} onClick={()=>onChange(page-1)}>Trang trước</Button><Button variant="outline" disabled={(page+1)*size>=total||disabled} onClick={()=>onChange(page+1)}>Trang sau</Button></div></div>}
export function SimulationScenarioDetail({id,bankVersion=''}:{id:string;bankVersion?:string}){return <Gate resource="simulation-scenarios">{actor=><ScenarioDetailContent actor={actor} id={id} bankVersion={bankVersion}/>}</Gate>}
function ScenarioDetailContent({actor,id,bankVersion}:{actor:string;id:string;bankVersion:string}){const q=useQuery({queryKey:['admin','admin05','scenario',actor,id,bankVersion],queryFn:({signal})=>scenarioDetail(actor,id,bankVersion,signal),retry:false});return <div className={styles.page}><AdminPageHeader title="Chi tiết tình huống mô phỏng" description="Thông tin, nội dung và mốc chấm điểm của tình huống." actions={<Button variant="outline" asChild><Link href={scenarioBase}>Quay lại danh sách</Link></Button>}/><QueryView query={q}>{s=><ScenarioContentDetail actor={actor} s={s} historical={Boolean(bankVersion)}/>}</QueryView></div>}
function ScenarioContentDetail({actor,s,historical}: {actor:string;s:Scenario;historical:boolean}) {
 const {can}=useAdminAccess();
 const t=s.scoringTimeline;
 return <>
  <Sheet>
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_15rem]">
      <Tiles items={[
        ["Tình huống", `${s.sourceScenarioId} — ${s.title}`],
        ["Chương", simulationChapterLabel(s.chapterName, s.chapterId)],
        ["Thời lượng video", seconds(s.durationMs)],
      ]} />
      <ScenarioMediaPreview key={`${s.bankVersion}:${s.scenarioId}`} scenario={s} />
    </div>
    {!historical&&can('simulation-scenarios','update')&&<div><EditSimulationDialog actor={actor} scenario={s}/></div>}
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
