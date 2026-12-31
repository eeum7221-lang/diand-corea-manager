const $=id=>document.getElementById(id);
const STORAGE='diand-corea-import-manager-v1';
const defaults={provider:'디앤꼬레아',port:'weihai',freight:90000,inbound:20000,payment:'착불',broker:30000,bl:30000,handling:20000,origin:30000,includeOrigin:true,domesticUnit:.2,domesticFee:10000};
Object.assign(defaults,{exchangeRate:0,exchangeRateDate:'',exchangeMode:'auto'});
let state=load();
let toastTimer;
function injectUpgradeControls(){
  const purchases=$('page-purchases');
  purchases.querySelector('.page-heading').insertAdjacentHTML('afterend',`<section class="panel currency-tools"><div class="currency-copy"><b>위안화 ↔ 원화 환율</b><span id="exchangeRateStatus">환율 확인 중</span></div><label class="rate-input"><span>1 CNY</span><input id="exchangeRateInput" type="number" min="0.01" step="0.0001" aria-label="위안화 원화 환율"><span>KRW</span></label><label class="rate-manual"><input id="manualRateMode" type="checkbox"> 직접 입력한 환율 사용</label><button class="btn btn-light btn-sm" id="refreshRateBtn">환율 새로고침</button></section>`);
  const grid=$('itemForm').querySelector('.field-grid');
  grid.insertAdjacentHTML('afterbegin',`<label class="field"><span>주문번호</span><input id="itemOrderNo" placeholder="예: CN-2026-001"></label><label class="field"><span>공급처</span><input id="itemSupplier" placeholder="판매처 이름"></label><label class="field"><span>색상</span><input id="itemColor" placeholder="예: 블랙"></label><label class="field"><span>사이즈</span><input id="itemSize" placeholder="예: M"></label><label class="field"><span>위안화 단가 (CNY)</span><input id="itemPriceCny" type="number" min="0" step="0.01" placeholder="위안화 금액"></label><label class="field"><span>적용 환율 (KRW/CNY)</span><input id="itemExchangeRate" type="number" min="0.01" step="0.0001"></label>`);
  $('itemPrice').closest('.field').querySelector('span').textContent='환산 원화 단가 (KRW)';
  $('itemPrice').readOnly=true;
  $('itemPrice').setAttribute('aria-label','환산 원화 단가');
  $('itemPrice').closest('.field').insertAdjacentHTML('afterend',`<label class="field"><span>판매단가 (KRW, 선택)</span><input id="itemSalePrice" type="number" min="0" step="1" placeholder="판매 예정가"></label><div class="field full exchange-note" id="itemRateNote"></div>`);
  const summary=$('page-summary');summary.querySelector('.summary-hero').insertAdjacentHTML('afterend',`<section class="panel margin-summary" id="marginSummary"></section>`);
  const costHead=summary.querySelector('.product-cost-panel thead tr');costHead.insertAdjacentHTML('beforeend','<th class="right">판매단가</th><th class="right">개당 마진</th><th class="right">마진율</th>');
  $('page-purchases').querySelector('.table-foot').insertAdjacentHTML('afterend',`<section class="panel evidence-panel"><div class="panel-head"><div><h2>주문 증빙 보관</h2><p>거래명세서, 인보이스, 송금내역과 통관 서류를 주문번호에 연결합니다.</p></div></div><div class="evidence-controls"><label class="field"><span>주문번호</span><input id="evidenceOrderNo" list="orderNoList" placeholder="주문번호 입력"><datalist id="orderNoList"></datalist></label><label class="field"><span>증빙 종류</span><select id="evidenceType"><option>거래명세서</option><option>Commercial Invoice</option><option>알리페이 결제내역</option><option>원산지증명서 (C/O)</option><option>수입신고필증</option><option>수입세금계산서</option><option>사입대행사 정산서</option><option>기타</option></select></label><label class="btn btn-primary file-pick">파일 첨부<input id="evidenceFile" type="file" accept=".pdf,image/*,.xlsx,.csv" hidden></label></div><div class="evidence-list" id="evidenceList"><div class="empty">주문번호를 입력하면 첨부된 증빙을 확인할 수 있습니다.</div></div><small class="storage-note">첨부 파일은 이 기기의 브라우저에만 저장됩니다. 기기 간 동기화는 되지 않습니다.</small></section>`);
}
injectUpgradeControls();
function load(){try{const x=JSON.parse(localStorage.getItem(STORAGE));return x&&Array.isArray(x.items)?{...x,settings:{...defaults,...x.settings}}:{items:[],settings:{...defaults}}}catch{return{items:[],settings:{...defaults}}}}
function save(){localStorage.setItem(STORAGE,JSON.stringify(state));document.querySelector('.save-status').innerHTML='<i></i> 자동 저장됨';renderAll()}
function won(n){return '₩'+Math.round(Number(n)||0).toLocaleString('ko-KR')}
function num(id){return Number($(id).value)||0}
function totals(){const goods=state.items.reduce((s,x)=>s+x.price*x.qty,0);const cbm=state.items.reduce((s,x)=>s+x.cbm*x.qty,0);const duty=state.items.reduce((s,x)=>s+x.price*x.qty*x.duty/100,0);const vat=state.items.reduce((s,x)=>s+(x.price*x.qty+x.price*x.qty*x.duty/100)*x.vat/100,0);const s=state.settings,domesticUnit=Math.max(.01,Number(s.domesticUnit)||.2);const ship=cbm*(s.freight+s.inbound)+s.broker+s.bl+s.handling+(s.includeOrigin?s.origin:0)+(cbm?Math.ceil(cbm/domesticUnit)*s.domesticFee:0);return{goods,cbm,duty,vat,tax:duty+vat,ship,total:goods+duty+vat+ship,units:state.items.reduce((a,x)=>a+x.qty,0)}}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function renderAll(){const t=totals();$('kpiGoods').textContent=won(t.goods);$('kpiTax').textContent=won(t.tax);$('kpiShip').textContent=won(t.ship);$('kpiTotal').textContent=won(t.total);$('itemCount').textContent=state.items.length+'개';$('unitCount').textContent=t.units+'개';$('cbmCount').textContent=t.cbm.toFixed(3)+' CBM';$('purchaseTotal').textContent='총 사입 금액 '+won(t.goods);$('tableCount').textContent=state.items.length+'개 품목';$('summaryTotal').textContent=won(t.total);$('sumItems').textContent=state.items.length+'개';$('sumUnits').textContent=t.units+'개';$('sumCbm').textContent=t.cbm.toFixed(3)+' CBM';$('sumProvider').textContent=state.settings.provider;$('sumPayment').textContent=state.settings.payment;$('donutTotal').textContent=won(t.total);$('legendGoods').textContent=won(t.goods);$('legendTax').textContent=won(t.tax);$('legendShip').textContent=won(t.ship);const parts=[t.goods,t.tax,t.ship],colors=['#3970e9','#8064d8','#dc8737'];let cursor=0;const stops=parts.map((v,i)=>{const start=cursor;cursor+=t.total?v/t.total*100:0;return `${colors[i]} ${start}% ${cursor}%`});$('donut').style.background=`conic-gradient(${stops.join(',')||'#dfe5ed 0 100%'})`;renderRecent();renderTable();renderShipping();renderSummary()}
function renderRecent(){const list=$('recentItems');if(!state.items.length){list.innerHTML='<div class="empty">등록된 품목이 없습니다.<br>사입 품목을 추가해 주세요.</div>';return}list.innerHTML=state.items.slice(-5).reverse().map(x=>`<div class="recent-row"><div class="recent-name"><b>${esc(x.name)}</b><small>${esc([x.orderNo,x.supplier,x.option,x.color,x.size].filter(Boolean).join(' · ')||'옵션 없음')} · ${x.qty}개</small></div><div class="recent-price">${x.priceCny==null?'':`¥${Number(x.priceCny).toFixed(2)} / `}${won(x.price*x.qty)}</div></div>`).join('')}
function itemTax(x){return x.price*x.qty*x.duty/100+(x.price*x.qty+x.price*x.qty*x.duty/100)*x.vat/100}
function renderTable(){const q=$('searchInput').value.trim().toLowerCase();const rows=state.items.filter(x=>[x.name,x.hs,x.option,x.orderNo,x.supplier,x.color,x.size].join(' ').toLowerCase().includes(q));$('itemsTable').innerHTML=rows.length?rows.map(x=>`<tr><td class="product-cell"><b>${esc(x.name)}</b><small>${esc([x.orderNo,x.supplier,x.color,x.size].filter(Boolean).join(' · ')||x.cbm.toFixed(3)+' CBM')} · ${x.cbm.toFixed(3)} CBM / 개</small></td><td>${esc(x.option||'-')}</td><td class="right money-cell">${x.priceCny==null?`<span>${won(x.price)}</span>`:`<span>¥${Number(x.priceCny).toFixed(2)}</span><small class="krw-sub">${won(x.price)} · ¥1=${Number(x.exchangeRate||state.settings.exchangeRate).toFixed(4)}원</small>`}</td><td class="right">${x.qty}</td><td class="right money-cell">${won(x.price*x.qty)}</td><td>${esc(x.hs||'-')}</td><td class="right"><span class="tax-badge">${x.duty}%</span></td><td class="right money-cell">${won(itemTax(x))}</td><td><div class="row-actions"><button class="mini-action" data-edit="${x.id}">수정</button><button class="mini-action delete" data-delete="${x.id}">삭제</button></div></td></tr>`).join(''):'<tr><td colspan="9" class="empty">검색 결과가 없습니다.</td></tr>'}
function renderShipping(){const s=state.settings,t=totals();$('shippingPreview').textContent=won(t.ship);const domestic=t.cbm?Math.ceil(t.cbm/s.domesticUnit)*s.domesticFee:0;const lines=[['해운비',t.cbm*s.freight],['입고지 → 선착항',t.cbm*s.inbound],['관세사 / BL / 핸들링',s.broker+s.bl+s.handling],['원산지 증명',s.includeOrigin?s.origin:0],['국내 운송',domestic]];$('shippingLines').innerHTML=lines.map(([a,b])=>`<div class="estimate-line"><span>${a}</span><b>${won(b)}</b></div>`).join('')}
function itemLandedCost(x,t=totals()){const goods=x.price*x.qty,duty=goods*x.duty/100,vat=(goods+duty)*x.vat/100,log=t.cbm?t.ship*(x.cbm*x.qty/t.cbm):0;return{goods,duty,vat,log,total:goods+duty+vat+log}}
function renderMarginPanel(){const priced=state.items.filter(x=>x.salePrice!=null&&Number(x.salePrice)>=0),t=totals();if(!priced.length){$('marginSummary').innerHTML='<div class="panel-head"><div><h2>예상 마진</h2><p>상품에 판매단가를 입력하면 배송·통관 비용을 배분해 계산합니다.</p></div></div><div class="margin-empty">판매단가가 입력된 상품이 없습니다.</div>';return}const revenue=priced.reduce((sum,x)=>sum+x.salePrice*x.qty,0),cost=priced.reduce((sum,x)=>sum+itemLandedCost(x,t).total,0),profit=revenue-cost,rate=revenue?profit/revenue*100:0;$('marginSummary').innerHTML=`<div class="panel-head"><div><h2>예상 마진</h2><p>판매단가가 입력된 ${priced.length}개 상품의 예상 총원가와 비교합니다.</p></div></div><div class="margin-grid"><div><span>예상 매출</span><b>${won(revenue)}</b></div><div><span>배분된 수입원가</span><b>${won(cost)}</b></div><div class="${profit<0?'negative':''}"><span>예상 마진액</span><b>${won(profit)}</b></div><div class="${profit<0?'negative':''}"><span>예상 마진율</span><b>${rate.toFixed(1)}%</b></div></div><small class="storage-note">마진율 = (예상 매출 − 예상 수입원가) ÷ 예상 매출. 입력한 세율과 요금 기준의 참고값입니다.</small>`}
function renderSummary(){const t=totals();const lines=[['총 사입 금액',t.goods],['예상 관세',t.duty],['예상 부가세',t.vat],['배송 · 통관 부대비',t.ship],['예상 총 수입 원가',t.total]];$('costBreakdown').innerHTML=lines.map((x,i)=>`<div class="cost-row ${i===4?'total':''}"><span>${x[0]}</span><b>${won(x[1])}</b></div>`).join('');$('costTable').innerHTML=state.items.length?state.items.map(x=>{const c=itemLandedCost(x,t),unitCost=x.qty?c.total/x.qty:0,unitMargin=x.salePrice==null?null:x.salePrice-unitCost,marginRate=x.salePrice>0?unitMargin/x.salePrice*100:null;return `<tr><td><b>${esc(x.name)}</b><br><small>${esc([x.orderNo,x.supplier,x.option,x.color,x.size].filter(Boolean).join(' · ')||'-')} · ${x.qty}개</small>${x.priceCny==null?'':`<small class="krw-sub">¥${(x.priceCny*x.qty).toFixed(2)} / ${won(x.priceCny*x.exchangeRate*x.qty)}</small>`}</td><td class="right">${won(c.goods)}</td><td class="right">${won(c.duty)}</td><td class="right">${won(c.vat)}</td><td class="right">${won(c.log)}</td><td class="right"><b>${won(c.total)}</b></td><td class="right"><b>${won(unitCost)}</b></td><td class="right">${x.salePrice==null?'—':won(x.salePrice)}</td><td class="right ${unitMargin!=null&&unitMargin<0?'negative':''}">${unitMargin==null?'—':won(unitMargin)}</td><td class="right ${marginRate!=null&&marginRate<0?'negative':''}">${marginRate==null?'—':marginRate.toFixed(1)+'%'}</td></tr>`}).join(''):'<tr><td colspan="10" class="empty">품목을 등록하면 원가 분석이 표시됩니다.</td></tr>';renderMarginPanel()}
const pageNames={dashboard:'대시보드',purchases:'사입 품목 관리',shipping:'배송 · 통관 설정',summary:'수입 원가 분석'};
function go(page){document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x.id==='page-'+page));document.querySelectorAll('[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===page));$('crumb').textContent=pageNames[page];$('sidebar').classList.remove('open');window.scrollTo({top:0,behavior:'smooth'})}
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.page)));document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));$('menuBtn').onclick=()=>$('sidebar').classList.toggle('open');
function openModal(item){$('itemForm').reset();$('editId').value=item?.id||'';$('modalTitle').textContent=item?'사입 품목 수정':'사입 품목 등록';$('itemName').value=item?.name||'';$('itemOption').value=item?.option||'';$('itemHs').value=item?.hs||'';$('itemPrice').value=item?.price??'';$('itemQty').value=item?.qty??1;$('itemCbm').value=item?.cbm??.1;$('itemDuty').value=item?.duty??8;$('itemVat').value=item?.vat??10;previewTax();$('itemModal').classList.add('open');$('itemModal').setAttribute('aria-hidden','false')}
function closeModal(){$('itemModal').classList.remove('open');$('itemModal').setAttribute('aria-hidden','true')}
$('addItemBtn').onclick=()=>openModal();$('closeModal').onclick=$('cancelModal').onclick=closeModal;$('itemModal').addEventListener('click',e=>{if(e.target===$('itemModal'))closeModal()});
function previewTax(){const p=Number($('itemPrice').value)||0,q=Number($('itemQty').value)||0,d=Number($('itemDuty').value)||0,v=Number($('itemVat').value)||0;const duty=p*q*d/100,vat=(p*q+duty)*v/100;$('taxPreview').textContent=`예상 관세 ${won(duty)}  ·  예상 부가세 ${won(vat)}  ·  합계 ${won(duty+vat)}`}
['itemPrice','itemQty','itemDuty','itemVat'].forEach(id=>$(id).addEventListener('input',previewTax));
$('itemForm').onsubmit=e=>{e.preventDefault();const id=$('editId').value||crypto.randomUUID();const item={id,name:$('itemName').value.trim(),option:$('itemOption').value.trim(),hs:$('itemHs').value.trim(),price:num('itemPrice'),qty:num('itemQty'),cbm:num('itemCbm'),duty:num('itemDuty'),vat:num('itemVat')};if(item.qty<1||item.price<0||item.cbm<0)return;const i=state.items.findIndex(x=>x.id===id);if(i>=0)state.items[i]=item;else state.items.push(item);save();closeModal();toast(i>=0?'품목을 수정했습니다.':'품목을 추가했습니다.');go('purchases')};
$('itemsTable').addEventListener('click',e=>{const edit=e.target.closest('[data-edit]'),del=e.target.closest('[data-delete]');if(edit){const item=state.items.find(x=>x.id===edit.dataset.edit);if(item)openModal(item)}if(del){const item=state.items.find(x=>x.id===del.dataset.delete);if(item&&confirm(`"${item.name}" 품목을 삭제할까요?`)){state.items=state.items.filter(x=>x.id!==item.id);save();toast('품목을 삭제했습니다.')}}});
$('searchInput').addEventListener('input',renderTable);
function bindSettings(){const ids=['provider','port','freight','inbound','payment','broker','bl','handling','origin','includeOrigin','domesticUnit','domesticFee'];ids.forEach(id=>{const el=$(id);const key=id;el.addEventListener('change',()=>{state.settings[key]=el.type==='checkbox'?el.checked:(el.type==='number'?Number(el.value):el.value);if(id==='port'&&el.value!=='custom'){$('freight').value=el.value==='weihai'?90000:140000;state.settings.freight=Number($('freight').value)}save()});});$('port').addEventListener('change',()=>{if($('port').value==='custom')return;$('freight').value=$('port').value==='weihai'?90000:140000;state.settings.freight=Number($('freight').value);save()})}
function fillSettings(){Object.entries(state.settings).forEach(([k,v])=>{const el=$(k);if(el){if(el.type==='checkbox')el.checked=!!v;else el.value=v}})}
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2200)}
function download(name,content,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)}
$('exportJson').onclick=()=>{download('diand-corea-backup.json',JSON.stringify(state,null,2),'application/json');toast('백업 파일을 내보냈습니다.')};
$('exportCsv').onclick=$('summaryCsv').onclick=()=>{const t=totals(),rows=[['주문번호','공급처','상품명','옵션','색상','사이즈','단가(CNY)','환율(KRW/CNY)','단가(KRW)','수량','사입합계(KRW)','HS CODE','관세율(%)','부가세율(%)','개당 CBM','예상 관세(KRW)','예상 부가세(KRW)','배분 배송/통관(KRW)','예상 개당 총원가(KRW)','판매단가(KRW)','개당 마진(KRW)','마진율(%)'],...state.items.map(x=>{const c=itemLandedCost(x,t),unit=x.qty?c.total/x.qty:0,margin=x.salePrice==null?null:x.salePrice-unit;return[x.orderNo,x.supplier,x.name,x.option,x.color,x.size,x.priceCny,x.exchangeRate,x.price,x.qty,x.price*x.qty,x.hs,x.duty,x.vat,x.cbm,c.duty,c.vat,c.log,unit,x.salePrice,margin,x.salePrice>0?margin/x.salePrice*100:null]})];download('diand-corea-costs.csv','\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\n'),'text/csv;charset=utf-8');toast('CSV 파일을 내보냈습니다.')};
$('exportJson').insertAdjacentHTML('afterend','<button class="btn btn-light btn-sm" id="importJson">백업 불러오기 ↑</button>');$('importJson').onclick=()=>$('importFile').click();$('importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!Array.isArray(d.items)||!d.settings)throw Error();if(confirm('현재 데이터 대신 백업 데이터를 불러올까요?')){state={items:d.items,settings:{...defaults,...d.settings}};save();fillSettings();toast('백업 데이터를 불러왔습니다.')}}catch{alert('올바른 백업 JSON 파일이 아닙니다.')}e.target.value=''};
$('port').addEventListener('change',()=>{if($('port').value==='custom')toast('직접 해운비를 입력해 주세요.')});
const openModalBase=openModal;
openModal=function(item){
  openModalBase(item);
  $('itemOrderNo').value=item?.orderNo||'';$('itemSupplier').value=item?.supplier||'';$('itemColor').value=item?.color||'';$('itemSize').value=item?.size||'';
  $('itemPriceCny').value=item?.priceCny??'';$('itemExchangeRate').value=item?.exchangeRate??state.settings.exchangeRate;$('itemSalePrice').value=item?.salePrice??'';
  updateItemCurrency();
};
function updateItemCurrency(){
  const cny=Number($('itemPriceCny').value),rate=Number($('itemExchangeRate').value);
  $('itemPrice').value=Number.isFinite(cny*rate)&&cny>=0&&rate>0?Math.round(cny*rate):'';
  $('itemRateNote').textContent=rate>0?`적용 환율: ¥1 = ₩${rate.toFixed(4)} · 이 주문의 환율로 저장됩니다.`:'환율을 입력해 주세요.';
  previewTax();
}
$('itemPriceCny').addEventListener('input',updateItemCurrency);
$('itemExchangeRate').addEventListener('input',updateItemCurrency);
$('itemForm').addEventListener('submit',e=>{
  e.preventDefault();e.stopImmediatePropagation();
  const id=$('editId').value||crypto.randomUUID(),priceCny=$('itemPriceCny').value===''?null:Number($('itemPriceCny').value),rate=Number($('itemExchangeRate').value);
  const item={id,name:$('itemName').value.trim(),option:$('itemOption').value.trim(),hs:$('itemHs').value.trim(),price:priceCny==null?num('itemPrice'):Math.round(priceCny*rate),priceCny,exchangeRate:priceCny==null?null:rate,exchangeDate:priceCny==null?'':(state.settings.exchangeRateDate||'수동 입력'),salePrice:$('itemSalePrice').value===''?null:Number($('itemSalePrice').value),orderNo:$('itemOrderNo').value.trim(),supplier:$('itemSupplier').value.trim(),color:$('itemColor').value.trim(),size:$('itemSize').value.trim(),qty:num('itemQty'),cbm:num('itemCbm'),duty:num('itemDuty'),vat:num('itemVat')};
  if(item.qty<1||item.price<0||item.cbm<0||(item.salePrice!=null&&item.salePrice<0)||(!$('editId').value&&priceCny==null)||(priceCny!=null&&(!Number.isFinite(rate)||rate<=0))){toast('위안화 단가, 판매단가, 수량과 환율을 확인해 주세요.');return}
  const i=state.items.findIndex(x=>x.id===id);if(i>=0)state.items[i]=item;else state.items.push(item);
  save();closeModal();toast(i>=0?'품목을 수정했습니다.':'품목을 추가했습니다.');go('purchases');refreshOrderOptions();
});
$('itemForm').onsubmit=null;
function renderRate(){
  $('exchangeRateInput').value=Number(state.settings.exchangeRate)||'';
  $('manualRateMode').checked=state.settings.exchangeMode==='manual';
  const date=state.settings.exchangeRateDate;
  $('exchangeRateStatus').textContent=state.settings.exchangeMode==='manual'?`수동 환율 · ¥1 = ₩${Number(state.settings.exchangeRate).toFixed(4)}`:date?`기준일 ${date} · Frankfurter 참고환율`:'최신 환율을 불러오지 못하면 직접 입력해 주세요.';
}
async function refreshExchangeRate(){
  if(state.settings.exchangeMode==='manual'){toast('수동 환율 사용 중입니다. 자동 환율로 바꾸려면 체크를 해제해 주세요.');return}
  $('exchangeRateStatus').textContent='환율을 불러오는 중…';
  try{
    const response=await fetch('https://api.frankfurter.dev/v2/rate/cny/krw',{cache:'no-store'});
    if(!response.ok)throw new Error('환율 서비스 응답 오류');
    const data=await response.json();
    if(!(Number(data.rate)>0)||!data.date)throw new Error('환율 데이터 형식 오류');
    state.settings.exchangeRate=Number(data.rate);state.settings.exchangeRateDate=data.date;state.settings.exchangeMode='auto';
    localStorage.setItem(STORAGE,JSON.stringify(state));renderRate();renderTable();toast(`환율을 업데이트했습니다. 기준일 ${data.date}`);
  }catch{renderRate();toast('환율을 가져오지 못했습니다. 저장된 환율을 사용합니다.')}
}
$('refreshRateBtn').addEventListener('click',refreshExchangeRate);
$('manualRateMode').addEventListener('change',()=>{state.settings.exchangeMode=$('manualRateMode').checked?'manual':'auto';if(state.settings.exchangeMode==='manual')state.settings.exchangeRateDate='수동 입력';save();renderRate();if(state.settings.exchangeMode==='auto')refreshExchangeRate()});
$('exchangeRateInput').addEventListener('change',()=>{const rate=Number($('exchangeRateInput').value);if(rate<=0){toast('환율은 0보다 커야 합니다.');renderRate();return}state.settings.exchangeRate=rate;state.settings.exchangeMode='manual';state.settings.exchangeRateDate='수동 입력';save();renderRate()});
let evidenceDbPromise;
function evidenceDb(){if(!('indexedDB'in window))return Promise.reject(new Error('IndexedDB unavailable'));if(!evidenceDbPromise)evidenceDbPromise=new Promise((resolve,reject)=>{const request=indexedDB.open('diand-corea-evidence',1);request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('documents')){const store=db.createObjectStore('documents',{keyPath:'id',autoIncrement:true});store.createIndex('orderNo','orderNo',{unique:false})}};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});return evidenceDbPromise}
async function listEvidence(orderNo){const db=await evidenceDb();return new Promise((resolve,reject)=>{const tx=db.transaction('documents','readonly'),req=tx.objectStore('documents').index('orderNo').getAll(orderNo);req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error)})}
async function renderEvidence(){const orderNo=$('evidenceOrderNo').value.trim();if(!orderNo){$('evidenceList').innerHTML='<div class="empty">주문번호를 입력하면 첨부된 증빙을 확인할 수 있습니다.</div>';return}try{const docs=await listEvidence(orderNo);$('evidenceList').innerHTML=docs.length?docs.map(d=>`<div class="evidence-row"><div><b>${esc(d.type)}</b><small>${esc(d.name)} · ${new Date(d.createdAt).toLocaleDateString('ko-KR')} · ${(d.size/1024).toFixed(0)} KB</small></div><button class="mini-action" data-doc-download="${d.id}">열기</button><button class="mini-action delete" data-doc-delete="${d.id}">삭제</button></div>`).join(''):'<div class="empty">이 주문에 등록된 증빙 파일이 없습니다.</div>'}catch{$('evidenceList').innerHTML='<div class="empty">이 브라우저에서는 증빙 저장을 사용할 수 없습니다.</div>'}}
function refreshOrderOptions(){const orders=[...new Set(state.items.map(x=>x.orderNo).filter(Boolean))];$('orderNoList').innerHTML=orders.map(x=>`<option value="${esc(x)}"></option>`).join('');if(!$('evidenceOrderNo').value&&orders.length)$('evidenceOrderNo').value=orders.at(-1);renderEvidence()}
$('evidenceOrderNo').addEventListener('input',renderEvidence);
$('evidenceFile').addEventListener('change',async e=>{const file=e.target.files[0],orderNo=$('evidenceOrderNo').value.trim();if(!file)return;if(!orderNo){toast('먼저 주문번호를 입력해 주세요.');e.target.value='';return}try{const db=await evidenceDb();await new Promise((resolve,reject)=>{const tx=db.transaction('documents','readwrite');tx.objectStore('documents').add({orderNo,type:$('evidenceType').value,name:file.name,mime:file.type,size:file.size,blob:file,createdAt:new Date().toISOString()});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});toast('증빙 파일을 저장했습니다.');renderEvidence()}catch{toast('파일을 저장하지 못했습니다. 브라우저 저장공간을 확인해 주세요.')}e.target.value=''});
$('evidenceList').addEventListener('click',async e=>{const downloadBtn=e.target.closest('[data-doc-download]'),deleteBtn=e.target.closest('[data-doc-delete]');if(!downloadBtn&&!deleteBtn)return;const db=await evidenceDb(),id=Number((downloadBtn||deleteBtn).dataset.docDownload||(deleteBtn&&deleteBtn.dataset.docDelete));if(downloadBtn){const doc=await new Promise((resolve,reject)=>{const req=db.transaction('documents','readonly').objectStore('documents').get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});if(doc){const url=URL.createObjectURL(doc.blob),a=document.createElement('a');a.href=url;a.download=doc.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}}else if(confirm('이 증빙 파일을 삭제할까요?')){await new Promise(resolve=>{const tx=db.transaction('documents','readwrite');tx.objectStore('documents').delete(id);tx.oncomplete=resolve});renderEvidence()}});
let installPrompt=null;
const installButton=$('installAppBtn');
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;installButton.hidden=false});
installButton.addEventListener('click',async()=>{
  if(!installPrompt){toast('브라우저 메뉴에서 홈 화면에 추가를 선택해 주세요.');return}
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt=null;
  installButton.hidden=true;
});
window.addEventListener('appinstalled',()=>{installButton.hidden=true;toast('앱을 홈 화면에 추가했습니다.')});
$('shareSummary').addEventListener('click',async()=>{
  const t=totals();
  const text=[
    '디앤꼬레아 수입 원가 요약',
    `품목 ${state.items.length}개 · 수량 ${t.units}개 · 총 CBM ${t.cbm.toFixed(3)}`,
    `사입 ${won(t.goods)} · 세금 ${won(t.tax)} · 배송/통관 ${won(t.ship)}`,
    `예상 총 원가 ${won(t.total)}`,
    '※ 입력한 관세율과 요금 기준의 참고용 예상치입니다.'
  ].join('\n');
  try{
    if(navigator.share) await navigator.share({title:'수입 원가 요약',text});
    else {await navigator.clipboard.writeText(text);toast('요약을 클립보드에 복사했습니다.')}
  }catch(error){if(error.name!=='AbortError')toast('공유를 열 수 없습니다. 브라우저 권한을 확인해 주세요.')}
});
fillSettings();bindSettings();renderRate();renderAll();refreshOrderOptions();
if(state.settings.exchangeMode!=='manual')refreshExchangeRate();
