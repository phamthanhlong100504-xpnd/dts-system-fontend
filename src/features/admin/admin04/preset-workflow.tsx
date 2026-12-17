'use client';
import Link from 'next/link';
import styles from './admin-exam-visual.module.css';
import {useMemo,useState,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {AlertTriangle,ArrowLeft,ArrowRight,CheckCircle2,ChevronDown,FilePlus2,ListChecks,Loader2,Shuffle,Sparkles,Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Badge} from '@/components/ui/badge';
import {useAdminAccess} from '../foundation/admin-access-provider';
import {AdminPageState} from '../foundation/components/admin-page-state';
import {useLicenseCatalog} from '@/features/license/use-license';
import {getMatrix} from './read-api';
import {standardProfile, standardRequest, matrixDifference} from './preset-matrix';
import type {PresetDetail} from './read-contract';
import {
 createPreset,
 clonePreset,
 deletePreset,
 editPreset,
 updatePresetDuration,
 savePresetQuestions,
 validatePreset,
 publishPreset,
 archivePreset,
 getPresetVersions,
 getBuilderChapters,
 availablePresetQuestions,
 pickRandomPresetQuestions,
 resolveAffectedPreset,
} from './write-api';
import type {Validation,SelectableQuestion,BuilderChapter} from './write-contract';

const resource='practice-exam-sets';
const errorText=(error:unknown)=>error instanceof Error?error.message:'Yêu cầu không thành công.';
const editable=(status:string)=>status==='DRAFT'||status==='REJECTED';

export function PresetCreatePage(){
 const {access,can,loading,error}=useAdminAccess();
 const router=useRouter();
 const qc=useQueryClient();
 const catalog=useLicenseCatalog();
 const [title,setTitle]=useState('');
 const [license,setLicense]=useState('');
 const [duration,setDuration]=useState('19');
 const [busy,setBusy]=useState(false);
 const [failure,setFailure]=useState('');
 const granted=Boolean(access&&!error&&can(resource,'create'));

 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!granted||busy||!access||!title.trim()||!license)return;
  setFailure('');
  setBusy(true);
  try{
   const created=await createPreset(access.actorId,{
    title,
    licenseClass:license,
    durationMinutes:Number(duration),
   });
   await qc.invalidateQueries({queryKey:['admin','admin04','practice','active',access.actorId]});
   router.push(`/admin/practice-exam-sets/${encodeURIComponent(created.metadata.id)}`);
  }catch(err){
   setFailure(errorText(err));
   setBusy(false);
  }
 }

 return <div className={`${styles.page} ${styles.createPage}`}>
  <Link href="/admin/practice-exam-sets" className={styles.backLink}><ArrowLeft aria-hidden="true" /> Bộ đề luyện tập</Link>
  {loading?<AdminPageState state="loading"/>:!granted?<AdminPageState state="forbidden" description="Bạn không có quyền tạo bộ đề luyện tập."/>:<form onSubmit={e=>void submit(e)} className={styles.createForm}>
   <header className={styles.createHeading}>
    <span className={styles.headingIcon}><FilePlus2 aria-hidden="true" /></span>
    <div>
     <h1>Tạo bộ đề luyện tập</h1>
     <p className="mt-1 text-sm text-muted-foreground">Nhập thông tin bộ đề rồi tiếp tục chọn câu hỏi.</p>
    </div>
   </header>
   <fieldset disabled={busy} className={styles.createFields}>
    <label className="col-span-full grid gap-1.5 font-medium">Tên bộ đề
     <Input required maxLength={200} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Ví dụ: Bộ đề luyện tập hạng A1"/>
    </label>
    <label className="grid gap-1.5 font-medium">Hạng GPLX
     <select required disabled={catalog.isPending||catalog.isError} value={license} onChange={e=>{
      const next=e.target.value;
      setLicense(next);
      const suggested=catalog.data?.find(l=>l.code===next)?.durationMinutes;
      if(suggested)setDuration(String(suggested));
     }} className="w-full rounded-lg border bg-background px-3">
      <option value="">{catalog.isPending?'Đang tải hạng GPLX…':'Chọn hạng GPLX'}</option>
      {catalog.data?.map(l=><option key={l.code} value={l.code}>{l.code} · {l.title}</option>)}
     </select>
    </label>
    <label className="grid gap-1.5 font-medium">Thời gian làm bài (phút)
     <Input type="number" min={1} max={300} required value={duration} onChange={e=>setDuration(e.target.value)}/>
    </label>
    {catalog.isError&&<div className="col-span-full flex flex-wrap items-center gap-2 text-sm text-destructive" role="alert">
     Không tải được danh sách hạng GPLX. <Button type="button" variant="outline" size="sm" disabled={catalog.isFetching} onClick={()=>void catalog.refetch()}>Thử lại</Button>
    </div>}
    {failure&&<p role="alert" className="col-span-full rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{failure}</p>}
   </fieldset>
   <footer className={styles.createFooter}>
    <Button type="submit" disabled={busy||!license||!title.trim()}>
     {busy?<><Loader2 className="animate-spin" aria-hidden="true" /> Đang tạo…</>:<>Tạo bản nháp <ArrowRight aria-hidden="true" /></>}
    </Button>
   </footer>
  </form>}
 </div>;
}

export function PresetWorkflow({value,statusLabel}:{value:PresetDetail;statusLabel:string}){
 return <PresetWorkflowContent key={value.metadata.id} value={value} statusLabel={statusLabel}/>;
}

function PresetWorkflowContent({value,statusLabel}:{value:PresetDetail;statusLabel:string}){
 const {access,can,error,loading}=useAdminAccess();
 const router=useRouter();
 const qc=useQueryClient();
 const who=access?.actorId??'';
 const item=value.metadata;
 const id=item.id;
 const isDraft=editable(item.status);
 const permitted=Boolean(access&&!error&&can(resource,'read'));

 const initialSelected=useMemo(()=>value.questionItems.length>0?value.questionItems.map(q=>q.questionId):value.sourceQuestionIds,[value.questionItems,value.sourceQuestionIds]);
 const [fields,setFields]=useState<Partial<Record<'code'|'title'|'order'|'duration',string>>>({});
 const {code=item.code,title=item.title,order=String(item.displayOrder??1),duration=String(item.durationMinutes)}=fields;
 const [selection,setSelection]=useState<number[]|null>(null);
 const [addedQuestions,setAddedQuestions]=useState<Record<number,SelectableQuestion>>({});
 const selected=selection??initialSelected;

 function setField(field:keyof typeof fields,value:string){
  setFields(current=>({...current,[field]:value}));
 }

 function updateSelection(update:(current:number[])=>number[]){
  setSelection(current=>update(current??initialSelected));
  setValidation(null);
 }

 // Random per-chapter state
 const [chapterCounts,setChapterCounts]=useState<Record<string,number>>({});
 const [chapterAll,setChapterAll]=useState<Record<string,boolean>>({});
 const [replaceOnRandom,setReplaceOnRandom]=useState(true);

 // Manual browse filter state
 const [selectedChapterKey,setSelectedChapterKey]=useState('');
 const [search,setSearch]=useState('');
 const [querySearch,setQuerySearch]=useState('');
 const [offset,setOffset]=useState(0);

 // Replacement state for affected presets
 const [replacementMap,setReplacementMap]=useState<Record<number,number>>(() => {
  const initial:Record<number,number>={};
  for(const q of value.questionItems){
   if(!q.active&&q.replacedByQuestionId){
    initial[q.questionId]=q.replacedByQuestionId;
   }
  }
  return initial;
 });
 const [pickingForOldId,setPickingForOldId]=useState<number|null>(null);

 const [validation,setValidation]=useState<Validation|null>(null);
 const [busy,setBusy]=useState('');
 const [confirmation,setConfirmation]=useState('');
 const [questionChapterFilter,setQuestionChapterFilter]=useState('');
 const [questionSearch,setQuestionSearch]=useState('');

 const versions=useQuery({queryKey:['admin','admin04','preset-versions',who,item.logicalSetId],queryFn:({signal})=>getPresetVersions(who,item.logicalSetId,signal),enabled:permitted,retry:false});
 const matrix=useQuery({queryKey:['admin','admin04','preset-matrix',who,item.licenseClass],queryFn:({signal})=>getMatrix(who,item.licenseClass,signal),enabled:permitted&&isDraft,retry:false});
 const builderChapters=useQuery({queryKey:['admin','admin04','builder-chapters',who,item.licenseClass],queryFn:({signal})=>getBuilderChapters(who,item.licenseClass,signal),enabled:permitted&&(isDraft||item.hasMissingQuestions||Boolean(pickingForOldId)),retry:false});

 const activeChapterObj=useMemo(()=>(builderChapters.data??[]).find(c=>c.key===selectedChapterKey)??null,[builderChapters.data,selectedChapterKey]);
 const catalog=useQuery({
  queryKey:['admin','admin04','preset-questions',who,item.licenseClass,selectedChapterKey,querySearch,offset],
  queryFn:({signal})=>availablePresetQuestions(who,{
   licenseClass:item.licenseClass,
   chapterId:activeChapterObj?.chapterId??null,
   chapter:activeChapterObj&&!activeChapterObj.chapterId?activeChapterObj.chapterNumber:null,
   search:querySearch,
   offset,
   limit:20
  },signal),
  enabled:permitted&&(isDraft||Boolean(pickingForOldId)),
  retry:false
 });

 const edited=code.trim()!==item.code||title.trim()!==item.title||Number(order)!==item.displayOrder||Number(duration)!==item.durationMinutes;
 const changedQuestions=selected.join(',')!==initialSelected.join(',');
 const selectedSet=useMemo(()=>new Set(selected),[selected]);
 const itemInfoMap=useMemo(()=>new Map(value.questionItems.map(q=>[q.questionId,q])),[value.questionItems]);
 const catalogById=useMemo(()=>new Map((catalog.data?.items??[]).map(x=>[x.questionId,x])),[catalog.data?.items]);
 const write=(action:string)=>can(resource,action)&&Boolean(access&&!loading&&!error);

 const inactiveQuestions=useMemo(()=>value.questionItems.filter(q=>!q.active),[value.questionItems]);
 const isArchived=item.status==='ARCHIVED';
 const hasAffected=!isArchived&&(item.hasMissingQuestions||inactiveQuestions.length>0);
 const missingWithoutReplacement=inactiveQuestions.filter(q=>!replacementMap[q.questionId]);
 const sortedVersions=useMemo(()=>[...(versions.data??[])].sort((a,b)=>a.versionNumber-b.versionNumber),[versions.data]);
 const latestVersion=sortedVersions.length>0?sortedVersions[sortedVersions.length-1]:null;
 const existingDraft=sortedVersions.find(v=>v.status==='DRAFT')??null;
 const isLatestVersion=latestVersion?item.versionNumber>=latestVersion.versionNumber:item.versionNumber>=item.latestVersionNumber;
 const latestTargetId=latestVersion?.id??item.latestVersionId;
 const latestTargetNum=latestVersion?.versionNumber??item.latestVersionNumber;

 async function perform(label:string,fn:()=>Promise<unknown>,redirect=false){
  if(!access||busy)return;
  setBusy(label);
  try{
   const result=await fn();
   if(result&&typeof result==='object'&&'metadata' in result){
    const detail=result as PresetDetail;
    qc.setQueryData(['admin','admin04','practice-detail',who,detail.metadata.id],detail);
   }
   toast.success(`${label} thành công.`);
   await Promise.all([
    qc.invalidateQueries({queryKey:['admin','admin04','practice']}),
    qc.invalidateQueries({queryKey:['admin','admin04','affected-presets']}),
    qc.invalidateQueries({queryKey:['admin','admin04','practice-detail',who,id]}),
    qc.invalidateQueries({queryKey:['admin','admin04','preset-versions',who,item.logicalSetId]})
   ]);
   if(redirect&&result&&typeof result==='object'){
    if('metadata' in result){
     const d=result as PresetDetail;
     router.push(`/admin/practice-exam-sets/${encodeURIComponent(d.metadata.id)}`);
    }else if('versionId' in result&&typeof (result as {versionId:unknown}).versionId==='string'){
     const vid=(result as {versionId:string}).versionId;
     if(vid.toLowerCase()!==id.toLowerCase()){
      router.push(`/admin/practice-exam-sets/${encodeURIComponent(vid)}`);
     }
    }
   }
  }catch(e){
   toast.error(errorText(e));
  }finally{
   setBusy('');
  }
 }

 const standard=matrix.isError?null:standardProfile(matrix.data,item);
 const difference=standard?matrixDifference(value,standard):null;
 const matrixStatus=changedQuestions||edited
  ?'Lưu thay đổi để đối chiếu lại với ma trận chuẩn.'
  :!standard
   ?'Chưa đối chiếu được với ma trận chuẩn.'
   :difference?'Chưa khớp ma trận chuẩn. '+difference:'Khớp ma trận chuẩn hạng '+item.licenseClass+'.';

 function handleStandard(){
  if(!standard||!write('update')||busy||matrix.isFetching)return;
  const {totalQuestions,durationMinutes}=standard.matrix;
  const warning=changedQuestions?' Các thay đổi câu hỏi chưa lưu sẽ bị bỏ.':'';
  if(!window.confirm('Thay toàn bộ câu hỏi trong bản nháp bằng '+totalQuestions+
    ' câu chuẩn hạng '+item.licenseClass+' và đặt thời gian '+durationMinutes+' phút?'+warning))return;
  void perform('Tạo đề theo ma trận',async()=>{
   const detail=await pickRandomPresetQuestions(who,id,standardRequest(standard));
   setSelection(null);
   setAddedQuestions({});
   setValidation(null);
   setFields(current=>({...current,duration:undefined}));
   const mismatch=matrixDifference(detail,standard);
   if(mismatch){
    qc.setQueryData(['admin','admin04','practice-detail',who,id],detail);
    await qc.invalidateQueries({queryKey:['admin','admin04','practice']});
    throw Error('Bản nháp đã thay đổi. '+mismatch+' Hãy kiểm tra trước khi công bố.');
   }
   return detail;
  });
 }

 const handlePickRandom = () => {
  const chapters=(builderChapters.data??[])
   .filter((ch:BuilderChapter)=>chapterAll[ch.key]||(chapterCounts[ch.key]??0)>0)
   .map((ch:BuilderChapter)=>({
    chapterId:ch.chapterId,
    chapter:ch.chapterId?null:ch.chapterNumber,
    count:chapterAll[ch.key]?null:(chapterCounts[ch.key]??0),
    selectAll:Boolean(chapterAll[ch.key])
   }));
  if(!write('update')||busy)return;
  if(chapters.length===0){
   toast.error('Hãy nhập số lượng câu hoặc chọn ít nhất một chương.');
   return;
  }
  if(changedQuestions&&!window.confirm('Bốc câu sẽ bỏ các thay đổi câu hỏi chưa lưu. Bạn muốn tiếp tục?'))return;
  void perform('Bốc câu theo chương',async()=>{
   const detail=await pickRandomPresetQuestions(who,id,{
    chapters,
    replaceExisting:replaceOnRandom,
   });
   setSelection(null);
   setAddedQuestions({});
   setValidation(null);
   return detail;
  });
 };

 if(!permitted)return <AdminPageState state="forbidden"/>;

 return <div className={styles.detailFlow} aria-busy={Boolean(busy)}>
  <Link href="/admin/practice-exam-sets" className={styles.backLink}><ArrowLeft aria-hidden="true" /> Bộ đề luyện tập</Link>
  <header className={styles.detailHeading}>
   <div className="min-w-0 space-y-2">
    <div className="flex flex-wrap items-center gap-2">
     <Badge variant={item.status==='PUBLISHED'?'default':'secondary'}>{statusLabel}</Badge>
     <span className="text-sm text-muted-foreground">Phiên bản {item.versionNumber} · Hạng {item.licenseClass}</span>
    </div>
    <h1 className="break-words text-2xl font-bold tracking-tight">{item.title}</h1>
    <p className="text-sm text-muted-foreground">{isDraft?value.questionItems.length:item.totalQuestions} câu · {item.durationMinutes} phút</p>
   </div>
   {isArchived&&latestTargetId&&latestTargetId!==id?<Button asChild variant="outline"><Link href={"/admin/practice-exam-sets/"+encodeURIComponent(latestTargetId)}>Mở phiên bản mới nhất (phiên bản {latestTargetNum})</Link></Button>
    :existingDraft&&existingDraft.id!==id?<Button asChild><Link href={"/admin/practice-exam-sets/"+encodeURIComponent(existingDraft.id)}>Mở bản nháp</Link></Button>
    :write('create')&&item.status==='PUBLISHED'&&isLatestVersion&&!versions.isPending?<Button disabled={Boolean(busy)} onClick={()=>{if(window.confirm("Tạo bản nháp phiên bản "+(item.versionNumber+1)+" từ bộ đề đang xem?"))void perform("Tạo bản nháp mới",()=>clonePreset(who,id),true);}}><FilePlus2 aria-hidden="true" /> Tạo bản nháp mới</Button>
    :isDraft&&write('update')?<Button type="button" variant="destructive" disabled={Boolean(busy)} onClick={()=>{if(!window.confirm(`Xóa bản nháp "${item.title}"? Hành động này không thể hoàn tác.`))return;void (async()=>{setBusy('Xóa bản nháp');try{await deletePreset(who,id);toast.success('Đã xóa bản nháp.');await Promise.all([qc.invalidateQueries({queryKey:['admin','admin04','practice']}),qc.invalidateQueries({queryKey:['admin','admin04','affected-presets']})]);router.push('/admin/practice-exam-sets');}catch(e){toast.error(errorText(e));setBusy('');}})();}}><Trash2 aria-hidden="true" /> Xóa bản nháp</Button>:null}
  </header>

  {hasAffected && (
   <section role="alert" className="space-y-4 rounded-2xl border border-amber-300 bg-amber-50/90 p-5 text-amber-950">
    <div className="flex flex-wrap items-center gap-2">
     <AlertTriangle className="size-5 text-amber-700" />
     <h2 className="text-lg font-bold">Bộ đề có câu hỏi vừa bị sửa hoặc xóa từ Content Builder</h2>
    </div>
    <p className="text-sm">
     Các bài thi đã nộp hoặc đang làm dở của học viên vẫn giữ nguyên nhờ snapshot. Để tiếp tục dùng bộ đề này, vui lòng lưu trữ đề cũ và tạo phiên bản mới thay thế (nếu câu bị xóa hẳn thì bắt buộc bổ sung câu khác).
    </p>
    <div className="space-y-2.5">
     {inactiveQuestions.map(q=>{
      const chosenId=replacementMap[q.questionId];
      const chosenCat=chosenId?catalogById.get(chosenId):undefined;
      return (
       <div key={q.questionId} className="space-y-2 rounded-xl border border-amber-200 bg-white p-3.5 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
         <span className="font-semibold">Vị trí #{q.order} · Câu cũ (nguồn #{q.sourceQuestionId}): {q.questionText}</span>
         {q.replacedByQuestionId ? <Badge className="bg-blue-100 text-blue-800">Đã có phiên bản mới V2</Badge> : <Badge variant="destructive">Bị xóa — Bắt buộc chọn câu thay thế</Badge>}
        </div>
        {chosenId ? (
         <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50 p-2.5 text-emerald-900">
          <span><strong>Câu thay thế đã chọn (#{chosenId}):</strong> {chosenId===q.replacedByQuestionId?q.replacedByQuestionText:(chosenCat?.questionText??`Câu #${chosenId}`)}</span>
          <Button type="button" size="sm" variant="outline" onClick={()=>setPickingForOldId(q.questionId)}>Đổi câu khác</Button>
         </div>
        ) : (
         <Button type="button" size="sm" variant="outline" onClick={()=>setPickingForOldId(q.questionId)}>Chọn câu hỏi bổ sung thay thế</Button>
        )}
       </div>
      );
     })}
    </div>

    {pickingForOldId!==null && (
     <div className="space-y-3 rounded-xl border bg-white p-4">
      <div className="flex items-center justify-between">
       <h3 className="font-semibold">Chọn câu thay thế cho câu #{pickingForOldId} (Hạng {item.licenseClass})</h3>
       <Button type="button" size="sm" variant="ghost" onClick={()=>setPickingForOldId(null)}>Đóng</Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
       <select className="h-9 rounded-lg border bg-background px-2 text-sm" value={selectedChapterKey} onChange={e=>{setSelectedChapterKey(e.target.value);setOffset(0);}}>
        <option value="">Tất cả chương</option>
        {(builderChapters.data??[]).map(c=><option key={c.key} value={c.key}>{c.chapterTitle} ({c.availableCount})</option>)}
       </select>
       <Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tìm nội dung câu..." className="h-9" />
       <Button type="button" size="sm" variant="outline" onClick={()=>{setQuerySearch(search.trim());setOffset(0);}}>Tìm kiếm</Button>
      </div>
      <div className="max-h-60 space-y-2 overflow-y-auto">
       {(catalog.data?.items??[]).map((cand:SelectableQuestion)=>{
        const alreadyUsed=selectedSet.has(cand.questionId)||Object.values(replacementMap).includes(cand.questionId);
        return (
         <div key={cand.questionId} className="flex items-start justify-between gap-2 rounded-lg border p-2.5 text-sm">
          <div><strong>Câu #{cand.sourceQuestionId} · {cand.chapterTitle||`Chương ${cand.chapter}`}</strong><p className="mt-0.5">{cand.questionText}</p></div>
          <Button type="button" size="sm" disabled={alreadyUsed} onClick={()=>{
           setReplacementMap(prev=>({...prev,[pickingForOldId]:cand.questionId}));
           setPickingForOldId(null);
          }}>{alreadyUsed?'Đã có trong đề':'Chọn thay thế'}</Button>
         </div>
        );
       })}
      </div>
     </div>
    )}

    <div className="flex flex-wrap gap-2 pt-1">
     {write('publish')&&(
      <Button
       type="button"
       disabled={Boolean(busy)||missingWithoutReplacement.length>0}
       onClick={()=>void perform('Lưu trữ đề cũ & Công bố bản mới',()=>resolveAffectedPreset(who,id,{action:'REPLACE_AND_PUBLISH',replacements:replacementMap,useSuggestedReplacements:true}),true)}
       className="gap-1.5"
      >
       {busy==='Lưu trữ đề cũ & Công bố bản mới'?<Loader2 className="size-4 animate-spin"/>:<CheckCircle2 className="size-4"/>}
       Lưu trữ đề cũ &amp; Tạo đề mới ({missingWithoutReplacement.length>0?`còn thiếu ${missingWithoutReplacement.length} câu`:'sẵn sàng'})
      </Button>
     )}
     {write('create')&&(
      <Button
       type="button"
       variant="outline"
       disabled={Boolean(busy)}
       onClick={()=>void perform('Tạo bản nháp V2 để bổ sung câu',()=>resolveAffectedPreset(who,id,{action:'CLONE_DRAFT_TO_EDIT',replacements:replacementMap,useSuggestedReplacements:true}),true)}
      >
       Tạo bản nháp mới để chỉnh thêm
      </Button>
     )}
     {write('archive')&&item.status==='PUBLISHED'&&(
      <Button
       type="button"
       variant="outline"
       disabled={Boolean(busy)}
       onClick={()=>{if(!window.confirm('Lưu trữ hẳn bộ đề này? Học viên sẽ không làm mới được nữa (lịch sử vẫn còn).'))return;void perform('Lưu trữ bộ đề',()=>resolveAffectedPreset(who,id,{action:'ARCHIVE_ONLY'}));}}
      >
       Chỉ lưu trữ bộ đề này
      </Button>
     )}
    </div>
   </section>
  )}

  {isDraft && (
   <>
    <section className="space-y-4 rounded-2xl border bg-card p-5">
     <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
       <h2 className="flex items-center gap-2 text-lg font-semibold"><ListChecks className="size-5 text-primary" aria-hidden="true" /> Soạn câu hỏi</h2>
       <p className="mt-1 text-sm text-muted-foreground">Đã chọn <strong>{selected.length}</strong> câu{changedQuestions?" · Chưa lưu":""}</p>
      </div>
      <Button disabled={!write('update')||Boolean(busy)||!changedQuestions||selected.length===0} onClick={()=>void perform('Lưu danh sách câu',async()=>{
       const detail=await savePresetQuestions(who,id,item.revision,selected,true);
       setSelection(null);
       setAddedQuestions({});
       return detail;
      })}>
       {busy==='Lưu danh sách câu'&&<Loader2 className="animate-spin" aria-hidden="true" />}
       Lưu danh sách câu hỏi
      </Button>
     </div>
     <details className={styles.disclosure}>
      <summary className={styles.disclosureSummary}><Sparkles aria-hidden="true" /> Tạo đề theo ma trận chuẩn <ChevronDown aria-hidden="true" /></summary>
      <div className="space-y-3 px-4 pb-4 text-sm">
       {matrix.isPending ? <p role="status">Đang tải ma trận hạng {item.licenseClass}…</p> : !standard ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
         <p role="status">{matrix.isError?'Không tải được ma trận.':'Ma trận chưa tương thích với bản nháp này.'} Bạn vẫn có thể chọn câu theo chương.</p>
         <Button type="button" size="sm" variant="outline" disabled={matrix.isFetching||Boolean(busy)} onClick={()=>void matrix.refetch()}>Tải lại</Button>
        </div>
       ) : (
        <>
         <p className="font-semibold">Hạng {item.licenseClass} · {standard.matrix.totalQuestions} câu · {standard.matrix.durationMinutes} phút</p>
         <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {standard.quotas.map(group=>(
           <div key={group.key} className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2">
            <dt>{group.label}</dt><dd className="whitespace-nowrap font-semibold tabular-nums">{group.count} câu</dd>
           </div>
          ))}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-primary">
           <dt>Điểm liệt</dt><dd className="font-semibold">1 câu</dd>
          </div>
         </dl>
         <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-muted-foreground">Câu điểm liệt được chọn riêng. Tạo đề sẽ thay toàn bộ câu hỏi và thời gian của bản nháp.</p>
          <Button type="button" className="gap-2" disabled={!write('update')||Boolean(busy)||matrix.isFetching} onClick={handleStandard}>
           {busy==='Tạo đề theo ma trận'?<Loader2 className="size-4 animate-spin" aria-hidden="true"/>:<Sparkles className="size-4" aria-hidden="true"/>}
           Tạo đề chuẩn hạng {item.licenseClass}
          </Button>
         </div>
        </>
       )}
      </div>
     </details>

     <details className={styles.disclosure}>
      <summary className={styles.disclosureSummary}><Shuffle aria-hidden="true" /> Bốc câu tùy chỉnh theo chương <ChevronDown aria-hidden="true" /></summary>
      <div className="space-y-4 px-4 pb-4">
       <p className="text-sm text-muted-foreground">Nhập số câu hoặc chọn tất cả câu của từng chương. Chế độ này không tự chọn riêng câu điểm liệt.</p>

       {builderChapters.isPending ? <p className="text-sm">Đang tải danh sách chương đã đồng bộ...</p> : builderChapters.isError ? <p role="alert" className="text-sm text-destructive">{errorText(builderChapters.error)}</p> : (
        <div className="space-y-3">
         <div className="grid gap-2.5 md:grid-cols-2">
          {(builderChapters.data??[]).map((ch:BuilderChapter)=>(
           <div key={ch.key} className="flex items-center justify-between gap-3 rounded-xl border p-3 text-sm">
            <div className="min-w-0">
             <p className="font-semibold">{ch.chapterTitle}</p>
             <p className="text-xs text-muted-foreground">Khả dụng: {ch.availableCount} câu ({ch.criticalCount} điểm liệt)</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
             <label className="flex items-center gap-1 text-xs">
              <input type="checkbox" aria-label={`Lấy tất cả câu của ${ch.chapterTitle}`} disabled={!write('update')||Boolean(busy)} checked={Boolean(chapterAll[ch.key])} onChange={e=>setChapterAll(prev=>({...prev,[ch.key]:e.target.checked}))} />
              Tất cả
             </label>
             <Input
              type="number"
              aria-label={ch.chapterTitle + " — Số câu"}
              min={0}
              max={ch.availableCount}
              disabled={!write('update')||Boolean(busy)||Boolean(chapterAll[ch.key])}
              value={chapterAll[ch.key]?ch.availableCount:(chapterCounts[ch.key]??0)}
              onChange={e=>setChapterCounts(prev=>({...prev,[ch.key]:Math.max(0,Number(e.target.value)||0)}))}
              className="h-8 w-20 text-right"
             />
            </div>
           </div>
          ))}
         </div>
         <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm">
           <input type="checkbox" disabled={!write('update')||Boolean(busy)} checked={replaceOnRandom} onChange={e=>setReplaceOnRandom(e.target.checked)} />
           Thay thế toàn bộ danh sách câu hiện tại của bản nháp
          </label>
          <Button type="button" disabled={!write('update')||Boolean(busy)} onClick={handlePickRandom} className="gap-2">
           {busy==='Bốc câu theo chương'?<Loader2 className="size-4 animate-spin"/>:<Shuffle className="size-4"/>}
           Bốc câu vào bộ đề
          </Button>
         </div>
        </div>
       )}
      </div>
     </details>

     <div className={styles.questionWorkspace}>
      <div className="min-w-0 space-y-3">
       <h3 className="font-semibold">Ngân hàng câu hỏi</h3>
       <form className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto]" onSubmit={e=>{e.preventDefault();setQuerySearch(search.trim());setOffset(0);}}>
        <label className="text-sm">Chương
         <select className="mt-1 h-10 w-full rounded-lg border bg-background px-2" value={selectedChapterKey} onChange={e=>{setSelectedChapterKey(e.target.value);setOffset(0);}}>
          <option value="">Tất cả chương</option>
          {(builderChapters.data??[]).map(c=><option value={c.key} key={c.key}>{c.chapterTitle} ({c.availableCount})</option>)}
         </select>
        </label>
        <label className="text-sm">Nội dung câu hỏi<Input className="mt-1" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tìm theo nội dung"/></label>
        <Button type="submit" variant="outline" className="self-end">Tìm câu</Button>
       </form>
       {catalog.isPending?<p>Đang tải danh sách câu khả dụng...</p>:catalog.isError?<p role="alert" className="text-destructive">{errorText(catalog.error)}</p>:<>
        {(catalog.data?.items.length??0)===0&&<p className="text-sm text-muted-foreground">Không có câu hỏi phù hợp.</p>}
        <div className={styles.questionList}>
         {catalog.data?.items.map((q:SelectableQuestion)=>(
          <div key={q.questionId} className="flex items-start justify-between gap-2 rounded-lg border p-3 text-sm">
           <div>
            <strong>Câu nguồn #{q.sourceQuestionId} · {q.chapterTitle||`Chương ${q.chapter}`}</strong>
            {q.criticalForLicense?' · Điểm liệt':''}{q.hasMedia?' · Có hình minh họa':''}
            <p className="mt-1">{q.questionText}</p>
           </div>
           <Button size="sm" variant="outline" disabled={!write('update')||Boolean(busy)||selectedSet.has(q.questionId)||selected.length>=200} onClick={()=>{
            setAddedQuestions(current=>({...current,[q.questionId]:q}));
            updateSelection(current=>[...current,q.questionId]);
           }}>{selectedSet.has(q.questionId)?'Đã chọn':'Thêm'}</Button>
          </div>
         ))}
        </div>
        <div className="flex justify-between text-sm">
         <span>{catalog.data?.total??0} câu khả dụng</span>
         <div className="flex gap-2"><Button size="sm" variant="outline" disabled={offset===0} onClick={()=>setOffset(x=>Math.max(0,x-20))}>Trước</Button><Button size="sm" variant="outline" disabled={offset+20>=(catalog.data?.total??0)} onClick={()=>setOffset(x=>x+20)}>Sau</Button></div>
        </div>
       </>}

      </div>
      <div className={styles.selectedQuestions}>
       <h3 className="font-semibold">Câu hỏi đã chọn</h3>
       {selected.length===0&&<p className="text-sm text-muted-foreground">Chọn câu từ ngân hàng bên trên để bắt đầu.</p>}
       <div className={styles.questionList}>
        {selected.map((qId,i)=>{
         const info=itemInfoMap.get(qId);
         const cat=addedQuestions[qId];
         const labelNum=info?.sourceQuestionId??cat?.sourceQuestionId??qId;
         const text=info?.questionText??cat?.questionText;
         return (
          <div key={qId} className="flex items-center gap-2 rounded-lg border p-2 text-sm">
           <span className="min-w-0 grow">
            <strong>#{i+1} · Câu #{labelNum}</strong>
            {(info?.criticalForLicense||cat?.criticalForLicense)?' · Điểm liệt':''}
            {text?<span className="block truncate text-xs text-muted-foreground">{text}</span>:null}
           </span>
           <Button size="sm" variant="outline" aria-label={`Đưa câu ${labelNum} lên`} disabled={!write('update')||i===0||Boolean(busy)} onClick={()=>updateSelection(x=>{const next=[...x];[next[i],next[i-1]]=[next[i-1],next[i]];return next;})}>↑</Button>
           <Button size="sm" variant="outline" aria-label={`Đưa câu ${labelNum} xuống`} disabled={!write('update')||i===selected.length-1||Boolean(busy)} onClick={()=>updateSelection(x=>{const next=[...x];[next[i],next[i+1]]=[next[i+1],next[i]];return next;})}>↓</Button>
           <Button size="sm" variant="outline" aria-label={`Bỏ câu ${labelNum}`} disabled={!write('update')||Boolean(busy)} onClick={()=>updateSelection(x=>x.filter(y=>y!==qId))}>Bỏ</Button>
          </div>
         );
        })}
       </div>
      </div>
     </div>
    </section>

    <section className="space-y-3 rounded-2xl border bg-card p-5">
     <h2 className="text-lg font-semibold">Kiểm tra và công bố</h2>
     <p className="text-sm text-muted-foreground">{changedQuestions||edited?"Lưu các thay đổi trước khi kiểm tra hoặc công bố.":"Kiểm tra bộ đề trước khi công bố cho học viên."}</p>
     <p role="status" className="text-sm font-medium">{matrixStatus}</p>
     <div className="flex flex-wrap gap-2">
      <Button variant="outline" disabled={!write('update')||Boolean(busy)||changedQuestions||edited} onClick={()=>void perform('Kiểm tra bộ đề',async()=>{const r=await validatePreset(who,id);setValidation(r);return r;})}>Kiểm tra bộ đề</Button>
      {write('publish')&&!hasAffected&&(
       <Button disabled={Boolean(busy)||changedQuestions||edited||selected.length===0} onClick={()=>{if(!window.confirm(matrixStatus+'\nCông bố bộ đề này cho học viên sử dụng? Các phiên bản cũ cùng mã logic sẽ tự chuyển sang Lưu trữ (vẫn giữ nguyên tiến độ lịch sử).'))return;void perform('Công bố bộ đề',()=>publishPreset(who,id));}}>Công bố bộ đề</Button>
      )}
     </div>
     {validation&&<p className="text-sm" role="status">Kiểm tra điều kiện chung: {validation.valid?'Hợp lệ':'Chưa hợp lệ'} · {validation.totalQuestions} câu · {validation.criticalQuestionCount} câu điểm liệt</p>}
    </section>
   </>
  )}

  {!isDraft && (
   <>
    <section className="space-y-4 rounded-2xl border border-[#dce2ee] bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,0.035)]">
     <h2 className="flex items-center gap-2 text-lg font-semibold"><ListChecks className="size-5 text-primary" aria-hidden="true" /> Câu hỏi trong bộ đề ({value.questionItems.length})</h2>
     {value.questionItems.length === 0 ? (
      <p className="text-sm text-muted-foreground">Bộ đề chưa có câu hỏi nào.</p>
     ) : (() => {
      const chapterGroups = Array.from(
       value.questionItems.reduce((acc, q) => {
        const label = q.chapterTitle?.trim() || (q.chapter > 0 ? `Chương ${q.chapter}` : 'Câu hỏi biên soạn');
        acc.set(label, (acc.get(label) ?? 0) + 1);
        return acc;
       }, new Map<string, number>())
      );
      const qTerm = questionSearch.trim().toLocaleLowerCase('vi-VN');
      const filteredQuestions = value.questionItems.filter((q) => {
       const chLabel = q.chapterTitle?.trim() || (q.chapter > 0 ? `Chương ${q.chapter}` : 'Câu hỏi biên soạn');
       if (questionChapterFilter && chLabel !== questionChapterFilter) return false;
       if (qTerm && !`${q.sourceQuestionId} ${q.questionText} ${q.explanation ?? ''}`.toLocaleLowerCase('vi-VN').includes(qTerm)) return false;
       return true;
      });
      return (
       <>
        <div className="flex flex-wrap gap-2">
         <button
          type="button"
          onClick={() => setQuestionChapterFilter('')}
          className={!questionChapterFilter
           ? 'inline-flex items-center gap-1.5 rounded-lg border border-[#0758d9] bg-[#eef3ff] px-3 py-1.5 text-xs font-semibold text-[#0758d9]'
           : 'inline-flex items-center gap-1.5 rounded-lg border border-[#dce2ee] bg-[#f8f9fc] px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#eef3ff]'}
         >
          Tất cả: <span className="font-semibold">{value.questionItems.length} câu</span>
         </button>
         {chapterGroups.map(([label, count]) => {
          const active = questionChapterFilter === label;
          return (
           <button
            key={label}
            type="button"
            onClick={() => setQuestionChapterFilter(active ? '' : label)}
            className={active
             ? 'inline-flex items-center gap-1.5 rounded-lg border border-[#0758d9] bg-[#eef3ff] px-3 py-1.5 text-xs font-semibold text-[#0758d9]'
             : 'inline-flex items-center gap-1.5 rounded-lg border border-[#dce5ff] bg-[#eef3ff]/65 px-3 py-1.5 text-xs font-medium text-[#23324d] hover:bg-[#eef3ff]'}
           >
            <span>{label}:</span>
            <strong className="text-[#0758d9]">{count} câu</strong>
           </button>
          );
         })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dce2ee] bg-[#f8f9fc] px-3.5 py-2.5">
         <span className="text-xs font-medium text-[#475569]">
          Hiển thị <strong>{filteredQuestions.length}</strong> / {value.questionItems.length} câu hỏi (kèm đáp án &amp; giải thích)
         </span>
         <Input
          value={questionSearch}
          onChange={e => setQuestionSearch(e.target.value)}
          placeholder="Tìm theo nội dung hoặc mã câu..."
          className="h-9 w-full bg-white sm:w-72 border-[#dce2ee]"
         />
        </div>

        <div className="space-y-3.5">
         {filteredQuestions.map((q) => {
          const chLabel = q.chapterTitle || (q.chapter > 0 ? `Chương ${q.chapter}` : 'Biên soạn');
          const correctUpper = (q.correctAnswer ?? '').trim().toUpperCase();
          return (
           <article key={`${q.order}-${q.questionId}`} className="space-y-3 rounded-2xl border border-[#dce2ee] bg-white p-4 shadow-[0_1px_6px_rgba(15,23,42,0.03)]">
            <div className="flex flex-wrap items-center gap-2">
             <span className="text-sm font-bold text-[#0f172a]">#{q.order} · Câu nguồn #{q.sourceQuestionId}</span>
             <span className="inline-flex items-center rounded-md border border-[#dce5ff] bg-[#eef3ff] px-2.5 py-0.5 text-xs font-medium text-[#23324d]">
              {chLabel}
             </span>
             {q.criticalForLicense && (
              <span className="inline-flex items-center rounded-md border border-[#fde68a] bg-[#fffbeb] px-2.5 py-0.5 text-xs font-semibold text-[#92400e]">
               Điểm liệt
              </span>
             )}
             {!q.active && (
              <span className="inline-flex items-center rounded-md border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900">
               {q.replacedByQuestionId ? 'Đã có phiên bản mới' : 'Đã lưu trữ / xóa'}
              </span>
             )}
            </div>

            <p className="text-[15px] font-medium leading-relaxed text-[#0f172a]">{q.questionText}</p>

            {q.imageUrl && (
             <div className="overflow-hidden rounded-xl border border-[#dce2ee] bg-[#f8f9fc] p-2 w-fit">
              <img src={q.imageUrl} alt={`Minh họa câu #${q.sourceQuestionId}`} className="max-h-56 rounded-lg object-contain" />
             </div>
            )}

            {q.options && q.options.length > 0 && (
             <div className="grid gap-2">
              {q.options.map((opt, idx) => {
               const optLabel = (opt.label || String.fromCharCode(65 + idx)).trim().toUpperCase();
               const isCorrect = Boolean(correctUpper && optLabel === correctUpper);
               return (
                <div
                 key={`${q.questionId}-${optLabel}-${idx}`}
                 className={isCorrect
                  ? 'flex items-start justify-between gap-3 rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] px-3.5 py-2.5 text-sm text-[#065f46]'
                  : 'flex items-start justify-between gap-3 rounded-xl border border-[#e6ebf3] bg-[#f8f9fc] px-3.5 py-2.5 text-sm text-[#1e293b]'}
                >
                 <div className="flex min-w-0 items-start gap-2.5">
                  <span className={isCorrect ? 'font-bold text-[#059669]' : 'font-semibold text-[#475569]'}>{optLabel}.</span>
                  <span className={isCorrect ? 'font-medium' : ''}>{opt.text}</span>
                 </div>
                 {isCorrect && (
                  <span className="shrink-0 rounded-md bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-[#059669] border border-[#a7f3d0]">
                   Đáp án đúng
                  </span>
                 )}
                </div>
               );
              })}
             </div>
            )}

            {q.explanation && (
             <div className="rounded-xl border border-[#dce2ee] bg-[#f8f9fc] px-3.5 py-2.5 text-xs leading-relaxed text-[#334155]">
              <strong className="text-[#0f172a]">Giải thích: </strong>
              {q.explanation}
             </div>
            )}
           </article>
          );
         })}
        </div>
       </>
      );
     })()}
    </section>
   </>
  )}

  <details className={styles.disclosure}>
   <summary className={styles.disclosureSummary}>Lịch sử phiên bản <ChevronDown aria-hidden="true" /></summary>
   <div className="space-y-3 px-4 pb-4">
    <p className="break-words text-sm text-muted-foreground">Mã bộ đề {item.code} · Ngân hàng {item.bankVersion}</p>
   {versions.isPending?<p>Đang tải danh sách phiên bản...</p>:versions.isError?<p role="alert" className="text-destructive">{errorText(versions.error)}</p>:!sortedVersions.length?<p>Chưa có bản phát hành nào.</p>:<div className="flex flex-wrap gap-2">{sortedVersions.map(v=>{
    const isLatest=latestVersion?v.versionNumber===latestVersion.versionNumber:false;
    const statusText=({DRAFT:'Bản nháp',PUBLISHED:'Đã công bố',ARCHIVED:'Đã lưu trữ · Chỉ xem'} as Record<string,string>)[v.status]??v.status;
    return <Link key={v.id} aria-current={v.id===id?'page':undefined} href={`/admin/practice-exam-sets/${encodeURIComponent(v.id)}`} className={`rounded-lg border px-3 py-2 text-sm ${v.id===id?'border-primary bg-primary/10 font-semibold':''}`}>Phiên bản {v.versionNumber} · {statusText}{v.active?' · Đang áp dụng':''}{isLatest?' · Mới nhất':''}{v.status!=='ARCHIVED'&&v.hasMissingQuestions?' · Cần cập nhật câu':''}</Link>;
   })}</div>}
   </div>
  </details>
  {isDraft&&<details className={styles.disclosure}>
   <summary className={styles.disclosureSummary}>Thông tin bản nháp <ChevronDown aria-hidden="true" /></summary>
   <div className="space-y-4 px-4 pb-4">
     <div className="grid gap-3 md:grid-cols-5">
      <label className="space-y-1 text-sm font-medium text-[#334155]"><span>Mã bộ đề</span><Input disabled={!write('update')||Boolean(busy)} maxLength={32} value={code} onChange={e=>setField('code',e.target.value)}/></label>
      <label className="space-y-1 text-sm font-medium text-[#334155] md:col-span-2"><span>Tên bộ đề</span><Input disabled={!write('update')||Boolean(busy)} maxLength={200} value={title} onChange={e=>setField('title',e.target.value)}/></label>
      <label className="space-y-1 text-sm font-medium text-[#334155]"><span>Thời gian (phút)</span><Input type="number" min={1} max={300} disabled={!write('update')||Boolean(busy)} value={duration} onChange={e=>setField('duration',e.target.value)}/></label>
      <label className="space-y-1 text-sm font-medium text-[#334155]"><span>Thứ tự hiển thị</span><Input type="number" min={1} max={1000000} disabled={!write('update')||Boolean(busy)} value={order} onChange={e=>setField('order',e.target.value)}/></label>
     </div>
     <Button className="bg-[#0758d9] text-white hover:bg-[#064fc3]" disabled={!write('update')||Boolean(busy)||!edited||!code.trim()||!title.trim()||!Number.isInteger(Number(order))||Number(order)<1||Number(order)>1000000||!Number.isInteger(Number(duration))||Number(duration)<1||Number(duration)>300} onClick={()=>void perform('Lưu thông tin',async()=>{const detail=await editPreset(who,id,{expectedRevision:item.revision,code,title,displayOrder:Number(order),durationMinutes:Number(duration)});setFields({});setValidation(null);return detail;})}>Lưu thay đổi thông tin</Button>
   </div>
  </details>}
  {item.status==='PUBLISHED'&&(write('update')||(!hasAffected&&write('archive')))&&<details className={styles.disclosure}>
   <summary className={styles.disclosureSummary}>Quản lý bộ đề <ChevronDown aria-hidden="true" /></summary>
   <div className="space-y-4 px-4 pb-4">
    {write('update') && (
     <section className="space-y-3 rounded-2xl border border-[#dce2ee] bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,0.035)]">
      <div className="flex flex-wrap items-end justify-between gap-4">
       <div>
        <h2 className="flex items-center gap-2.5 text-lg font-bold text-[#0f172a]">
         <span className="inline-block h-4 w-1 rounded-full bg-[#0758d9]" aria-hidden="true" />
         Cấu hình thời gian làm bài
        </h2>
        <p className="mt-1 text-sm text-[#475569]">
         Điều chỉnh thời lượng làm bài cho các lượt thi mới (1–300 phút). Lịch sử các lượt thi trước đó vẫn giữ nguyên thời gian đã ghi nhận.
        </p>
       </div>
       <div className="flex items-end gap-2.5">
        <label className="space-y-1 text-sm font-medium text-[#334155]">
         <span>Thời gian (phút)</span>
         <Input
          type="number"
          min={1}
          max={300}
          className="h-10 w-32 border-[#dce2ee]"
          disabled={!write('update') || Boolean(busy)}
          value={duration}
          onChange={e => setField('duration',e.target.value)}
         />
        </label>
        <Button
         type="button"
         className="h-10 bg-[#0758d9] text-white hover:bg-[#064fc3]"
         disabled={!write('update') || Boolean(busy) || Number(duration) === item.durationMinutes || !(Number(duration) >= 1 && Number(duration) <= 300)}
         onClick={() => void perform('Cập nhật thời gian làm bài', async () => {const detail=await updatePresetDuration(who,id,Number(duration));setFields({});return detail;})}
        >
         Lưu thời gian
        </Button>
       </div>
      </div>
     </section>
    )}
  {write('archive')&&!hasAffected&&(
   <section className="space-y-3 rounded-2xl border bg-card p-5">
    <h2 className="text-lg font-semibold">Lưu trữ bộ đề đang áp dụng</h2>
    <p className="text-sm text-muted-foreground">Lưu trữ bộ đề sẽ ẩn khỏi lượt làm mới nhưng vẫn giữ nguyên toàn bộ kết quả &amp; tiến độ lịch sử của học viên.</p>
    <label className="block max-w-sm text-sm">Nhập mã bộ đề <strong>{item.code}</strong> để xác nhận<Input autoComplete="off" value={confirmation} onChange={e=>setConfirmation(e.target.value)} placeholder="Nhập đúng mã bộ đề" className="mt-1"/></label>
    {write('archive')&&<Button variant="outline" disabled={Boolean(busy)||confirmation!==item.code} onClick={()=>{if(!window.confirm('XÁC NHẬN LƯU TRỮ: Bộ đề sẽ ngừng nhận lượt thi mới.'))return;void perform('Lưu trữ',()=>archivePreset(who,id));}}>Lưu trữ bộ đề</Button>}
   </section>
  )}
   </div>
  </details>}
 </div>;
}
