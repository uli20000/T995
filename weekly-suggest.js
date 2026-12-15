/* 週報草稿預填（2026-12-16）：依當週資料推「差異原因」「改善行動」，給美花再改。
 * 只寫有數字或紀錄可對的內容；推論的句子一律寫「推測」。沒有證據就不寫，留空白讓她自己填。純計算，不碰畫面。 */
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WeeklySuggest=api;})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const MAX=4,HOUR_GAP=10,AREA_HOURS=20,MIN_STORE=20,MIN_MEAL=8,DINNER=[17,20],MEALS=[['午餐',11,14],['晚餐',...DINNER]],WEEKDAYS='日一二三四五六';
  const known=v=>typeof v==='number'&&Number.isFinite(v);
  const pct=v=>(v*100).toFixed(1)+'%',int=v=>Math.round(v).toLocaleString('en-US');
  const hours=v=>v.toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:1});
  const signed=v=>(v>0?'+':v<0?'−':'')+Math.abs(v*100).toFixed(1)+'%';
  const add=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
  const md=d=>(+d.slice(5,7))+'/'+(+d.slice(8,10));
  const weekday=d=>WEEKDAYS[new Date(d+'T00:00:00Z').getUTCDay()];
  const join=(rows,f=x=>x)=>rows.map(f).join('、');
  const uniq=list=>[...new Set(list)];
  const rate=(y,n)=>y+n>0?y/(y+n):null;
  // 品項分類後面的長括號（QQ球/蝦塊…）不寫進週報
  const itemName=s=>String(s||'').replace(/[（(].*$/,'').trim();

  /** 回傳 {段落:{root_cause,action_plan}}；brief 的計算結果由 weekly-brief.js 傳入。 */
  function build({week,now={},prev={},targets={},short=x=>x,stores=[],prevStores=[],days=[],orders=[],gesRows=[],feedback=null,
    areaHours=null,areaLabels={},waitRows=[],sstgStores=[],bigOrders=null,auto=null,autoTarget=.4,trialHours=[]}){
    const by=n=>md(add(week.end,n)),shop=by(5)+' 前，',roster=by(4)+' 前，排班人員',duty=by(3)+' 起，值班',names=rows=>join(rows,x=>short(x.name||x));
    const out={};
    const section=key=>{const c=[],a=[];out[key]={c,a};return {cause:t=>{if(t)c.push(t);},act:t=>{if(t&&!a.includes(t))a.push(t);}};};

    // GES/080
    {const {cause,act}=section('feedback'),f=feedback?.now||{},p=feedback?.prev||{},total=o=>Object.values(o||{}).reduce((n,v)=>n+v,0);
      const safety=f.safety||[];
      if(safety.length){
        cause(`食安 ${safety.length} 件：`+join(safety,x=>short(x.name)+(itemName(x.item)?'（'+itemName(x.item)+'）':'')));
        act(shop+names(uniq(safety.map(x=>x.name)))+' RGM 回覆食安原因，檢查效期與保存');
      }
      const n4128=total(f.c4128),p4128=total(p.c4128);
      if(n4128&&n4128>=p4128){
        const peak=Object.entries(f.days4128||{}).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).filter(x=>x[1]>=n4128/5).slice(0,2);
        const top=(f.stores4128||[]).filter(x=>x.n>=3).slice(0,2);
        cause(`4128 ${n4128} 件`+(peak.length?'，'+join(peak,([d,n])=>`${md(d)} ${n} 件`):'')+(top.length?'；'+join(top,x=>`${short(x.name)} ${x.n} 件`)+'最多':''));
        if(top.length)act(shop+names(top)+' RGM 逐筆確認 4128 卡在出餐還是外送');
      }
      const center=f.ges?.food,low=gesRows.filter(x=>known(x.food)&&x.n>=3&&x.food<=.5&&(!known(center)||x.food<center)).sort((a,b)=>a.food-b.food||b.n-a.n).slice(0,3);
      if(low.length){
        cause('好吃度偏低：'+join(low,x=>`${short(x.name)} ${Math.round(x.food*100)}%（${x.n} 份）`)+'，推測出餐品質或保溫過久');
        act(shop+'AC 到'+names(low)+'抽查 10 張外送單，看炸雞保溫與出餐');
      }
      const a=f.aItems||[];
      if(a.length){
        const groups=new Map();for(const x of a){const k=itemName(x.product)||itemName(x.kind);if(!k||k==='未提及餐點')continue;const g=groups.get(k)||[];g.push(x.name);groups.set(k,g);}
        const top=[...groups].sort((x,y)=>y[1].length-x[1].length)[0],pending=a.filter(x=>!x.reply).length;
        cause(`A 項 ${a.length} 件`+(top&&top[1].length>1?`，${top[0]}最多（${names(uniq(top[1]))}）`:'，'+names(uniq(a.map(x=>x.name)))));
        act(shop+'RGM '+(pending?`回覆 ${pending} 件 A 項，`:'')+'出餐前核對加購與飲料');
      }
      const spill=(f.items||[]).filter(x=>/傾倒|打翻/.test(x.item));
      if(spill.length>1){cause(`飲料傾倒 ${spill.length} 件：`+names(uniq(spill.map(x=>x.name))));act(shop+'RGM 確認飲料鎖緊，和熱食分袋');}
    }

    // 區域：工時、D25 前後週
    const areaOf=(list,area)=>list.filter(s=>s.area===area).reduce((t,s)=>({y:t.y+(s.d25Y||0),n:t.n+(s.d25N||0)}),{y:0,n:0});
    const areas=uniq(stores.map(s=>s.area).filter(a=>a&&areaLabels[a])).map(code=>{
      const x=areaOf(stores,code),y=areaOf(prevStores,code),h=areaHours?.now?.[code],ph=areaHours?.prev?.[code];
      return {code,label:areaLabels[code],n:x.y+x.n,pn:y.y+y.n,d25:rate(x.y,x.n),prev:rate(y.y,y.n),h:known(h)?h:null,ph:known(ph)?ph:null};
    });
    const meal=(filter,[from,to])=>{const rows=orders.filter(o=>filter(o)&&!o.fa&&known(o.hour)&&o.hour>=from&&o.hour<to&&/^[YN]$/.test(o.d25)),y=rows.filter(o=>o.d25==='Y').length;return {y,n:rows.length,rate:rows.length?y/rows.length:null};};
    const inWeek=o=>o.date>=week.start&&o.date<=week.end,before=o=>o.date<week.start&&o.date>=add(week.start,-7);
    const dinner=meal(inWeek,DINNER),dinnerPrev=meal(before,DINNER);

    // 招募人力：只提行動
    {const {act}=section('recruit');
      const short2=areas.filter(x=>x.n>=MIN_STORE&&known(x.d25)&&known(now.d25)&&x.d25<now.d25).sort((a,b)=>a.d25-b.d25).slice(0,2);
      if(short2.length)act(shop+'在'+join(short2,x=>x.label)+'多刊登外送員職缺');
      if(dinner.n>=MIN_STORE&&known(now.d25)&&dinner.rate<now.d25)act(shop+'多刊登晚餐 17–19 點兼職');
    }

    // TPLH
    const gaps=days.filter(d=>known(d.actualHours)&&known(d.forecastHours)).map(d=>({...d,gap:d.actualHours-d.forecastHours}));
    const over=gaps.filter(d=>d.gap>=HOUR_GAP).sort((a,b)=>b.gap-a.gap).slice(0,2),under=gaps.filter(d=>d.gap<=-HOUR_GAP).sort((a,b)=>a.gap-b.gap).slice(0,2);
    const weekdays=list=>'週'+list.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(d=>weekday(d.date)).join('、');
    {const {cause,act}=section('tplh'),text=d=>`${md(d.date)} 預估需 ${hours(d.forecastHours)} 小時，實際 ${hours(d.actualHours)}`;
      if(over.length)cause('工時排太多：'+join(over,text));
      if(under.length)cause('工時不足：'+join(under,text));
      const moved=areas.filter(x=>x.h!==null&&x.ph!==null&&Math.abs(x.h-x.ph)>=AREA_HOURS).sort((a,b)=>Math.abs(b.h-b.ph)-Math.abs(a.h-a.ph))[0];
      if(moved)cause(`${moved.label}工時${moved.h<moved.ph?'減少':'增加'}最多，${hours(moved.ph)} → ${hours(moved.h)} 小時`);
      if(over.length&&under.length)act(roster+`依預估單量重排班表，${weekdays(over)}減排，補到${weekdays(under)}`);
      else if(over.length)act(roster+`依預估單量把${weekdays(over)}減排`);
      else if(under.length)act(roster+`依預估單量補排${weekdays(under)}工時`);
      if(under.length||dinner.n>=MIN_STORE&&known(now.d25)&&dinner.rate<now.d25)act(roster+'把工時優先排在晚餐 17–19 點');
    }

    // 第三方
    {const {cause,act}=section('fa'),limit=targets.faShareMax;
      if(known(limit)){
        const top=stores.filter(s=>s.tc>=MIN_STORE&&s.fa/s.tc>Math.max(.5,limit)).sort((a,b)=>b.fa/b.tc-a.fa/a.tc).slice(0,4);
        if(top.length){cause(names(top)+' FA 超過一半，推測餐期單少、沒排自送人力');act(shop+'AC 與'+names(top)+' RGM 確認餐期由餐廳排人');}
        const high=days.filter(d=>known(d.faShare)&&d.faShare>limit).sort((a,b)=>b.faShare-a.faShare).slice(0,2);
        const why=d=>[...(d.notes||[]),...(known(d.actualHours)&&known(d.forecastHours)&&d.forecastHours-d.actualHours>=HOUR_GAP?[`工時少 ${hours(d.forecastHours-d.actualHours)} 小時`]:[])].join('、');
        if(high.length){
          cause(join(high,d=>`${md(d.date)} FA ${pct(d.faShare)}`+(why(d)?`（${why(d)}）`:''))+'最高');
          act(roster+`在${weekdays(high)}晚餐預先加排外送員`);
        }
      }
    }

    // 自動派單
    {const {cause,act}=section('dispatch'),share=auto&&auto.total>0?auto.auto/auto.total:null;
      if(share!==null&&share<autoTarget){
        const label=trialHours.map(([a,b])=>`${a}–${b}`).join('、');
        if(share<.01)cause('派單幾乎都由值班手動');
        else{
          const weak=auto.slots.filter(s=>s.total>0).sort((a,b)=>a.auto/a.total-b.auto/b.total)[0];
          if(weak&&weak.auto/weak.total<autoTarget)cause(`${weak.label}用得最少，${weak.total} 筆只有 ${weak.auto} 筆自動`);
          const none=[...auto.byDay].filter(([,s])=>s.total&&!s.auto).map(([d])=>d).sort();
          if(none.length){cause(join(none,md)+' 全部手動派單');}
        }
        act(duty+`每天 ${label} 點固定開自動派單`);
        if(share>=.01)act(duty+`記錄改回手動的原因，${md(add(week.end,8))} 前回報`);
      }
    }

    // D25
    {const {cause,act}=section('d25');
      const fell=areas.filter(x=>x.n>=MIN_STORE&&x.pn>=MIN_STORE&&x.prev-x.d25>=.05).sort((a,b)=>(b.prev-b.d25)-(a.prev-a.d25)).slice(0,2);
      if(fell.length)cause(join(fell,x=>`${x.label} D25 ${pct(x.prev)} → ${pct(x.d25)}`+(x.h!==null&&x.ph!==null&&x.ph-x.h>=AREA_HOURS?`（工時少 ${hours(x.ph-x.h)} 小時）`:''))+'，下滑最多');
      const dinnerLow=dinner.n>=MIN_STORE&&known(now.d25)&&dinner.rate<now.d25;
      if(dinnerLow)cause(`晚餐 17–19 點 D25 ${dinnerPrev.n>=MIN_STORE?pct(dinnerPrev.rate)+' → ':''}${pct(dinner.rate)}，低於全天 ${pct(now.d25)}`);
      if(fell.length)act(roster+`補${join(fell,x=>x.label)}晚餐 17–19 點人力`);else if(dinnerLow)act(roster+'補晚餐 17–19 點人力');
      const waits=new Map();for(const x of waitRows){const w=waits.get(x.name)||{name:x.name,n:0,reasons:new Map()};w.n++;const r=String(x.reason||'').trim();if(r)w.reasons.set(r,(w.reasons.get(r)||0)+1);waits.set(x.name,w);}
      const wait=[...waits.values()].filter(x=>x.n>=3).sort((a,b)=>b.n-a.n)[0];
      if(wait){
        const reason=[...wait.reasons].sort((a,b)=>b[1]-a[1])[0],dish=reason&&reason[0].match(/^等([^，,。\s]{1,8})$/);
        cause(`${short(wait.name)}等餐 ${wait.n} 筆`+(reason?`，填「${reason[0].length>20?reason[0].slice(0,20)+'…':reason[0]}」${reason[1]} 筆`:'，原因未填'));
        act(shop+short(wait.name)+' RGM '+(dish?`餐期前先備好${dish[1]}`:'確認等餐原因'));
      }
      const weak=stores.filter(s=>s.d25Y+s.d25N>=MIN_STORE).flatMap(s=>MEALS.map(([label,...span])=>({name:s.name,label,...meal(o=>inWeek(o)&&(s.code?o.code===s.code:o.name===s.name),span)})))
        .filter(x=>x.n>=MIN_MEAL&&known(now.d25)&&x.rate<now.d25-.15&&x.name!==wait?.name).sort((a,b)=>a.rate-b.rate||b.n-a.n)[0];
      if(weak){cause(`${short(weak.name)}${weak.label} ${weak.n} 單只有 ${weak.y} 單達標`);act(shop+`AC 與${short(weak.name)} RGM 確認${weak.label}出餐與外送人力`);}
      const worst=days.filter(d=>known(d.d25)).sort((a,b)=>a.d25-b.d25)[0];
      if(worst?.notes?.includes('降雨')){cause(`${md(worst.date)} 降雨，單量 ${int(worst.tc)}，D25 ${pct(worst.d25)} 最低`);act(duty+'看到下雨預報，前一天先找晚餐支援');}
    }

    // SSSG
    {const {cause,act}=section('sstg'),big=(bigOrders?.stores||[]).map(s=>({...s,d:s.now-s.prev})),text=s=>`${short(s.name)} ${s.prev} → ${s.now} 筆`;
      const fewer=big.filter(s=>s.d<=-2).sort((a,b)=>a.d-b.d).slice(0,3),more=big.filter(s=>s.d>=2).sort((a,b)=>b.d-a.d).slice(0,3);
      if(fewer.length){cause('大單減少：'+join(fewer,text));act(shop+names(fewer)+' RGM 確認團購與企業客戶是否流失');}
      if(more.length){cause('大單增加：'+join(more,text));act(shop+names(more)+' RGM 詢問大單客戶後續需求，先接預約');}
      const a=bigOrders?.prev?.restTicket,b=bigOrders?.now?.restTicket;
      if(known(a)&&known(b)&&b<=a*.99)cause(`一般訂單客單價 ${int(a)} → ${int(b)} 元`);
      const down=sstgStores.filter(s=>known(s.value)&&s.value<=-.1).sort((x,y)=>x.value-y.value).slice(0,2),slowest=sstgStores.filter(s=>known(s.qt)).sort((x,y)=>y.qt-x.qt)[0];
      if(down.length){
        cause(join(down,s=>`${short(s.name)} SSTG ${signed(s.value)}`+(s===slowest?`（QT 平均 ${s.qt.toFixed(1)} 分最長）`:''))+'，單量比去年少');
        act(shop+'AC 與'+names(down)+' RGM 確認單量減少原因'+(down.includes(slowest)?'，減少 QT 調整':''));
      }
    }
    return Object.fromEntries(Object.entries(out).map(([k,{c,a}])=>[k,{root_cause:c.slice(0,MAX).join('\n'),action_plan:a.slice(0,MAX).join('\n')}]));
  }
  return {build};
});
