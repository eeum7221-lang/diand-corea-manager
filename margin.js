// Extended margin and break-even analysis for the import cost manager.
Object.assign(defaults, {
  saleVatIncluded: true,
  saleVatRate: 10,
  importVatRecoverable: false,
  salesFeeRate: 0,
  saleCostPerUnit: 0
});
state.settings = { ...defaults, ...state.settings };

function saleNetUnit(item) {
  const sale = Math.max(0, Number(item.salePrice) || 0);
  const rate = Math.max(0, Number(state.settings.saleVatRate) || 0);
  return state.settings.saleVatIncluded && rate ? sale / (1 + rate / 100) : sale;
}

function itemProfitCost(item, all = totals()) {
  const cash = itemLandedCost(item, all);
  const recoverableVat = state.settings.importVatRecoverable ? cash.vat : 0;
  return { ...cash, profitTotal: cash.total - recoverableVat };
}

function itemMargin(item, all = totals()) {
  if (item.salePrice == null || !Number.isFinite(Number(item.salePrice))) return null;
  const qty = Math.max(0, Number(item.qty) || 0);
  const revenue = saleNetUnit(item) * qty;
  const saleFees = (Math.max(0, Number(item.salePrice) || 0) * (Number(state.settings.salesFeeRate) || 0) / 100
    + (Number(state.settings.saleCostPerUnit) || 0)) * qty;
  const cost = itemProfitCost(item, all).profitTotal;
  const profit = revenue - saleFees - cost;
  return { revenue, saleFees, cost, profit, unitProfit: qty ? profit / qty : 0, marginRate: revenue ? profit / revenue * 100 : 0 };
}

function breakEvenScenario(item, billedCbm) {
  const s = state.settings;
  const unitDuty = item.price * item.duty / 100;
  const unitImportVat = (item.price + unitDuty) * item.vat / 100;
  const vatCost = s.importVatRecoverable ? 0 : unitImportVat;
  const saleNet = saleNetUnit(item);
  const saleFee = (Number(item.salePrice) || 0) * (Number(s.salesFeeRate) || 0) / 100;
  const contribution = saleNet - saleFee - (Number(s.saleCostPerUnit) || 0) - item.price - unitDuty - vatCost;
  const domesticUnit = Math.max(.01, Number(s.domesticUnit) || .2);
  const shipmentCost = billedCbm * (s.freight + s.inbound) + s.broker + s.bl + s.handling
    + (s.includeOrigin ? s.origin : 0) + Math.ceil(billedCbm / domesticUnit) * s.domesticFee;
  const capacity = item.cbm > 0 ? Math.floor((billedCbm + 1e-9) / item.cbm) : null;
  const required = contribution > 0 ? Math.ceil(shipmentCost / contribution) : null;
  const fullLoadProfit = capacity == null ? null : capacity * contribution - shipmentCost;
  return { billedCbm, capacity, required, fullLoadProfit, contribution, shipmentCost };
}

function marginControls() {
  return `<div class="margin-controls">
    <label><input type="checkbox" data-margin-setting="saleVatIncluded" ${state.settings.saleVatIncluded ? 'checked' : ''}> 판매가에 부가세 포함</label>
    <label class="margin-number">판매 부가세율 (%)<input type="number" min="0" max="100" step="0.1" data-margin-setting="saleVatRate" value="${Number(state.settings.saleVatRate) || 0}"></label>
    <label><input type="checkbox" data-margin-setting="importVatRecoverable" ${state.settings.importVatRecoverable ? 'checked' : ''}> 수입 부가세 공제 가능분을 손익원가에서 제외</label>
    <label class="margin-number">판매 수수료율 (%)<input type="number" min="0" max="100" step="0.1" data-margin-setting="salesFeeRate" value="${Number(state.settings.salesFeeRate) || 0}"></label>
    <label class="margin-number">개당 판매·포장비 (원)<input type="number" min="0" step="1" data-margin-setting="saleCostPerUnit" value="${Number(state.settings.saleCostPerUnit) || 0}"></label>
  </div>`;
}

renderMarginPanel = function renderMarginPanelExtended() {
  const priced = state.items.filter(item => item.salePrice != null && Number.isFinite(Number(item.salePrice)));
  const all = totals();
  const controls = marginControls();
  if (!priced.length) {
    $('marginSummary').innerHTML = `<div class="panel-head"><div><h2>예상 마진과 손익분기</h2><p>판매단가를 입력하면 수량별 마진과 CBM별 손익분기 수량을 계산합니다.</p></div></div>${controls}<div class="margin-empty">판매단가가 입력된 상품이 없습니다.</div>`;
    return;
  }

  const rows = priced.map(item => ({ item, margin: itemMargin(item, all) }));
  const revenue = rows.reduce((sum, row) => sum + row.margin.revenue, 0);
  const cost = rows.reduce((sum, row) => sum + row.margin.cost, 0);
  const fees = rows.reduce((sum, row) => sum + row.margin.saleFees, 0);
  const profit = revenue - cost - fees;
  const marginRate = revenue ? profit / revenue * 100 : 0;
  const scenarios = [.2, .5, 1, 2];
  const vatBasis = state.settings.importVatRecoverable ? '공제 가능 수입부가세 제외' : '수입부가세 포함';

  $('marginSummary').innerHTML = `<div class="panel-head"><div><h2>예상 마진과 손익분기</h2><p>판매가 입력 상품 ${priced.length}종 · 상품별 입력 수량을 모두 판매한다고 가정합니다.</p></div></div>
    ${controls}
    <div class="margin-grid">
      <div><span>예상 매출 (VAT 제외)</span><b>${won(revenue)}</b></div>
      <div><span>손익 기준 수입원가</span><b>${won(cost)}</b></div>
      <div><span>판매 수수료·변동비</span><b>${won(fees)}</b></div>
      <div class="${profit < 0 ? 'negative' : ''}"><span>예상 마진액</span><b>${won(profit)}</b></div>
      <div class="${profit < 0 ? 'negative' : ''}"><span>마진율</span><b>${marginRate.toFixed(1)}%</b></div>
    </div>
    <div class="cash-note">전체 주문 예상 현금지출: <b>${won(all.total)}</b> (수입 부가세 포함) · 손익 계산 기준: ${vatBasis}</div>
    <div class="break-even-list">${rows.map(({ item, margin }) => {
      const unitCbm = Number(item.cbm) || 0;
      const itemScenarios = scenarios.map(cbm => breakEvenScenario(item, cbm));
      const actualCbm = unitCbm * (Number(item.qty) || 0);
      if (actualCbm > 0 && !scenarios.some(cbm => Math.abs(cbm - actualCbm) < .001)) itemScenarios.push(breakEvenScenario(item, actualCbm));
      const tableRows = itemScenarios.map(scenario => {
        const requiredText = scenario.required == null ? '판매가 부족' : `${scenario.required.toLocaleString('ko-KR')}개`;
        const capacityText = scenario.capacity == null ? 'CBM 입력 필요' : `${scenario.capacity.toLocaleString('ko-KR')}개`;
        const isPossible = scenario.capacity != null && scenario.required != null && scenario.required <= scenario.capacity;
        const status = scenario.capacity == null || scenario.required == null ? '수치 확인 필요' : (isPossible ? '손익분기 가능' : '용량 안에서 어려움');
        const result = scenario.fullLoadProfit == null ? '—' : won(scenario.fullLoadProfit);
        return `<tr><td>${scenario.billedCbm.toFixed(2)} CBM</td><td>${capacityText}</td><td><b>${requiredText}</b></td><td class="${isPossible ? 'break-even-ok' : 'negative'}">${status}</td><td class="right ${scenario.fullLoadProfit != null && scenario.fullLoadProfit < 0 ? 'negative' : ''}">${result}</td></tr>`;
      }).join('');
      return `<details class="break-even-item"><summary><b>${esc(item.name)}</b><span>현재 ${item.qty}개 · ${actualCbm.toFixed(3)} CBM · 현재 마진 ${won(margin.profit)}</span></summary>
        <div class="table-scroll break-even-scroll"><table><thead><tr><th>청구 CBM</th><th>최대 적재량</th><th>손익분기 판매수량</th><th>판정</th><th class="right">최대 적재 시 마진</th></tr></thead><tbody>${tableRows}</tbody></table></div>
        <small class="storage-note">해당 CBM을 이 상품이 전부 차지하고 운임·건별 고정비를 모두 부담하며, 필요한 수량을 모두 판매하는 시나리오입니다. 혼적이면 건별 비용을 나눠 계산해야 합니다.</small>
      </details>`;
    }).join('')}</div>
    <small class="storage-note">손익분기 수량은 판매 부가세, 입력한 수입세율, CBM 요금, 건별 고정비와 판매 변동비 기준의 예상치입니다.</small>`;
};

renderSummary = function renderSummaryExtended() {
  const all = totals();
  const lines = [['총 사입 금액', all.goods], ['예상 관세', all.duty], ['예상 부가세', all.vat], ['배송 · 통관 부대비', all.ship], ['예상 총 수입 현금지출', all.total]];
  $('costBreakdown').innerHTML = lines.map((row, index) => `<div class="cost-row ${index === 4 ? 'total' : ''}"><span>${row[0]}</span><b>${won(row[1])}</b></div>`).join('');
  const head = $('page-summary').querySelector('.product-cost-panel thead tr');
  if (head.children[5]) head.children[5].textContent = '수입 현금원가';
  if (head.children[6]) head.children[6].textContent = '개당 손익원가';
  $('costTable').innerHTML = state.items.length ? state.items.map(item => {
    const cash = itemLandedCost(item, all);
    const profitCost = itemProfitCost(item, all).profitTotal;
    const margin = itemMargin(item, all);
    const unitCost = item.qty ? profitCost / item.qty : 0;
    return `<tr><td><b>${esc(item.name)}</b><br><small>${esc([item.orderNo, item.supplier, item.option, item.color, item.size].filter(Boolean).join(' · ') || '-')} · ${item.qty}개</small>${item.priceCny == null ? '' : `<small class="krw-sub">¥${(item.priceCny * item.qty).toFixed(2)} / ${won(item.priceCny * item.exchangeRate * item.qty)}</small>`}</td><td class="right">${won(cash.goods)}</td><td class="right">${won(cash.duty)}</td><td class="right">${won(cash.vat)}</td><td class="right">${won(cash.log)}</td><td class="right"><b>${won(cash.total)}</b></td><td class="right"><b>${won(unitCost)}</b></td><td class="right">${item.salePrice == null ? '—' : won(item.salePrice)}</td><td class="right ${margin && margin.unitProfit < 0 ? 'negative' : ''}">${margin ? won(margin.unitProfit) : '—'}</td><td class="right ${margin && margin.marginRate < 0 ? 'negative' : ''}">${margin ? margin.marginRate.toFixed(1) + '%' : '—'}</td></tr>`;
  }).join('') : '<tr><td colspan="10" class="empty">품목을 등록하면 원가 분석이 표시됩니다.</td></tr>';
  renderMarginPanel();
};

$('marginSummary').addEventListener('change', event => {
  const input = event.target.closest('[data-margin-setting]');
  if (!input) return;
  const key = input.dataset.marginSetting;
  state.settings[key] = input.type === 'checkbox' ? input.checked : Math.max(0, Number(input.value) || 0);
  save();
});

renderAll();
