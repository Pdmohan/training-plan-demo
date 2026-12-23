(() => {
'use strict';
const {roles,demoAccounts,demoPassword,AuthService,states,categories,majors,rules,fields,headers,fromRow,uid,active,PlanVersion,ValidationService,PlanStatisticsService,ApprovalService,CourseImportService,seed}=TPMS;
const $=q=>document.querySelector(q), app=$('#app'), dialog=$('#dialog');
const KEY='tpms-demo-v1';
const SESSION_KEY='tpms-demo-session-v1';
const listDefaults=()=>({q:'',status:'',major:''});
const statsDefaults=()=>({major:'',year:'',status:''});
const reviewStates=['SUBMITTED','COLLEGE_REVIEWING','TEACHING_REVIEWING','APPROVED'];
let db, account=null, role=null, page='plans', selected='', tab='courses', detailSource='plans';
let filter=listDefaults(), statsFilter=statsDefaults(), importJob=null, toastTimer;
try {db=JSON.parse(localStorage.getItem(KEY)) || seed();} catch {db=seed();}
try {account=AuthService.account(sessionStorage.getItem(SESSION_KEY));} catch {}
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
 if (dialog.open) dialog.close();
}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(db));}catch{notify('浏览器无法持久化；本次操作仅保留在当前页面');}};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={plans:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 10h16M10 10v10"/>',reviews:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',audit:'<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M9 9h6m-6 4h6m-6 4h4"/>',settings:'<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="9" cy="17" r="2" fill="currentColor"/>',guide:'<circle cx="12" cy="12" r="8"/><path d="M9.6 9a2.5 2.5 0 0 1 4.8 1c0 1.5-2.4 1.7-2.4 3m0 3h.01"/>',cap:'<path d="m2 10 10-5 10 5-10 5-10-5Zm4 2v5c3 2 9 2 12 0v-5m4-2v5"/>',user:'<circle cx="12" cy="8" r="3"/><path d="M5 19v-1a7 5 0 0 1 14 0v1"/>',draft:'<path d="M5 4h10l4 4v12H5zM9 12h6m-6 4h4"/>',check:'<circle cx="12" cy="12" r="8"/><path d="m8.5 12 2.2 2.2 4.8-4.8"/>',search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>'};
icons.statistics='<path d="M4 4v16h16M8 15v2m4-6v6m4-10v10m4-13v13"/>';
icons.logout='<path d="M11 5H5v14h6m3-10 4 3-4 3m-5-3h9"/>';
const icon=(name,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.plans}</svg>`;
const button=(act,text,style='',attrs='')=>`<button type="button" class="btn ${style}" data-act="${act}" ${attrs}>${text}</button>`;
const heroArt=`<svg class="hero-art" viewBox="0 0 400 225" fill="none" aria-hidden="true"><defs><linearGradient id="art-fill" x1="150" y1="45" x2="315" y2="220" gradientUnits="userSpaceOnUse"><stop stop-color="#b9a9fc"/><stop offset="1" stop-color="#795be2"/></linearGradient><pattern id="art-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 24V0h24" stroke="white" stroke-opacity=".12"/></pattern></defs><path d="M58 0h342v225H58z" fill="url(#art-grid)"/><ellipse cx="243" cy="112" rx="149" ry="63" stroke="#d8cfff" stroke-opacity=".45" transform="rotate(-22 243 112)"/><ellipse cx="243" cy="112" rx="150" ry="90" stroke="#d8cfff" stroke-opacity=".22" transform="rotate(-22 243 112)"/><rect x="186" y="41" width="128" height="133" rx="19" transform="rotate(12 186 41)" fill="#8b71ec" stroke="#d2c5ff" stroke-opacity=".6"/><rect x="144" y="53" width="137" height="134" rx="19" transform="rotate(-8 144 53)" fill="url(#art-fill)" stroke="#dfd6ff"/><path d="m170 84 19-3 3 19-19 3z" fill="#f2edff"/><path d="m205 83 49-7m-48 18 31-4m-61 34 80-11m-78 24 80-11m-78 24 55-8" stroke="#f5f0ff" stroke-width="4" stroke-linecap="round" opacity=".8"/><rect x="258" y="134" width="64" height="51" rx="14" transform="rotate(7 258 134)" fill="#eee9ff"/><path d="m275 160 8 8 15-14" stroke="#6747d3" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="109" cy="127" r="4" fill="#f4edff"/><circle cx="329" cy="66" r="5" fill="#d5c6ff"/><path d="M338 112v22m-11-11h22M124 66v13m-6-6h13" stroke="#e8dfff" stroke-linecap="round" opacity=".65"/></svg>`;
const option=(v,t,current)=>`<option value="${esc(v)}"${String(current)===String(v)?' selected':''}>${esc(t)}</option>`;
const options=(items,current)=>items.map(v=>option(v,v,current)).join('');
const status=s=>`<span class="pill ${s}">${states[s]}</span>`;
const title=p=>`${p.major} · ${p.year}级`;
const version=p=>`V${p.version}.0`;
const edit=p=>PlanVersion.editable(p,role);
const visible=()=>account ? db.plans.filter(p=>PlanVersion.visible(p,role,db.student)) : [];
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
const textarea=(name,value='',required=false)=>`<textarea name="${name}" rows="3" maxlength="300" ${required?'required':''}>${esc(value)}</textarea>`;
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
     <div class="login-accounts">${demoAccounts.map(({username,name})=>button('prefill',`${esc(name)}<span>${username}</span>`,'account-option',`data-username="${username}"`)).join('')}</div>
     <p class="muted login-note">此站为静态演示，使用公开样例账号，业务数据保存在当前浏览器。</p>
    </div>
   </section></div></main>`;
}
const navigation=()=>[
 ['plans',role==='student'?'我的培养方案':'培养方案'],
 ...(role==='student'?[]:[['statistics','统计总览']]),
 ...(role==='student'?[]:[['reviews','审核发布']]),
 ...(['admin','office'].includes(role)?[['audit','审计日志']]:[]),
 ...(role==='admin'?[['settings','演示设置']]:[]),
 ...(role==='student'?[]:[['guide','演示指南']])
];
function render(){
 if (!account){loginPage();return;}
 const allowed=navigation();
 const p=current();
 if (!(page==='detail'?p:allowed.some(([key])=>key===page))) page='plans';
 const views={plans:()=>plansPage(false),reviews:()=>plansPage(true),statistics:statisticsPage,audit:auditPage,settings:settingsPage,guide,detail:()=>detail(p)};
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
   <div class="role"><span class="role-icon">${icon('user')}</span><strong>${esc(account.name)}</strong>${button('logout',icon('logout')+'退出','account-logout')}</div>
  </header><main class="content" id="main-content" tabindex="-1">${views[page]()}</main></div></div>`;
}
function plansPage(review){
 let plans=visible(); const isStudent=role==='student';
 const flow=reviewStates;
 if(review) plans=plans.filter(p=>flow.includes(p.status)||p.status==='PUBLISHED');
 const list=plans.filter(p=>(!filter.major||p.major===filter.major)&&(!filter.status||p.status===filter.status)&&(!filter.q||`${title(p)} ${version(p)} ${p.note}`.toLowerCase().includes(filter.q.toLowerCase())));
 return `<section class="hero"><div><span class="eyebrow">${isStudent?'STUDENT PORTAL':review?'APPROVAL WORKSPACE':'ACADEMIC PLAN WORKSPACE'}</span><h1>${isStudent?'我的培养方案':review?'审核与发布':'专业培养计划管理'}</h1><p>${isStudent?`${esc(db.student.major)} · ${db.student.year}级｜仅展示符合本人专业与年级的已发布版本。`:review?'打开任一方案查看流转记录，审核人和教务管理员可在详情页办理对应操作。':'在一个页面编制培养方案、校验课程学分及支撑关系，并跟踪审核与发布。'}</p></div>${role==='owner'&&!review?button('new','＋ 新建方案','primary'):''}${heroArt}</section>
 ${!review&&!isStudent?metrics([['方案版本',plans.length,'plans','含历史版本'],['草稿 / 退回',plans.filter(p=>['DRAFT','RETURNED'].includes(p.status)).length,'draft','可继续编制'],['审核 / 待发布',plans.filter(p=>flow.includes(p.status)).length,'reviews','等待审核或发布'],['已发布',plans.filter(p=>p.status==='PUBLISHED').length,'check','对适用学生可见']]):''}
 ${panel(head(isStudent?'可查看的方案':review?'审核发布列表':'方案列表',`<small>共 ${list.length} 条</small>`)+(!isStudent?`<form id="filters" class="filters"><label class="search-box">${icon('search')}<input name="q" aria-label="搜索方案" placeholder="搜索专业、年级或版本" value="${esc(filter.q)}"></label><select name="major" aria-label="筛选专业">${option('','全部专业',filter.major)}${options(majors,filter.major)}</select><select name="status" aria-label="筛选状态">${option('','全部状态',filter.status)}${Object.entries(states).filter(([s])=>!review||[...flow,'PUBLISHED'].includes(s)).map(([s,l])=>option(s,l,filter.status)).join('')}</select><button class="btn primary">查询</button>${button('clear','重置')}</form>`:'')+`<div class="subsection">${list.length?table(['专业与适用年级','版本','状态','课程 / 学分','操作'],list.map(p=>`<tr><td><div class="plan-name"><span class="plan-mark">${icon('cap')}</span><div><strong>${esc(p.major)}</strong><small>${p.year} 级</small></div></div></td><td><span class="version-chip">${version(p)}</span></td><td>${status(p.status)}</td><td>${p.courses.length} 门 <span class="table-divider">/</span> ${ValidationService.validate(p).stats.total} 学分</td><td>${button('open',(edit(p)?'编制方案':'查看方案')+icon('arrow'),'link',`data-id="${p.id}"`)}</td></tr>`)):empty('暂无符合条件的方案。')}</div>`)}`;
}
const percent=(value,total)=>total?Math.round(value/total*100)+'%':'—';
const coverage=stats=>stats.covered + '/' + stats.indicators;
function bars(items,unit){
 const max=Math.max(1,...items.map(([,value])=>value));
 return `<ul class="stat-bars">${items.map(([label,value])=>`<li>
   <span>${esc(label)}</span><span class="stat-track" aria-hidden="true"><span style="width:${value/max*100}%"></span></span>
   <strong>${value} <small>${unit}</small></strong></li>`).join('')}</ul>`;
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
   ${field('专业',select('major',option('','全部专业',statsFilter.major)+options(majors,statsFilter.major),'专业'))}
   ${field('年级',select('year',option('','全部年级',statsFilter.year)+years.map(y=>option(y,y+' 级',statsFilter.year)).join(''),'年级'))}
   ${field('状态',select('status',option('','全部状态',statsFilter.status)+Object.entries(states).map(([key,label])=>option(key,label,statsFilter.status)).join(''),'状态'))}
   <button class="btn primary">应用筛选</button>${button('clear-statistics','重置')}</form>`;
 return `<section class="heading"><div><h1>统计总览</h1><p class="muted">按专业、适用年级和状态查看方案版本及学分分布。</p></div></section>
 ${panel(head('统计范围')+filters)}
 ${metrics([['方案版本',filtered.length,'plans','当前筛选范围'],['有效课程项',result.courses,'draft','逐版本累计'],['校验通过',result.passed,'check','按演示规则'],['指标点覆盖率',percent(result.covered,result.indicators),'statistics',coverage(result)+' 个指标点']])}
 ${!filtered.length?panel(empty('没有符合条件的方案版本，请调整筛选。')):`
 <div class="grid-two">
   ${panel(head('方案状态分布')+bars(Object.entries(result.byStatus).filter(([,n])=>n>0).map(([key,n])=>[states[key],n]),'版'))}
   ${panel(head('专业分布')+bars(Object.entries(result.byMajor).filter(([,n])=>n>0),'版'))}
   ${panel(head('课程类别学分',`<small>合计 ${result.total} 学分</small>`)+bars(Object.entries(result.byCategory),'学分'))}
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
  ${panel(head('课程类别学分')+bars(Object.entries(stats.byCategory),'学分'))}
  ${panel(head('必修与选修')+bars([['必修',stats.required],['选修',stats.elective]],'学分')+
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
 const tabs=[['courses','课程清单'],['plan-statistics','学分统计'],['matrix','支撑矩阵'],...(!student?[['validation','校验结果'],['history','流转记录']]:[])];
 const canCopy=role==='owner'&&['PUBLISHED','ARCHIVED','DISABLED'].includes(p.status);
 const tabContent={'plan-statistics':()=>planStatistics(s),matrix:()=>matrix(p,can),history:()=>timeline(p.history),validation:()=>validationTab(validation),courses:()=>courses(p,can)};
 const backLabel={statistics:'统计总览',reviews:'审核发布',plans:'方案列表'}[detailSource];
 return `<section class="heading"><div>${button('back','← 返回'+backLabel,'link')}<h1>${esc(title(p))}</h1><p class="muted">${version(p)}　${status(p.status)}　${esc(p.note)}</p></div><div class="actions">${button('export','导出课程清单')}${canCopy?button('copy','复制为新版本'):''}${actions}</div></section>
 ${student?'':panel(`<small>版本流程 · ${can?'草稿改动自动保存':'当前版本内容只读'}</small><div class="steps">${flow.map(([key,t])=>`<span class="step ${p.status===key?'current':''}">${t}</span>`).join('')}</div>${p.status==='RETURNED'?`<div class="tip bad subsection">退回意见：${esc(p.history[0]?.note)}</div>`:''}`)}
 ${metrics([['总学分',s.total],['必修学分',s.required],['选修学分',s.elective],['总学时',s.hours]])}
 ${panel(`<div class="tabs" aria-label="方案详情">${tabs.map(([key,t])=>`<button class="tab ${key===tab?'active':''}" aria-pressed="${key===tab}" data-act="tab" data-tab="${key}">${t}</button>`).join('')}</div>`+tabContent[tab]())}`;
}
function courses(p,can){return head('课程清单',can?`<div class="actions">${button('validate','运行校验')}${button('import','导入课程')}${button('course','＋ 添加课程','primary')}</div>`:'')+(p.courses.length?table([...headers,...(can?['操作']:[])],p.courses.map((c,i)=>`<tr>${fields.map(k=>`<td>${esc(c[k])}</td>`).join('')}${can?`<td>${button('course','编辑','link',`data-index="${i}"`)}　${button('delete-course','删除','link',`data-index="${i}"`)}</td>`:''}</tr>`)):empty('还没有课程，请添加课程或使用导入模板。'));}
function matrix(p,can){return head('毕业要求支撑矩阵',can?button('indicator','＋ 添加指标点','primary'):'')+`<div class="tip">H 强支撑 · M 中支撑 · L 弱支撑 · — 无支撑。每个指标点至少需要一门课程支撑。</div><div class="subsection">${!p.indicators.length?empty('暂无毕业要求指标点。'):table(['毕业要求指标点',...p.courses.map(c=>`${esc(c.code)}<br><small>${esc(c.name)}</small>`),...(can?['操作']:[])],p.indicators.map(i=>`<tr><td><strong>${esc(i.code)}</strong> · ${esc(i.name)}</td>${p.courses.map(c=>{const level=p.supports[i.id]?.[c.code]||'';return `<td>${can?`<select data-support="${i.id}" data-code="${esc(c.code)}" aria-label="${esc(i.code+' '+c.code+' 的支撑强度')}">${option('','—',level)}${options(['H','M','L'],level)}</select>`:esc(level||'—')}</td>`;}).join('')}${can?`<td>${button('delete-indicator','删除','link',`data-id="${i.id}"`)}</td>`:''}</tr>`),'matrix')}</div>`;}
function validationTab(result){return head('学分统计与规则校验',`<span class="pill ${result.issues.length?'bad':'ok'}">${result.issues.length?'发现 '+result.issues.length+' 项问题':'校验通过'}</span>`)+`<div class="tip ${result.issues.length?'bad':''}">${result.issues.length?'以下问题会阻止提交审核：<ol>'+result.issues.map(i=>`<li>${esc(i)}</li>`).join('')+'</ol>':`课程与支撑关系符合演示规则：总学分 ${rules.min}–${rules.max}，专业核心学分不少于 ${rules.core}。`}</div><div class="subsection">${table(['课程类别','学分'],Object.entries(result.stats.byCategory).map(([k,v])=>`<tr><td>${k}</td><td>${v}</td></tr>`))}</div>`;}
function timeline(items){return items.length?`<ol class="timeline">${items.map(e=>`<li><strong>${esc(e.action)}</strong>　${e.from!==e.to?`${status(e.from)} → `:''}${status(e.to)}<small>${esc(new Date(e.at).toLocaleString('zh-CN'))} · ${roles[e.role]} · ${esc(e.ref)}</small>${e.note?`<div>${esc(e.note)}</div>`:''}</li>`).join('')}</ol>`:empty('暂无记录。');}
function auditPage(){return `<section class="heading"><div><h1>审计日志</h1><p class="muted">查看角色、操作时间、状态变更和意见。</p></div></section>${panel(head('操作记录',`<small>${db.audit.length} 条</small>`)+timeline(db.audit))}`;}
function settingsPage(){return `<section class="heading"><div><h1>演示设置</h1><p class="muted">配置教务复核流程及学生端的样例归属。</p></div></section><div class="grid-two">${panel(head('审批配置')+`<label class="actions"><input id="second-review" type="checkbox" ${db.secondReview?'checked':''}> 学院通过后须由教务复核</label><p class="muted subsection">仅影响下一次学院审核通过的方案。</p>`)}${panel(head('学生档案')+`<form id="student-profile" class="stack"><div class="form-grid">${field('专业',select('major',options(majors,db.student.major)))}${field('适用年级',input('year',db.student.year,'number','min="2020" max="2050" required'))}</div><div><button class="btn primary">保存学生档案</button></div></form>`)}</div>${panel(head('重置样例数据')+`<p class="muted">清除当前浏览器中的演示修改，恢复预置版本。</p><div class="subsection">${button('reset','重置演示','danger')}</div>`)}`;}
function guide(){return `<section class="hero"><div><span class="eyebrow">DEMO WALKTHROUGH</span><h1>演示指南</h1><p>使用 2026 级软件工程 V2.0 样例草稿。更换角色时，点击右上角「退出」，再登录对应账号。</p></div></section>${panel(head('建议演示顺序')+`<ol class="compact-list"><li>登录「专业负责人」，在培养方案列表打开软件工程 2026 级 V2.0，查看课程清单和支撑矩阵。</li><li>点击「运行校验」，确认通过后点击「提交审核」。</li><li>登录「学院审核人」，点击「开始学院审核」，再点击「学院审核通过」。也可选择退回并填写理由。</li><li>登录「教务管理员」，依次执行「教务复核通过」和「发布方案」。同专业、同年级的旧发布版自动归档。</li><li>登录「学生」，查看自己的已发布方案并导出课程清单。</li><li>登录「系统管理员」可查看审计日志，或重置演示后重新走一遍。</li></ol>`)}`;}
function makePlan(p){ask(p?'复制为新版本':'新建培养方案',`<div class="form-grid">${p?field('沿用专业与年级',`<strong>${esc(title(p))}</strong>`,true):field('专业',select('major',options(majors,majors[0])))+field('适用年级',input('year',2026,'number','min="2020" max="2050" required'))}${field('变更说明',textarea('note','',true),true)}</div>`,'创建草稿',f=>{const major=p?.major||f.get('major'),year=p?.year||Number(f.get('year')),note=f.get('note').trim();if(!note)throw Error('请填写变更说明');const versions=db.plans.filter(v=>v.major===major&&v.year===year);if(versions.some(active))throw Error('该专业与年级已有未完成版本，请先处理该版本');const v=new PlanVersion({major,year,note,version:Math.max(0,...versions.map(v=>v.version))+1,courses:structuredClone(p?.courses||[]),indicators:structuredClone(p?.indicators||[]),supports:structuredClone(p?.supports||{})});db.plans.unshift(v);ApprovalService.record(db,v,role,p?'复制版本':'创建草稿',v.status,note);selected=v.id;page='detail';tab='courses';change('草稿已创建');});}
function editCourse(p,index){const c=p.courses[index]||{};ask(c.code?'编辑课程':'添加课程',`<div class="form-grid">${field(headers[0],input('code',c.code,'text','required maxlength="20"'))}${field(headers[1],input('name',c.name,'text','required maxlength="60"'))}${field(headers[2],select('category',options(categories,c.category)))}${field(headers[3],input('term',c.term??1,'number','required min="1" max="8"'))}${field(headers[4],input('credits',c.credits??2,'number','required min="0.5" max="10" step="0.5"'))}${field(headers[5],input('hours',c.hours??32,'number','required min="1" max="300"'))}${field(headers[6],select('type',options(['必修','选修'],c.type)))}</div>`,'保存课程',f=>{const item=fromRow(fields.map(k=>f.get(k).trim()));const errors=ValidationService.row(item);if(p.courses.some((x,i)=>i!==index&&x.code===item.code))errors.push('课程代码重复');if(errors.length)throw Error(errors.join('；'));if(c.code&&c.code!==item.code)Object.values(p.supports).forEach(map=>{if(map[c.code]){map[item.code]=map[c.code];delete map[c.code];}});if(Number.isInteger(index))p.courses[index]=item;else p.courses.push(item);change('课程已保存');});}
function download(name,data){const url=URL.createObjectURL(new Blob([CourseImportService.csv(data)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function importDialog(p){importJob=null;ask('导入课程',`<div class="stack"><p class="tip">请选择按模板填写的 UTF-8 CSV（可用 Excel 另存为 CSV UTF-8）。先逐行校验，再确认追加；不会覆盖已有课程。</p><div class="actions">${button('template','下载 CSV 模板')}</div>${field('课程文件',`<input id="csv-file" type="file" accept=".csv,text/csv" required>`)}<div id="preview" aria-live="polite"></div></div>`,'确认写入',()=>{if(!edit(p)||!importJob||importJob.some(x=>x.errors.length))throw Error('请先选择文件并确保所有行校验通过');p.courses.push(...importJob.map(x=>x.course));ApprovalService.record(db,p,role,'导入课程',p.status,`追加 ${importJob.length} 门课程`);change(`已导入 ${importJob.length} 门课程`);});dialog.querySelector('[type=submit]').disabled=true;}
async function preview(file,node){const target=$('#preview'), ok=dialog.querySelector('[type=submit]');importJob=null;ok.disabled=true;target.innerHTML='';if(!file)return;try{if(file.size>200000)throw Error('演示文件最多 200 KB');const data=CourseImportService.parse(await file.text(),current().courses);if(!node.isConnected||node.files[0]!==file||!dialog.open)return;importJob=data;const errors=data.filter(x=>x.errors.length).length;target.innerHTML=`<div class="tip ${errors?'bad':''}">${data.length} 行：${errors?`${errors} 行有错误，请修改文件后重选`:'校验通过，可确认写入'}</div><div class="scroll subsection" style="max-height:210px">${table(['行','代码','结果'],data.map(x=>`<tr><td>${x.row}</td><td>${esc(x.course.code)}</td><td>${x.errors.length?esc(x.errors.join('；')):'通过'}</td></tr>`))}</div>`;ok.disabled=!!errors;}catch(e){if(node.isConnected&&node.files[0]===file&&dialog.open)target.innerHTML=`<div class="tip bad">${esc(e.message)}</div>`;}}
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
 if (act==='open') {
   if (visible().some(plan=>plan.id===id)) {
     detailSource=page; selected=id; page='detail';
     tab=detailSource==='statistics'?'plan-statistics':'courses';
     render(); focusPage();
   }
   return;
 }
 if(act==='reset'&&role==='admin'){ask('重置演示数据','<p>本浏览器中的演示修改会被清除。确定重置？</p>','确认重置',()=>{db=seed();selected='';change('样例数据已恢复');},true);return;}
 if(act==='new'&&role==='owner'){makePlan();return;}
 if(!p)return;
 if (act==='tab') {
   const available=['courses','plan-statistics','matrix',...(role==='student'?[]:['validation','history'])];
   if (available.includes(b.dataset.tab)) {
     tab=b.dataset.tab; render(); $('[data-tab="'+tab+'"]').focus();
   }
   return;
 }
 if(act==='export'){download(`${title(p)}-${version(p)}-课程清单.csv`,[headers,...p.courses.map(c=>fields.map(k=>c[k]))]);return;}
 if(act==='copy'&&role==='owner'&&['PUBLISHED','ARCHIVED','DISABLED'].includes(p.status)){makePlan(p);return;}
 if(act==='approval'){
   const action=ApprovalService.actions(p,role).find(x=>x[0]===op);if(!action)return;
   if(op==='submit'&&ValidationService.validate(p).issues.length){tab='validation';render();notify('请先修正校验问题');return;}
   ask(action[1],`<div class="stack"><p>${esc(title(p))} · ${version(p)}</p>${op==='publish'?'<p class="tip">发布后内容只读，同专业、同年级的原发布版（如有）将自动归档。</p>':''}${field(op==='return'?'退回原因（必填）':'操作意见（选填）',textarea('note','',op==='return'))}</div>`,'确认'+action[1],f=>{ApprovalService.apply(db,p,role,op,f.get('note').trim());tab='history';change('操作已完成');});return;
 }
 if(!edit(p))return;
 if(act==='validate'){tab='validation';render();return;}
 if(act==='course'){editCourse(p,index===undefined?undefined:Number(index));return;}
 if(act==='delete-course'){const c=p.courses[Number(index)];ask('删除课程',`<p>确定删除 ${esc(c.name)} 及其支撑关系？</p>`,'确认删除',()=>{p.courses.splice(Number(index),1);Object.values(p.supports).forEach(map=>delete map[c.code]);change('课程已删除');},true);return;}
 if(act==='indicator'){ask('添加毕业要求指标点',`<div class="form-grid">${field('指标编号',input('code','','text','placeholder="例如 4.1" maxlength="20" required'))}${field('指标描述',textarea('name','',true),true)}</div>`,'保存指标',f=>{const code=f.get('code').trim(),name=f.get('name').trim();if(!/^\d{1,6}(\.\d{1,6})+$/.test(code)||!name)throw Error('请填写合法指标编号（如 4.1）及描述');if(p.indicators.some(i=>i.code===code))throw Error('指标编号已存在');p.indicators.push({id:uid(),code,name});change('指标点已添加');});return;}
 if(act==='delete-indicator'){ask('删除指标点','<p>确定删除该指标点及其支撑关系？</p>','确认删除',()=>{p.indicators=p.indicators.filter(i=>i.id!==id);delete p.supports[id];change('指标点已删除');},true);return;}
 if(act==='import'){importDialog(p);return;}
 if(act==='template')download('课程导入模板.csv',[headers,['SE410','软件质量保障','专业核心',5,2,32,'选修']]);
});
document.addEventListener('change',e=>{
 const control=e.target;
 if (control.closest('#login-form')) {$('#login-error').hidden=true; return;}
 if (!account) return;
 if (control.id==='second-review'&&role==='admin') {db.secondReview=control.checked; change('审批配置已保存'); return;}
 if (control.id==='csv-file') {preview(control.files[0],control); return;}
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
   const next=AuthService.login(values.username,values.password);
   if (!next) {
     form.elements.password.focus();
     const error=$('#login-error');
     error.textContent='账号或密码不正确，请核对演示账号。'; error.hidden=false;
     return;
   }
   setSession(next); render(); focusPage(); return;
 }
 if (!account) return;
 if (form.id==='filters') {filter={...values,q:values.q.trim()}; render();}
 if (form.id==='statistics-filters'&&role!=='student') {
   statsFilter=values; render(); $('#statistics-filters .primary').focus();
 }
 if (form.id==='student-profile'&&role==='admin') {
   db.student={major:values.major,year:Number(values.year)}; change('学生档案已保存');
 }
});
render();
})();
