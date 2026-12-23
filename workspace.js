(function (root) {
  'use strict';
  const {roles,demoAccounts,demoPassword,majors,states,fields,uid,ValidationService,PlanVersion,ApprovalService}=root.TPMS;
  const workflowStates=['SUBMITTED','COLLEGE_REVIEWING','TEACHING_REVIEWING','APPROVED'];
  const courseFields=[...fields,'prerequisite'];
  const text=value=>String(value??'').trim();

  function migrate(db) {
    db.colleges ??= [{id:'computing',name:'计算机学院'}];
    db.majors ??= [...new Set([...majors,...db.plans.map(plan=>plan.major),db.student?.major].filter(Boolean))]
      .map((name,index)=>({id:'major-'+index,name,collegeId:db.colleges[0].id}));
    db.accounts ??= demoAccounts.map(({username,role,name})=>({username,role,name,enabled:true,
      collegeId:'',majorId:role==='student'?db.majors.find(major=>major.name===db.student?.major)?.id??'':'',
      year:role==='student'?db.student?.year??2026:null}));
    if (!db.catalog) {
      const libraryExamples=[{code:'SE410',name:'软件质量保障',category:'专业核心',term:5,credits:2,hours:32,type:'选修',prerequisite:'程序设计基础'},
        {code:'CS310',name:'数据库系统',category:'专业基础',term:4,credits:3,hours:48,type:'必修',prerequisite:'程序设计基础'}];
      const records=db.plans.flatMap(plan=>plan.courses).filter(course=>!ValidationService.row(course).length).reverse();
      db.catalog=[...new Map([...libraryExamples,...records].map(course=>[course.code,{...course,prerequisite:course.prerequisite??''}])).values()];
    }
    return db;
  }

  function lookup(db,username) {
    return db.accounts.find(account=>account.enabled&&account.username===text(username).toLowerCase())??null;
  }

  function login(db,username,password) {
    return password===demoPassword?lookup(db,username):null;
  }

  function inScope(db,account,major) {
    const record=db.majors.find(item=>item.name===major);
    return (!account.majorId||record?.id===account.majorId) && (!account.collegeId||record?.collegeId===account.collegeId);
  }

  function visible(db,account,plan) {
    if (!account?.enabled) return false;
    if (!inScope(db,account,plan.major)) return false;
    if (account.role!=='student') return true;
    const major=db.majors.find(item=>item.id===account.majorId);
    return !!major && PlanVersion.visible(plan,'student',{major:major.name,year:account.year});
  }

  function audit(db,actor,action,ref,note='',planId) {
    db.audit.unshift({at:new Date().toISOString(),role:actor.role,actor:actor.username,action,ref,note,planId});
  }

  function requireAdmin(db,actor) {
    if (lookup(db,actor?.username)?.role!=='admin') throw Error('此操作仅限系统管理员');
  }

  function saveCollege(db,actor,id,data) {
    requireAdmin(db,actor);
    const name=text(data.name);
    if (!name||name.length>50) throw Error('请输入 1–50 字的学院名称');
    if (db.colleges.some(item=>item.name===name&&item.id!==id)) throw Error('学院名称已存在');
    const existing=db.colleges.find(item=>item.id===id);
    if (existing) existing.name=name;
    else db.colleges.push({id:uid(),name});
    audit(db,actor,existing?'编辑学院':'新增学院',name);
  }

  function deleteCollege(db,actor,id) {
    requireAdmin(db,actor);
    const item=db.colleges.find(college=>college.id===id);
    if (!item) throw Error('学院不存在');
    if (db.majors.some(major=>major.collegeId===id)||db.accounts.some(account=>account.collegeId===id)) {
      throw Error('请先转移该学院下的专业及账号授权');
    }
    db.colleges=db.colleges.filter(college=>college.id!==id);
    audit(db,actor,'删除学院',item.name);
  }

  function saveMajor(db,actor,id,data) {
    requireAdmin(db,actor);
    const name=text(data.name), collegeId=text(data.collegeId);
    if (!name||name.length>50) throw Error('请输入 1–50 字的专业名称');
    if (!db.colleges.some(college=>college.id===collegeId)) throw Error('请选择有效学院');
    if (db.majors.some(item=>item.name===name&&item.id!==id)) throw Error('专业名称已存在');
    const existing=db.majors.find(item=>item.id===id);
    if (existing) {
      if (existing.collegeId!==collegeId) {
        for (const account of db.accounts.filter(account=>account.majorId===id&&account.collegeId)) account.collegeId=collegeId;
      }
      for (const plan of db.plans.filter(plan=>plan.major===existing.name)) plan.major=name;
      if (db.student?.major===existing.name) db.student.major=name;
      Object.assign(existing,{name,collegeId});
    } else db.majors.push({id:uid(),name,collegeId});
    audit(db,actor,existing?'编辑专业':'新增专业',name);
  }

  function deleteMajor(db,actor,id) {
    requireAdmin(db,actor);
    const item=db.majors.find(major=>major.id===id);
    if (!item) throw Error('专业不存在');
    if (db.plans.some(plan=>plan.major===item.name)||db.accounts.some(account=>account.majorId===id)) {
      throw Error('该专业有关联的培养方案或账号授权');
    }
    db.majors=db.majors.filter(major=>major.id!==id);
    audit(db,actor,'删除专业',item.name);
  }

  function saveAccount(db,actor,id,data) {
    requireAdmin(db,actor);
    const existing=db.accounts.find(account=>account.username===id);
    const username=existing?.username??text(data.username).toLowerCase();
    const name=text(data.name), role=text(data.role), enabled=!!data.enabled;
    let majorId=text(data.majorId), collegeId=text(data.collegeId);
    const year=role==='student'?Number(data.year):null;
    if (!/^[a-z][a-z0-9_-]{2,23}$/.test(username)) throw Error('账号需为 3–24 位，以英文字母开头');
    if (!name||name.length>50||!Object.hasOwn(roles,role)) throw Error('请输入显示名称并选择角色');
    if (!existing&&db.accounts.some(account=>account.username===username)) throw Error('账号已存在');
    if (username===actor.username&&(!enabled||role!=='admin')) throw Error('当前登录的管理员须保持启用及管理员角色');
    if (role==='admin') { majorId=''; collegeId=''; }
    const major=db.majors.find(item=>item.id===majorId);
    if (majorId&&!major) throw Error('请选择有效专业');
    if (collegeId&&!db.colleges.some(college=>college.id===collegeId)) throw Error('请选择有效学院');
    if (major&&collegeId&&major.collegeId!==collegeId) throw Error('专业须属于所选学院');
    if (role==='student'&&(!major||!Number.isInteger(year)||year<2020||year>2050)) throw Error('学生账号须指定专业及有效年级');
    const record={username,name,role,enabled,majorId,collegeId,year};
    if (existing) Object.assign(existing,record);
    else db.accounts.push(record);
    audit(db,actor,existing?'更新账号与授权':'新增账号',username,roles[role]+(enabled?' · 启用':' · 停用'));
  }

  function deleteAccount(db,actor,username) {
    requireAdmin(db,actor);
    if (actor.username===username) throw Error('当前登录的管理员不能删除自己的账号');
    db.accounts=db.accounts.filter(account=>account.username!==username);
    audit(db,actor,'删除账号',username);
  }

  function draftWrite(db,account,plan) {
    return visible(db,account,plan)&&PlanVersion.editable(plan,account.role);
  }

  function saveCourse(db,actor,code,value) {
    if (!['admin','teacher'].includes(actor?.role)||!actor.enabled) throw Error('此角色没有课程库维护权限');
    const errors=ValidationService.row(value);
    if (db.catalog.some(course=>course.code===value.code&&course.code!==code)) errors.push('课程代码已存在');
    if (errors.length) throw Error(errors.join('；'));
    const index=db.catalog.findIndex(course=>course.code===code);
    if (index>=0) db.catalog[index]={...value};
    else db.catalog.push({...value});
    audit(db,actor,index>=0?'编辑课程库':'新增课程库',value.code);
  }

  function deleteCourse(db,actor,code) {
    if (!['admin','teacher'].includes(actor?.role)||!actor.enabled) throw Error('此角色没有课程库维护权限');
    db.catalog=db.catalog.filter(course=>course.code!==code);
    audit(db,actor,'删除课程库课程',code);
  }

  function addCatalogCourse(db,account,plan,code,term) {
    if (!draftWrite(db,account,plan)) throw Error('当前方案不可编辑');
    const selected=db.catalog.find(course=>course.code===code);
    if (!selected||plan.courses.some(course=>course.code===code)) throw Error('课程不存在或已加入本方案');
    const course={...selected,term:Number(term),sourceCode:code};
    const errors=ValidationService.row(course);
    if (errors.length) throw Error(errors.join('；'));
    plan.courses.push(course);
  }

  function compareVersions(base,target) {
    if (base.major!==target.major||base.year!==target.year||base.id===target.id) throw Error('请选择同专业、同年级的两个版本');
    const before=new Map(base.courses.map(course=>[course.code,course]));
    const after=new Map(target.courses.map(course=>[course.code,course]));
    const added=[...after.values()].filter(course=>!before.has(course.code));
    const removed=[...before.values()].filter(course=>!after.has(course.code));
    const changed=[];
    for (const [code,oldCourse] of before) {
      const newCourse=after.get(code);
      if (!newCourse) continue;
      const changes=courseFields.slice(1).filter(key=>(oldCourse[key]??'')!==(newCourse[key]??''));
      if (changes.length) changed.push({code,before:oldCourse,after:newCourse,changes});
    }
    return {added,removed,changed,baseStats:ValidationService.validate(base).stats,targetStats:ValidationService.validate(target).stats};
  }

  function workbench(db,account) {
    const plans=db.plans.filter(plan=>visible(db,account,plan));
    const pending=plans.filter(plan=>{
      if (account.role==='owner') return plan.status==='RETURNED';
      return workflowStates.includes(plan.status)&&ApprovalService.actions(plan,account.role).length;
    });
    const handled=plans.flatMap(plan=>plan.history.filter(event=>event.actor===account.username || (!event.actor&&event.role===account.role&&account.username===account.role))
      .filter(event=>event.from!==event.to).map(event=>({plan,event})))
      .sort((a,b)=>b.event.at.localeCompare(a.event.at));
    const tracking=plans.filter(plan=>plan.status!=='DRAFT');
    const updates=tracking.flatMap(plan=>plan.history.filter(event=>event.from!==event.to).map(event=>({plan,event})))
      .sort((a,b)=>b.event.at.localeCompare(a.event.at)).slice(0,8);
    return {pending,handled,tracking,updates};
  }

  Object.assign(root.TPMS,{Workspace:{migrate,lookup,login,inScope,visible,audit,saveCollege,deleteCollege,saveMajor,deleteMajor,
    saveAccount,deleteAccount,draftWrite,saveCourse,deleteCourse,addCatalogCourse,compareVersions,workbench}});
})(globalThis);
