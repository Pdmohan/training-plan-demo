(function (root) {
  'use strict';
  const roles = { owner:'专业负责人', college:'学院审核人', office:'教务管理员', teacher:'课程负责人 / 教师', admin:'系统管理员', student:'学生' };
  const demoAccounts = Object.keys(roles).map(role => ({username:role, role, name:roles[role]}));
  const demoPassword = 'demo2026';
  // Public sample accounts for the static demonstration.
  class AuthService {
    static account(username) { return demoAccounts.find(account => account.username===username) || null; }
    static login(username,password) {
      const account=this.account(String(username).trim().toLowerCase());
      return account && password===demoPassword ? account : null;
    }
  }
  const states = { DRAFT:'草稿', SUBMITTED:'已提交', COLLEGE_REVIEWING:'学院审核中', TEACHING_REVIEWING:'教务复核中', APPROVED:'已批准', PUBLISHED:'已发布', RETURNED:'已退回', ARCHIVED:'已归档', DISABLED:'已停用' };
  const categories = ['公共基础','专业基础','专业核心','实践教学'];
  const majors = ['软件工程','计算机科学与技术','数据科学与大数据技术'];
  const rules = { min:12, max:24, core:4 };
  const sample = [
    ['GE101','大学英语','公共基础',1,2,32,'必修'],['CS101','程序设计基础','专业基础',1,3,48,'必修'],
    ['SE201','软件工程导论','专业核心',3,3,48,'必修'],['SE202','Web 应用开发','专业核心',4,2,32,'选修'],
    ['SE301','软件项目实训','实践教学',6,3,64,'必修']
  ];
  const fields = ['code','name','category','term','credits','hours','type'];
  const headers = ['课程代码','课程名称','课程类别','开课学期','学分','学时','修读性质'];
  const fromRow = row => Object.fromEntries(fields.map((key,i)=>[key,[3,4,5].includes(i) && row[i] !== '' ? Number(row[i]) : row[i]]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,9);
  const active = plan => ['DRAFT','RETURNED','SUBMITTED','COLLEGE_REVIEWING','TEACHING_REVIEWING','APPROVED'].includes(plan.status);
  class PlanVersion {
    constructor({major=majors[0],year=2026,version=1,note='',courses=[],indicators=[],supports={}}={}) {
      Object.assign(this,{id:uid(),major,year,version,note,courses,indicators,supports,status:'DRAFT',history:[]});
    }
    static editable(plan,role) { return role==='owner' && plan.status==='DRAFT'; }
    static visible(plan,role,student) { return role!=='student' || (plan.status==='PUBLISHED' && plan.major===student.major && plan.year===student.year); }
  }
  class ValidationService {
    static row(c) {
      const issues=[];
      if (!/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(c.code)) issues.push('课程代码须为 2–20 位大写字母、数字或连字符');
      if (!c.name || c.name.length>60) issues.push('请填写课程名称（最多 60 字）');
      if (!categories.includes(c.category)) issues.push('课程类别无效');
      if (!Number.isInteger(c.term) || c.term<1 || c.term>8) issues.push('学期须为 1–8 的整数');
      if (!Number.isFinite(c.credits) || c.credits<0.5 || c.credits>10 || !Number.isInteger(c.credits*2)) issues.push('学分须为 0.5–10，步长 0.5');
      if (!Number.isInteger(c.hours) || c.hours<1 || c.hours>300) issues.push('学时须为 1–300 的整数');
      if (!['必修','选修'].includes(c.type)) issues.push('修读性质须为必修或选修');
      if (c.prerequisite!=null && (typeof c.prerequisite!=='string'||c.prerequisite.length>150)) issues.push('先修要求最多 150 字');
      return issues;
    }
    static validate(plan,limits=rules) {
      const {issues,stats}=PlanStatisticsService.calculate(plan);
      if (stats.total<limits.min || stats.total>limits.max) issues.push(`总学分为 ${stats.total}，要求 ${limits.min}–${limits.max} 学分（演示规则）`);
      if (stats.byCategory['专业核心']<limits.core) issues.push(`专业核心课程至少 ${limits.core} 学分（演示规则）`);
      if (!stats.indicators) issues.push('请至少添加一个毕业要求指标点');
      stats.uncovered.forEach(i=>issues.push(`${i.code} ${i.name}：未关联支撑课程`));
      return {issues,stats};
    }
  }
  class PlanStatisticsService {
    static calculate(plan) {
      const issues=[], codes=new Set(), validCodes=new Set();
      const stats={total:0,hours:0,required:0,elective:0,courses:0,
        byCategory:Object.fromEntries(categories.map(c=>[c,0])),
        byTerm:Array.from({length:8},(_,index)=>({term:index+1,credits:0,hours:0,courses:0})),
        indicators:plan.indicators.length,covered:0,uncovered:[]};
      for (const c of plan.courses) {
        const errors=ValidationService.row(c);
        if (codes.has(c.code)) errors.push('课程代码重复');
        codes.add(c.code);
        if (errors.length) { issues.push(...errors.map(e=>`${c.code || '未命名课程'}：${e}`)); continue; }
        stats.total+=c.credits;stats.hours+=c.hours;stats.byCategory[c.category]+=c.credits;
        stats[c.type==='必修'?'required':'elective']+=c.credits;
        stats.courses++;
        validCodes.add(c.code);
        const term=stats.byTerm[c.term-1];
        term.credits+=c.credits; term.hours+=c.hours; term.courses++;
      }
      stats.uncovered=plan.indicators.filter(i=>!
        Object.entries(plan.supports[i.id] ?? {}).some(([code,level])=>validCodes.has(code) && ['H','M','L'].includes(level))
      );
      stats.covered=stats.indicators-stats.uncovered.length;
      return {issues,stats};
    }
    static summarize(plans) {
      const rows=plans.map(plan=>({plan,...ValidationService.validate(plan)}));
      const byStatus=Object.fromEntries(Object.keys(states).map(s=>[s,0]));
      const byMajor=Object.fromEntries([...new Set([...majors,...plans.map(plan=>plan.major)])].map(m=>[m,0]));
      const byCategory=Object.fromEntries(categories.map(c=>[c,0]));
      const byTerm=Array.from({length:8},(_,index)=>({term:index+1,credits:0,hours:0,courses:0}));
      const result={rows,byStatus,byMajor,byCategory,byTerm,total:0,hours:0,required:0,elective:0,courses:0,indicators:0,covered:0,passed:0};
      for (const {plan,stats,issues} of rows) {
        byStatus[plan.status]++;
        byMajor[plan.major]=(byMajor[plan.major]||0)+1;
        for (const key of ['total','hours','required','elective','courses','indicators','covered']) result[key]+=stats[key];
        for (const key of categories) byCategory[key]+=stats.byCategory[key];
        stats.byTerm.forEach((term,index)=>{
          for (const key of ['credits','hours','courses']) byTerm[index][key]+=term[key];
        });
        if (!issues.length) result.passed++;
      }
      return result;
    }
  }
  class ApprovalService {
    static actions(plan, role) {
      const set = {
        owner:{DRAFT:[['submit','提交审核']],RETURNED:[['reopen','修改退回方案']]},
        college:{SUBMITTED:[['start','开始学院审核'],['return','退回']],COLLEGE_REVIEWING:[['pass','学院审核通过'],['return','退回']]},
        office:{TEACHING_REVIEWING:[['pass','教务复核通过'],['return','退回']],APPROVED:[['publish','发布方案']],PUBLISHED:[['archive','归档'],['disable','停用']]}
      };
      return set[role]?.[plan.status] || [];
    }
    static apply(db,plan,role,op,note='',actor) {
      const item=this.actions(plan,role).find(([key])=>key===op);
      if (!item) throw Error('当前角色或状态不允许此操作');
      if (op==='return' && !note.trim()) throw Error('请填写退回原因');
      if (op==='submit' && ValidationService.validate(plan).issues.length) throw Error('存在校验问题，修正后才能提交');
      const next={submit:'SUBMITTED',start:'COLLEGE_REVIEWING',pass:plan.status==='COLLEGE_REVIEWING' && db.secondReview?'TEACHING_REVIEWING':'APPROVED',return:'RETURNED',reopen:'DRAFT',publish:'PUBLISHED',archive:'ARCHIVED',disable:'DISABLED'}[op];
      if (op==='publish') db.plans.filter(p=>p.id!==plan.id && p.major===plan.major && p.year===plan.year && p.status==='PUBLISHED').forEach(p=>this.record(db,p,role,'被新版替换，自动归档','ARCHIVED',`新版本 V${plan.version}.0`,actor));
      this.record(db,plan,role,item[1],next,note,actor);
    }
    static record(db,plan,role,action,next=plan.status,note='',actor) {
      const event={at:new Date().toISOString(),role,actor,planId:plan.id,action,from:plan.status,to:next,note,ref:`${plan.major} · ${plan.year}级 · V${plan.version}.0`};
      plan.status=next;plan.history.unshift(event);db.audit.unshift(event);
    }
  }
  class CourseImportService {
    static parse(text,existing) {
      const source=text.replace(/^\uFEFF/,'');
      if(source.length>200000) throw Error('演示文件最多 200 KB');
      const rows=[];let row=[], field='', quoted=false, closed=false;
      const flush=()=>{row.push(field.trim());if(row.some(Boolean)) rows.push(row);row=[];field='';closed=false;};
      for(let i=0;i<source.length;i++) {
        const ch=source[i];
        if (quoted) { if(ch==='"' && source[i+1]==='"') {field+='"';i++;} else if(ch==='"'){quoted=false;closed=true;} else field+=ch; }
        else if(ch===',' || ch==='\r' || ch==='\n') { if(ch===','){row.push(field.trim());field='';closed=false;} else {if(ch==='\r'&&source[i+1]==='\n') i++;flush();} }
        else if(ch==='"' && field==='' && !closed) quoted=true;
        else if(ch==='"' || closed) throw Error('CSV 引号格式错误');
        else field+=ch;
      }
      if(quoted) throw Error('CSV 引号未闭合');flush();
      return this.validateRows(rows,existing);
    }
    static validateRows(rows,existing) {
      const baseWidth=headers.length, fullHeaders=[...headers,'先修要求'];
      const withPrerequisite=rows[0]?.join(',')===fullHeaders.join(',');
      if(!withPrerequisite&&rows[0]?.join(',')!==headers.join(',')) throw Error('表头与模板不一致，请下载模板');
      if(rows.length<2 || rows.length>201) throw Error('请提供 1–200 行课程');
      const codes=new Set(existing.map(c=>c.code));
      return rows.slice(1).map((values,index)=>{
        const r=Array.from(values,value=>String(value??'').trim());
        const course={...fromRow(r),prerequisite:withPrerequisite?r[baseWidth]:''};
        const errors=r.length!==(withPrerequisite?baseWidth+1:baseWidth)?['列数不正确']:ValidationService.row(course);
        if(codes.has(course.code)) errors.push('课程代码已存在或文件中重复');
        codes.add(course.code);
        return {row:index+2,course,errors};
      });
    }
    static csv(rows) { return '\uFEFF'+rows.map(r=>r.map(v=>{const t=String(v??'');return '"'+(/^[\s]*[=+\-@\t\r]/.test(t)?"'"+t:t).replaceAll('"','""')+'"';}).join(',')).join('\r\n'); }
  }
  function seed() {
    const indicators=[{id:'i1',code:'1.1',name:'运用编程与计算基础解决问题'},{id:'i2',code:'2.1',name:'分析需求并设计软件解决方案'},{id:'i3',code:'3.1',name:'在团队中实施并验证软件项目'}];
    const supports={i1:{CS101:'H',SE201:'M'},i2:{SE201:'H',SE202:'M'},i3:{GE101:'L',SE301:'H'}};
    const create=(major,year,version,note)=>new PlanVersion({major,year,version,note,courses:sample.map(fromRow),indicators:structuredClone(indicators),supports:structuredClone(supports)});
    const draft=create(majors[0],2026,2,'更新专业核心课程安排和毕业要求支撑关系。');
    const published=create(majors[0],2026,1,'2026 级初始发布版。');
    const review=create(majors[1],2026,1,'已完成编制，等待学院审核。');
    const archive=create(majors[0],2025,1,'上一届历史样例。');
    const db={plans:[draft,review,published,archive],audit:[],secondReview:true,student:{major:majors[0],year:2026}};
    ApprovalService.record(db,archive,'office','历史版本归档','ARCHIVED');
    ApprovalService.record(db,published,'office','发布方案','PUBLISHED');
    ApprovalService.record(db,review,'owner','提交审核','SUBMITTED');
    ApprovalService.record(db,draft,'owner','创建草稿');
    return db;
  }
  root.TPMS={roles,demoAccounts,demoPassword,AuthService,states,categories,majors,rules,fields,headers,fromRow,uid,active,PlanVersion,ValidationService,PlanStatisticsService,ApprovalService,CourseImportService,seed};
})(globalThis);
