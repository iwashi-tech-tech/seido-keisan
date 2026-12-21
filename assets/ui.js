(function () {
  'use strict';
  var C = window.SeidoCalc;
  function $(id) { return document.getElementById(id); }
  function yen(n) { return Math.round(n).toLocaleString('ja-JP') + '円'; }
  function num(s) {   // 全角数字・カンマ・「円」を許す。空や不正は NaN
    s = String(s).normalize('NFKC').replace(/[,\s円]/g, '');
    if (s === '' || !/^\d+(\.\d+)?$/.test(s)) return NaN;
    return Number(s);
  }
  function setErr(msg) { $('err').textContent = msg || ''; $('result').hidden = !!msg; }
  function wire(fn) {
    var f = $('calc');
    f.addEventListener('submit', function (e) { e.preventDefault(); fn(); });
  }
  var tool = document.body.getAttribute('data-tool');

  if (tool === 'food-tax') wire(function () {
    var m = num($('monthly').value);
    if (isNaN(m) || m <= 0 || m > 10000000) return setErr('1円以上の金額を入力してください。');
    setErr('');
    var r = C.foodTax(m);
    $('r-month').textContent = yen(r.diffMonthly);
    $('r-year').textContent = yen(r.diffYear);
    $('r-24').textContent = yen(r.diff24);
    $('r-after').textContent = yen(r.monthlyAfter);
    $('result').hidden = false;
  });

  if (tool === 'kiso') wire(function () {
    var x = num($('income').value);
    var s = $('soc').value.trim() === '' ? 0 : num($('soc').value);
    if (isNaN(x) || x < 0 || x > 20000000) return setErr('年間の給与収入を0〜2,000万円で入力してください。');
    if (isNaN(s) || s < 0 || s > x) return setErr('社会保険料は0円以上、収入以下で入力してください(空欄は0円)。');
    setErr('');
    var r = C.kiso(x, s), a = r.r7, b = r.r8;
    var rows = [['給与所得控除', a.deduction, b.deduction], ['給与所得', a.salaryIncome, b.salaryIncome],
      ['基礎控除', a.basic, b.basic], ['社会保険料控除', s, s], ['課税所得(1,000円未満切捨て)', a.taxable, b.taxable], ['所得税+復興特別所得税', a.tax, b.tax]];
    $('tbody').innerHTML = rows.map(function (q) {
      return '<tr><td>' + q[0] + '</td><td>' + yen(q[1]) + '</td><td>' + yen(q[2]) + '</td></tr>';
    }).join('');
    $('r-diff').textContent = r.taxDiff > 0 ? '所得税が年およそ ' + yen(r.taxDiff) + ' 少なくなります' :
      (r.taxDiff === 0 ? '所得税の差はありません(どちらも同額)' : '所得税が年 ' + yen(-r.taxDiff) + ' 多くなります');
    $('result').hidden = false;
  });

  if (tool === 'kodomo-nisa') wire(function () {
    var age = Number($('age').value), end = Number($('end').value);
    var m = num($('monthly').value), rate = num($('rate').value);
    if (isNaN(m) || m <= 0) return setErr('月の積立額を入力してください。');
    if (m > 50000) return setErr('年間の投資枠は60万円のため、月5万円(50,000円)までです。');
    if (isNaN(rate) || rate > 30) return setErr('年率は0〜30(%)で入力してください(マイナスは入力できません)。');
    setErr('');
    var r = C.kodomoNisa(age, m, rate, end);
    $('r-prin').textContent = yen(r.principal);
    $('r-val').textContent = yen(r.value);
    $('r-gain').textContent = yen(r.gain);
    $('r-tax').textContent = yen(r.taxRef);
    $('r-cap').textContent = r.capHit ? '非課税保有限度額600万円に ' + (r.capMonth - 1) + 'か月分の積立で達するため、それ以降は積み立てない前提です。' : '';
    $('r-years').textContent = (18 - age) + '年(' + r.payMonths + 'か月)';
    $('result').hidden = false;
  });
})();
