/* 儀表板內容是程式畫出來的：這裡只補上 Master UI 的元件 class 與狀態，不改文字、數字與事件。 */
(function(){
  'use strict';
  const root=document.getElementById('dashboard');if(!root)return;
  const add=(sel,...cls)=>root.querySelectorAll(sel).forEach(el=>{for(const c of cls)if(!el.classList.contains(c))el.classList.add(c);});
  const prev=document.getElementById('periodPrev'),next=document.getElementById('periodNext'),MI=window.MI||{};
  if(prev)prev.innerHTML=MI.left||'‹';
  if(next)next.innerHTML=MI.right||'›';
  function apply(){
    add('.metric-tabs','tabs');add('.metric-tabs button','tabs-item');
    add('.analysis-panel,.score-tile,.ins-m','card');
    add('.ins-link,.bi-upload-button,.ex-opt,.ex-cancel','btn');add('.ins-link','btn-sm');add('.ins-link.primary','btn-primary');
    root.querySelectorAll('.ins-link.btn-primary:not(.primary)').forEach(b=>b.classList.remove('btn-primary'));
    add('.ins-mtabs','segmented');add('.ins-mtabs button','segmented-item');
    root.querySelectorAll('.metric-tabs .tabs-item').forEach(b=>{const on=b.getAttribute('aria-pressed')==='true';if(on){if(b.getAttribute('aria-current')!=='page')b.setAttribute('aria-current','page');}else if(b.hasAttribute('aria-current'))b.removeAttribute('aria-current');});
  }
  let queued=false;
  new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;apply();});})
    .observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['class','aria-pressed']});
  apply();
})();
