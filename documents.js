(function (root) {
  'use strict';
  const {headers,fields,states,ValidationService,CourseImportService}=root.TPMS;
  const libraries=new Map();
  function load(path) {
    if (!libraries.has(path)) libraries.set(path,new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=path;
      script.onload=resolve;
      script.onerror=()=>{script.remove(); libraries.delete(path); reject(Error('文件组件加载失败，请重试'));};
      document.head.append(script);
    }));
    return libraries.get(path);
  }

  const workbookHeaders=[...headers,'先修要求'];
  const courseRows=courses=>[workbookHeaders,...courses.map(course=>[...fields.map(key=>course[key]),course.prerequisite??''])];

  async function xlsxBlob(rows,sheetName) {
    await load('vendor/exceljs.min.js');
    const workbook=new root.ExcelJS.Workbook();
    const worksheet=workbook.addWorksheet(sheetName,{views:[{state:'frozen',ySplit:1}]});
    worksheet.addRows(rows);
    worksheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};
    worksheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF6445D0'}};
    worksheet.columns.forEach((column,index)=>{column.width=[15,30,20,14,12,12,14,36][index]??18;});
    const data=await workbook.xlsx.writeBuffer();
    return new Blob([data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }

  async function importCourses(file,existing) {
    if (/\.csv$/i.test(file.name)) {
      if (file.size>200000) throw Error('CSV 最大 200 KB');
      return CourseImportService.parse(await file.text(),existing);
    }
    if (!/\.xlsx$/i.test(file.name)) throw Error('请选择 .xlsx 或 .csv 文件');
    if (file.size>2*1024*1024) throw Error('Excel 文件最大 2 MB');
    await load('vendor/exceljs.min.js');
    const workbook=new root.ExcelJS.Workbook();
    try {await workbook.xlsx.load(await file.arrayBuffer());}
    catch {throw Error('无法读取 Excel 文件，请使用系统模板另存为 .xlsx');}
    const worksheet=workbook.worksheets[0];
    if (!worksheet||worksheet.rowCount>201) throw Error('请在第一张工作表提供表头和 1–200 行课程');
    const values=worksheet.getSheetValues();
    const width=values[1]?.length-1;
    const rows=[], lineNumbers=[], invalidCells=new Set();
    for (let index=1;index<values.length;index++) {
      const row=values[index];
      if (!row || !row.some(value=>value!=null&&String(value).trim())) continue;
      const size=Math.max(width,row.length-1);
      rows.push(Array.from({length:size},(_,column)=>{
        const cell=row[column+1];
        if (cell==null) return '';
        if (typeof cell==='number'||typeof cell==='string') return cell;
        invalidCells.add(index);
        return '';
      }));
      lineNumbers.push(index);
    }
    if(lineNumbers[0]!==1) throw Error('请将模板表头放在第一行');
    return CourseImportService.validateRows(rows,existing).map((item,index)=>{
      const row=lineNumbers[index+1];
      const errors=invalidCells.has(row)?[...item.errors,'单元格仅支持文本或数字，请将公式另存为值']:item.errors;
      return {...item,row,errors};
    });
  }

  async function pdfBlob(plan) {
    await load('vendor/jspdf.umd.min.js');
    const pdf=new root.jspdf.jsPDF({unit:'mm',format:'a4',compress:true});
    const canvas=document.createElement('canvas');
    canvas.width=1240; canvas.height=1754;
    const ctx=canvas.getContext('2d');
    const font=(size=27,bold=false)=>{ctx.font=(bold?'600 ':'')+size+'px "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';};
    let y=0, page=0;
    const margin=82, width=1076, bottom=1630;
    const ink='#211d30', purple='#5034a8';
    function start() {
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle=purple;ctx.fillRect(margin,70,width,7);
      font(22);ctx.fillText('专业培养计划管理系统',margin,120);
      ctx.fillStyle=ink;font(45,true);ctx.fillText(page?'培养方案摘要（续）':'培养方案摘要',margin,190);
      y=240;
    }
    function flush() {
      ctx.fillStyle='#625c73';font(21);ctx.fillText('第 '+(page+1)+' 页',margin,1695);
      if (page) pdf.addPage();
      pdf.addImage(canvas,'PNG',0,0,210,297,undefined,'FAST');
      page++;
    }
    function wrap(value,max) {
      const lines=[];
      for(const paragraph of String(value??'').split('\n')) {
        let line='';
        for(const letter of paragraph) {
          if (line&&ctx.measureText(line+letter).width>max) {lines.push(line);line='';}
          line+=letter;
        }
        lines.push(line);
      }
      return lines;
    }
    function block(value,{size=27,bold=false,color=ink,gap=13}={}) {
      font(size,bold);
      for(const line of wrap(value,width)) {
        if(y+size>bottom) {flush();start();font(size,bold);}
        ctx.fillStyle=color;ctx.fillText(line,margin,y+size);
        y+=size+12;
      }
      y+=gap;
    }
    start();
    const {stats}=ValidationService.validate(plan);
    block(plan.major+' · '+plan.year+' 级 · V'+plan.version+'.0',{size:34,bold:true});
    block('版本状态  '+states[plan.status]);
    block('变更说明  '+(plan.note||'—'));
    block('总学分 '+stats.total+'　必修 '+stats.required+'　选修 '+stats.elective+'　总学时 '+stats.hours);
    block('类别学分  '+Object.entries(stats.byCategory).map(([label,value])=>label+' '+value).join('　'));
    block('毕业要求支撑覆盖  '+stats.covered+' / '+stats.indicators);
    block('课程清单',{size:32,bold:true,color:purple});
    if (!plan.courses.length) block('暂无课程');
    for (const course of plan.courses) {
      if(y+180>bottom) {flush();start();block('课程清单（续）',{size:32,bold:true,color:purple});}
      block(course.code+'  '+course.name,{bold:true,gap:3});
      block(course.category+'　'+course.type+'　第 '+course.term+' 学期　'+course.credits+' 学分 / '+course.hours+' 学时',{size:23,gap:course.prerequisite?2:11});
      if(course.prerequisite) block('先修要求  '+course.prerequisite,{size:23});
    }
    flush();
    return pdf.output('blob');
  }

  root.TPMS.Documents={courseRows,xlsxBlob,importCourses,pdfBlob};
})(globalThis);
