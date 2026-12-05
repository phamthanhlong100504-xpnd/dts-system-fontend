/** BE04 Practice editorial/publication DTOs (0 new tables, synced via Kafka from Content Builder). */
import {validId} from './read-contract';
const object=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Phản hồi BE04 không phải đối tượng.');return v as Record<string,unknown>};
const text=(v:unknown,name:string)=>{if(typeof v!=='string'||!v.trim())throw Error(`BE04 thiếu ${name}.`);return v};
const uuid=(v:unknown,name:string)=>{const s=text(v,name);if(!validId(s))throw Error(`BE04 trả ${name} không hợp lệ.`);return s};
const optionalUuid=(v:unknown,name:string)=>v==null?null:uuid(v,name);
const integer=(v:unknown,name:string)=>{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0)throw Error(`BE04 trả ${name} không hợp lệ.`);return v};
const flag=(v:unknown,name:string)=>{if(typeof v!=='boolean')throw Error(`BE04 trả ${name} không hợp lệ.`);return v};
const nullableText=(v:unknown)=>v==null?null:typeof v==='string'?v:String(v);

export type SelectableQuestion={questionId:number;sourceQuestionId:number;chapter:number;chapterId:string|null;chapterTitle:string|null;questionText:string;criticalForLicense:boolean;hasMedia:boolean};
export type SelectableQuestionPage={items:SelectableQuestion[];total:number;limit:number;offset:number};
export function parseSelectablePage(v:unknown):SelectableQuestionPage{
  const o=object(v);
  if(!Array.isArray(o.items))throw Error('Danh sách câu hỏi không hợp lệ.');
  const total=integer(o.total,'total'),limit=integer(o.limit,'limit'),offset=integer(o.offset,'offset');
  if(limit<1||limit>100||o.items.length>limit)throw Error('Phân trang câu hỏi không hợp lệ.');
  return {
    total,limit,offset,
    items:o.items.map(x=>{
      const q=object(x);
      const sourceQuestionId=integer(q.sourceQuestionId,'sourceQuestionId');
      const questionId=typeof q.questionId==='number'?integer(q.questionId,'questionId'):sourceQuestionId;
      const chapter=integer(q.chapter,'chapter');
      if(sourceQuestionId<1)throw Error('Mã câu hỏi nguồn không hợp lệ.');
      return {
        questionId,
        sourceQuestionId,
        chapter,
        chapterId:optionalUuid(q.chapterId,'chapterId'),
        chapterTitle:nullableText(q.chapterTitle),
        questionText:text(q.questionText,'questionText'),
        criticalForLicense:flag(q.criticalForLicense,'criticalForLicense'),
        hasMedia:flag(q.hasMedia,'hasMedia')
      };
    })
  };
}

export type BuilderChapter={key:string;chapterId:string|null;chapterNumber:number;chapterTitle:string;availableCount:number;criticalCount:number};
export function parseBuilderChapters(v:unknown):BuilderChapter[]{
  if(!Array.isArray(v))throw Error('Danh sách chương không hợp lệ.');
  return v.map(x=>{
    const o=object(x);
    return {
      key:text(o.key,'key'),
      chapterId:optionalUuid(o.chapterId,'chapterId'),
      chapterNumber:integer(o.chapterNumber,'chapterNumber'),
      chapterTitle:text(o.chapterTitle,'chapterTitle'),
      availableCount:integer(o.availableCount,'availableCount'),
      criticalCount:integer(o.criticalCount,'criticalCount')
    };
  });
}

export type AffectedQuestionDetail={
  order:number;
  oldQuestionId:number;
  oldSourceQuestionId:number;
  oldQuestionText:string;
  chapter:number;
  resolutionType:'REPLACED'|'DELETED';
  suggestedQuestionId:number|null;
  suggestedSourceQuestionId:number|null;
  suggestedQuestionText:string|null;
};
export type AffectedPresetSummary={
  presetId:string;
  logicalSetId:string;
  versionNumber:number;
  code:string;
  title:string;
  licenseClass:string;
  status:string;
  totalQuestions:number;
  missingCount:number;
  missingQuestions:AffectedQuestionDetail[];
};

export function canReplaceAffectedPreset(item: AffectedPresetSummary) {
  return item.status === 'PUBLISHED' && item.missingQuestions.length > 0
    && item.missingQuestions.length === item.missingCount
    && item.missingQuestions.every(question => question.resolutionType === 'REPLACED' && question.suggestedQuestionId != null);
}

type PresetBatchOutcome = 'PENDING' | 'UPDATED' | 'SKIPPED' | 'FAILED';
export type PresetBatchItem = {
  presetId: string;
  code: string;
  title: string;
  outcome: PresetBatchOutcome;
  newVersionId: string | null;
  message: string | null;
};
export type PresetBatch = {id: string | null; running: boolean; items: PresetBatchItem[]};

export function parsePresetBatch(value: unknown): PresetBatch {
  const source = object(value);
  const id = optionalUuid(source.id, 'batchId');
  const running = flag(source.running, 'running');
  if (!Array.isArray(source.items)) throw Error('Thiếu danh sách cập nhật hàng loạt.');
  const items: PresetBatchItem[] = source.items.map(value => {
    const item = object(value);
    const outcome = item.outcome;
    if (outcome !== 'PENDING' && outcome !== 'UPDATED' && outcome !== 'SKIPPED' && outcome !== 'FAILED') {
      throw Error('Trạng thái cập nhật bộ đề không hợp lệ.');
    }
    const newVersionId = optionalUuid(item.newVersionId, 'newVersionId');
    if ((outcome === 'UPDATED') !== Boolean(newVersionId)) throw Error('Thiếu phiên bản bộ đề đã cập nhật.');
    return {
      presetId: uuid(item.presetId, 'presetId'), code: text(item.code, 'code'), title: text(item.title, 'title'),
      outcome, newVersionId, message: nullableText(item.message),
    };
  });
  if (Boolean(id) !== Boolean(items.length) || running !== items.some(item => item.outcome === 'PENDING')) {
    throw Error('Tiến độ cập nhật bộ đề không hợp lệ.');
  }
  return {id, running, items};
}

export function parseAffectedPresets(v:unknown):AffectedPresetSummary[]{
  if(!Array.isArray(v))throw Error('Danh sách bộ đề cần cập nhật không hợp lệ.');
  return v.map(x=>{
    const o=object(x);
    const missingRaw=Array.isArray(o.missingQuestions)?o.missingQuestions:[];
    return {
      presetId:uuid(o.presetId,'presetId'),
      logicalSetId:uuid(o.logicalSetId,'logicalSetId'),
      versionNumber:integer(o.versionNumber,'versionNumber'),
      code:text(o.code,'code'),
      title:text(o.title,'title'),
      licenseClass:text(o.licenseClass,'licenseClass'),
      status:text(o.status,'status'),
      totalQuestions:integer(o.totalQuestions,'totalQuestions'),
      missingCount:integer(o.missingCount,'missingCount'),
      missingQuestions:missingRaw.map(raw=>{
        const m=object(raw);
        return {
          order:integer(m.order,'order'),
          oldQuestionId:integer(m.oldQuestionId,'oldQuestionId'),
          oldSourceQuestionId:integer(m.oldSourceQuestionId,'oldSourceQuestionId'),
          oldQuestionText:text(m.oldQuestionText,'oldQuestionText'),
          chapter:integer(m.chapter,'chapter'),
          resolutionType:text(m.resolutionType,'resolutionType')==='REPLACED'?'REPLACED':'DELETED',
          suggestedQuestionId:typeof m.suggestedQuestionId==='number'?m.suggestedQuestionId:null,
          suggestedSourceQuestionId:typeof m.suggestedSourceQuestionId==='number'?m.suggestedSourceQuestionId:null,
          suggestedQuestionText:nullableText(m.suggestedQuestionText)
        };
      })
    };
  });
}

export type Validation={draftId:string;revision:number;valid:boolean;totalQuestions:number;criticalQuestionCount:number;reasonCode:string|null;canPublish:boolean};
export function parseValidation(v:unknown,id:string):Validation{const o=object(v),draftId=uuid(o.draftId,'draftId');if(draftId.toLowerCase()!==id.toLowerCase())throw Error('Biên nhận validate sai bản nháp.');return {draftId,revision:integer(o.revision,'revision'),valid:flag(o.valid,'valid'),totalQuestions:integer(o.totalQuestions,'totalQuestions'),criticalQuestionCount:integer(o.criticalQuestionCount,'criticalQuestionCount'),reasonCode:nullableText(o.reasonCode),canPublish:flag(o.canPublish,'canPublish')}}
export type Review={draftId:string;state:string;revision:number;fingerprint:string|null;submittedBy:string|null;approvedBy:string|null;publishedVersionId:string|null;rejectionReason:string|null};
export function parseReview(v:unknown,id:string):Review{const o=object(v),draftId=uuid(o.draftId,'draftId');if(draftId.toLowerCase()!==id.toLowerCase())throw Error('Trạng thái duyệt không thuộc bản nháp hiện tại.');const fingerprint=nullableText(o.fingerprint);return {draftId,state:text(o.state,'state'),revision:integer(o.revision,'revision'),fingerprint,submittedBy:optionalUuid(o.submittedBy,'submittedBy'),approvedBy:optionalUuid(o.approvedBy,'approvedBy'),publishedVersionId:optionalUuid(o.publishedVersionId,'publishedVersionId'),rejectionReason:nullableText(o.rejectionReason)}}
export type Version={id:string;logicalSetId:string;versionNumber:number;code:string;bankVersion:string;status:string;active:boolean;hasMissingQuestions:boolean};
export function parseVersions(v:unknown,logicalId:string):Version[]{if(!Array.isArray(v))throw Error('Lịch sử phiên bản không hợp lệ.');return v.map(x=>{const o=object(x);const logicalSetId=uuid(o.logicalSetId,'logicalSetId');if(logicalSetId.toLowerCase()!==logicalId.toLowerCase())throw Error('Phiên bản thuộc bộ đề khác.');return {id:uuid(o.id,'id'),logicalSetId,versionNumber:integer(o.versionNumber,'versionNumber'),code:text(o.code,'code'),bankVersion:text(o.bankVersion,'bankVersion'),status:text(o.status,'status'),active:flag(o.active,'active'),hasMissingQuestions:typeof o.hasMissingQuestions==='boolean'?o.hasMissingQuestions:false}})}
export type Receipt={logicalSetId:string;versionId:string;state:string;snapshotSha256:string|null;at:string};
export function parseReceipt(v:unknown,id?:string):Receipt{const o=object(v),versionId=uuid(o.versionId,'versionId'),snapshotSha256=nullableText(o.snapshotSha256);if(id&&o.state==='ARCHIVED'&&versionId.toLowerCase()!==id.toLowerCase())throw Error('Biên nhận thay đổi sai phiên bản.');return {logicalSetId:uuid(o.logicalSetId,'logicalSetId'),versionId,state:text(o.state,'state'),snapshotSha256,at:text(o.at,'at')}}
