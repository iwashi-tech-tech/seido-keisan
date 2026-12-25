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

  if (tool === 'shoninkyu') wire(function () {
    function opt(id) { return $(id).value.trim() === '' ? 0 : num($(id).value); }
    var m = num($('pay').value), b1 = opt('bonus1'), b2 = opt('bonus2');
    if (isNaN(m) || m < 150000 || m > 600000) return setErr('毎月の給料を15万〜60万円で入力してください(例 250000)。');
    if (isNaN(b1) || isNaN(b2) || b1 > 1500000 || b2 > 3000000) return setErr('ボーナスは、1年目は150万円まで、2年目は300万円までで入力してください(空欄は0円)。');
    setErr('');
    var r = C.shoninkyu(m, Number($('pref').value), b1, b2), s = r.social, a = [r.y1, r.y2, r.y3];
    var rows = [['額面', [m, m, m]], ['健康保険(支援金を含む)', [s.health, s.health, s.health]], ['厚生年金', [s.pension, s.pension, s.pension]], ['雇用保険', [s.employ, s.employ, s.employ]],
      ['所得税(月割り)', a.map(function (q) { return q.incomeTax; })], ['住民税', a.map(function (q) { return q.resident; })], ['手取り', a.map(function (q) { return q.net; })]];
    $('tbody').innerHTML = rows.map(function (q) {
      return '<tr><td>' + q[0] + '</td>' + q[1].map(function (v) { return '<td>' + v.toLocaleString('ja-JP') + '</td>'; }).join('') + '</tr>';
    }).join('');
    $('r-net').textContent = yen(r.y1.net); $('r-net2').textContent = yen(r.y2.net);
    var d = r.y1.net - r.y2.net;
    $('r-diff').textContent = d > 0 ? '給料が同じなら、2年目の6月から月およそ ' + yen(d) + ' 減ります。' : '';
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

  if (tool === 'hitorigurashi') wire(function () {
    function opt(id, blank) { return $(id).value.trim() === '' ? blank : num($(id).value); }
    var v = { net: num($('net').value), rent: num($('rent').value), food: opt('food', 49321), util: opt('util', 13333), phone: opt('phone', 0), line: opt('line', 0), other: opt('other', 0),
      dep: opt('dep', 0), key: opt('key', 0), broker: Number($('broker').value), move: opt('move', 0), goods: opt('goods', 0) };
    if (isNaN(v.net) || v.net < 50000 || v.net > 2000000) return setErr('毎月の手取りを5万〜200万円で入力してください(例 200000)。');
    if (isNaN(v.rent) || v.rent > 1000000) return setErr('家賃を100万円までで入力してください(実家などで0円なら0)。');
    if ([v.food, v.util, v.phone, v.line, v.other, v.move, v.goods].some(function (q) { return isNaN(q) || q > 10000000; })) return setErr('金額は数字で入力してください(空欄でもかまいません)。');
    if (isNaN(v.dep) || isNaN(v.key) || v.dep > 12 || v.key > 12) return setErr('敷金と礼金は、家賃の何か月分かを0〜12で入力してください。');
    setErr('');
    var r = C.hitorigurashi(v);
    function fill(id, rows) { $(id).innerHTML = rows.map(function (q) { return '<tr><td>' + q[0] + '</td><td>' + yen(q[1]) + '</td></tr>'; }).join(''); }
    fill('tbody', [['手取り', v.net], ['家賃', v.rent], ['食費', v.food], ['水道・光熱費', v.util], ['スマホ代', v.phone], ['インターネット代', v.line], ['そのほか', v.other]]);
    fill('tbody2', [['最初の家賃', r.fee.rent], ['敷金', r.fee.dep], ['礼金', r.fee.key], ['仲介手数料', r.fee.broker], ['引っ越し代', r.fee.move], ['家具・家電など', r.fee.goods]]);
    $('r-left').textContent = r.left >= 0 ? yen(r.left) : yen(-r.left) + ' 足りません';
    $('r-share').textContent = r.share.toFixed(1) + '%';
    $('r-init').textContent = yen(r.init);
    $('r-save').textContent = r.months === null ? '毎月の残りがないため、貯める月数は計算できません。' : '毎月の残りをすべて貯めると、同じ額が貯まるまで ' + r.months + 'か月です。';
    $('result').hidden = false;
  });
})();
