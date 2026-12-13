import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync('index.html', 'utf8');
const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/' });
const { window } = dom;
const doc = window.document;

let fails = 0;
const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };

const pause = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));

console.log('\n[首页]');
ok(!!doc.querySelector('.bar h1'), '标题存在');
const cards = [...doc.querySelectorAll('[data-lv]')];
ok(cards.length === window.DATA.levels.length + 1, '关卡卡片数 = 关卡+测试 (实际 ' + cards.length + ')');
ok(!cards[0].classList.contains('locked'), '第 1 关默认解锁');
ok(cards[1].classList.contains('locked'), '第 2 关默认锁定');
ok(doc.body.textContent.includes('累计练字'), '总览卡存在');

console.log('\n[进入第 1 关]');
click(cards[0]);
const kb = doc.getElementById('kb');
ok(!!kb, '键盘已渲染');
ok(doc.querySelectorAll('.k').length === 26, '26 个键');
ok(doc.getElementById('char').textContent === 'zhi', '首个音节 zhi, 实际 ' + doc.getElementById('char').textContent);
ok(doc.getElementById('s0').textContent === 'v', '槽位显示目标键 v');
ok(doc.querySelector('.k[data-k="v"]').classList.contains('target'), '目标键高亮 v');
ok(doc.querySelector('.k[data-k="v"] small').textContent.includes('zh'), 'V 键标注 zh');

console.log('\n[打错一键]');
const press = (k) => window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: k }));
press('z');
ok(doc.getElementById('s0').classList.contains('bad') || doc.getElementById('st-acc').textContent === '0%', '错误反馈');
ok(doc.getElementById('st-acc').textContent === '0%', '正确率归零, 实际 ' + doc.getElementById('st-acc').textContent);

console.log('\n[正确打完整关]');
const D = window.DATA;
const items = D.levels[0].items;
let count = 0;
for (const u of items) {
  for (const ch of u.code) { press(ch); count++; }
}
const res = doc.querySelector('.res');
ok(!!res, '结算页出现');
ok(doc.body.textContent.includes('通关'), '显示通关');
ok(doc.body.textContent.includes(String(items.length)), '完成字数正确');
ok(doc.querySelectorAll('.stars').length === 1, '星级区块存在');
const store = JSON.parse(window.localStorage.getItem('sp_xiaohe_v1'));
ok(store && store.best.s1, '成绩已保存');
ok(store.totalChars >= items.length, '累计字数已累计');

console.log('\n[下一关解锁]');
click(doc.querySelector('[data-act="home"]'));
const cards2 = [...doc.querySelectorAll('[data-lv]')];
ok(!cards2[1].classList.contains('locked'), '第 2 关解锁');
ok(cards2[0].querySelector('.stars').textContent.includes('★'), '第 1 关显示星星');
ok(doc.querySelector('.overview').textContent.includes('1'), '已通关计数更新');

console.log('\n[其它页面]');
click(doc.querySelector('[data-go="chart"]'));
ok(doc.body.textContent.includes('韵母 → 键位对照'), '键位图页');
ok(doc.querySelectorAll('.ck').length === 26, '键位图 26 键');
click(doc.querySelector('[data-go="home"]'));
click(doc.querySelector('[data-go="guide"]'));
ok(doc.body.textContent.includes('零声母规则'), '教程页');
click(doc.querySelector('[data-go="home"]'));
click(doc.querySelector('[data-go="settings"]'));
ok(doc.body.textContent.includes('按键音效'), '设置页');
const rows = [...doc.querySelectorAll('[data-set]')];
click(rows[0]);
ok(doc.body.textContent.includes('开'), '开关可点');

console.log('\n[限时测试未解锁]');
click(doc.querySelector('[data-go="home"]'));
const testCard = doc.querySelector('[data-lv="test"]');
ok(testCard.classList.contains('locked'), '测试关默认锁定');

console.log('\n[第 2 关：提示关闭后仍能打]');
click(doc.querySelectorAll('[data-lv]')[1]);
ok(doc.getElementById('s0').textContent === '·', '设置里关闭提示后槽位为 ·');
click(doc.getElementById('hintbtn'));
ok(/[a-z]/.test(doc.getElementById('s0').textContent), '打开提示后槽位显示字母');
for (const u of D.levels[1].items) for (const ch of u.code) press(ch);
ok(!!doc.querySelector('.res'), '第 2 关结算出现');

/* ---------- 长句/段落（流水模式） ---------- */
console.log('\n[长句/段落]');
{
  const passed = {};
  for (const l of window.DATA.levels) passed[l.id] = true;
  delete passed.d4; delete passed.d5; delete passed.d6;
  const dom2 = new JSDOM(html, {
    runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/',
    beforeParse(w) { w.localStorage.setItem('sp_xiaohe_v1', JSON.stringify({ best: {}, passed, settings: { hint: true, labels: true, sound: false }, totalChars: 0, totalMs: 0, testBest: 0 })); },
  });
  const w2 = dom2.window, d2 = w2.document;
  const press2 = (k) => w2.document.dispatchEvent(new w2.KeyboardEvent('keydown', { key: k }));
  const lv = w2.DATA.levels.find((x) => x.id === 'd4');
  d2.querySelector('[data-lv="d4"]').dispatchEvent(new w2.MouseEvent('click', { bubbles: true }));
  ok(!!d2.getElementById('passage'), '段落视图已渲染');
  ok(!d2.getElementById('char'), '流水模式不再显示单个大字');
  const spans = [...d2.querySelectorAll('.passage .c')];
  ok(spans.length === lv.items.length, '文本流汉字数 = 练习单元数 (' + spans.length + '/' + lv.items.length + ')');
  ok(d2.querySelectorAll('.passage .punct').length > 0, '标点也保留显示');
  ok(spans[0].className.includes('cur'), '第一个字高亮');
  ok(d2.querySelector('.passage').textContent.includes('每天'), '正文正确');

  // 打 10 个字，检查高亮推进
  for (let i = 0; i < 10; i++) for (const ch of lv.items[i].code) press2(ch);
  const spansAfter = [...d2.querySelectorAll('.passage .c')];
  ok(spansAfter[9].className.includes('done'), '已打的字变暗');
  ok(spansAfter[10].className.includes('cur'), '高亮推进到第 11 个字');
  ok(d2.getElementById('cnt').textContent === '11/' + lv.items.length, '计数正确');

  // 打完整段
  for (let i = 10; i < lv.items.length; i++) for (const ch of lv.items[i].code) press2(ch);
  ok(!!d2.querySelector('.res'), '段落关结算出现');
  ok(d2.body.textContent.includes('通关'), '段落关判定通关');
}

console.log(fails ? `\n有 ${fails} 项失败` : '\n全部通过');
process.exit(fails ? 1 : 0);
