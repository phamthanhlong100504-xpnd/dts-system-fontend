import {ApiError,contentBuilderApi,practiceApi} from '@/lib/api';
import {getAccessToken,useAuthStore} from '@/stores/auth-store';
import {bank,bankList,chapterList,scenario,preset,parsePage,policyList,capabilityList,uuid,versionOk} from './read-contract';
/** The verified Content Builder Admin API path is /api/v1/content-builder/admin/simulations.
 * Never call learner /simulations/current for Admin records. */
const cb='/v1/admin/simulations';
function actor(expected:string){getAccessToken();const first=useAuthStore.getState();if(!uuid(expected)||first.user?.id!==expected||!first.accessToken)throw new ApiError('Phiên Admin không hợp lệ.',401);const token=first.accessToken;return()=>{const now=useAuthStore.getState();if(now.user?.id!==expected||now.accessToken!==token)throw new ApiError('Tài khoản Admin thay đổi trong khi đọc dữ liệu.',401)}}
function version(v:string){if(!versionOk(v))throw Error('Phiên bản ngân hàng không hợp lệ.');return v}
function page(n:number){if(!Number.isSafeInteger(n)||n<0)throw Error('Trang không hợp lệ.');return n}
const size=20;
export async function banks(who:string,signal?:AbortSignal){const verify=actor(who);const v=bankList(await contentBuilderApi.get<unknown>(`${cb}/banks`,{signal}));verify();return v}
export async function current(who:string,signal?:AbortSignal){const verify=actor(who);const v=bank(await contentBuilderApi.get<unknown>(`${cb}/banks/current`,{signal}));verify();if(!v.current||v.status!=='PUBLISHED')throw Error('Backend chưa xác nhận ngân hàng mô phỏng đang công bố.');return v}
export async function chapters(who:string,bankVersion:string,signal?:AbortSignal){const verify=actor(who);const v=chapterList(await contentBuilderApi.get<unknown>(`${cb}/chapters`,{params:{bankVersion:bankVersion?version(bankVersion):undefined},signal}));verify();return v}
export async function scenarios(who:string,f:{bankVersion:string;chapterId:string;query:string;page:number},signal?:AbortSignal){const verify=actor(who);if(f.chapterId&&!/^[1-6]$/.test(f.chapterId)||f.query.length>200)throw Error('Bộ lọc tình huống không hợp lệ.');const v=parsePage(await contentBuilderApi.get<unknown>(`${cb}/scenarios`,{params:{bankVersion:f.bankVersion?version(f.bankVersion):undefined,chapterId:f.chapterId?Number(f.chapterId):undefined,query:f.query.trim()||undefined,page:page(f.page),size},signal}),scenario,f.page,size);verify();const requested=f.bankVersion;if(requested&&v.content.some(x=>x.bankVersion!==requested))throw Error('Backend trộn hai phiên bản ngân hàng.');return v}
export async function scenarioDetail(who:string,id:string,bankVersion:string,signal?:AbortSignal){const verify=actor(who);if(!uuid(id))throw Error('UUID tình huống không hợp lệ.');const v=scenario(await contentBuilderApi.get<unknown>(`${cb}/scenarios/${id}`,{params:{bankVersion:bankVersion?version(bankVersion):undefined},signal}));verify();if(v.scenarioId.toLowerCase()!==id.toLowerCase()||bankVersion&&v.bankVersion!==bankVersion)throw Error('Backend trả sai tình huống hoặc phiên bản.');return v}
export async function presets(who:string,f:{bankVersion:string;status:string;page:number},signal?:AbortSignal){const verify=actor(who);if(f.status&&!['DRAFT','PUBLISHED','ARCHIVED'].includes(f.status))throw Error('Trạng thái bộ đề không hợp lệ.');const v=parsePage(await contentBuilderApi.get<unknown>(`${cb}/exam-sets`,{params:{bankVersion:f.bankVersion?version(f.bankVersion):undefined,status:f.status||undefined,page:page(f.page),size},signal}),preset,f.page,size);verify();if(f.bankVersion&&v.content.some(x=>x.bankVersion!==f.bankVersion))throw Error('Backend trả bộ đề khác ngân hàng.');return v}
export async function presetDetail(who:string,id:string,signal?:AbortSignal){const verify=actor(who);if(!uuid(id))throw Error('UUID phiên bản bộ đề không hợp lệ.');const v=preset(await contentBuilderApi.get<unknown>(`${cb}/exam-sets/${id}`,{signal}));verify();if(v.presetVersionId.toLowerCase()!==id.toLowerCase())throw Error('Backend trả sai phiên bản bộ đề.');return v}
export async function policies(who:string,signal?:AbortSignal){const verify=actor(who);const v=policyList(await practiceApi.get<unknown>('/v1/simulations/admin/exam-policies',{signal}));verify();return v}
export async function capabilities(who:string,signal?:AbortSignal){const verify=actor(who);const v=capabilityList(await practiceApi.get<unknown>('/v1/simulations/admin/license-capabilities',{signal}));verify();return v}

export type SimulationNameTarget =
  | { kind: 'scenario'; id: string; bankVersion: string }
  | { kind: 'chapter'; id: number };

export async function renameSimulationContent(who: string, target: SimulationNameTarget, input: string) {
  const verify = actor(who);
  const name = input.trim();
  if (!name || name.length > 200) throw Error('Tên hiển thị phải có từ 1 đến 200 ký tự.');
  const path = target.kind === 'scenario' ? 'scenarios' : 'chapters';
  const bankVersion = target.kind === 'scenario' ? version(target.bankVersion) : undefined;
  const result = await contentBuilderApi.patch<{ name?: string }>(
    `${cb}/${path}/${encodeURIComponent(target.id)}/name`,
    { name, bankVersion },
  );
  verify();
  if (result?.name !== name) throw Error('Hệ thống chưa xác nhận tên đã lưu.');
}
