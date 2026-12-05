/** DTOs validated against BE05 SimulationAdminReadService and Practice policy records.
 * Read-only: no learner endpoints, no source JSON, and no guessed Media readiness. */
export type Bank={bankVersion:string;status:string;current:boolean;createdAt:string|null;publishedAt:string|null;totalScenarios:number;chapters:Chapter[];scoringVersion:string};
export type Chapter={chapterId:number;name:string;totalScenarios:number};
export type Scenario={scenarioId:string;sourceScenarioId:number;scenarioNumber:number;chapterId:number;chapterName:string;title:string;durationMs:number;videoMediaId:string|null;thumbnailMediaId:string|null;hazardSign:string;recognitionTip:string;scoringTimeline:Timeline;bankVersion:string;scoringVersion:string;mediaStatus:string;status:string};
export type Timeline={t5StartMs:number;t4StartMs:number;t3StartMs:number;t2StartMs:number;t1StartMs:number;t0EndMs:number};
export type Preset={presetSetId:string;presetVersionId:string;code:string;title:string;bankVersion:string;versionNumber:number|null;displayOrder:number;totalScenarios:number;maxTotalScore:number;passingScore:number;status:string;current:boolean;orderedScenarioIds:string[];chapterQuota:number[];editHash:string|null};
export type Page<T>={content:T[];page:number;size:number;totalElements:number};
export type Policy={mode:string;bankVersion:string|null;policyVersion:string;totalScenarios:number;maxScenarioScore:number;maxTotalScore:number;passingScore:number;chapterQuotas:number[]|null;effectiveFrom:string|null;effectiveUntil:string|null;dataStatus:string;sourceService:string};
export type Capability={licenseClass:string;simulationEnabled:boolean;simulationReady:boolean;bankVersion:string|null;readinessReason:string|null;progressScope:string|null;dataStatus:string};
const record=(v:unknown,name:string):Record<string,unknown>=>{if(v===null||typeof v!=='object'||Array.isArray(v))throw Error(`Dữ liệu ${name} không đúng cấu trúc Backend Admin 05.`);return v as Record<string,unknown>};
const string=(v:unknown,name:string)=>{if(typeof v!=='string'||v.length===0)throw Error(`Thiếu ${name} từ Backend Admin 05.`);return v};
const optional=(v:unknown,name:string)=>v==null?null:string(v,name);
const integer=(v:unknown,name:string,min=0)=>{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min)throw Error(`Giá trị ${name} không hợp lệ.`);return v};
const bool=(v:unknown,name:string)=>{if(typeof v!=='boolean')throw Error(`Giá trị ${name} không hợp lệ.`);return v};
export const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(v);
export const versionOk=(v:string)=>/^[A-Za-z\d][A-Za-z\d._-]{1,127}$/.test(v);
const id=(v:unknown,name:string)=>{if(!uuid(v))throw Error(`UUID ${name} không hợp lệ.`);return v};
const chapter=(v:unknown):Chapter=>{const o=record(v,'chương');return {chapterId:integer(o.chapterId,'chapterId',1),name:string(o.name,'chapter name'),totalScenarios:integer(o.totalScenarios,'totalScenarios')}};
export function bank(v:unknown):Bank{const o=record(v,'bank'),s=record(o.snapshot,'snapshot');const b=string(s.bankVersion,'bankVersion');if(!versionOk(b)||!Array.isArray(s.chapters)||!Array.isArray(s.scenarios))throw Error('Ngân hàng mô phỏng thiếu snapshot thực.');const chapters=s.chapters.map(chapter);if(new Set(chapters.map(x=>x.chapterId)).size!==chapters.length)throw Error('Chương trùng trong ngân hàng.');if(chapters.reduce((n,x)=>n+x.totalScenarios,0)!==s.scenarios.length)throw Error('Số tình huống theo chương khác tổng ngân hàng.');return {bankVersion:b,status:string(o.status,'status'),current:bool(o.current,'current'),createdAt:optional(o.createdAt,'createdAt'),publishedAt:optional(o.publishedAt,'publishedAt'),totalScenarios:s.scenarios.length,chapters,scoringVersion:string(s.scoringVersion,'scoringVersion')}}
export function bankList(v:unknown):Bank[]{if(!Array.isArray(v))throw Error('Backend chưa trả danh sách ngân hàng mô phỏng.');const rows=v.map(bank);if(new Set(rows.map(x=>x.bankVersion)).size!==rows.length)throw Error('Ngân hàng trùng phiên bản.');return rows}
export function chapterList(v:unknown):Chapter[]{if(!Array.isArray(v))throw Error('Backend chưa trả danh mục chương.');const r=v.map(chapter);if(new Set(r.map(x=>x.chapterId)).size!==r.length)throw Error('Mã chương bị trùng.');return r}
const timeline=(v:unknown):Timeline=>{const t=record(v,'timeline');const n={t5StartMs:integer(t.t5StartMs,'t5StartMs'),t4StartMs:integer(t.t4StartMs,'t4StartMs'),t3StartMs:integer(t.t3StartMs,'t3StartMs'),t2StartMs:integer(t.t2StartMs,'t2StartMs'),t1StartMs:integer(t.t1StartMs,'t1StartMs'),t0EndMs:integer(t.t0EndMs,'t0EndMs')};return n};
export function scenario(v:unknown):Scenario{const o=record(v,'tình huống'),mediaStatus=string(o.mediaStatus,'mediaStatus'),t=timeline(o.scoringTimeline);return {scenarioId:id(o.scenarioId,'scenarioId'),sourceScenarioId:integer(o.sourceScenarioId,'sourceScenarioId',1),scenarioNumber:integer(o.scenarioNumber,'scenarioNumber',1),chapterId:integer(o.chapterId,'chapterId',1),chapterName:string(o.chapterName,'chapterName'),title:string(o.title,'title'),durationMs:integer(o.durationMs,'durationMs',1),videoMediaId:o.videoMediaId==null?null:id(o.videoMediaId,'videoMediaId'),thumbnailMediaId:o.thumbnailMediaId==null?null:id(o.thumbnailMediaId,'thumbnailMediaId'),hazardSign:typeof o.hazardSign==='string'?o.hazardSign:'',recognitionTip:typeof o.recognitionTip==='string'?o.recognitionTip:'',scoringTimeline:t,bankVersion:string(o.bankVersion,'bankVersion'),scoringVersion:string(o.scoringVersion,'scoringVersion'),mediaStatus,status:string(o.status,'status')}}
export const DEFAULT_PRESET_QUOTA = [2, 1, 2, 1, 2, 2];
export function preset(v: unknown): Preset {
  const o = record(v, 'bộ đề');
  if (!Array.isArray(o.orderedScenarioIds)) throw Error('Bộ đề thiếu thứ tự tình huống.');
  const ids = o.orderedScenarioIds.map((x: unknown) => id(x, 'orderedScenarioId'));
  const total = integer(o.totalScenarios, 'totalScenarios');
  if (ids.length !== total || new Set(ids).size !== ids.length) throw Error('Thứ tự tình huống bộ đề bị trùng hoặc thiếu.');
  const maxTotalScore = integer(o.maxTotalScore, 'maxTotalScore');
  const passingScore = integer(o.passingScore, 'passingScore');
  const quota = o.chapterQuota == null ? DEFAULT_PRESET_QUOTA : o.chapterQuota;
  if (passingScore > maxTotalScore || !Array.isArray(quota) || quota.length !== 6
      || quota.map(x => integer(x, 'chapterQuota')).reduce((a, b) => a + b, 0) !== 10) {
    throw Error('Điểm đạt hoặc cơ cấu chương không hợp lệ.');
  }
  return {
    presetSetId: id(o.presetSetId, 'presetSetId'), presetVersionId: id(o.presetVersionId, 'presetVersionId'),
    code: string(o.code, 'code'), title: string(o.title, 'title'), bankVersion: string(o.bankVersion, 'bankVersion'),
    versionNumber: o.versionNumber === null ? null : integer(o.versionNumber, 'versionNumber'),
    displayOrder: integer(o.displayOrder, 'displayOrder'), totalScenarios: total, maxTotalScore, passingScore,
    status: string(o.status, 'status'), current: bool(o.current, 'current'), orderedScenarioIds: ids,
    chapterQuota: quota.map(x => integer(x, 'chapterQuota')), editHash: optional(o.editHash, 'editHash'),
  };
}
export function parsePage<T>(v:unknown,parse:(x:unknown)=>T,page:number,size:number):Page<T>{const o=record(v,'phân trang');if(!Array.isArray(o.content)||integer(o.number,'number')!==page||integer(o.size,'size',1)!==size)throw Error('Phân trang backend không khớp yêu cầu.');const totalElements=integer(o.totalElements,'totalElements');if(o.content.length>size)throw Error('Backend trả quá số dòng yêu cầu.');return {content:o.content.map(parse),page,size,totalElements}}
export function policy(v:unknown):Policy{const o=record(v,'chính sách'),quotas=o.chapterQuotas;const chapterQuotas=quotas==null?null:Array.isArray(quotas)?quotas.map(x=>integer(x,'chapterQuota')):(()=>{throw Error('Chapter quotas không hợp lệ')})();const total=integer(o.totalScenarios,'totalScenarios',1),max=integer(o.maxTotalScore,'maxTotalScore',1),passing=integer(o.passingScore,'passingScore');if(passing>max)throw Error('Ngưỡng thi vượt điểm tối đa.');return {mode:string(o.mode,'mode'),bankVersion:optional(o.bankVersion,'bankVersion'),policyVersion:string(o.policyVersion,'policyVersion'),totalScenarios:total,maxScenarioScore:integer(o.maxScenarioScore,'maxScenarioScore',1),maxTotalScore:max,passingScore:passing,chapterQuotas,effectiveFrom:optional(o.effectiveFrom,'effectiveFrom'),effectiveUntil:optional(o.effectiveUntil,'effectiveUntil'),dataStatus:string(o.dataStatus,'dataStatus'),sourceService:string(o.sourceService,'sourceService')}}
export function policyList(v:unknown):Policy[]{if(!Array.isArray(v))throw Error('Backend chưa trả chính sách thi mô phỏng.');return v.map(policy)}
export function capability(v:unknown):Capability{const o=record(v,'hạng GPLX');return {licenseClass:string(o.licenseClass,'licenseClass'),simulationEnabled:bool(o.simulationEnabled,'simulationEnabled'),simulationReady:bool(o.simulationReady,'simulationReady'),bankVersion:optional(o.bankVersion,'bankVersion'),readinessReason:optional(o.readinessReason,'readinessReason'),progressScope:optional(o.progressScope,'progressScope'),dataStatus:string(o.dataStatus,'dataStatus')}}
export function capabilityList(v:unknown):Capability[]{if(!Array.isArray(v))throw Error('Backend chưa trả phạm vi hạng GPLX.');const rows=v.map(capability);if(new Set(rows.map(x=>x.licenseClass)).size!==rows.length)throw Error('Hạng GPLX bị trùng.');return rows}
