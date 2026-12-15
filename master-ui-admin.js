/* 後台各頁的內容由原本程式產生：這裡只補 Master UI 的元件 class、狀態與圖示，不改文字、數字、資料與事件。 */
(function(){
  'use strict';
  const MI=window.MI||{};
  const roots=['adminApp','quickModal','modal','t995ProtectedPasswordModal'].map(id=>document.getElementById(id)).concat([...document.querySelectorAll('.ui-drawer,.protected-password-overlay')]).filter((x,i,a)=>x&&a.indexOf(x)===i);
  if(!roots.length)return;
  // [選擇器, 要加的 class]
  const MAP=[
    ['.action-btn,.summary-refresh-btn,.delete-btn,.status-delete-btn,.close-btn,.ops-row-btn,.ops-delete-btn,.ops-go-upload,.bi-upload-button,.permanent-delete-vehicle,.permanent-delete-employee,.employee-area-save-btn,.us-back,.us-clear,.us-actions button,.ui-drawer-close,.ops-toggle,.ops-store-choices button,.ops-date-nav button,.ops-daily-table button,.resolve-btn,.oil-action,.employee-directory-card button,.shift-admin-card button',['btn']],
    ['.action-btn.primary,.us-open,.ops-score-file-button,.protected-password-primary,#employeeAddBtn,#addVehicleBtn,#deviceRegisterBtn,#staffingImportBtn',['btn','btn-primary']],
    ['.oil-action,.resolve-btn',['btn-primary']],
    ['textarea',['input']],
    ['.action-btn.danger,.delete-btn,.status-delete-btn,.device-delete-btn,.ops-delete-btn,.permanent-delete-vehicle,.permanent-delete-employee,.shift-purge-old-btn,.shift-test-delete-btn',['mui-danger']],
    ['.ops-mini-tabs,.device-admin-type-buttons',['segmented']],
    ['.ops-mini-tabs button,.device-admin-type-btn',['segmented-item']],
    ['input.search-input,.employee-add-name,.ops-form-grid input[type=text],.ops-form-grid input[type=search],.ops-line-search input,.ops-area-hour,.ops-labor-grid input,.ops-link-result input,.protected-password-field input',['input']],
    ['select.search-input,.employee-add-area,.ops-form-grid select,.ui-filter-bar select,.employee-directory-card select,.employee-area-card select,.us-slot select',['select']],
    ['.ops-records-table,.ops-area-table,.ops-month-hours,.ops-daily-table,.ops-weather-table,.ops-table,.shift-data-table,.ui-table,.us-slot table',['table']]
  ];
  const ICON=[[/^\s*[↻🔄]️?\s*/u,'refresh'],[/^\s*🗑️?\s*/u,'trash'],[/^\s*📊\s*/u,'download'],[/^\s*🔋\s*/u,'battery'],[/^\s*📹\s*/u,'video'],[/^\s*🛢️?\s*/u,'droplet'],[/^\s*🔧\s*/u,'wrench'],[/^\s*🚗\s*/u,'bike'],[/^\s*📋\s*/u,'survey'],[/^\s*＋\s*/u,'plus'],[/^\s*✅\s*/u,'check'],[/^\s*✕\s*$/u,'close'],[/^\s*‹\s*$/u,'left'],[/^\s*›\s*$/u,'right']];
  const ICON_SEL='button,.us-picker b,.survey-name,.oil-status,.health-title,.health-value,.oil-panel-title,.resolved-detail summary,.history-abnormal,.unresolved-box,.claim-panel-title,.claim-pending-badge,.modal-content h3,.priority-badge,.status';
  const DOT=/^\s*(🔴|🟢|⚪|🟡)\s*/u,TONE={'🔴':'bad','🟢':'ok','⚪':'na','🟡':'warn'};
  function icons(root){
    root.querySelectorAll(ICON_SEL).forEach(el=>{
      if(el.closest('.ui-side,.ui-top,.ui-overview,.admin-menu'))return;
      const t=[...el.childNodes].find(n=>n.nodeType===3&&n.nodeValue.trim());if(!t)return;
      const dot=t.nodeValue.match(DOT);
      if(dot&&!el.matches('button')){t.nodeValue=t.nodeValue.replace(DOT,'');el.classList.add('mui-dot');el.dataset.tone=TONE[dot[1]];return;}
      for(const [re,name] of ICON){
        if(!re.test(t.nodeValue)||!MI[name])continue;
        t.nodeValue=t.nodeValue.replace(re,'');
        el.querySelector(':scope>.icon')?.remove();
        el.insertAdjacentHTML('afterbegin',MI[name]);
        if(!el.textContent.trim()&&!el.hasAttribute('aria-label')&&el.title)el.setAttribute('aria-label',el.title);
        break;
      }
    });
  }
  function apply(){
    for(const root of roots){
      for(const [sel,cls] of MAP)root.querySelectorAll(sel).forEach(el=>{for(const c of cls)if(!el.classList.contains(c))el.classList.add(c);});
      root.querySelectorAll('.segmented>.segmented-item').forEach(b=>{if(b.closest('.ui-overview'))return;const on=String(b.classList.contains('active'));if(b.getAttribute('aria-pressed')!==on)b.setAttribute('aria-pressed',on);});
      icons(root);
    }
  }
  let queued=false;
  const ob=new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;apply();});});
  roots.forEach(r=>ob.observe(r,{subtree:true,childList:true,attributes:true,attributeFilter:['class']}));
  apply();
})();
