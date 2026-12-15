/* 週報草稿（W49 定稿寫法，2026-12-15）：GES/080、招募人力、TPLH、第三方、自動派單、D25、SSSG 七段，
 * 每段「差異數字 → 差異原因 → 改善行動 → 目標」。純計算，不碰畫面；缺資料一律寫「—」，不補 0。 */
(function(root,factory){const node=typeof module!=='undefined'&&module.exports;
  const api=node?factory(require('./ops-insights.js'),require('./weekly-suggest.js')):factory(root.OpsInsights,root.WeeklySuggest);
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WeeklyBrief=api;
})(typeof window!=='undefined'?window:globalThis,function(I,G){
  'use strict';
  const VERSION=4,AUTO_TARGET=.4,TRIAL_HOURS=[[14,16],[20,22]],MIN_STORE=20,SMALL=10;
  // stored：各段存在哪一列；招募人力、自動派單沒有自己的 metric_key，存在 conclusion 列的 JSON（不動資料庫）
  const SECTIONS=[['feedback','GES/080'],['recruit','招募人力'],['tplh','TPLH'],['fa','第三方'],
    ['dispatch','自動派單'],['d25','D25'],['sstg','SSSG']].map(([key,label])=>({key,label}));
  const OWN_ROW=new Set(['feedback','tplh','fa','d25','sstg']),ACTION_KEYS=['tplh','fa','d25','sstg'];
  const FIELDS=['issue','root_cause','action_plan','target'];
  const known=v=>typeof v==='number'&&Number.isFinite(v);
  const fixed=(v,d=1)=>known(v)?v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
  const int=v=>known(v)?Math.round(v).toLocaleString('en-US'):'—';
  const hours=v=>known(v)?fixed(v,1).replace(/\.0$/,''):'—';
  const pct=v=>known(v)?(v*100).toFixed(1)+'%':'—';
  const signed=v=>known(v)?(v>0?'+':v<0?'−':'')+Math.abs(v*100).toFixed(1)+'%':'—';
  const wan=v=>known(v)?(v/10000).toFixed(1)+' 萬':'—';
  const md=d=>(+d.slice(5,7))+'/'+(+d.slice(8,10));
  const ratio=(a,b)=>known(a)&&known(b)&&b>0?a/b:null;
  const move=(a,b,f)=>f(a)+' → '+f(b);
  const change=(a,b,unit,f)=>!known(a)||!known(b)?'':Math.abs(b-a)<.05?'（持平）':`（${b>a?'多':'少'} ${f(Math.abs(b-a))}${unit}）`;
  const sum=map=>Object.values(map||{}).reduce((n,v)=>n+v,0);
  const count=map=>map&&Object.keys(map).length?sum(map):null;
  const keyOf=s=>s.code||s.name;
  const list=(rows,f)=>rows.map(f).join('、');

  /** 店名簡稱：五家以上共用的地名（桃園、中壢、新竹）拿掉；拿掉後會和別店混淆的（中正）保留全名。 */
  function shortNames(names){
    const all=[...new Set(names.filter(Boolean))],uses=new Map();
    for(const n of all)uses.set(n.slice(0,2),(uses.get(n.slice(0,2))||0)+1);
    const map=new Map(all.map(n=>{const rest=n.slice(2);
      return [n,uses.get(n.slice(0,2))>=5&&rest.length>=2&&!all.some(x=>x!==n&&x.endsWith(rest))?rest:n];}));
    return n=>map.get(n)||n;
  }
  function dispatchStats(orders,week){
    const rows=orders.filter(o=>o.date>=week.start&&o.date<=week.end&&!o.fa);
    const auto=o=>String((o.raw||{})['自動/手動']??'').trim().startsWith('自動');
    const stat=part=>({total:part.length,auto:part.filter(auto).length});
    const byDay=new Map();
    for(const o of rows){const s=byDay.get(o.date)||{total:0,auto:0};s.total++;if(auto(o))s.auto++;byDay.set(o.date,s);}
    return {...(rows.length?stat(rows):{total:null,auto:null}),byDay,
      slots:TRIAL_HOURS.map(([from,to])=>({label:`${from}–${to} 點`,...stat(rows.filter(o=>known(o.hour)&&o.hour>=from&&o.hour<to))}))};
  }
  function hourRate(orders,week,from,to,metric){
    const rows=orders.filter(o=>o.date>=week.start&&o.date<=week.end&&!o.fa&&known(o.hour)&&o.hour>=from&&o.hour<to&&/^[YN]$/.test(o[metric]));
    return ratio(rows.filter(o=>o[metric]==='Y').length,rows.length);
  }

  /** now／prev：該週中心彙總（sstg、tplh、tc、fa、d7、d25、faShare、actualHours）；
   * storesAt(start)：各店；days：本週每日 {date,tc,fa,actualHours,forecastHours,faShare,d25,notes[]}。 */
  function build({week,prevWeek,now={},prev={},targets={},storesAt=()=>[],weekStarts=[],days=[],orders=[],sales={},prevSales={},
    sstgStores=[],bigOrders=null,feedback=null,gesRows=[],urgent=[],waiting={},missing=[],closures=[],notes=[],
    areaHours=null,areaLabels={},waitRows=[]}){
    now=now||{};prev=prev||{};
    const stores=storesAt(week.start),short=shortNames(stores.map(s=>s.name)),before=new Map(storesAt(prevWeek.start).map(s=>[keyOf(s),s]));
    const value=I.value,system={},hints={};
    const pairs=metric=>stores.map(s=>({name:s.name,now:value(s,metric),prev:before.has(keyOf(s))?value(before.get(keyOf(s)),metric):null,
      n:metric==='fa'?s.tc:I.validOrders(s,metric),pn:before.has(keyOf(s))?(metric==='fa'?before.get(keyOf(s)).tc:I.validOrders(before.get(keyOf(s)),metric)):0}))
      .filter(x=>known(x.now));
    const compared=rows=>rows.filter(x=>known(x.prev)&&x.n>=MIN_STORE&&x.pn>=MIN_STORE);

    // GES/080
    const f=feedback?.now||{},p=feedback?.prev||{},g=f.ges||{},pg=p.ges||{};
    const c0800=[count(p.c0800),count(f.c0800)],c4128=[count(p.c4128),count(f.c4128)];
    const aItems=[c0800[0]===null?null:(p.aItems||[]).length,c0800[1]===null?null:(f.aItems||[]).length];
    system.feedback=[['OSAT','osat'],['正確性','accuracy'],['速度','speed'],['好吃度','food']].map(([label,k])=>label+' '+move(pg[k],g[k],pct))
      .concat(`0800 ${move(c0800[0],c0800[1],int)} 件、4128 ${move(c4128[0],c4128[1],int)} 件，A 項 ${move(aItems[0],aItems[1],int)}`);
    const low=gesRows.filter(x=>known(x.food)&&x.n>=3).sort((a,b)=>a.food-b.food||b.n-a.n).filter(x=>x.food<(g.food??1)).slice(0,3);
    const pending=[...new Set((f.aItems||[]).filter(x=>!x.reply).map(x=>x.name))];
    hints.feedback=[...urgent,low.length?'好吃度最低：'+list(low,x=>`${short(x.name)} ${Math.round(x.food*100)}%（${x.n} 份）`):'',
      f.stores?.length?'客訴最多：'+list(f.stores.slice(0,3),x=>`${short(x.name)} ${x.n} 件`):'',
      pending.length?'A 項未回覆：'+pending.map(short).join('、'):''];

    system.recruit=['本週新進 — 人'];hints.recruit=[];

    // TPLH
    const self=x=>known(x.tc)&&known(x.fa)?x.tc-x.fa:null;
    system.tplh=[`TPLH ${move(prev.tplh,now.tplh,v=>fixed(v,2))}`+(known(targets.tplh)?`（不低於 ${fixed(targets.tplh,1)}）`:''),
      `工時 ${move(prev.actualHours,now.actualHours,hours)} 小時${change(prev.actualHours,now.actualHours,'',hours)}`,
      `自送 ${move(self(prev),self(now),int)} 單${change(self(prev),self(now),'',int)}`];
    const gaps=days.filter(d=>known(d.actualHours)&&known(d.forecastHours)).map(d=>({...d,gap:d.actualHours-d.forecastHours}));
    const gapText=d=>`${md(d.date)} 單量 ${int(d.tc)}，預估需 ${hours(d.forecastHours)} 小時，實際 ${hours(d.actualHours)}（${d.gap>0?'多':'少'} ${hours(Math.abs(d.gap))}）`;
    const slow=days.filter(d=>known(d.actualHours)&&d.actualHours>0&&known(self(d))).sort((a,b)=>self(a)/a.actualHours-self(b)/b.actualHours)[0];
    hints.tplh=[...gaps.filter(d=>d.gap>=SMALL).sort((a,b)=>b.gap-a.gap).slice(0,2),
      ...gaps.filter(d=>d.gap<=-SMALL).sort((a,b)=>a.gap-b.gap).slice(0,2)].map(gapText)
      .concat(slow?`${md(slow.date)} 單量 ${int(slow.tc)}，自送每小時 ${fixed(self(slow)/slow.actualHours,1)} 單，最低`:'');

    // 第三方
    const faLimit=targets.faShareMax,faState=known(now.faShare)&&known(faLimit)?(now.faShare<=faLimit+1e-9?'，達標':'，未達標'):'';
    const ranked=start=>storesAt(start).filter(s=>s.tc>=MIN_STORE&&known(value(s,'fa'))).sort((a,b)=>value(b,'fa')-value(a,'fa')||a.name.localeCompare(b.name,'zh-Hant')).slice(0,3);
    const top=ranked(week.start),history=weekStarts.filter(s=>s<=week.start).sort().reverse();
    const streak=s=>{let n=0;for(const start of history){if(!ranked(start).some(x=>keyOf(x)===keyOf(s)))break;n++;}return n;};
    const weeks=top.length===3?Math.min(...top.map(streak)):0;
    const faBetter=compared(pairs('fa')).filter(x=>x.prev-x.now>=.05).sort((a,b)=>(b.prev-b.now)-(a.prev-a.now))[0];
    system.fa=[`FA ${move(prev.faShare,now.faShare,pct)}`+(known(faLimit)?`（上限 ${Math.round(faLimit*100)}%${faState}）`:''),
      top.length?list(top,s=>`${short(s.name)} ${pct(value(s,'fa'))}`)+(weeks>=2?`，連 ${weeks} 週前三高`:'，前三高'):'',
      faBetter?`${short(faBetter.name)} ${move(faBetter.prev,faBetter.now,pct)}，改善最多`:''];
    const note=d=>d.notes?.length?'，'+d.notes.join('、'):'';
    hints.fa=days.filter(d=>known(d.faShare)&&known(faLimit)&&d.faShare>faLimit).sort((a,b)=>b.faShare-a.faShare).slice(0,3)
      .map(d=>`${md(d.date)} 單量 ${int(d.tc)}，FA ${pct(d.faShare)}${note(d)}`);

    // 自動派單
    const auto=dispatchStats(orders,week),autoPrev=dispatchStats(orders,prevWeek),share=ratio(auto.auto,auto.total);
    system.dispatch=[`${move(autoPrev.auto,auto.auto,int)} 筆，佔自送${known(share)&&share>0&&share<.01?'不到 1%':' '+pct(share)}（目標 ${AUTO_TARGET*100}%）`];
    if(share>=.01)system.dispatch.push(auto.slots.map(s=>`${s.label} ${int(s.auto)} 筆，佔該時段自送 ${pct(ratio(s.auto,s.total))}`).join('；'));
    const none=auto.auto>0?[...auto.byDay].filter(([,s])=>s.total&&!s.auto).map(([d])=>md(d)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})):[];
    hints.dispatch=[none.length?none.join('、')+' 全部手動派單':''];

    // D25
    const d25=pairs('d25').filter(x=>x.n>=SMALL).sort((a,b)=>a.now-b.now||a.name.localeCompare(b.name,'zh-Hant'));
    system.d25=['D25 '+move(prev.d25,now.d25,pct),'D7 '+move(prev.d7,now.d7,pct),d25.length?'後段：'+list(d25.slice(0,5),x=>`${short(x.name)} ${pct(x.now)}`):''];
    const moved=compared(pairs('d25')),drop=moved.filter(x=>x.prev-x.now>=.05).sort((a,b)=>(b.prev-b.now)-(a.prev-a.now)).slice(0,3);
    const rise=moved.filter(x=>x.now-x.prev>=.05).sort((a,b)=>(b.now-b.prev)-(a.now-a.prev)).slice(0,3);
    const dinner=[hourRate(orders,prevWeek,17,20,'d25'),hourRate(orders,week,17,20,'d25')];
    const worst=days.filter(d=>known(d.d25)).sort((a,b)=>a.d25-b.d25)[0];
    hints.d25=[known(dinner[1])?`晚餐 17–19 點 D25 ${move(dinner[0],dinner[1],pct)}`:'',
      worst?`${md(worst.date)} 單量 ${int(worst.tc)}，D25 ${pct(worst.d25)} 最低${note(worst)}`:'',
      drop.length?'下滑最多：'+list(drop,x=>`${short(x.name)} ${move(x.prev,x.now,pct)}`):'',
      rise.length?'改善最多：'+list(rise,x=>`${short(x.name)} ${move(x.prev,x.now,pct)}`):'',
      known(waiting.now)?`等餐 ${move(waiting.prev,waiting.now,int)} 筆`+(waiting.top?.length?'，最多 '+list(waiting.top.slice(0,3),x=>`${short(x.name)} ${x.n} 筆`):''):''];

    // SSSG
    const bn=bigOrders?.now,bp=bigOrders?.prev;
    const down=sstgStores.filter(s=>known(s.value)&&s.value<0).sort((a,b)=>a.value-b.value);
    const ticket=x=>int(x);
    system.sstg=['SSSG '+move(prevSales.value,sales.value,signed),'SSTG '+move(prev.sstg,now.sstg,signed),
      `營業額 ${move(prevSales.pairedSales,sales.pairedSales,wan)}（去年 ${wan(sales.priorYearSales)}）`,
      `客單價 ${move(prevSales.averageTicket,sales.averageTicket,ticket)} 元，扣掉大單 ${move(bp?.restTicket,bn?.restTicket,ticket)} 元`,
      bigOrders?`大單 ${int(bp.n)} 筆 ${wan(bp.amount)} → ${int(bn.n)} 筆 ${wan(bn.amount)}`:'大單 — → —',
      down.length===1?`${short(down[0].name)} SSTG ${signed(down[0].value)}，唯一單量衰退`:
        down.length?list(down.slice(0,2),(s,i)=>`${short(s.name)} SSTG ${signed(s.value)}`)+'，單量衰退最多':''];
    const big=(bigOrders?.stores||[]).map(s=>({...s,d:s.now-s.prev})),bigText=rows=>list(rows.slice(0,3),s=>`${short(s.name)} ${s.prev} → ${s.now} 筆`);
    const fewer=big.filter(s=>s.d<0).sort((a,b)=>a.d-b.d),more=big.filter(s=>s.d>0).sort((a,b)=>b.d-a.d);
    hints.sstg=[fewer.length?'大單減少：'+bigText(fewer):'',more.length?'大單增加：'+bigText(more):''];

    const dataNote=[closures.length?closures.join('、')+' 停業':'',missing.length?missing.join('、')+' 缺資料':''].filter(Boolean).join('；');
    const saved=savedWeek(notes,week.start),old=key=>notes.find(x=>x.week_start===week.start&&x.metric_key===key);
    // 預填：沒填過的「差異原因」「改善行動」才放建議；填過的、存過的一律不動
    const advice=G?G.build({week,now,prev,targets,short,stores,prevStores:[...before.values()],days,orders,gesRows,feedback,areaHours,areaLabels,
      waitRows,sstgStores,bigOrders,auto,autoTarget:AUTO_TARGET,trialHours:TRIAL_HOURS}):{};
    const sections=SECTIONS.map(({key,label})=>{
      const n=old(key)||(key==='d25'?old('d7'):null)||{},v=saved?.sections[key];
      return {key,label,system:system[key].filter(Boolean).join('\n'),hints:hints[key].filter(Boolean),advice:advice[key]||{},
        fields:v||{issue:'',root_cause:n.root_cause||'',action_plan:n.action_plan||'',target:''}};
    });
    return {week,nextLabel:nextLabel(week),sections,dataNote,saved:saved?{updated_at:saved.updated_at,dataNote:saved.dataNote}:null};
  }
  const nextLabel=week=>{const m=String(week.label||'').match(/^W(\d+)$/);return m&&+m[1]<52?'W'+(+m[1]+1):'';};
  function metaOf(note){try{const m=JSON.parse(note?.last_week_followup||'null');return m?.v===VERSION?m:null;}catch(e){return null;}}
  /** 已用本格式存過的週；舊格式（v3）或沒存過回 null。 */
  function savedWeek(notes,start){
    const rows=(notes||[]).filter(x=>x.week_start===start),head=rows.find(x=>x.metric_key==='conclusion'),meta=metaOf(head);
    if(!meta)return null;
    const sections={};
    for(const {key} of SECTIONS){
      const row=OWN_ROW.has(key)?rows.find(x=>x.metric_key===key):meta.sections?.[key],m=OWN_ROW.has(key)?metaOf(row):row;
      sections[key]={issue:row?.issue||'',root_cause:row?.root_cause||'',action_plan:row?.action_plan||'',target:m?.target||''};
    }
    return {sections,dataNote:meta.dataNote||'',updated_at:head.updated_at||null};
  }
  /** 畫面與複製用的內容：regenerate 時數字改用最新系統數字（招募人力是手填的，保留）。 */
  function view(brief,{regenerate=false}={}){
    const keep=brief.saved&&!regenerate;
    return {...brief,dataNote:keep?brief.saved.dataNote:brief.dataNote,sections:brief.sections.map(s=>{
      const suggested=keep?[]:['root_cause','action_plan'].filter(k=>!s.fields[k]&&s.advice?.[k]);
      return {...s,suggested,fields:{...s.fields,...Object.fromEntries(suggested.map(k=>[k,s.advice[k]])),
        issue:keep||s.key==='recruit'&&s.fields.issue?s.fields.issue:s.system}};})};
  }
  const lines=text=>String(text||'').split('\n').map(x=>x.trim()).filter(Boolean);
  // 已經自己打「1.」就不重複編號；只認和行序相同的號碼，避免把「2.5 小時」當編號
  function numbered(text){return lines(text).map((line,i)=>(i+1)+'.'+(line.startsWith((i+1)+'.')||line.startsWith((i+1)+'、')?line.slice(String(i+1).length+1).trim():line));}
  function sectionLines(s,fields=s.fields){
    const body=lines(fields.issue),target='目標：'+(lines(fields.target).join('；').replace(/^目標[：:]\s*/,'')||'（待填）');
    if(s.key==='recruit')return [...body,...(lines(fields.action_plan).length?lines(fields.action_plan):['（待填）']),target];
    const block=(title,text)=>[title,...(numbered(text).length?numbered(text):['（待填）'])];
    return [...body,...block('差異原因',fields.root_cause),...block('改善行動',fields.action_plan),target];
  }
  function text(brief,{title='',fills={}}={}){
    const out=title?[title,'']:[];
    for(const s of brief.sections)out.push(s.label+' 差異',...sectionLines(s,{...s.fields,...fills[s.key]}),'');
    if(brief.dataNote)out.push('資料說明：'+brief.dataNote);
    return out.join('\n').trim()+'\n';
  }
  /** 要寫入週報表的列（沿用既有 metric_key，不需改資料庫）。 */
  function rows(brief,fills={},base={}){
    const extra={},out=[];
    for(const s of brief.sections){
      const v=Object.fromEntries(FIELDS.map(k=>[k,String(fills[s.key]?.[k]??s.fields[k]??'').trim()]));
      if(OWN_ROW.has(s.key))out.push({...base,metric_key:s.key,issue:v.issue,evidence:s.hints.join('\n'),root_cause:v.root_cause,
        action_plan:v.action_plan,last_week_followup:JSON.stringify({v:VERSION,target:v.target})});
      else extra[s.key]=v;
    }
    out.push({...base,metric_key:'conclusion',issue:'',evidence:'',root_cause:'',action_plan:'',
      last_week_followup:JSON.stringify({v:VERSION,dataNote:brief.dataNote,sections:extra})});
    return out;
  }
  /** 完整成績 Excel「週行動追蹤」用：一段一列。 */
  function exportRows(notes,start){
    const saved=savedWeek(notes,start);
    return saved?SECTIONS.map(({key,label})=>({label,...saved.sections[key],updated_at:saved.updated_at})):null;
  }
  return {VERSION,SECTIONS,FIELDS,ACTION_KEYS,build,view,text,sectionLines,savedWeek,rows,exportRows,dispatchStats,shortNames};
});
