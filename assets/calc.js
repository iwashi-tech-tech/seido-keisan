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

  // (e) 初任給の手取り。2027年4月入社・40歳未満・扶養なし・給与だけの人
  // 標準報酬月額(健康保険・厚生年金に共通の範囲。境目は隣の等級との中間)
  var GRADES = [88, 98, 104, 110, 118, 126, 134, 142, 150, 160, 170, 180, 190, 200, 220, 240, 260, 280, 300, 320, 340, 360, 380, 410, 440, 470, 500, 530, 560, 590, 620, 650];
  function stdPay(m) {
    for (var i = 0; i < GRADES.length - 1; i++) if (m < (GRADES[i] + GRADES[i + 1]) * 500) return GRADES[i] * 1000;
    return 650000;
  }
  function half(x) { return Math.ceil(Math.round(x * 1000) / 1000 - 0.5); }   // 50銭以下は切り捨て
  // base = 標準報酬月額(賞与は標準賞与額)、gross = 額面、healthPct = 健康保険料率(労使合計の%)
  function social(base, gross, healthPct) {
    var h = half(base * healthPct / 200), c = half(base * 0.23 / 200), p = half(base * 0.0915), e = half(gross * 0.005);
    return { health: h + c, pension: p, employ: e, total: h + c + p + e };
  }
  // 令和10年分以後(いまの法律): 給与所得控除は最低69万円、基礎控除は62万円(合計所得132万円以下は99万円)
  function salaryIncomeR10(x) {
    if (x > 3600000) return x - dedHigh(x);
    return Math.max(0, x - Math.max(690000, Math.ceil(x * 3 / 10) + 80000));
  }
  function basicR10(s) { return s <= 1320000 ? 990000 : 620000; }
  // 住民税(年額)。inc = 合計所得。非課税の目安45万円は東京23区などの単身者
  function residentTax(inc, soc) {
    if (inc <= 450000) return 0;
    var t = Math.max(0, Math.floor((inc - 430000 - soc) / 1000) * 1000);
    var adj = t <= 2000000 ? Math.min(50000, t) : 50000;      // 調整控除(200万円超は下限の2,500円)
    var city = Math.floor(Math.round(t * 0.06 - adj * 0.03) / 100) * 100;
    var pref = Math.floor(Math.round(t * 0.04 - adj * 0.02) / 100) * 100;
    return Math.max(0, city) + Math.max(0, pref) + 5000;      // 均等割4,000円+森林環境税1,000円
  }
  function shoninkyu(m, healthPct, bonus1, bonus2) {
    var s = social(stdPay(m), m, healthPct), y = m * 12;
    function bs(b) { return b > 0 ? social(Math.floor(b / 1000) * 1000, b, healthPct).total : 0; }
    var it1 = Math.round(incomeTax(Math.max(0, salaryIncomeR8(y) - basicR8(salaryIncomeR8(y)) - s.total * 12)) / 12);
    var it2 = Math.round(incomeTax(Math.max(0, salaryIncomeR10(y) - basicR10(salaryIncomeR10(y)) - s.total * 12)) / 12);
    var r2 = residentTax(salaryIncomeR8(m * 9 + bonus1), s.total * 9 + bs(bonus1));    // 1年目の4〜12月分
    var r3 = residentTax(salaryIncomeR10(y + bonus2), s.total * 12 + bs(bonus2));      // 2年目の1〜12月分
    function row(it, r) { var q = Math.round(r / 12); return { incomeTax: it, resident: q, residentYear: r, net: m - s.total - it - q }; }
    return { std: stdPay(m), social: s, y1: row(it1, 0), y2: row(it2, r2), y3: row(it2, r3) };
  }

  // (f) 一人暮らし。v = 円の額と、敷金・礼金・仲介手数料の月数
  function hitorigurashi(v) {
    var out = v.rent + v.food + v.util + v.phone + v.line + v.other;
    var left = v.net - out;
    var fee = { rent: v.rent, dep: Math.round(v.rent * v.dep), key: Math.round(v.rent * v.key), broker: Math.round(v.rent * v.broker), move: v.move, goods: v.goods };
    var init = fee.rent + fee.dep + fee.key + fee.broker + fee.move + fee.goods;
    return { out: out, left: left, share: v.rent / v.net * 100, fee: fee, init: init, months: left > 0 ? Math.ceil(init / left) : null };
  }

  root.SeidoCalc = { hitorigurashi: hitorigurashi, foodTax: foodTax, kiso: kiso, kodomoNisa: kodomoNisa, incomeTax: incomeTax,
    salaryIncomeR7: salaryIncomeR7, salaryIncomeR8: salaryIncomeR8, basicR7: basicR7, basicR8: basicR8,
    shoninkyu: shoninkyu, stdPay: stdPay, residentTax: residentTax, salaryIncomeR10: salaryIncomeR10, basicR10: basicR10 };
  if (typeof module !== 'undefined') module.exports = root.SeidoCalc;
})(typeof window !== 'undefined' ? window : this);
