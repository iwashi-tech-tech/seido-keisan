/* 計算ロジック(画面に依存しない)。tests/ で単体テストする。 */
(function (root) {
  'use strict';

  // (a) 飲食料品の消費税 1% 特例。monthly = 現在(8%)の税込の飲食料品支出(円/月)
  function foodTax(monthly) {
    var after = monthly * 101 / 108;           // 税抜価格不変として 1% 課税後の税込額
    var diffM = monthly - after;
    return {
      monthlyBefore: monthly,
      monthlyAfter: Math.round(after),
      diffMonthly: Math.round(diffM),
      diffYear: Math.round(diffM * 12),
      diff24: Math.round(diffM * 24)           // 2027/4〜2029/3 の24か月
    };
  }

  // 給与所得控除(220万円以上は令和8年改正で変更なし。令和7年分の本則と同じ式)
  function dedHigh(x) {
    if (x <= 3600000) return Math.ceil(x * 3 / 10) + 80000;   // 円未満は切り上げ
    if (x <= 6600000) return Math.ceil(x * 2 / 10) + 440000;
    if (x <= 8500000) return Math.ceil(x / 10) + 1100000;
    return 1950000;
  }
  // 令和7年分(改正前): 最低保障65万円
  function salaryIncomeR7(x) {
    var d = x <= 1900000 ? 650000 : dedHigh(x);
    return Math.max(0, x - Math.min(d, x));
  }
  // 令和8・9年分(最低保障74万円。220万円未満は国税庁の特例の表)
  function salaryIncomeR8(x) {
    if (x >= 2200000) return x - dedHigh(x);
    if (x < 741000) return 0;
    if (x < 2191000) return x - 740000;
    if (x < 2193000) return 1451000;
    if (x < 2196000) return 1453000;
    return 1456000;
  }
  // 基礎控除(合計所得金額 = 給与所得のみとする。2,350万円以下の範囲)
  function basicR7(s) {
    if (s <= 1320000) return 950000;
    if (s <= 3360000) return 880000;
    if (s <= 4890000) return 680000;
    if (s <= 6550000) return 630000;
    return 580000;
  }
  function basicR8(s) {
    if (s <= 4890000) return 1040000;
    if (s <= 6550000) return 670000;
    return 620000;
  }
  // 所得税(復興特別所得税 2.1% を含む。100円未満切り捨て)
  function incomeTax(taxable) {
    var t = Math.floor(taxable / 1000) * 1000;
    var tax;
    if (t <= 0) tax = 0;
    else if (t <= 1950000) tax = t * 0.05;
    else if (t <= 3300000) tax = t * 0.10 - 97500;
    else if (t <= 6950000) tax = t * 0.20 - 427500;
    else if (t <= 9000000) tax = t * 0.23 - 636000;
    else if (t <= 18000000) tax = t * 0.33 - 1536000;
    else if (t <= 40000000) tax = t * 0.40 - 2796000;
    else tax = t * 0.45 - 4796000;
    tax = Math.floor(tax);                       // 基準所得税額(円未満切り捨て)
    return Math.floor(tax * 1.021 / 100) * 100;
  }
  function side(x, socIns, salaryFn, basicFn) {
    var inc = salaryFn(x);
    var basic = basicFn(inc);
    var taxable = Math.max(0, inc - basic - socIns);
    return { salaryIncome: inc, deduction: x - inc, basic: basic, taxable: Math.floor(taxable / 1000) * 1000, tax: incomeTax(taxable) };
  }
  // (b) x = 年間給与収入、socIns = 社会保険料(年額)
  function kiso(x, socIns) {
    var a = side(x, socIns, salaryIncomeR7, basicR7);
    var b = side(x, socIns, salaryIncomeR8, basicR8);
    return { r7: a, r8: b, taxDiff: a.tax - b.tax };
  }

  // (d) こども向けつみたて投資枠。age=開始時の年齢(0〜17)、monthly=月積立額、ratePct=年率(%)、endAge=評価する年齢
  function kodomoNisa(age, monthly, ratePct, endAge) {
    var months = (endAge - age) * 12;
    var payMonths = (18 - age) * 12;
    var r = Math.pow(1 + ratePct / 100, 1 / 12) - 1;
    var bal = 0, prin = 0, capHit = false, capMonth = null;
    for (var i = 1; i <= months; i++) {
      bal = bal * (1 + r);
      if (i <= payMonths) {
        var add = Math.min(monthly, 6000000 - prin);
        if (add < monthly) { capHit = true; if (capMonth === null) capMonth = i; }
        if (add > 0) { bal += add; prin += add; }
      }
    }
    var gain = bal - prin;
    return {
      principal: prin, value: Math.round(bal), gain: Math.round(gain),
      taxRef: gain > 0 ? Math.floor(gain * 0.20315) : 0,
      capHit: capHit, capMonth: capMonth, payMonths: payMonths
    };
  }

  root.SeidoCalc = { foodTax: foodTax, kiso: kiso, kodomoNisa: kodomoNisa, incomeTax: incomeTax,
    salaryIncomeR7: salaryIncomeR7, salaryIncomeR8: salaryIncomeR8, basicR7: basicR7, basicR8: basicR8 };
  if (typeof module !== 'undefined') module.exports = root.SeidoCalc;
})(typeof window !== 'undefined' ? window : this);
