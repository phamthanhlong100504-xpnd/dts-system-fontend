/* Real query hooks, HTTP clients, stores, page gates and rendered views; synthetic owner candidate responses, no live backend/browser claim. */
require('./simulation-test-loader.cjs');
const {test,after,mock}=require('node:test'),assert=require('node:assert/strict'),Module=require('node:module'),path=require('node:path');
const {JSDOM}=Module.createRequire(path.join(process.env.DTS_QA_NODE_MODULES,'../package.json'))('jsdom');
const dom=new JSDOM('<html><body></body></html>',{url:'http://localhost/practice',pretendToBeVisual:true});
for(const key of ['window','document','HTMLElement','HTMLInputElement','Node','NodeFilter','Element','Event','MouseEvent','CustomEvent','MutationObserver','localStorage','sessionStorage'])global[key]=dom.window[key];
global.getComputedStyle=window.getComputedStyle.bind(window);
global.requestAnimationFrame=window.requestAnimationFrame.bind(window);
global.cancelAnimationFrame=window.cancelAnimationFrame.bind(window);
global.IS_REACT_ACT_ENVIRONMENT=true;
const React=require('react'),{act}=React,{createRoot}=require('react-dom/client'),{QueryClient,QueryClientProvider}=require('@tanstack/react-query');
const axios=require('axios'),originalAdapter=axios.defaults.adapter;
const fixture=require('./fixtures/simulation-performance-responses.json');
const {useAuthStore}=require('../src/stores/auth-store.ts'),{useLicenseStore}=require('../src/stores/license-store.ts');
let license,backend,routes=[],me,search='';
const owner=fixture.ranking.currentUser.userId;
const load=Module._load;
Module._load=function(name,parent,...args){
 if(name==='next/link')return {__esModule:true,default:({children,prefetch,...props})=>React.createElement('a',props,children)};
 if(name==='next/navigation')return {useRouter:()=>({push:p=>routes.push(p),replace:p=>routes.push(p)}),usePathname:()=>'/practice',useSearchParams:()=>new URLSearchParams(search)};
 if(name==='@/features/license/use-license')return {useLicenseByCode:()=>({license,isLoading:false,isError:false,refetch:async()=>{}})};
 if(name==='@/features/auth/use-auth')return {useMe:()=>({data:me,isPending:false,isError:false})};
 if(name==='@/components/require-auth')return {RequireAuth:({children})=>children};
 if(name==='./simulation-hub-container'&&parent?.filename.endsWith('practice-hub-modules.tsx'))return {SimulationHubContainer:()=>React.createElement('div',null,'Six accepted simulation cards')};
 return load.call(this,name,parent,...args);
};
axios.defaults.adapter=async config=>backend(config);
const ResultsPage=require('../src/app/results/page.tsx').default;
const {historyDateBounds}=require('../src/features/history/history-date-range.ts');
const {PerformancePage}=require('../src/features/simulation-performance/components/performance-page.tsx');
const {PracticeHubModules}=require('../src/features/simulations/components/practice-hub-modules.tsx');
const {useSimulationNavigation}=require('../src/features/simulations/simulation-navigation-store.ts');
const {SimulationLearningBoundary}=require('../src/features/simulations/components/simulation-learning-pages.tsx');
// These responses contain a November result. Pin the wall clock, not query timers.
mock.timers.enable({apis:['Date'],now:new Date('2026-11-06T13:00:00Z')});
after(()=>{mock.timers.reset();axios.defaults.adapter=originalAdapter;Module._load=load;dom.window.close();});
const caps=()=>({code:'B',simulationEnabled:true,simulationReady:true,simulationBankVersion:'bank-v1',performanceMode:'COMBINED',performancePolicyVersion:'COMBINED_EXP_V1',learningModules:['THEORY','SIMULATION']});
async function setup(kind='history',options={}){
 sessionStorage.clear();license={...caps(),...options.license};routes=[];
 search=options.results ? 'tab=history' : '';
 await Promise.all([useAuthStore.persist.rehydrate(),useLicenseStore.persist.rehydrate()]);
 useAuthStore.setState({accessToken:'synthetic-local-test',user:{id:owner,username:'fixture',permissions:[]}});
 useLicenseStore.getState().setSelectedLicense(license.code);useSimulationNavigation.setState({ownerId:null,licenseCode:null,module:'theory'});
 me={id:owner,selectedLicenseClass:license.code};
 if(options.simulation!==false)useSimulationNavigation.getState().select(license.code,'simulation');
 let data=structuredClone(fixture),fail=false,defer=null,legacyRenders=0;
 options.edit?.(data);
 const calls=[];
 backend=async(config)=>{
  calls.push({path:config.baseURL+config.url,params:structuredClone(config.params),method:config.method});
  if(defer)await new Promise(r=>defer.release=r);
  if(fail){const response={status:503,statusText:'Unavailable',headers:{},config,data:{code:'SIMULATION_PERFORMANCE_UNAVAILABLE',message:'not ready'}};throw new axios.AxiosError('not ready','ERR_BAD_RESPONSE',config,{},response);}
  let body;const p=config.params??{};
  if(config.url.includes('/history/simulations')){body=structuredClone(data.history);body.page=p.page;body.size=p.size;if(p.activityType)body.content=body.content.filter(i=>i.activityType===p.activityType);if(p.result)body.content=body.content.filter(i=>i.result===p.result);}
  else if(config.url.startsWith('/v1/results/me/history?')){
   const filters=new URLSearchParams(config.url.split('?')[1]);
   body={content:[],number:Number(filters.get('page')),size:Number(filters.get('size')),totalElements:0,totalPages:0};
  }
  else if(config.url.includes('/analytics/combined')){body=structuredClone(data.analytics);body.period=p.period;}
  else if(config.url.includes('/leaderboards/combined')){body=structuredClone(data.ranking);body.period=p.period;body.page=p.page;body.size=p.size;}
  else if(config.url.includes('/progress/simulations/'))body=structuredClone(data.progress);
  else throw Error(`Unexpected API ${config.url}`);
  return {status:200,statusText:'OK',headers:{},config,data:body};
 };
 const host=document.createElement('div');document.body.appendChild(host);let root=createRoot(host);
 let client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
 const Legacy=()=>{legacyRenders++;return React.createElement('div',{'data-legacy':'true'},'Accepted theory view');};
 const view=()=>React.createElement(QueryClientProvider,{client},options.boundary!==undefined?React.createElement(SimulationLearningBoundary,{readOnly:options.boundary},scope=>React.createElement('div',{'data-owned':scope.userId},'Owned read-only result')):React.createElement(React.Fragment,null,options.hub&&React.createElement(PracticeHubModules,{license},React.createElement('p',null,'Theory practice unchanged')),options.results ? React.createElement(ResultsPage) : React.createElement(PerformancePage,{kind,licenseClass:license.code},React.createElement(Legacy))));
 const flush=async()=>{for(let i=0;i<5;i++)await act(async()=>{await new Promise(r=>setTimeout(r,5));});};
 await act(async()=>root.render(view()));await flush();
 return {host,calls,flush,client,get data(){return data;},set failed(v){fail=v;},set defer(v){defer=v;},get legacyRenders(){return legacyRenders;},async render(){await act(async()=>root.render(view()));await flush();},async select(text,value){const el=host.querySelector(`select[aria-label="${text}"]`);assert(el,text);await act(async()=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));});await flush();},async click(text){const button=[...host.querySelectorAll('button')].find(x=>x.textContent.trim()===text);assert(button,text);await act(async()=>button.click());await flush();},async reload(){await act(async()=>root.unmount());client.clear();useSimulationNavigation.setState({ownerId:null,licenseCode:null,module:'theory'});root=createRoot(host);client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});await act(async()=>root.render(view()));await flush();},async close(){await act(async()=>root.unmount());client.clear();host.remove();}};
}
test('actual practice tabs drive history view across navigation and F5, without business writes',async()=>{const h=await setup('history',{hub:true,simulation:false});try{assert(h.host.querySelector('[data-legacy]'));assert.equal(h.calls.length,0);await h.click('Mô phỏng tình huống');assert(h.host.textContent.includes('Mock simulation'));assert(!h.host.querySelector('[data-legacy]'));assert(h.calls.every(c=>c.method==='get'));assert.equal(h.calls[0].path,'/api/result/v1/results/me/history/simulations');await h.reload();assert(h.host.textContent.includes('Mock simulation'));assert.equal(sessionStorage.getItem(`dts-learning-module:${owner}:B`),'simulation');await h.click('Lý thuyết sát hạch');assert(h.host.querySelector('[data-legacy]'));}finally{await h.close();}});
test('history uses only simulation filters, raw score, exact result link and optional duration column',async()=>{const h=await setup();try{assert(!h.host.textContent.includes('Thi chính thức'));assert(h.host.textContent.includes('40 / 50'));assert(!h.host.textContent.includes('Thời gian làm'));assert(h.host.textContent.includes('Ngày làm'));const link=h.host.querySelector('a[href*="/exams/"]');assert.equal(link.getAttribute('href'),fixture.history.content[0].sourceResult.resultPath);await h.select('Loại bài','SIM_PRESET_EXAM');assert.equal(h.calls.at(-1).params.activityType,'SIM_PRESET_EXAM');assert(h.host.textContent.includes('Chưa có lượt thi nào phù hợp'));assert.equal(h.calls.at(-1).params.page,0);}finally{await h.close();}});
test('progress replaces critical questions with actual current bookmark count, not perfect count',async()=>{const h=await setup('progress',{edit:f=>{f.progress.data.bookmarkedScenarios=2;f.progress.data.bookmarkCount=2;}});try{assert(h.host.textContent.includes('Tình huống đã đánh dấu'));assert(!h.host.textContent.includes('điểm liệt'));const cards=[...h.host.querySelectorAll('a,section')];assert(cards.find(x=>x.textContent.includes('Tình huống đã đánh dấu')).textContent.includes('2'));assert.equal(h.calls[0].path,'/api/progress/v1/progress/simulations/learning-overview');assert.equal(h.host.querySelector('a[href="/practice/simulations/chapters/1"]').textContent,'Tiếp tục ôn →');assert(h.host.querySelector('a[href="/practice/simulations/bookmarks?bankVersion=bank-v1"]'));assert.equal(h.host.querySelector('[role="progressbar"]').getAttribute('aria-valuenow'),'1');}finally{await h.close();}});
for(const kind of ['analytics','ranking'])test(`${kind} stays combined under either practice tab`,async()=>{
 const h=await setup(kind,{simulation:false});
 try{
  const indicator=kind==='ranking'?'78':'Chuỗi lượt đạt';
  assert(!h.host.querySelector('[data-legacy]'));
  assert(h.host.textContent.includes(indicator));
  assert(h.calls[0].path.endsWith('/combined'));
  await act(async()=>useSimulationNavigation.getState().select('B','simulation'));
  await h.flush();
  assert(!h.host.querySelector('[data-legacy]'));
  assert(h.host.textContent.includes(indicator));
  assert(h.calls.every(c=>!('module' in c.params)));
  if(kind==='analytics'){
   assert(h.host.textContent.includes('40 / 50'));
   assert(!h.host.textContent.includes('Độ chính xác'));
   assert(!h.host.textContent.includes('EXP tích lũy trong kỳ'));
   assert.equal([...h.host.querySelectorAll('h2')].find(h=>h.textContent==='Chuỗi lượt đạt').nextElementSibling.textContent,'1 lượt');
  }
 }finally{await h.close();}
});
test('combined streak stops at failure and a clipped run is shown as a minimum',async()=>{
 const allPassed=await setup('analytics',{edit:f=>{f.analytics.summary.attempts=4;}});
 try{
  const metric=[...allPassed.host.querySelectorAll('h2')].find(h=>h.textContent==='Chuỗi lượt đạt').nextElementSibling;
  assert.equal(metric.textContent,'1+ lượt');
  assert.equal(metric.getAttribute('aria-label'),'Ít nhất 1 lượt');
 }finally{await allPassed.close();}
 const failed=await setup('analytics',{edit:f=>{f.analytics.recentResults[0].result='FAILED';}});
 try{
  const metric=[...failed.host.querySelectorAll('h2')].find(h=>h.textContent==='Chuỗi lượt đạt').nextElementSibling;
  assert.equal(metric.textContent,'0 lượt');
 }finally{await failed.close();}
});
for(const kind of ['history','progress','analytics','ranking'])test(`${kind}: LEGACY_THEORY returns the unchanged legacy child and never calls performance API`,async()=>{const h=await setup(kind,{license:{code:'A1',simulationEnabled:false,performanceMode:'LEGACY_THEORY',learningModules:['THEORY']}});try{assert(h.host.querySelector('[data-legacy]'));assert.equal(h.calls.length,0);}finally{await h.close();}});
test('missing combined policy shows an error, never silently falls back to theory statistics',async()=>{const h=await setup('analytics',{license:{performancePolicyVersion:undefined}});try{assert(h.host.querySelector('[role="alert"]'));assert(!h.host.querySelector('[data-legacy]'));assert.equal(h.calls.length,0);}finally{await h.close();}});
test('bank readiness false preserves historical result rows and combined metrics',async()=>{const h=await setup('analytics',{license:{simulationReady:false}});try{assert(h.host.textContent.includes('Mock simulation'));assert(h.host.textContent.includes('80'));assert(h.host.textContent.includes('Ngân hàng hiện chưa sẵn sàng'));}finally{await h.close();}});
test('catalog pending shows unknown counts, never fabricates 120 or 0 percent and never links a wrong bank',async()=>{const h=await setup('progress',{edit:f=>{const p=f.progress.data;p.dataStatus='CATALOG_PENDING';p.status=null;for(const k of ['totalScenarios','practicedScenarios','completionPercent','perfectScenarios','needReviewCount','bookmarkedScenarios','bookmarkCount'])p[k]=null;p.chapters=[];}});try{assert(h.host.textContent.includes('Đang đồng bộ danh mục'));assert(!h.host.textContent.includes('120'));assert(!h.host.querySelector('[role="progressbar"]'));assert(h.host.textContent.includes('— / —'));}finally{await h.close();}});
test('partial history keeps received rows and unknown totals without a false empty success',async()=>{const h=await setup('history',{edit:f=>{f.history.totalElements=null;f.history.totalPages=null;f.history.dataStatus='SYNCING';f.history.syncStatus.status='SYNCING';}});try{assert(h.host.textContent.includes('Mock simulation'));assert(h.host.textContent.includes('Đang cập nhật tổng số'));assert(h.host.textContent.includes('Dữ liệu đang được đồng bộ'));assert.equal([...h.host.querySelectorAll('button')].find(b=>b.textContent==='Sau').disabled,true);}finally{await h.close();}});
test('history page changes pin exact marker/asOf and changing filters drops the old pin',async()=>{const h=await setup('history',{edit:f=>{f.history.totalPages=2;f.history.totalElements=8;}});try{await h.click('Sau');assert.equal(h.calls.at(-1).params.page,1);assert.equal(h.calls.at(-1).params.watermark,4);assert.equal(h.calls.at(-1).params.asOf,fixture.history.asOf);await h.select('Kết quả','FAILED');assert.equal(h.calls.at(-1).params.page,0);assert.equal(h.calls.at(-1).params.watermark,undefined);}finally{await h.close();}});
test('refetch 503 shows recovery while retaining previous combined data; limited GET retry only',async()=>{const h=await setup('analytics');try{h.failed=true;await h.click('Cập nhật');await act(async()=>{await new Promise(r=>setTimeout(r,1120));});await h.flush();assert(h.host.querySelector('[role="alert"]'));assert(h.host.textContent.includes('Mock simulation'));assert(h.host.textContent.includes('Chuỗi lượt đạt'));assert.equal(h.calls.length,3);assert(h.calls.every(c=>c.method==='get'));}finally{await h.close();}});
test('logout clears saved account preference; another account cannot inherit module selection',async()=>{const h=await setup('history');try{await act(async()=>useAuthStore.getState().logout());assert.equal(sessionStorage.getItem(`dts-learning-module:${owner}:B`),null);await act(async()=>useAuthStore.setState({accessToken:'other-fixture',user:{id:'20000000-0000-4000-8000-000000000001'}}));await h.flush();assert(h.host.querySelector('[data-legacy]'));}finally{await h.close();}});
test('changing license cannot reuse progress from the previous bank or user',async()=>{const h=await setup('progress');try{assert(h.host.textContent.includes('Chapter1'));license={...license,code:'CE',simulationBankVersion:'new-bank'};await act(async()=>useLicenseStore.getState().setSelectedLicense('CE'));await h.render();assert(h.host.querySelector('[data-legacy]'));assert(!h.host.textContent.includes('Chapter1'));}finally{await h.close();}});
test('readonly exam boundary allows owned historical result while bank is unavailable; learning still blocks',async()=>{const h=await setup('history',{boundary:true,license:{simulationReady:false,simulationBankVersion:null}});try{assert(h.host.querySelector(`[data-owned="${owner}"]`));assert.equal(h.calls.length,0);}finally{await h.close();}const active=await setup('history',{boundary:false,license:{simulationReady:false,simulationBankVersion:null}});try{assert(!active.host.querySelector('[data-owned]'));assert(active.host.textContent.includes('Nội dung mô phỏng chưa được mở'));assert.equal(active.calls.length,0);}finally{await active.close();}});

test('custom history dates use Vietnam midnights and keep the entire last day',()=>{
 assert.deepEqual(historyDateBounds({start:'2026-11-04',end:'2026-11-04'}),{
  from:'2026-11-03T17:00:00.000Z',to:'2026-11-04T17:00:00.000Z',
 });
});
for(const simulation of [true,false])test(`/results uses the saved ${simulation?'simulation':'theory'} module and applies two dates automatically`,async()=>{
 const h=await setup('history',{results:true,simulation});
 const click=async(query)=>{
  const el=document.querySelector(query);
  assert(el,query);
  await act(async()=>el.click());
  await h.flush();
 };
 try{
  assert.equal(h.host.querySelectorAll('[aria-label="Chế độ xem kết quả"]').length,1);
  assert(![...h.host.querySelectorAll('button')].some(b=>b.textContent.trim()==='Mô phỏng'));
  assert.equal(h.calls.length,1);
  assert.equal(h.calls[0].path.includes('/history/simulations'),simulation);
  await click('[aria-label^="Thời gian:"]');
  const custom=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Chọn khoảng thời gian');
  assert(custom);
  await act(async()=>custom.click());
  await h.flush();
  await click('button[aria-label="04/11/2026"]');
  assert.equal(h.calls.length,1);
  await click('button[aria-label="05/11/2026"]');
  assert.equal(h.calls.length,2);
  const call=h.calls.at(-1);
  const bounds=simulation ? call.params : Object.fromEntries(new URLSearchParams(call.path.split('?')[1]));
  assert.equal(bounds.from,'2026-11-03T17:00:00.000Z');
  assert.equal(bounds.to,'2026-11-05T17:00:00.000Z');
  assert.equal(Number(bounds.page),0);
  assert(h.host.textContent.includes('04/11/2026 – 05/11/2026'));
 }finally{await h.close();}
});
