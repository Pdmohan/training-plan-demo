(() => {
'use strict';
const {roles,demoAccounts,demoPassword,Workspace,states,categories,rules,fields:baseFields,headers:baseHeaders,fromRow,uid,active,ValidationService,PlanStatisticsService,ApprovalService,CourseImportService,PlanVersion,seed}=TPMS;
const fields=[...baseFields,'prerequisite'], headers=[...baseHeaders,'先修要求'];
const $=q=>document.querySelector(q), app=$('#app'), dialog=$('#dialog');
const KEY='tpms-demo-v1';
const SESSION_KEY='tpms-demo-session-v1';
const listDefaults=()=>({q:'',status:'',major:''});
const statsDefaults=()=>({major:'',year:'',status:''});
const reviewStates=['SUBMITTED','COLLEGE_REVIEWING','TEACHING_REVIEWING','APPROVED'];
let db, account=null, role=null, page='plans', selected='', tab='courses', detailSource='plans';
let filter=listDefaults(), statsFilter=statsDefaults(), importJob=null, toastTimer;
let organizationTab='accounts', catalogQuery='', reviewTab='pending', compareId='';
try {db=JSON.parse(localStorage.getItem(KEY)) || seed();} catch {db=seed();}
db=Workspace.migrate(db);
try {account=Workspace.lookup(db,sessionStorage.getItem(SESSION_KEY));} catch {}
role=account?.role ?? null;
function setSession(next) {
 account=next;
 role=account?.role ?? null;
 try {
   if (account) sessionStorage.setItem(SESSION_KEY,account.username);
   else sessionStorage.removeItem(SESSION_KEY);
 } catch {}
 page='plans'; selected=''; tab='courses'; detailSource='plans';
 filter=listDefaults(); statsFilter=statsDefaults(); importJob=null;
 organizationTab='accounts'; catalogQuery=''; reviewTab='pending'; compareId='';
 if (dialog.open) dialog.close();
}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(db));}catch{notify('浏览器无法持久化；本次操作仅保留在当前页面');}};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={plans:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 10h16M10 10v10"/>',reviews:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',audit:'<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M9 9h6m-6 4h6m-6 4h4"/>',settings:'<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="9" cy="17" r="2" fill="currentColor"/>',guide:'<circle cx="12" cy="12" r="8"/><path d="M9.6 9a2.5 2.5 0 0 1 4.8 1c0 1.5-2.4 1.7-2.4 3m0 3h.01"/>',cap:'<path d="m2 10 10-5 10 5-10 5-10-5Zm4 2v5c3 2 9 2 12 0v-5m4-2v5"/>',user:'<circle cx="12" cy="8" r="3"/><path d="M5 19v-1a7 5 0 0 1 14 0v1"/>',draft:'<path d="M5 4h10l4 4v12H5zM9 12h6m-6 4h4"/>',check:'<circle cx="12" cy="12" r="8"/><path d="m8.5 12 2.2 2.2 4.8-4.8"/>',search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>'};
icons.statistics='<path d="M4 4v16h16M8 15v2m4-6v6m4-10v10m4-13v13"/>';
icons.logout='<path d="M11 5H5v14h6m3-10 4 3-4 3m-5-3h9"/>';
icons.organization='<rect x="9" y="3" width="6" height="5" rx="1"/><path d="M12 8v5M5 16v-3h14v3"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/>';
icons.catalog='<path d="M4 4h13a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3V4Zm0 13a3 3 0 0 1 3-3h13M8 8h8"/>';
const icon=(name,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.plans}</svg>`;
const button=(act,text,style='',attrs='')=>`<button type="button" class="btn ${style}" data-act="${act}" ${attrs}>${text}</button>`;
const heroArt=`<svg class="hero-art" viewBox="0 0 400 225" fill="none" aria-hidden="true"><defs><linearGradient id="art-fill" x1="150" y1="45" x2="315" y2="220" gradientUnits="userSpaceOnUse"><stop stop-color="#b9a9fc"/><stop offset="1" stop-color="#795be2"/></linearGradient><pattern id="art-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 24V0h24" stroke="white" stroke-opacity=".12"/></pattern></defs><path d="M58 0h342v225H58z" fill="url(#art-grid)"/><ellipse cx="243" cy="112" rx="149" ry="63" stroke="#d8cfff" stroke-opacity=".45" transform="rotate(-22 243 112)"/><ellipse cx="243" cy="112" rx="150" ry="90" stroke="#d8cfff" stroke-opacity=".22" transform="rotate(-22 243 112)"/><rect x="186" y="41" width="128" height="133" rx="19" transform="rotate(12 186 41)" fill="#8b71ec" stroke="#d2c5ff" stroke-opacity=".6"/><rect x="144" y="53" width="137" height="134" rx="19" transform="rotate(-8 144 53)" fill="url(#art-fill)" stroke="#dfd6ff"/><path d="m170 84 19-3 3 19-19 3z" fill="#f2edff"/><path d="m205 83 49-7m-48 18 31-4m-61 34 80-11m-78 24 80-11m-78 24 55-8" stroke="#f5f0ff" stroke-width="4" stroke-linecap="round" opacity=".8"/><rect x="258" y="134" width="64" height="51" rx="14" transform="rotate(7 258 134)" fill="#eee9ff"/><path d="m275 160 8 8 15-14" stroke="#6747d3" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="109" cy="127" r="4" fill="#f4edff"/><circle cx="329" cy="66" r="5" fill="#d5c6ff"/><path d="M338 112v22m-11-11h22M124 66v13m-6-6h13" stroke="#e8dfff" stroke-linecap="round" opacity=".65"/></svg>`;
const option=(v,t,current)=>`<option value="${esc(v)}"${String(current)===String(v)?' selected':''}>${esc(t)}</option>`;
const options=(items,current)=>items.map(v=>option(v,v,current)).join('');
const status=s=>`<span class="pill ${s}">${states[s]}</span>`;
const title=p=>`${p.major} · ${p.year}级`;
const version=p=>`V${p.version}.0`;
const edit=p=>Workspace.draftWrite(db,account,p);
const visible=()=>account ? db.plans.filter(p=>Workspace.visible(db,account,p)) : [];
const scopedMajors=()=>db.majors.filter(major=>Workspace.inScope(db,account,major.name)).map(major=>major.name);
const studentMajor=()=>db.majors.find(major=>major.id===account?.majorId)?.name??'';
const canManageCatalog=()=>['admin','teacher'].includes(role);
const current=()=>visible().find(p=>p.id===selected);
const empty=text=>`<div class="empty">${text}</div>`;
const metrics=items=>`<div class="metrics">${items.map(([k,v,symbol,caption],i)=>`<div class="metric tone-${i}"><div class="metric-top"><small>${k}</small><span class="mini-icon">${icon(symbol||['plans','draft','reviews','check'][i])}</span></div><b>${v}</b>${caption?`<span class="metric-caption">${caption}</span>`:''}</div>`).join('')}</div>`;
const table=(heads,rows,cls='')=>`<div class="scroll"><table class="${cls}"><thead><tr>${heads.map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const panel=(html,cls='')=>`<section class="panel ${cls}">${html}</section>`;
const head=(text,extra='')=>`<div class="panel-head"><h2>${text}</h2>${extra}</div>`;
function notify(msg) {const t=$('#toast');t.textContent=msg;t.style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.style.display='none',3600);}
function change(msg){save();render();notify(msg);}
function focusPage() {
 $('#main-content').focus({preventScroll:true});
 window.scrollTo(0,0);
}
function ask(heading,body,ok,fn,confirmOnly=false) {
 dialog.innerHTML=`<form><div class="panel-head"><h2 id="dialog-title">${heading}</h2></div>${body}<div class="tip bad subsection" hidden role="alert" id="form-error"></div><div class="actions dialog-actions">${button('cancel','取消')}<button class="btn primary" type="submit">${ok}</button></div></form>`;
 const form=dialog.querySelector('form');
 if(confirmOnly) form.querySelector('[data-act=cancel]').autofocus=true;
 form.onsubmit=e=>{e.preventDefault();try{fn(new FormData(form));dialog.close();}catch(err){const node=$('#form-error');node.hidden=false;node.textContent=err.message;}};
 dialog.showModal();
}
const field=(label,content,full=false)=>`<label class="field${full?' full':''}">${label}${content}</label>`;
const textarea=(name,value='',required=false,label='')=>`<textarea name="${name}" rows="3" maxlength="300" ${required?'required':''}${label?` aria-label="${esc(label)}"`:''}>${esc(value)}</textarea>`;
const input=(name,value='',type='text',attrs='')=>`<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}>`;
const select=(name,opts,label='')=>`<select name="${name}"${label?` aria-label="${esc(label)}"`:''}>${opts}</select>`;
function loginPage(){
 document.title='登录 · 专业培养计划管理系统';
 app.innerHTML=`<main class="login-shell"><div class="login-card">
   <section class="login-intro"><div class="brand-mark">${icon('cap')}</div>
    <h1>专业培养计划<br>管理系统</h1><p>编制培养方案，核对学分与毕业要求，跟踪审核和发布。</p>${heroArt}
   </section>
   <section class="login-main" aria-labelledby="login-title"><div><h2 id="login-title">登录系统</h2><p class="muted">使用演示账号进入对应角色的工作空间。</p></div>
    <form id="login-form" class="stack" aria-describedby="login-error">
     ${field('账号',input('username','','text','required autocomplete="username" maxlength="40" placeholder="例如 owner"'))}
     ${field('密码',input('password','','password','required autocomplete="current-password" maxlength="80" placeholder="输入演示密码"'))}
     <p id="login-error" class="tip bad" role="alert" hidden></p>
     <button class="btn primary login-submit" type="submit">登录 ${icon('arrow')}</button>
    </form>
    <div class="login-demo"><h3>演示账号</h3><p class="muted">统一密码 <code>${demoPassword}</code>。选择角色可填入账号和密码。</p>
     <div class="login-accounts">${demoAccounts.map(({username})=>Workspace.lookup(db,username)).filter(Boolean).map(({username,name})=>button('prefill',`${esc(name)}<span>${esc(username)}</span>`,'account-option',`data-username="${esc(username)}"`)).join('')}</div>
     <p class="muted login-note">此站为静态演示，使用公开样例账号，业务数据保存在当前浏览器。</p>
    </div>
   </section></div></main>`;
}
const navigation=()=>[
 ['plans',role==='student'?'我的培养方案':'培养方案'],
 ...(role==='student'?[]:[['statistics','统计总览']]),
 ...(role==='student'?[]:[['reviews','审核工作台']]),
 ...(['admin','teacher','owner'].includes(role)?[['catalog','课程基础库']]:[]),
 ...(['admin','office'].includes(role)?[['audit','审计日志']]:[]),
 ...(role==='admin'?[['organization','组织与用户']]:[]),
 ...(role==='admin'?[['settings','演示设置']]:[]),
 ...(role==='student'?[]:[['guide','演示指南']])
];
function render(){
 if (!account){loginPage();return;}
 const allowed=navigation();
 const p=current();
 if (!(page==='detail'?p:allowed.some(([key])=>key===page))) page='plans';
 const views={plans:plansPage,reviews:reviewPage,statistics:statisticsPage,catalog:catalogPage,organization:organizationPage,audit:auditPage,settings:settingsPage,guide,detail:()=>detail(p)};
 const section=page==='detail'?'方案详情':allowed.find(([key])=>key===page)[1];
 document.title=`${section} · 专业培养计划管理系统`;
 app.innerHTML=`<div class="app-shell"><aside class="sidebar">
   <div class="brand"><div class="brand-mark">${icon('cap')}</div><div><b>培养计划管理</b><small>教务管理平台</small></div></div>
   <nav aria-label="主导航"><div class="nav-label">工作空间</div>${allowed.map(([key,label])=>{
     const on=key===(page==='detail'?detailSource:page);
     return `<button class="nav-btn ${on?'active':''}" ${on?'aria-current="page"':''} data-act="nav" data-page="${key}">${icon(key)}<span>${label}</span></button>`;
   }).join('')}</nav>
   <div class="side-note"><div class="side-note-title"><i></i><strong>演示环境</strong><span>V1.0</span></div><p>仅使用样例数据，修改保存在当前浏览器。</p></div>
  </aside><div class="workspace"><header class="top">
   <div class="breadcrumb"><span>工作空间</span><span aria-hidden="true">/</span><strong>${esc(section)}</strong></div>
   <div class="role"><span class="role-icon">${icon('user')}</span><strong>${esc(account.name)}</strong>${account.name!==roles[role]?`<small class="user-role">${roles[role]}</small>`:''}${button('logout',icon('logout')+'退出','account-logout')}</div>
  </header><main class="content" id="main-content" tabindex="-1">${views[page]()}</main></div></div>`;
 app.querySelectorAll('.pie-layout').forEach(enablePieInteraction);
}
const attrs=id=>`data-id="${esc(id)}"`;
const pageHeading=(title,description,actions='')=>`<section class="heading"><div><h1>${title}</h1><p class="muted">${description}</p></div>${actions}</section>`;
const switcher=(items,current,action)=>`<div class="tabs">${items.map(([key,label])=>`<button class="tab ${key===current?'active':''}" aria-pressed="${key===current}" data-act="${action}" ${attrs(key)}>${label}</button>`).join('')}</div>`;
const collegeName=id=>db.colleges.find(item=>item.id===id)?.name??'全部学院';
const majorName=id=>db.majors.find(item=>item.id===id)?.name??'全部专业';
const adminActions=(type,id)=>button(type+'-edit','编辑','link',attrs(id))+button(type+'-delete','删除','link danger',attrs(id));
function organizationPage(){
 const tabs=[['accounts','用户账号'],['colleges','学院'],['majors','专业']];
 const sections={
  accounts:()=>head('用户账号',button('account-edit','＋ 新增账号','primary'))+table(['账号','显示名称','角色','学院范围','专业范围','年级','状态','操作'],db.accounts.map(item=>`<tr><td>${esc(item.username)}</td><td>${esc(item.name)}</td><td>${roles[item.role]}</td><td>${esc(collegeName(item.collegeId))}</td><td>${esc(majorName(item.majorId))}</td><td>${item.year??'—'}</td><td><span class="pill ${item.enabled?'ok':'bad'}">${item.enabled?'启用':'停用'}</span></td><td>${adminActions('account',item.username)}</td></tr>`)),
  colleges:()=>head('学院',button('college-edit','＋ 新增学院','primary'))+table(['学院名称','专业数','操作'],db.colleges.map(item=>`<tr><td>${esc(item.name)}</td><td>${db.majors.filter(major=>major.collegeId===item.id).length}</td><td>${adminActions('college',item.id)}</td></tr>`)),
  majors:()=>head('专业',button('major-edit','＋ 新增专业','primary'))+table(['专业名称','所属学院','方案版本数','操作'],db.majors.map(item=>`<tr><td>${esc(item.name)}</td><td>${esc(collegeName(item.collegeId))}</td><td>${db.plans.filter(plan=>plan.major===item.name).length}</td><td>${adminActions('major',item.id)}</td></tr>`))
 };
 return pageHeading('组织与用户','维护学院、专业、用户账号与访问范围。')+panel(switcher(tabs,organizationTab,'organization-tab')+sections[organizationTab]());
}
function organizationDialog(type,id){
 const groups={college:db.colleges,major:db.majors,account:db.accounts};
 const labels={college:'学院',major:'专业',account:'账号'};
 const existing=groups[type].find(item=>(item.id??item.username)===id);
 const colleges=selected=>db.colleges.map(item=>option(item.id,item.name,selected)).join('');
 let body=field(type==='account'?'显示名称':labels[type]+'名称',input('name',existing?.name,'text','required maxlength="50"'));
 if(type==='major') body+=field('所属学院',select('collegeId',colleges(existing?.collegeId),'所属学院'));
 if(type==='account') {
  body=field('登录账号',input('username',existing?.username,'text',existing?'readonly':'required maxlength="24"'))+body;
  body+=field('角色',select('role',Object.entries(roles).map(([key,label])=>option(key,label,existing?.role??'owner')).join(''),'角色'));
  body+=field('学院范围',select('collegeId',option('','全部学院',existing?.collegeId)+colleges(existing?.collegeId),'学院范围'));
  body+=field('专业范围',select('majorId',option('','全部专业',existing?.majorId)+db.majors.map(item=>option(item.id,item.name,existing?.majorId)).join(''),'专业范围'));
  body+=field('入学年级（学生必填）',input('year',existing?.year??2026,'number','min="2020" max="2050"'));
  body+=`<label class="actions field full"><span><input name="enabled" type="checkbox" ${existing?.enabled!==false?'checked':''}> 启用账号</span></label>`;
 }
 const saveAction={college:Workspace.saveCollege,major:Workspace.saveMajor,account:Workspace.saveAccount}[type];
 ask((existing?'编辑':'新增')+labels[type],`<div class="form-grid">${body}</div>`,'保存',form=>{
  saveAction(db,account,id,Object.fromEntries(form));
  change(labels[type]+'已保存');
 });
}
function catalogPage(){
 const query=catalogQuery.toLowerCase();
 const rows=db.catalog.filter(course=>[course.code,course.name,course.category].some(value=>value.toLowerCase().includes(query)));
 const tools=canManageCatalog()?button('catalog-edit','＋ 新增课程','primary'):'';
 const search=`<form id="catalog-filter" class="filters"><label class="search-box">${icon('search')}${input('query',catalogQuery,'text','aria-label="搜索课程库" placeholder="搜索代码、名称或类别"')}</label><button class="btn primary">查询</button>${button('catalog-clear','重置')}</form>`;
 return pageHeading('课程基础库','专业负责人可从草稿的课程清单选用库中课程。',tools)+panel(head('课程目录',`<small>${rows.length} 门</small>`)+search+`<div class="subsection">${rows.length?table([...headers,...(canManageCatalog()?['操作']:[])],rows.map(course=>`<tr>${fields.map(key=>`<td>${esc(course[key]??'—')}</td>`).join('')}${canManageCatalog()?`<td>${adminActions('catalog',course.code)}</td>`:''}</tr>`)):empty('暂无符合条件的课程。')}</div>`);
}
function courseForm(course={},catalog=false) {
 return `<div class="form-grid">${field(headers[0],input('code',course.code,'text','required maxlength="20"'))}${field(headers[1],input('name',course.name,'text','required maxlength="60"'))}
  ${field(headers[2],select('category',options(categories,course.category),'课程类别'))}${field(catalog?'建议开课学期':headers[3],input('term',course.term??1,'number','required min="1" max="8"'))}
  ${field(headers[4],input('credits',course.credits??2,'number','required min="0.5" max="10" step="0.5"'))}${field(headers[5],input('hours',course.hours??32,'number','required min="1" max="300"'))}
  ${field(headers[6],select('type',options(['必修','选修'],course.type),'修读性质'))}${field('先修要求',input('prerequisite',course.prerequisite??'','text','maxlength="150"'),true)}</div>`;
}
const courseValues=form=>({...fromRow(baseFields.map(key=>form.get(key).trim())),prerequisite:form.get('prerequisite').trim()});
function catalogDialog(code){
 const course=db.catalog.find(item=>item.code===code);
 ask(course?'编辑课程库课程':'新增课程库课程',courseForm(course,true),'保存课程',form=>{
  Workspace.saveCourse(db,account,code,courseValues(form));
  change('课程库已更新');
 });
}
function catalogPicker(plan){
 const available=db.catalog.filter(item=>!plan.courses.some(course=>course.code===item.code));
 if (!available.length){notify('课程库暂无可加入的课程');return;}
 ask('从课程库选课',`<div class="form-grid">${field('课程',select('code',available.map(course=>option(course.code,course.code+' · '+course.name)).join(''),'课程'),true)}${field('开课学期',input('term',available[0].term,'number','required min="1" max="8"'))}</div>`,'加入方案',form=>{
  Workspace.addCatalogCourse(db,account,plan,form.get('code'),form.get('term'));
  change('课程已加入方案');
 });
 const form=dialog.querySelector('form');
 form.elements.code.addEventListener('change',()=>{form.elements.term.value=available.find(item=>item.code===form.elements.code.value).term;});
}
function reviewPage(){
 const data=Workspace.workbench(db,account);
 const tabs=[['pending','待办'],['handled','已处理'],['tracking','审核进度']];
 const listed=reviewTab==='handled'?data.handled:data[reviewTab].map(plan=>({plan,event:plan.history[0]}));
 const rows=listed.map(({plan,event})=>`<tr><td>${esc(title(plan))}</td><td>${version(plan)}</td><td>${status(plan.status)}</td><td>${esc(event?.action??'—')}${event?`<small>${esc(new Date(event.at).toLocaleString('zh-CN'))}</small>`:''}</td><td class="wrap-cell">${esc(event?.note||'—')}</td><td>${button('open',reviewTab==='pending'?'处理待办':'查看方案','link',attrs(plan.id))}</td></tr>`);
 const updates=data.updates.map(({plan,event})=>`<li><strong>${esc(title(plan))} · ${version(plan)}</strong> ${status(event.to)}<small>${esc(event.action)} · ${esc(new Date(event.at).toLocaleString('zh-CN'))}</small></li>`);
 return pageHeading('审核工作台','查看当前账号的待办、处理记录和版本审核进度。')+
  metrics([['待处理方案',data.pending.length,'reviews'],['已处理事项',data.handled.length,'check'],['跟踪版本',data.tracking.length,'plans'],['待发布',data.tracking.filter(plan=>plan.status==='APPROVED').length,'draft']])+
  panel(switcher(tabs,reviewTab,'review-tab')+(rows.length?table(['专业与年级','版本','当前状态','操作记录','审核意见','操作'],rows):empty('当前栏目暂无记录。')))+
  panel(head('最近审核动态')+(updates.length?`<ol class="timeline">${updates.join('')}</ol>`:empty('暂无审核动态。')));
}
function comparable(plan){return visible().filter(other=>other.id!==plan.id&&other.major===plan.major&&other.year===plan.year).sort((a,b)=>b.version-a.version);}
function versionCompare(plan){
 const choices=comparable(plan);
 const other=choices.find(item=>item.id===compareId)??choices.find(item=>item.version<plan.version)??choices[0];
 const base=other.version<plan.version?other:plan, target=base===plan?other:plan;
 const result=Workspace.compareVersions(base,target);
 function changes(type,title,rows){return panel(head(title,`<small>${rows.length} 门</small>`)+(rows.length?table(['代码','课程','差异'],rows.map(row=>{
   if(type==='changed') return `<tr><td>${esc(row.code)}</td><td>${esc(row.after.name)}</td><td class="wrap-cell">${row.changes.map(key=>`<div>${headers[fields.indexOf(key)]} · ${esc(row.before[key]||'—')} → ${esc(row.after[key]||'—')}</div>`).join('')}</td></tr>`;
   return `<tr><td>${esc(row.code)}</td><td>${esc(row.name)}</td><td>第 ${row.term} 学期 · ${row.credits} 学分</td></tr>`;
  })):empty('无差异')));}
 const delta=result.targetStats.total-result.baseStats.total;
 return `<div class="stack">${head('版本差异对比',`<label class="field">对比版本${select('compare-target',choices.map(item=>option(item.id,version(item)+' · '+states[item.status],other.id)).join(''),'对比版本')}</label>`)}
  <div class="tip">${version(base)} → ${version(target)} · 总学分 ${result.baseStats.total} → ${result.targetStats.total}（${delta>0?'+':''}${delta}） · 总学时 ${result.baseStats.hours} → ${result.targetStats.hours}</div>
  <div class="grid-two">${changes('added','新增课程',result.added)}${changes('removed','移除课程',result.removed)}</div>${changes('changed','调整课程',result.changed)}</div>`;
}
function plansPage(){
 const plans=visible(), isStudent=role==='student';
 const list=plans.filter(p=>(!filter.major||p.major===filter.major)&&(!filter.status||p.status===filter.status)&&(!filter.q||`${title(p)} ${version(p)} ${p.note}`.toLowerCase().includes(filter.q.toLowerCase())));
 return `<section class="hero"><div><span class="eyebrow">${isStudent?'STUDENT PORTAL':'ACADEMIC PLAN WORKSPACE'}</span><h1>${isStudent?'我的培养方案':'专业培养计划管理'}</h1><p>${isStudent?`${esc(studentMajor())} · ${account.year}级｜仅展示符合本人专业与年级的已发布版本。`:'在一个页面编制培养方案、校验课程学分及支撑关系，并跟踪审核与发布。'}</p></div>${role==='owner'&&scopedMajors().length?button('new','＋ 新建方案','primary'):''}${heroArt}</section>
 ${!isStudent?metrics([['方案版本',plans.length,'plans','含历史版本'],['草稿 / 退回',plans.filter(p=>['DRAFT','RETURNED'].includes(p.status)).length,'draft','可继续编制'],['审核 / 待发布',plans.filter(p=>reviewStates.includes(p.status)).length,'reviews','等待审核或发布'],['已发布',plans.filter(p=>p.status==='PUBLISHED').length,'check','对适用学生可见']]):''}
 ${panel(head(isStudent?'可查看的方案':'方案列表',`<small>共 ${list.length} 条</small>`)+(!isStudent?`<form id="filters" class="filters"><label class="search-box">${icon('search')}<input name="q" aria-label="搜索方案" placeholder="搜索专业、年级或版本" value="${esc(filter.q)}"></label><select name="major" aria-label="筛选专业">${option('','全部专业',filter.major)}${options(scopedMajors(),filter.major)}</select><select name="status" aria-label="筛选状态">${option('','全部状态',filter.status)}${Object.entries(states).map(([s,l])=>option(s,l,filter.status)).join('')}</select><button class="btn primary">查询</button>${button('clear','重置')}</form>`:'')+`<div class="subsection">${list.length?table(['专业与适用年级','版本','状态','课程 / 学分','操作'],list.map(p=>`<tr><td><div class="plan-name"><span class="plan-mark">${icon('cap')}</span><div><strong>${esc(p.major)}</strong><small>${p.year} 级</small></div></div></td><td><span class="version-chip">${version(p)}</span></td><td>${status(p.status)}</td><td>${p.courses.length} 门 <span class="table-divider">/</span> ${ValidationService.validate(p).stats.total} 学分</td><td>${button('open',(edit(p)?'编制方案':'查看方案')+icon('arrow'),'link',`data-id="${p.id}"`)}</td></tr>`)):empty('暂无符合条件的方案。')}</div>`)}`;
}
const percent=(value,total)=>total?Math.round(value/total*100)+'%':'—';
const coverage=stats=>stats.covered + '/' + stats.indicators;
function pie(items,unit,showZero=true){
 const colors=['#6848d0','#24a392','#e7a042','#5480dc','#d75f91','#8770b6','#61a8c5','#8d974b','#bd705a'];
 const total=items.reduce((sum,[,value])=>sum+value,0);
 if (!total) return empty('暂无统计数据');
 let cumulative=0;
 const slices=items.map(([label,value],index)=>{
   const from=cumulative/total*360;
   cumulative+=value;
   return {label,value,color:colors[index%colors.length],from,to:cumulative/total*360,
     share:(value/total*100).toLocaleString('zh-CN',{maximumFractionDigits:1})+'%'};
 }).filter(slice=>showZero||slice.value>0);
 const gradient=slices.filter(slice=>slice.value>0).map(slice=>`${slice.color} ${slice.from}deg ${slice.to}deg`).join(',');
 const summary=slices.map(slice=>`${slice.label} ${slice.value} ${unit} · ${slice.share}`);
 const legend=slices.map(({label,value,color,from,to,share},index)=>{
   const content=`<i aria-hidden="true" style="background:${color}"></i><span>${esc(label)}</span><b>${value} <small>${unit}</small></b><strong>${share}</strong>`;
   return `<li>${value>0?`<button type="button" class="pie-item" data-start="${from}" data-end="${to}" data-label="${esc(label)}" data-value="${value} ${unit} · ${share}" aria-label="${esc(summary[index])}" aria-pressed="false">${content}</button>`:`<span class="pie-item pie-item-empty">${content}</span>`}</li>`;
 }).join('');
 return `<div class="pie-layout"><div class="pie-plot">
   <div class="pie" role="img" aria-label="${esc(summary.join('；'))}" style="--pie-colors:conic-gradient(${gradient})"></div>
   <div class="pie-tooltip" aria-hidden="true" hidden><b></b><span></span></div>
 </div><ul class="pie-legend">${legend}</ul></div>`;
}

function enablePieInteraction(chart){
 const pie=chart.querySelector('.pie');
 const tooltip=chart.querySelector('.pie-tooltip');
 const buttons=[...chart.querySelectorAll('button.pie-item')];
 let selected=null;

 function highlight(slice){
   chart.classList.toggle('pie-active',!!slice);
   tooltip.hidden=!slice;
   for (const button of buttons) button.classList.toggle('is-active',button===slice);
   if (!slice) return;
   pie.style.setProperty('--slice-start',slice.dataset.start+'deg');
   pie.style.setProperty('--slice-end',slice.dataset.end+'deg');
   tooltip.querySelector('b').textContent=slice.dataset.label;
   tooltip.querySelector('span').textContent=slice.dataset.value;
 }

 function select(slice){
   selected=selected===slice?null:slice;
   for (const button of buttons) button.setAttribute('aria-pressed',String(button===selected));
   highlight(selected);
 }

 function sliceAt(event){
   const bounds=pie.getBoundingClientRect();
   const x=event.clientX-bounds.left-bounds.width/2;
   const y=event.clientY-bounds.top-bounds.height/2;
   if (Math.hypot(x,y)>bounds.width/2) return null;
   const angle=(Math.atan2(x,-y)*180/Math.PI+360)%360;
   return buttons.find(button=>angle>=Number(button.dataset.start)&&angle<Number(button.dataset.end))??null;
 }

 pie.addEventListener('pointermove',event=>{
   if (event.pointerType==='mouse'||event.pointerType==='pen') highlight(sliceAt(event)??selected);
 });
 pie.addEventListener('pointerleave',()=>highlight(selected));
 pie.addEventListener('click',event=>select(sliceAt(event)));
 for (const button of buttons) {
   button.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch') highlight(button);});
   button.addEventListener('pointerleave',()=>highlight(button.matches(':focus-visible')?button:selected));
   button.addEventListener('focus',()=>highlight(button));
   button.addEventListener('blur',()=>highlight(selected));
   button.addEventListener('click',()=>select(button));
 }
 chart.addEventListener('keydown',event=>{
   if (event.key==='Escape') select(null);
 });
}
function termChart(terms){
 const max=Math.max(1,...terms.map(term=>term.credits));
 return `<div class="term-chart"><ul>${terms.map(({term,credits})=>`<li aria-label="第 ${term} 学期，${credits} 学分">
   <div class="term-column" aria-hidden="true"><div style="--height:${credits/max*100}%"><span class="term-value">${credits}</span></div></div><small>第 ${term} 学期</small></li>`).join('')}</ul></div>`;
}
function statisticsPage(){
 const plans=visible(), years=[...new Set(plans.map(p=>p.year))].sort((a,b)=>b-a);
 const filtered=plans.filter(p=>(!statsFilter.major||p.major===statsFilter.major)
   &&(!statsFilter.year||String(p.year)===statsFilter.year)&&(!statsFilter.status||p.status===statsFilter.status));
 const result=PlanStatisticsService.summarize(filtered);
 const filters=`<form id="statistics-filters" class="filters">
   ${field('专业',select('major',option('','全部专业',statsFilter.major)+options(scopedMajors(),statsFilter.major),'专业'))}
   ${field('年级',select('year',option('','全部年级',statsFilter.year)+years.map(y=>option(y,y+' 级',statsFilter.year)).join(''),'年级'))}
   ${field('状态',select('status',option('','全部状态',statsFilter.status)+Object.entries(states).map(([key,label])=>option(key,label,statsFilter.status)).join(''),'状态'))}
   <div class="actions statistics-filter-actions"><button class="btn primary">应用筛选</button>${button('clear-statistics','重置')}</div></form>`;
 return `<section class="heading"><div><h1>统计总览</h1><p class="muted">按专业、适用年级和状态筛选。悬停或轻点饼图查看数量和占比。</p></div></section>
 ${panel(head('统计范围')+filters)}
 ${metrics([['方案版本',filtered.length,'plans','当前筛选范围'],['有效课程项',result.courses,'draft','逐版本累计'],['校验通过',result.passed,'check','按演示规则'],['指标点覆盖率',percent(result.covered,result.indicators),'statistics',coverage(result)+' 个指标点']])}
 ${!filtered.length?panel(empty('没有符合条件的方案版本，请调整筛选。')):`
 <div class="grid-two">
   ${panel(head('方案状态分布')+pie(Object.entries(result.byStatus).map(([key,n])=>[states[key],n]),'版',false))}
   ${panel(head('专业分布')+pie(scopedMajors().map(major=>[major,result.byMajor[major]??0]),'版',false))}
   ${panel(head('课程类别学分',`<small>合计 ${result.total} 学分</small>`)+pie(Object.entries(result.byCategory),'学分'))}
   ${panel(head('各学期学分')+termChart(result.byTerm))}
 </div>
 ${panel(head('方案统计明细',`<small>共 ${filtered.length} 个版本</small>`)+table(
   ['专业与适用年级','版本','状态','课程数','总学分','总学时','支撑覆盖','校验结果','操作'],
   result.rows.map(({plan,stats,issues})=>`<tr><td>${esc(title(plan))}</td><td>${version(plan)}</td><td>${status(plan.status)}</td>
     <td>${stats.courses}</td><td>${stats.total}</td><td>${stats.hours}</td><td>${coverage(stats)}</td>
     <td><span class="pill ${issues.length?'bad':'ok'}">${issues.length?issues.length+' 项问题':'通过'}</span></td>
     <td>${button('open','查看统计'+icon('arrow'),'link',`data-id="${esc(plan.id)}"`)}</td></tr>`)
 )+`<p class="muted subsection stat-note">历史版本独立计数。同一课程出现在多个版本时按课程项分别累计，字段无效或重复的课程行不计入学分与学时。</p>`)}`}`;
}
function planStatistics(stats){
 return `<div class="grid-two">
  ${panel(head('课程类别学分')+pie(Object.entries(stats.byCategory),'学分'))}
  ${panel(head('必修与选修')+pie([['必修',stats.required],['选修',stats.elective]],'学分')+
    head('支撑覆盖',`<small>${coverage(stats)} 个指标点 · ${percent(stats.covered,stats.indicators)}</small>`)+
    (stats.uncovered.length?`<ul class="compact-list">${stats.uncovered.map(i=>`<li>${esc(i.code)} ${esc(i.name)} · 未覆盖</li>`).join('')}</ul>`:
     `<p class="muted">${stats.indicators?'所有指标点均有关联的有效课程。':'暂无毕业要求指标点。'}</p>`))}
  </div>
  <div class="subsection">${head('各学期学分分布')}${termChart(stats.byTerm)}
  ${table(['学期','课程数','学分','学时'],stats.byTerm.map(t=>`<tr><td>第 ${t.term} 学期</td><td>${t.courses}</td><td>${t.credits}</td><td>${t.hours}</td></tr>`))}</div>`;
}
function detail(p){
 const validation=ValidationService.validate(p), s=validation.stats, can=edit(p), student=role==='student';
 const flow=[['DRAFT','编制'],['SUBMITTED','提交'],['COLLEGE_REVIEWING','学院审核'],...(db.secondReview||p.history.some(e=>e.to==='TEACHING_REVIEWING')?[['TEACHING_REVIEWING','教务复核']]:[]),['APPROVED','批准'],['PUBLISHED','发布']];
 const actions=ApprovalService.actions(p,role).map(([op,text])=>button('approval',text,['return','archive','disable'].includes(op)?'danger':'primary',`data-op="${op}"`)).join('');
 const tabs=detailTabs(p);
 const canCopy=role==='owner'&&['PUBLISHED','ARCHIVED','DISABLED'].includes(p.status);
 const tabContent={'plan-statistics':()=>planStatistics(s),matrix:()=>matrix(p,can),history:()=>timeline(p.history),validation:()=>validationTab(validation),courses:()=>courses(p,can),compare:()=>versionCompare(p)};
 const backLabel={statistics:'统计总览',reviews:'审核工作台',plans:'方案列表'}[detailSource];
 const exports=`<details class="export-menu"><summary class="btn">导出文件</summary><div class="export-options">${button('export-xlsx','课程清单 Excel')}${button('export-pdf','方案摘要 PDF')}${button('export','导出课程清单 CSV')}</div></details>`;
 return `<section class="heading"><div>${button('back','← 返回'+backLabel,'link')}<h1>${esc(title(p))}</h1><p class="muted">${version(p)}　${status(p.status)}　${esc(p.note)}</p></div><div class="actions">${exports}${can?button('edit-note','编辑变更说明'):''}${canCopy?button('copy','复制为新版本'):''}${actions}</div></section>
 ${student?'':panel(`<small>版本流程 · ${can?'草稿改动自动保存':'当前版本内容只读'}</small><div class="steps">${flow.map(([key,t])=>`<span class="step ${p.status===key?'current':''}">${t}</span>`).join('')}</div>${p.status==='RETURNED'?`<div class="tip bad subsection">退回意见：${esc(p.history[0]?.note)}</div>`:''}`)}
 ${metrics([['总学分',s.total],['必修学分',s.required],['选修学分',s.elective],['总学时',s.hours]])}
 ${panel(`<div class="tabs" aria-label="方案详情">${tabs.map(([key,t])=>`<button class="tab ${key===tab?'active':''}" aria-pressed="${key===tab}" data-act="tab" data-tab="${key}">${t}</button>`).join('')}</div>`+tabContent[tabs.some(([key])=>key===tab)?tab:'courses']())}`;
}
function detailTabs(plan){
 const tabs=[['courses','课程清单'],['plan-statistics','学分统计'],['matrix','支撑矩阵']];
 if(role!=='student') {
   tabs.push(['validation','校验结果'],['history','流转记录']);
   if(comparable(plan).length) tabs.push(['compare','版本对比']);
 }
 return tabs;
}
function courses(p,can){return head('课程清单',can?`<div class="actions">${button('validate','运行校验')}${button('import','导入课程')}${button('catalog-pick','从课程库选课')+button('course','＋ 添加课程','primary')}</div>`:'')+(p.courses.length?table([...headers,...(can?['操作']:[])],p.courses.map((c,i)=>`<tr>${fields.map(k=>`<td>${esc(c[k])}</td>`).join('')}${can?`<td>${button('course','编辑','link',`data-index="${i}"`)}　${button('delete-course','删除','link',`data-index="${i}"`)}</td>`:''}</tr>`)):empty('还没有课程，请添加课程或使用导入模板。'));}
function matrix(p,can){return head('毕业要求支撑矩阵',can?button('indicator','＋ 添加指标点','primary'):'')+`<div class="tip">H 强支撑 · M 中支撑 · L 弱支撑 · — 无支撑。每个指标点至少需要一门课程支撑。</div><div class="subsection">${!p.indicators.length?empty('暂无毕业要求指标点。'):table(['毕业要求指标点',...p.courses.map(c=>`${esc(c.code)}<br><small>${esc(c.name)}</small>`),...(can?['操作']:[])],p.indicators.map(i=>`<tr><td><strong>${esc(i.code)}</strong> · ${esc(i.name)}</td>${p.courses.map(c=>{const level=p.supports[i.id]?.[c.code]||'';return `<td>${can?`<select data-support="${i.id}" data-code="${esc(c.code)}" aria-label="${esc(i.code+' '+c.code+' 的支撑强度')}">${option('','—',level)}${options(['H','M','L'],level)}</select>`:esc(level||'—')}</td>`;}).join('')}${can?`<td>${button('delete-indicator','删除','link',`data-id="${i.id}"`)}</td>`:''}</tr>`),'matrix')}</div>`;}
function validationTab(result){return head('学分统计与规则校验',`<span class="pill ${result.issues.length?'bad':'ok'}">${result.issues.length?'发现 '+result.issues.length+' 项问题':'校验通过'}</span>`)+`<div class="tip ${result.issues.length?'bad':''}">${result.issues.length?'以下问题会阻止提交审核：<ol>'+result.issues.map(i=>`<li>${esc(i)}</li>`).join('')+'</ol>':`课程与支撑关系符合演示规则：总学分 ${rules.min}–${rules.max}，专业核心学分不少于 ${rules.core}。`}</div><div class="subsection">${table(['课程类别','学分'],Object.entries(result.stats.byCategory).map(([k,v])=>`<tr><td>${k}</td><td>${v}</td></tr>`))}</div>`;}
function timeline(items){return items.length?`<ol class="timeline">${items.map(e=>`<li><strong>${esc(e.action)}</strong>　${e.from&&e.from!==e.to?`${status(e.from)} → `:''}${e.to?status(e.to):''}<small>${esc(new Date(e.at).toLocaleString('zh-CN'))} · ${roles[e.role]}${e.actor?' ('+esc(e.actor)+')':''} · ${esc(e.ref)}</small>${e.note?`<div>${esc(e.note)}</div>`:''}</li>`).join('')}</ol>`:empty('暂无记录。');}
function auditPage(){
 const ids=new Set(visible().map(plan=>plan.id));
 const entries=role==='admin'?db.audit:db.audit.filter(entry=>entry.actor===account.username||ids.has(entry.planId));
 return pageHeading('审计日志','查看操作账号、时间、状态变更和意见。')+panel(head('操作记录',`<small>${entries.length} 条</small>`)+timeline(entries));
}
function settingsPage(){
 return pageHeading('演示设置','配置审核流程及管理样例数据。')+
 panel(head('审批配置')+`<label class="actions"><input id="second-review" type="checkbox" ${db.secondReview?'checked':''}> 学院通过后须由教务复核</label><p class="muted subsection">仅影响下一次学院审核通过的方案。</p>`)+
 panel(head('重置样例数据')+`<p class="muted">清除当前浏览器的演示修改，恢复预置版本、账号和课程。</p><div class="subsection">${button('reset','重置演示','danger')}</div>`);
}
function guide(){return `<section class="hero"><div><span class="eyebrow">DEMO WALKTHROUGH</span><h1>演示指南</h1><p>使用 2026 级软件工程 V2.0 样例草稿。更换角色时，点击右上角「退出」，再登录对应账号。</p></div></section>${panel(head('建议演示顺序')+`<ol class="compact-list"><li>登录「专业负责人」，在培养方案列表打开软件工程 2026 级 V2.0，查看课程清单和支撑矩阵。</li><li>点击「运行校验」，确认通过后点击「提交审核」。</li><li>登录「学院审核人」，点击「开始学院审核」，再点击「学院审核通过」。也可选择退回并填写理由。</li><li>登录「教务管理员」，依次执行「教务复核通过」和「发布方案」。同专业、同年级的旧发布版自动归档。</li><li>登录「学生」，查看自己的已发布方案并导出课程清单。</li><li>登录「系统管理员」可查看审计日志，或重置演示后重新走一遍。</li></ol>`)}`;}
function makePlan(p){ask(p?'复制为新版本':'新建培养方案',`<div class="form-grid">${p?field('沿用专业与年级',`<strong>${esc(title(p))}</strong>`,true):field('专业',select('major',options(scopedMajors(),scopedMajors()[0])))+field('适用年级',input('year',2026,'number','min="2020" max="2050" required'))}${field('变更说明',textarea('note','',true),true)}</div>`,'创建草稿',f=>{const major=p?.major||f.get('major'),year=p?.year||Number(f.get('year')),note=f.get('note').trim();if(!note)throw Error('请填写变更说明');if(!scopedMajors().includes(major))throw Error('请选择授权范围内的专业');const versions=db.plans.filter(v=>v.major===major&&v.year===year);if(versions.some(active))throw Error('该专业与年级已有未完成版本，请先处理该版本');const v=new PlanVersion({major,year,note,version:Math.max(0,...versions.map(v=>v.version))+1,courses:structuredClone(p?.courses||[]),indicators:structuredClone(p?.indicators||[]),supports:structuredClone(p?.supports||{})});db.plans.unshift(v);ApprovalService.record(db,v,role,p?'复制版本':'创建草稿',v.status,note,account.username);detailSource='plans';selected=v.id;page='detail';tab='courses';change('草稿已创建');});}
function editCourse(plan,index){
 const previous=plan.courses[index];
 ask(previous?'编辑课程':'添加课程',courseForm(previous),'保存课程',form=>{
  if (!edit(plan)) throw Error('当前版本不可编辑');
  const course=courseValues(form);
  const errors=ValidationService.row(course);
  if (plan.courses.some((item,i)=>i!==index&&item.code===course.code)) errors.push('课程代码重复');
  if (errors.length) throw Error(errors.join('；'));
  if (previous?.code&&previous.code!==course.code) {
   for (const map of Object.values(plan.supports)) {
    if (map[previous.code]) {map[course.code]=map[previous.code]; delete map[previous.code];}
   }
  }
  if (previous?.sourceCode) course.sourceCode=previous.sourceCode;
  if (previous) plan.courses[index]=course;
  else plan.courses.push(course);
  change('课程已保存');
 });
}
const templateRows=[headers,['SE410','软件质量保障','专业核心',5,2,32,'选修','程序设计基础']];
function downloadBlob(name,blob){
 const url=URL.createObjectURL(blob);
 const anchor=document.createElement('a');
 anchor.href=url;anchor.download=name;document.body.append(anchor);anchor.click();anchor.remove();
 setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function downloadCsv(name,rows){
 downloadBlob(name,new Blob([CourseImportService.csv(rows)],{type:'text/csv;charset=utf-8'}));
}
async function exportFile(control,plan,kind){
 control.disabled=true;
 const label=kind==='pdf'?'方案摘要 PDF':'课程清单 Excel';
 try {
  const docs=TPMS.Documents;
  const blob=kind==='pdf'?await docs.pdfBlob(plan):await docs.xlsxBlob(docs.courseRows(plan.courses),'课程清单');
  if(!Workspace.visible(db,account,plan)) return;
  downloadBlob(title(plan)+'-'+version(plan)+'-'+label+(kind==='pdf'?'.pdf':'.xlsx'),blob);
  Workspace.audit(db,account,'导出'+label,title(plan)+' · '+version(plan),'',plan.id);save();
 } catch(error){notify(error.message||'导出失败，请重试');}
 finally {control.disabled=false;}
}
function importDialog(plan){
 importJob=null;
 const body=`<div class="stack"><p class="tip">使用第一张工作表填写 .xlsx 模板，或上传 UTF-8 CSV。预览校验通过后可追加课程。</p><div class="actions">${button('template-xlsx','下载 Excel 模板')}${button('template-csv','下载 CSV 模板')}</div>${field('课程文件','<input id="course-file" type="file" accept=".xlsx,.csv,text/csv" required>')}<div id="preview" aria-live="polite"></div></div>`;
 ask('导入课程',body,'确认写入',()=>{
   if (!edit(plan)||importJob?.planId!==plan.id||importJob.rows.some(row=>row.errors.length)) throw Error('请选择文件并通过逐行校验');
   const codes=new Set(plan.courses.map(course=>course.code));
   if (importJob.rows.some(({course})=>codes.has(course.code))) throw Error('课程已发生变化，请重新选择文件');
   plan.courses.push(...importJob.rows.map(row=>row.course));
   ApprovalService.record(db,plan,role,'导入课程',plan.status,importJob.name+' · 追加 '+importJob.rows.length+' 门课程',account.username);
   change('已导入 '+importJob.rows.length+' 门课程');
 });
 dialog.querySelector('[type=submit]').disabled=true;
}
let importPreviewId=0;
async function preview(file,node){
 const target=$('#preview'), ok=dialog.querySelector('[type=submit]'), plan=current();
 const requestId=++importPreviewId;
 const stillCurrent=()=>requestId===importPreviewId&&node.isConnected&&node.files[0]===file&&dialog.open;
 importJob=null;ok.disabled=true;target.innerHTML='';
 if (!file||!plan) return;
 target.textContent='正在校验文件…';
 try {
  const rows=await TPMS.Documents.importCourses(file,plan.courses);
  if (!stillCurrent()) return;
  importJob={rows,planId:plan.id,name:file.name};
  const errors=rows.filter(row=>row.errors.length).length;
  target.innerHTML=`<div class="tip ${errors?'bad':''}">${rows.length} 行：${errors?errors+' 行有错误':'校验通过，可确认写入'}</div>${errors?button('import-report','下载错误报告','link'):''}<div class="scroll subsection" style="max-height:210px">${table(['行号','课程代码','结果'],rows.map(row=>`<tr><td>${row.row}</td><td>${esc(row.course.code)}</td><td class="wrap-cell">${row.errors.length?esc(row.errors.join('；')):'通过'}</td></tr>`))}</div>`;
  ok.disabled=!!errors;
 } catch(error){if(stillCurrent()) target.innerHTML=`<div class="tip bad">${esc(error.message)}</div>`;}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b)return;const {act,id,index,op}=b.dataset,p=current();
 if(act==='cancel'){dialog.close();return;}
 if (!account) {
   if (act==='prefill') {
     const form=$('#login-form');
     form.elements.username.value=b.dataset.username;
     form.elements.password.value=demoPassword;
     $('#login-error').hidden=true;
     form.querySelector('[type=submit]').focus();
   }
   return;
 }
 if (act==='logout') {
   setSession(null);
   clearTimeout(toastTimer); $('#toast').style.display='none';
   render(); $('#login-form').elements.username.focus(); return;
 }
 if (act==='nav'&&navigation().some(([key])=>key===b.dataset.page)) {
   page=b.dataset.page; filter=listDefaults(); render(); focusPage(); return;
 }
 if (act==='back') {page=detailSource; selected=''; render(); focusPage(); return;}
 if (act==='clear') {filter=listDefaults(); render(); return;}
 if (act==='clear-statistics') {statsFilter=statsDefaults(); render(); return;}
 if (act==='organization-tab'&&role==='admin'&&['accounts','colleges','majors'].includes(id)) {
   organizationTab=id; render(); $('[data-act="organization-tab"][aria-pressed="true"]').focus(); return;
 }
 if (act==='review-tab'&&role!=='student'&&['pending','handled','tracking'].includes(id)) {
   reviewTab=id; render(); $('[data-act="review-tab"][aria-pressed="true"]').focus(); return;
 }
 if (act==='catalog-clear'&&page==='catalog') {catalogQuery=''; render(); return;}
 const organizationAction=/^(account|college|major)-(edit|delete)$/.exec(act);
 if (organizationAction&&role==='admin') {
   const [,type,operation]=organizationAction;
   if (operation==='edit') organizationDialog(type,id);
   else {
     const remove={account:Workspace.deleteAccount,college:Workspace.deleteCollege,major:Workspace.deleteMajor}[type];
     ask('确认删除','<p>确定删除这条记录？</p>','确认删除',()=>{remove(db,account,id); change('记录已删除');},true);
   }
   return;
 }
 if (act==='catalog-edit'&&canManageCatalog()) {catalogDialog(id); return;}
 if (act==='catalog-delete'&&canManageCatalog()) {
   ask('删除课程库课程','<p>已加入培养方案的课程将继续保留。</p>','确认删除',()=>{Workspace.deleteCourse(db,account,id); change('课程已删除');},true);
   return;
 }
 if (act==='open') {
   if (visible().some(plan=>plan.id===id)) {
     detailSource=page; selected=id; page='detail'; compareId='';
     tab=detailSource==='statistics'?'plan-statistics':detailSource==='reviews'&&reviewTab!=='pending'?'history':'courses';
     render(); focusPage();
   }
   return;
 }
 if(act==='reset'&&role==='admin'){ask('重置演示数据','<p>本浏览器中的演示修改会被清除。确定重置？</p>','确认重置',()=>{db=Workspace.migrate(seed());setSession(Workspace.lookup(db,'admin'));change('样例数据已恢复');},true);return;}
 if(act==='new'&&role==='owner'){makePlan();return;}
 if(!p)return;
 if (act==='tab') {
   if (detailTabs(p).some(([key])=>key===b.dataset.tab)) {
     tab=b.dataset.tab; render(); $('[data-tab="'+tab+'"]').focus();
   }
   return;
 }
 if(act==='export'){
   downloadCsv(`${title(p)}-${version(p)}-课程清单.csv`,TPMS.Documents.courseRows(p.courses));
   Workspace.audit(db,account,'导出课程清单 CSV',title(p)+' · '+version(p),'',p.id); save(); return;
 }
 if(act==='export-xlsx'||act==='export-pdf'){exportFile(b,p,act==='export-pdf'?'pdf':'xlsx'); return;}
 if(act==='copy'&&role==='owner'&&['PUBLISHED','ARCHIVED','DISABLED'].includes(p.status)){makePlan(p);return;}
 if(act==='approval'){
   const action=ApprovalService.actions(p,role).find(x=>x[0]===op);if(!action)return;
   if(op==='submit'&&ValidationService.validate(p).issues.length){tab='validation';render();notify('请先修正校验问题');return;}
   ask(action[1],`<div class="stack"><p>${esc(title(p))} · ${version(p)}</p>${op==='publish'?'<p class="tip">发布后内容只读，同专业、同年级的原发布版（如有）将自动归档。</p>':''}${field(op==='return'?'退回原因（必填）':'操作意见（选填）',textarea('note','',op==='return'))}</div>`,'确认'+action[1],f=>{ApprovalService.apply(db,p,role,op,f.get('note').trim(),account.username);tab='history';change('操作已完成');});return;
 }
 if(!edit(p))return;
 if(act==='catalog-pick'){catalogPicker(p);return;}
 if(act==='edit-note'){
   ask('编辑变更说明',field('变更说明',textarea('note',p.note,true,'变更说明')),'保存',form=>{
     const note=form.get('note').trim();
     if(!note) throw Error('请填写变更说明');
     p.note=note; change('变更说明已保存');
   });
   return;
 }
 if(act==='validate'){tab='validation';render();return;}
 if(act==='course'){editCourse(p,index===undefined?undefined:Number(index));return;}
 if(act==='delete-course'){const c=p.courses[Number(index)];ask('删除课程',`<p>确定删除 ${esc(c.name)} 及其支撑关系？</p>`,'确认删除',()=>{p.courses.splice(Number(index),1);Object.values(p.supports).forEach(map=>delete map[c.code]);change('课程已删除');},true);return;}
 if(act==='indicator'){ask('添加毕业要求指标点',`<div class="form-grid">${field('指标编号',input('code','','text','placeholder="例如 4.1" maxlength="20" required'))}${field('指标描述',textarea('name','',true),true)}</div>`,'保存指标',f=>{const code=f.get('code').trim(),name=f.get('name').trim();if(!/^\d{1,6}(\.\d{1,6})+$/.test(code)||!name)throw Error('请填写合法指标编号（如 4.1）及描述');if(p.indicators.some(i=>i.code===code))throw Error('指标编号已存在');p.indicators.push({id:uid(),code,name});change('指标点已添加');});return;}
 if(act==='delete-indicator'){ask('删除指标点','<p>确定删除该指标点及其支撑关系？</p>','确认删除',()=>{p.indicators=p.indicators.filter(i=>i.id!==id);delete p.supports[id];change('指标点已删除');},true);return;}
 if(act==='import'){importDialog(p);return;}
 if(act==='template-csv'){downloadCsv('课程导入模板.csv',templateRows);return;}
 if(act==='template-xlsx'){
   b.disabled=true;
   TPMS.Documents.xlsxBlob(templateRows,'课程模板').then(blob=>downloadBlob('课程导入模板.xlsx',blob))
     .catch(error=>notify(error.message)).finally(()=>{b.disabled=false;});
   return;
 }
 if(act==='import-report'&&importJob){
   downloadCsv('课程导入错误报告.csv',[['行号','课程代码','错误原因'],...importJob.rows.filter(row=>row.errors.length).map(row=>[row.row,row.course.code,row.errors.join('；')])]);
 }
});
document.addEventListener('change',e=>{
 const control=e.target;
 if (control.closest('#login-form')) {$('#login-error').hidden=true; return;}
 if (!account) return;
 if (control.id==='second-review'&&role==='admin') {db.secondReview=control.checked; change('审批配置已保存'); return;}
 if (control.id==='course-file') {preview(control.files[0],control); return;}
 if (control.name==='compare-target') {
   compareId=control.value; render(); $('[name="compare-target"]').focus(); return;
 }
 const plan=current();
 if (control.dataset.support&&plan&&edit(plan)) {
   const map=plan.supports[control.dataset.support]??={};
   if (control.value) map[control.dataset.code]=control.value;
   else delete map[control.dataset.code];
   save(); notify('支撑关系已保存');
 }
});
app.addEventListener('submit',e=>{
 e.preventDefault();
 const form=e.target, values=Object.fromEntries(new FormData(form));
 if (form.id==='login-form') {
   const next=Workspace.login(db,values.username,values.password);
   if (!next) {
     form.elements.password.focus();
     const error=$('#login-error');
     error.textContent='账号或密码不正确，请核对演示账号。'; error.hidden=false;
     return;
   }
   Workspace.audit(db,next,'登录系统',next.username); save(); setSession(next); render(); focusPage(); return;
 }
 if (!account) return;
 if (form.id==='filters') {filter={...values,q:values.q.trim()}; render();}
 if (form.id==='statistics-filters'&&role!=='student') {
   statsFilter=values; render(); $('#statistics-filters .primary').focus();
 }
 if (form.id==='catalog-filter'&&page==='catalog') {catalogQuery=values.query.trim(); render();}
});
render();
})();
