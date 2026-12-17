/* GES 四項成績（OSAT、服務速度、好吃度、正確性）：每期依回應數加權，畫數字與曲線。純函式，不碰資料庫。 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.GesScores=api;})(typeof window==='undefined'?globalThis:window,function(){
  'use strict';
  const METRICS=[['osat_survey','OSAT'],['score_speed','服務速度'],['score_food','好吃度'],['score_accuracy','正確性']];
  const COLUMNS='period_start,period_end,store_code,restaurant_name,response_count,'+METRICS.map(x=>x[0]).join(',');
  const plus=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
  const monday=d=>plus(d,-((new Date(d+'T12:00:00Z').getUTCDay()+6)%7));
  const known=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
  const isWeek=x=>plus(x.period_start,6)===x.period_end;
  // 依回應數加權；該項空白的餐廳不計入該項
  function average(rows){
    const out={stores:rows.length,responses:rows.reduce((n,x)=>n+(Number(x.response_count)||0),0)};
    for(const [f] of METRICS){let s=0,n=0;for(const x of rows){const c=Number(x.response_count)||0;if(!known(x[f])||c<=0)continue;s+=Number(x[f])*c;n+=c;}out[f]=n?s/n:null;}
    return out;
  }
  // 七天檔依中間那天（週四）歸週；同店同週有兩份時以週一開始的為準
  function weekRows(all,start){
    const by=new Map();
    for(const x of all){if(!isWeek(x)||monday(plus(x.period_start,3))!==start)continue;const k=x.store_code||x.restaurant_name,old=by.get(k);if(!old||x.period_start===start)by.set(k,x);}
    return [...by.values()];
  }
  function rowsFor(all,span,period){
    const list=(all||[]).filter(x=>x.period_start&&x.period_end);
    if(period!=='month')return weekRows(list,span.start);
    const exact=list.filter(x=>x.period_start===span.start&&x.period_end===span.end);if(exact.length)return exact;
    const weeks=new Set(list.filter(isWeek).map(x=>monday(plus(x.period_start,3))));
    return [...weeks].filter(w=>plus(w,3)>=span.start&&plus(w,3)<=span.end).flatMap(w=>weekRows(list,w));
  }
  const series=(all,spans,period)=>spans.map(s=>({...s,...average(rowsFor(all,s,period))}));
  const pct=(v,n=1)=>known(v)?(Number(v)*100).toFixed(n)+'%':'—';
  const esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function chart(points,f,label,lo,hi){
    const W=360,L=24,R=336,T=26,B=112,step=points.length>1?(R-L)/(points.length-1):0,x=i=>L+i*step,y=v=>B-(v-lo)/(hi-lo||1)*(B-T);
    let path='',pen=false,dots='';
    points.forEach((p,i)=>{if(!known(p[f])){pen=false;return;}const px=x(i).toFixed(1),py=y(p[f]).toFixed(1);path+=(pen?'L':'M')+px+' '+py;pen=true;
      dots+='<g><title>'+esc(p.label+' '+label+' '+pct(p[f])+'，回應 '+p.responses+' 份')+'</title><circle class="gs-hit" cx="'+px+'" cy="'+py+'" r="18"/><circle class="gs-dot" cx="'+px+'" cy="'+py+'" r="4"/><text class="gs-val" x="'+px+'" y="'+(py-10)+'">'+pct(p[f],0)+'</text></g>';});
    return '<svg class="gs-svg" viewBox="0 0 '+W+' 138" role="img" aria-label="'+esc(label+' 曲線：'+points.map(p=>p.label+' '+pct(p[f])).join('、'))+'">'+
      '<line class="gs-base" x1="10" x2="350" y1="'+(B+6)+'" y2="'+(B+6)+'"/><path class="gs-line" d="'+path+'"/>'+dots+
      points.map((p,i)=>'<text class="gs-x" x="'+x(i).toFixed(1)+'" y="132">'+esc(p.label)+'</text>').join('')+'</svg>';
  }
  function panel(all,spans,period){
    const points=series(all,spans,period),has=p=>METRICS.some(([f])=>known(p[f]));
    let at=points.length-1;while(at>=0&&!has(points[at]))at--;
    const last=points[points.length-1];
    if(at<0)return '<h3>GES 成績</h3><div class="empty">'+esc(points[0]?.label||'')+'～'+esc(last?.label||'')+' 沒有 GES 資料</div>';
    const cur=points[at],prev=points[at-1],values=points.flatMap(p=>METRICS.map(([f])=>p[f])).filter(known).map(Number);
    // 四張圖用同一個刻度，高低可以直接互相比
    const lo=Math.max(0,Math.min(...values)-.03),hi=Math.min(1,Math.max(...values)+.03);
    const note=at===points.length-1?cur.label:last.label+' 還沒有資料，先看 '+cur.label;
    return '<h3>GES 成績<small class="scope-note gs-note">'+esc(note)+'・回應 '+cur.responses+' 份</small></h3><div class="gs-grid">'+METRICS.map(([f,label])=>{
      const diff=prev&&known(prev[f])&&known(cur[f])?Math.round((cur[f]-prev[f])*1000)/10:null;
      return '<article class="gs-card"><h4>'+label+'</h4><strong>'+pct(cur[f])+'</strong><span class="gs-diff">'+(diff===null?'前期 —':'比 '+esc(prev.label)+' '+(diff>0?'+':diff<0?'−':'±')+Math.abs(diff).toFixed(1)+' 點')+'</span>'+chart(points,f,label,lo,hi)+'</article>';
    }).join('')+'</div>';
  }
  return {METRICS,COLUMNS,average,rowsFor,series,panel};
});
