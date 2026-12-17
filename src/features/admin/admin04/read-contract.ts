/** Exact BE04 read contracts. Reject malformed or inconsistent DTOs, never use learner endpoints. */
export type PresetQuestionOption = { label: string; text: string };
export type PresetQuestionItem = {
  order: number;
  questionId: number;
  sourceQuestionId: number;
  chapter: number;
  chapterId: string | null;
  chapterTitle: string | null;
  questionText: string;
  active: boolean;
  criticalForLicense: boolean;
  replacedByQuestionId: number | null;
  replacedBySourceQuestionId: number | null;
  replacedByQuestionText: string | null;
  options: PresetQuestionOption[];
  correctAnswer: string | null;
  explanation: string | null;
  imageUrl: string | null;
};
export type PresetSummary = {
  id:string;
  logicalSetId:string;
  code:string;
  title:string;
  licenseClass:string;
  bankVersion:string;
  versionNumber:number;
  totalQuestions:number;
  durationMinutes:number;
  status:string;
  revision:number;
  validationStatus:string;
  updatedAt:string|null;
  canPublish:boolean;
  displayOrder:number|null;
  hasMissingQuestions:boolean;
  active:boolean;
  latestVersionNumber:number;
  latestVersionId:string;
  versionNumbers:number[];
};
export type PresetDetail = {metadata:PresetSummary;sourceQuestionIds:number[];questionItems:PresetQuestionItem[]};
export type PresetPage = {items:PresetSummary[];total:number;limit:number;offset:number};
export type MatrixPolicy = {licenseClass:string;bankVersion:string;matrixPolicyVersion:string|null;totalQuestions:number;durationMinutes:number;requiredCorrect:number;criticalQuestionCount:number;chapterQuotas:Record<string,number>;chapterGroups:Record<string,number[]>;effectiveFrom:string|null;effectiveUntil:string|null;policyVersioned:boolean;editable:boolean};
export type OfficialSession = {sessionId:string;examId:string;examVersionId:string;userId:string;licenseClass:string|null;attemptNo:number|null;status:string;startedAt:string|null;completedAt:string|null;gradingStatus:string;resultReleaseStatus:string;terminationReason:string|null};
export type OfficialSessionPage = {content:OfficialSession[];page:number;size:number;totalElements:number};
export type OfficialSessionDetail = {session:OfficialSession;resultReleaseMode:string;deliveryStatus:string|null;resultReleasedAt:string|null;releasedBy:string|null;canRelease:boolean;reasonCode:string|null};
export type OfficialRelease = {sessionId:string;resultReleaseMode:string;gradingStatus:string;resultReleaseStatus:string;canRelease:boolean;reasonCode:string|null;releasedAt:string|null;releasedBy:string|null;deliveryStatus:string|null};
const obj=(v:unknown,label='response'):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error(`Định dạng ${label} từ backend không hợp lệ.`);return v as Record<string,unknown>};
const str=(v:unknown,name:string)=>{if(typeof v!=='string'||!v.trim())throw Error(`Thiếu trường ${name} của backend.`);return v};
const nullable=(v:unknown,name:string)=>v===null||v===undefined?null:str(v,name);
const integer=(v:unknown,name:string)=>{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0)throw Error(`Sai trường ${name} của backend.`);return v};
const boolean=(v:unknown,name:string)=>{if(typeof v!=='boolean')throw Error(`Sai trường ${name} của backend.`);return v};
const uuid=(v:unknown,name:string)=>{const s=str(v,name);if(!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(s))throw Error(`Mã ${name} không hợp lệ.`);return s};
export const validId=(id:string)=>/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id);
export function presetSummary(v:unknown):PresetSummary {
  const o=obj(v,'preset');
  const st=str(o.status,'status');
  const id=uuid(o.id,'id');
  const versionNumber=integer(o.versionNumber,'versionNumber');
  const latestVersionNumber=typeof o.latestVersionNumber==='number'&&Number.isSafeInteger(o.latestVersionNumber)&&o.latestVersionNumber>=1?o.latestVersionNumber:versionNumber;
  const latestVersionId=typeof o.latestVersionId==='string'&&validId(o.latestVersionId)?o.latestVersionId:id;
  const versionNumbers=Array.isArray(o.versionNumbers)&&o.versionNumbers.length>0?o.versionNumbers.filter((n):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=1):[versionNumber];
  const isArchived=st==='ARCHIVED';
  return {
    id,
    logicalSetId:uuid(o.logicalSetId,'logicalSetId'),
    code:str(o.code,'code'),
    title:str(o.title,'title'),
    licenseClass:str(o.licenseClass,'licenseClass'),
    bankVersion:str(o.bankVersion,'bankVersion'),
    versionNumber,
    totalQuestions:integer(o.totalQuestions,'totalQuestions'),
    durationMinutes:integer(o.durationMinutes,'durationMinutes'),
    status:st,
    revision:integer(o.revision,'revision'),
    validationStatus:str(o.validationStatus,'validationStatus'),
    updatedAt:nullable(o.updatedAt,'updatedAt'),
    canPublish:boolean(o.canPublish,'canPublish'),
    displayOrder:o.displayOrder===undefined?null:integer(o.displayOrder,'displayOrder'),
    hasMissingQuestions:!isArchived&&typeof o.hasMissingQuestions==='boolean'?o.hasMissingQuestions:false,
    active:typeof o.active==='boolean'?o.active:st==='PUBLISHED',
    latestVersionNumber,
    latestVersionId,
    versionNumbers,
  };
}
export function presetPage(v:unknown):PresetPage{const o=obj(v,'preset page');if(!Array.isArray(o.items))throw Error('Backend thiếu danh sách bộ đề.');const total=integer(o.total,'total'),limit=integer(o.limit,'limit'),offset=integer(o.offset,'offset');if(limit<1||limit>100||o.items.length>limit)throw Error('Phân trang bộ đề không hợp lệ.');return {items:o.items.map(presetSummary),total,limit,offset}}
export function presetDetail(v:unknown):PresetDetail{const o=obj(v,'preset detail');if(!Array.isArray(o.sourceQuestionIds))throw Error('Backend thiếu danh sách câu nguồn.');const ids=o.sourceQuestionIds.map(x=>integer(x,'sourceQuestionId'));if(ids.some(x=>x<1))throw Error('Danh sách câu nguồn không hợp lệ.');const rawItems=Array.isArray(o.questionItems)?o.questionItems:[];const questionItems=rawItems.map((raw)=>{const q=obj(raw,'questionItem');const rawOpts=Array.isArray(q.options)?q.options:[];const options=rawOpts.map((opt)=>{const item=obj(opt,'option');return {label:typeof item.label==='string'?item.label:'',text:typeof item.text==='string'?item.text:''};});return {order:integer(q.order,'order'),questionId:integer(q.questionId,'questionId'),sourceQuestionId:integer(q.sourceQuestionId,'sourceQuestionId'),chapter:integer(q.chapter,'chapter'),chapterId:q.chapterId==null?null:uuid(q.chapterId,'chapterId'),chapterTitle:nullable(q.chapterTitle,'chapterTitle'),questionText:str(q.questionText,'questionText'),active:typeof q.active==='boolean'?q.active:true,criticalForLicense:typeof q.criticalForLicense==='boolean'?q.criticalForLicense:false,replacedByQuestionId:typeof q.replacedByQuestionId==='number'?q.replacedByQuestionId:null,replacedBySourceQuestionId:typeof q.replacedBySourceQuestionId==='number'?q.replacedBySourceQuestionId:null,replacedByQuestionText:nullable(q.replacedByQuestionText,'replacedByQuestionText'),options,correctAnswer:nullable(q.correctAnswer,'correctAnswer'),explanation:nullable(q.explanation,'explanation'),imageUrl:nullable(q.imageUrl,'imageUrl')};});return {metadata:presetSummary(o.metadata),sourceQuestionIds:ids,questionItems}}
export function matrixPolicy(v:unknown):MatrixPolicy {
  const o=obj(v,'matrix');
  const quotas=obj(o.chapterQuotas,'chapterQuotas');
  const chapters:Record<string,number>={};
  for(const [key,n] of Object.entries(quotas)){
    if(!/^[1-9]\d*$/.test(key))throw Error('Mã chương không hợp lệ.');
    chapters[key]=integer(n,'chapterQuotas');
  }
  const chapterGroups:Record<string,number[]>={};
  for(const [key,group] of Object.entries(obj(o.chapterGroups??{},'chapterGroups'))){
    if(!/^[1-9]\d*$/.test(key)||!Array.isArray(group)||!group.length)
      throw Error('Nhóm chương không hợp lệ.');
    chapterGroups[key]=group.map(id=>integer(id,'chapterGroups'));
  }
  const totalQuestions=integer(o.totalQuestions,'totalQuestions');
  const requiredCorrect=integer(o.requiredCorrect,'requiredCorrect');
  const criticalQuestionCount=integer(o.criticalQuestionCount,'criticalQuestionCount');
  if(requiredCorrect>totalQuestions||criticalQuestionCount>totalQuestions)throw Error('Cấu hình ma trận không nhất quán.');
  return {
    licenseClass:str(o.licenseClass,'licenseClass'),bankVersion:str(o.bankVersion,'bankVersion'),
    matrixPolicyVersion:nullable(o.matrixPolicyVersion,'matrixPolicyVersion'),totalQuestions,
    durationMinutes:integer(o.durationMinutes,'durationMinutes'),requiredCorrect,criticalQuestionCount,
    chapterQuotas:chapters,chapterGroups,effectiveFrom:nullable(o.effectiveFrom,'effectiveFrom'),
    effectiveUntil:nullable(o.effectiveUntil,'effectiveUntil'),policyVersioned:boolean(o.policyVersioned,'policyVersioned'),
    editable:boolean(o.editable,'editable')
  };
}
export function officialSession(v:unknown):OfficialSession{const o=obj(v,'session');return {sessionId:uuid(o.sessionId,'sessionId'),examId:uuid(o.examId,'examId'),examVersionId:uuid(o.examVersionId,'examVersionId'),userId:uuid(o.userId,'userId'),licenseClass:nullable(o.licenseClass,'licenseClass'),attemptNo:o.attemptNo===null||o.attemptNo===undefined?null:integer(o.attemptNo,'attemptNo'),status:str(o.status,'status'),startedAt:nullable(o.startedAt,'startedAt'),completedAt:nullable(o.completedAt,'completedAt'),gradingStatus:str(o.gradingStatus,'gradingStatus'),resultReleaseStatus:str(o.resultReleaseStatus,'resultReleaseStatus'),terminationReason:nullable(o.terminationReason,'terminationReason')}}
export function officialSessionPage(v:unknown):OfficialSessionPage{const o=obj(v,'session page');if(!Array.isArray(o.content))throw Error('Backend thiếu danh sách phiên thi.');const page=integer(o.page,'page'),size=integer(o.size,'size'),totalElements=integer(o.totalElements,'totalElements');if(size<1||size>50||o.content.length>size)throw Error('Phân trang phiên thi không hợp lệ.');return {content:o.content.map(officialSession),page,size,totalElements}}
export function officialSessionDetail(v:unknown):OfficialSessionDetail{const o=obj(v,'session detail');return {session:officialSession(o.session),resultReleaseMode:str(o.resultReleaseMode,'resultReleaseMode'),deliveryStatus:nullable(o.deliveryStatus,'deliveryStatus'),resultReleasedAt:nullable(o.resultReleasedAt,'resultReleasedAt'),releasedBy:o.releasedBy===undefined||o.releasedBy===null?null:uuid(o.releasedBy,'releasedBy'),canRelease:boolean(o.canRelease,'canRelease'),reasonCode:nullable(o.reasonCode,'reasonCode')}}
export function officialRelease(v:unknown):OfficialRelease{const o=obj(v,'release');return {sessionId:uuid(o.sessionId,'sessionId'),resultReleaseMode:str(o.resultReleaseMode,'resultReleaseMode'),gradingStatus:str(o.gradingStatus,'gradingStatus'),resultReleaseStatus:str(o.resultReleaseStatus,'resultReleaseStatus'),canRelease:boolean(o.canRelease,'canRelease'),reasonCode:nullable(o.reasonCode,'reasonCode'),releasedAt:nullable(o.releasedAt,'releasedAt'),releasedBy:o.releasedBy===undefined||o.releasedBy===null?null:uuid(o.releasedBy,'releasedBy'),deliveryStatus:nullable(o.deliveryStatus,'deliveryStatus')}}
