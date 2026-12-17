/** Actor-bound BE04 mutation gateway backed directly by preset_exam_sets and Kafka-synced questions. */
import {practiceApi,ApiError} from '@/lib/api';
import {getAccessToken,useAuthStore} from '@/stores/auth-store';
import {presetDetail,validId,type PresetDetail} from './read-contract';
import {parseAffectedPresets,parseBuilderChapters,parsePresetBatch,parseSelectablePage,parseValidation,parseReview,parseVersions,parseReceipt} from './write-contract';
const root='/v1/exams/admin/presets';
function actor(expected:string){getAccessToken();const before=useAuthStore.getState();if(!expected||before.user?.id!==expected||!before.accessToken)throw new ApiError('Phiên Admin đã thay đổi.',401);const token=before.accessToken;return ()=>{const now=useAuthStore.getState();if(now.user?.id!==expected||now.accessToken!==token)throw new ApiError('Phiên Admin thay đổi trong khi gọi API.',401)}}
function idOk(id:string){if(!validId(id))throw Error('Mã bộ đề không hợp lệ.');return id}
function revision(value:number){if(!Number.isSafeInteger(value)||value<1)return 1;return value}
function text(value:string,label:string,max:number){const s=value.trim();if(!s||s.length>max)throw Error(`Trường ${label} phải có 1–${max} ký tự.`);return s}
function display(value:number){if(!Number.isSafeInteger(value)||value<1||value>1000000)throw Error('Thứ tự hiển thị không hợp lệ.');return value}
function license(value:string){const s=value.trim().toUpperCase();if(!/^[A-Z][A-Z\d]{0,5}$/.test(s))throw Error('Hạng GPLX không hợp lệ.');return s}
function idsList(list:number[],label:string){if(!Array.isArray(list)||list.length<1||list.length>200||new Set(list).size!==list.length||list.some(n=>!Number.isSafeInteger(n)||n<1))throw Error(`${label} phải có 1–200 câu không trùng lặp.`);return [...list]}
function checkedDetail(v:unknown,id?:string){const d=presetDetail(v);if(id&&d.metadata.id.toLowerCase()!==id.toLowerCase())throw Error('BE04 trả sai bộ đề.');return d}

export async function createPreset(actorId:string,request:{title:string;licenseClass:string;durationMinutes?:number}):Promise<PresetDetail>{
  const verify=actor(actorId);
  const data=await practiceApi.post<unknown>(root,{title:text(request.title,'title',200),licenseClass:license(request.licenseClass),durationMinutes:request.durationMinutes});
  verify();
  const d=checkedDetail(data);
  if(d.metadata.status!=='DRAFT')throw Error('BE04 không trả bản nháp mới.');
  return d;
}
export async function clonePreset(actorId:string,id:string):Promise<PresetDetail>{
  const verify=actor(actorId);
  const data=await practiceApi.post<unknown>(`${root}/${idOk(id)}/clone`,{});
  verify();
  const d=checkedDetail(data);
  if(d.metadata.status!=='DRAFT'||d.metadata.id===id)throw Error('BE04 không tạo phiên bản bản nháp riêng.');
  return d;
}
export async function editPreset(actorId:string,id:string,input:{expectedRevision:number;code:string;title:string;displayOrder:number;durationMinutes?:number}):Promise<PresetDetail>{
  const verify=actor(actorId);
  const data=await practiceApi.patch<unknown>(`${root}/${idOk(id)}`,{expectedRevision:revision(input.expectedRevision),code:text(input.code,'code',32),title:text(input.title,'title',200),displayOrder:display(input.displayOrder),durationMinutes:input.durationMinutes});
  verify();
  return checkedDetail(data,id);
}
export async function deletePreset(actorId:string,id:string):Promise<void>{
  const verify=actor(actorId);
  await practiceApi.delete<unknown>(`${root}/${idOk(id)}`);
  verify();
}
export async function updatePresetDuration(actorId:string,id:string,durationMinutes:number):Promise<PresetDetail>{
  const verify=actor(actorId);
  if(!Number.isSafeInteger(durationMinutes)||durationMinutes<1||durationMinutes>300)throw Error('Thời gian làm bài phải từ 1 đến 300 phút.');
  const data=await practiceApi.patch<unknown>(`${root}/${idOk(id)}/duration`,{durationMinutes});
  verify();
  return checkedDetail(data,id);
}
export async function savePresetQuestions(actorId:string,id:string,expectedRevision:number,selectedIds:number[],useQuestionIds=false):Promise<PresetDetail>{
  const verify=actor(actorId);
  const cleaned=idsList(selectedIds,'Danh sách câu hỏi');
  const body=useQuestionIds?{expectedRevision:revision(expectedRevision),questionIds:cleaned}:{expectedRevision:revision(expectedRevision),sourceQuestionIds:cleaned};
  const data=await practiceApi.put<unknown>(`${root}/${idOk(id)}/questions`,body);
  verify();
  return checkedDetail(data,id);
}
export async function pickRandomPresetQuestions(
  actorId:string,
  id:string,
  request:
    | {standardMatrix:true;replaceExisting:true;chapters:[];durationMinutes:number}
    | {standardMatrix?:false;chapters:Array<{chapterId:string|null;chapter:number|null;count:number|null;selectAll:boolean}>;replaceExisting:boolean;durationMinutes?:number}
):Promise<PresetDetail>{
  const verify=actor(actorId);
  const data=await practiceApi.post<unknown>(`${root}/${idOk(id)}/pick-random`,request);
  verify();
  return checkedDetail(data,id);
}
export async function validatePreset(actorId:string,id:string){
  const verify=actor(actorId);
  const result=parseValidation(await practiceApi.post<unknown>(`${root}/${idOk(id)}/validate`,{}),id);
  verify();
  return result;
}
export async function submitPreset(actorId:string,id:string,expectedRevision:number){const verify=actor(actorId);const result=parseReview(await practiceApi.post<unknown>(`${root}/${idOk(id)}/submit`,{expectedRevision:revision(expectedRevision)}),id);verify();return result}
export async function approvePreset(actorId:string,id:string){const verify=actor(actorId);const r=parseReview(await practiceApi.post<unknown>(`${root}/${idOk(id)}/approve`,{}),id);verify();return r}
export async function rejectPreset(actorId:string,id:string,reason:string){const verify=actor(actorId);const r=parseReview(await practiceApi.post<unknown>(`${root}/${idOk(id)}/reject`,{reason:text(reason,'lý do từ chối',1000)}),id);verify();return r}
export async function publishPreset(actorId:string,id:string){
  const verify=actor(actorId);
  const r=parseReceipt(await practiceApi.post<unknown>(`${root}/${idOk(id)}/publish`,{}),id);
  verify();
  if(r.state!=='ACTIVE')throw Error('BE04 chưa xác nhận phiên bản ACTIVE.');
  return r;
}
export async function archivePreset(actorId:string,id:string){
  const verify=actor(actorId);
  const r=parseReceipt(await practiceApi.post<unknown>(`${root}/${idOk(id)}/archive`,{}),id);
  verify();
  if(r.state!=='ARCHIVED')throw Error('BE04 chưa xác nhận lưu trữ.');
  return r;
}
export async function getPresetReview(actorId:string,id:string,signal?:AbortSignal){const verify=actor(actorId);const r=parseReview(await practiceApi.get<unknown>(`${root}/${idOk(id)}/review`,{signal}),id);verify();return r}
export async function getPresetVersions(actorId:string,logicalId:string,signal?:AbortSignal){const verify=actor(actorId);const r=parseVersions(await practiceApi.get<unknown>(`${root}/logical/${idOk(logicalId)}/versions`,{signal}),logicalId);verify();return r}
export async function getBuilderChapters(actorId:string,licenseClass:string,signal?:AbortSignal){
  const verify=actor(actorId);
  const r=parseBuilderChapters(await practiceApi.get<unknown>('/v1/exams/admin/builder-chapters',{params:{licenseClass:license(licenseClass)},signal}));
  verify();
  return r;
}
export async function availablePresetQuestions(actorId:string,filter:{licenseClass:string;chapterId?:string|null;chapter:number|null;search:string;offset:number;limit:number},signal?:AbortSignal){
  const verify=actor(actorId);
  if(!Number.isSafeInteger(filter.offset)||filter.offset<0||!Number.isSafeInteger(filter.limit)||filter.limit<1||filter.limit>100)throw Error('Phân trang câu hỏi không hợp lệ.');
  if(filter.chapter!==null&&(!Number.isSafeInteger(filter.chapter)||filter.chapter<0))throw Error('Chương câu hỏi không hợp lệ.');
  const r=parseSelectablePage(await practiceApi.get<unknown>('/v1/exams/admin/available-questions',{params:{licenseClass:license(filter.licenseClass),chapterId:filter.chapterId||undefined,chapter:filter.chapter??undefined,search:filter.search.trim().slice(0,120)||undefined,limit:filter.limit,offset:filter.offset},signal}));
  verify();
  return r;
}
export async function getAffectedPresets(actorId:string,signal?:AbortSignal){
  const verify=actor(actorId);
  const r=parseAffectedPresets(await practiceApi.get<unknown>(`${root}/affected`,{signal}));
  verify();
  return r;
}
export async function getPresetBatch(actorId: string, signal?: AbortSignal) {
  const verify = actor(actorId);
  const result = parsePresetBatch(await practiceApi.get<unknown>(`${root}/affected/batch`, {signal}));
  verify();
  return result;
}

export async function startPresetBatch(actorId: string) {
  const verify = actor(actorId);
  const result = parsePresetBatch(await practiceApi.post<unknown>(`${root}/affected/batch`, {}));
  verify();
  return result;
}
export async function resolveAffectedPreset(
  actorId:string,
  id:string,
  request:{action:'REPLACE_AND_PUBLISH'|'CLONE_DRAFT_TO_EDIT'|'ARCHIVE_ONLY';replacements?:Record<number,number>;useSuggestedReplacements?:boolean;archiveSourceImmediately?:boolean}
){
  const verify=actor(actorId);
  const r=parseReceipt(await practiceApi.post<unknown>(`${root}/${idOk(id)}/resolve-version`,request));
  verify();
  return r;
}
