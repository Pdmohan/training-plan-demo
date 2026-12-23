const {test}=require('node:test');
const a=require('node:assert/strict');
require('./domain.js');
require('./workspace.js');
const {seed,PlanVersion,ApprovalService:S,ValidationService:V,CourseImportService:I,headers}=TPMS;
const {AuthService,PlanStatisticsService}=TPMS;
const {Workspace:W}=TPMS;

test('existing plans migrate and account scope controls lists and drafts',()=>{
 const db=W.migrate(seed()), admin=W.lookup(db,'admin');
 const major=db.majors[0];
 W.saveAccount(db,admin,null,{username:'new_owner',name:'负责人',role:'owner',majorId:major.id,enabled:true});
 const user=W.login(db,'new_owner','demo2026');
 a.equal(W.visible(db,user,db.plans[0]),true);
 a.equal(W.visible(db,user,db.plans[1]),false);
 a.equal(W.draftWrite(db,user,db.plans[2]),false);
 a.throws(()=>W.deleteMajor(db,admin,major.id),/关联/);
 W.saveAccount(db,admin,user.username,{...user,enabled:false});
 a.equal(W.login(db,user.username,'demo2026'),null);
});

test('course library copies into a draft and compares course changes by code',()=>{
 const db=W.migrate(seed()), [draft,,published]=db.plans;
 W.addCatalogCourse(db,W.lookup(db,'owner'),draft,'SE410',7);
 const reference=db.catalog.find(course=>course.code==='SE410');
 W.saveCourse(db,W.lookup(db,'teacher'),reference.code,{...reference,credits:3});
 draft.courses[2].term=4;
 draft.courses.splice(3,1);
 const diff=W.compareVersions(published,draft);
 a.deepEqual(diff.added.map(course=>[course.code,course.credits,course.term]),[['SE410',2,7]]);
 a.deepEqual(diff.removed.map(course=>course.code),['SE202']);
 a.deepEqual(diff.changed.map(item=>[item.code,item.changes]),[['SE201',['term']]]);
 a.equal(diff.baseStats.total,diff.targetStats.total);
});

test('approval workbench moves a handled item to the next role',()=>{
 const db=W.migrate(seed()), [plan]=db.plans;
 const college=W.lookup(db,'college'), office=W.lookup(db,'office');
 S.apply(db,plan,'owner','submit','','owner');
 a.ok(W.workbench(db,college).pending.includes(plan));
 S.apply(db,plan,'college','start','','college');
 S.apply(db,plan,'college','pass','','college');
 a.equal(W.workbench(db,college).pending.includes(plan),false);
 a.equal(W.workbench(db,college).handled.filter(item=>item.plan===plan).length,2);
 a.ok(W.workbench(db,office).pending.includes(plan));
});

test('demo login resolves the account role only for matching credentials',()=>{
 a.equal(AuthService.login(' OWNER ','demo2026').role,'owner');
 a.equal(AuthService.login('student','demo2026').role,'student');
 a.equal(AuthService.login('owner','incorrect'),null);
 a.equal(AuthService.login('unknown','demo2026'),null);
});

test('statistics and validation share the same per-version calculation',()=>{
 const [plan]=seed().plans;
 plan.courses.push({...plan.courses[0]}, {...plan.courses[1],code:'SE999',term:9});
 plan.supports.i1={SE999:'H'};
 const {issues,stats}=V.validate(plan);
 a.equal(stats.total,13); a.equal(stats.hours,224); a.equal(stats.courses,5);
 a.deepEqual(stats.byCategory,{'公共基础':2,'专业基础':3,'专业核心':5,'实践教学':3});
 a.deepEqual(stats.byTerm[0],{term:1,credits:5,hours:80,courses:2});
 a.equal(stats.required,11); a.equal(stats.elective,2);
 a.equal(stats.covered,2); a.deepEqual(stats.uncovered.map(i=>i.code),['1.1']);
 a.equal(issues.length,3);
 const summary=PlanStatisticsService.summarize([plan,...seed().plans.slice(1)]);
 a.equal(summary.rows.length,4); a.equal(summary.courses,20); a.equal(summary.total,52);
 a.equal(summary.byStatus.PUBLISHED,1); a.equal(summary.byTerm[0].credits,20);
 a.equal(summary.passed,3); a.equal(summary.covered,11); a.equal(summary.indicators,12);
 a.deepEqual(PlanStatisticsService.summarize([]).rows,[]);
});
test('valid draft progresses through both reviews and retires the previous published version',()=>{
 const db=seed(),[p,,old]=db.plans;
 a.equal(V.validate(p).stats.total,13);a.deepEqual(V.validate(p).issues,[]);
 a.throws(()=>S.apply(db,p,'student','submit'),/不允许/);
 for(const [role,op,state] of [['owner','submit','SUBMITTED'],['college','start','COLLEGE_REVIEWING'],['college','pass','TEACHING_REVIEWING'],['office','pass','APPROVED'],['office','publish','PUBLISHED']]){S.apply(db,p,role,op);a.equal(p.status,state);}
 a.equal(old.status,'ARCHIVED'); a.equal(PlanVersion.editable(p,'owner'),false);
 a.deepEqual(db.plans.filter(v=>PlanVersion.visible(v,'student',db.student)).map(v=>v.id),[p.id]);
 S.apply(db,p,'office','disable');a.equal(PlanVersion.visible(p,'student',db.student),false);
});
test('return reason, reopen and bypass optional secondary review',()=>{
 const db=seed(),p=db.plans[0];db.secondReview=false;
 S.apply(db,p,'owner','submit');a.throws(()=>S.apply(db,p,'college','return'),/原因/);
 S.apply(db,p,'college','return','需要修改');S.apply(db,p,'owner','reopen');a.equal(p.status,'DRAFT');
 p.supports={};a.throws(()=>S.apply(db,p,'owner','submit'),/校验/);
 p.supports=seed().plans[0].supports; S.apply(db,p,'owner','submit');S.apply(db,p,'college','start');S.apply(db,p,'college','pass');a.equal(p.status,'APPROVED');
});
test('CSV validates row content and duplicate codes before write',()=>{
 const p=seed().plans[0], row=['SE410','质量,保障','专业核心',5,2,32,'选修'];
 const data=I.parse(I.csv([headers,row,row,['GE101','重复课程','公共基础',10,1,16,'必修']]),p.courses);
 a.equal(data[0].course.name,row[1]);a.deepEqual(data[0].errors,[]);a.equal(data[1].errors.length,1);a.equal(data[2].errors.length,2);a.equal(p.courses.length,5);
 a.throws(()=>I.parse('错误表头',[]),/表头/);
});
