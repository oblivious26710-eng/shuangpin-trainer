import { chromium } from 'playwright-core';
import fs from 'node:fs';

const exe = '/root/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux-arm64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const shots = [];

async function page(w, h, mobile, name) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: 2,
    isMobile: mobile,
    hasTouch: mobile,
  });
  return { ctx, name };
}

const base = 'http://127.0.0.1:8899/index.html';

// 1. 首页
let { ctx } = await page(390, 844, true);
let p = await ctx.newPage();
await p.goto(base, { waitUntil: 'load' });
await p.waitForTimeout(300);
await p.screenshot({ path: 'docs/shot-home.png' });
shots.push('home');

// 2. 练习页（第 1 关）
await p.click('[data-lv="s1"]');
await p.waitForTimeout(250);
await p.screenshot({ path: 'docs/shot-practice.png' });
shots.push('practice');

// 3. 打错一键 + 打对一键后的状态
await p.keyboard.press('z');
await p.waitForTimeout(120);
await p.screenshot({ path: 'docs/shot-wrong.png' });
shots.push('wrong');

// 4. 打完一关的结算
const items = await p.evaluate(() => window.DATA.levels[0].items.map((u) => u.code));
for (const code of items) for (const ch of code) await p.keyboard.press(ch);
await p.waitForTimeout(300);
await p.screenshot({ path: 'docs/shot-result.png' });
shots.push('result');

// 5. 键位图
await p.click('[data-act="home"]');
await p.click('[data-go="chart"]');
await p.waitForTimeout(250);
await p.screenshot({ path: 'docs/shot-chart.png' });
shots.push('chart');

// 6. 教程
await p.click('[data-go="home"]');
await p.click('[data-go="guide"]');
await p.waitForTimeout(250);
await p.screenshot({ path: 'docs/shot-guide.png' });
shots.push('guide');

// 7. 宽屏 / 横屏
await ctx.close();
({ ctx } = await page(844, 390, true));
p = await ctx.newPage();
await p.goto(base, { waitUntil: 'load' });
await p.waitForTimeout(250);
await p.screenshot({ path: 'docs/shot-landscape.png' });
shots.push('landscape');

// 控制台报错收集
const errors = [];
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
p.on('pageerror', (e) => errors.push(String(e)));
await p.click('[data-lv="s1"]');
await p.waitForTimeout(200);
await p.keyboard.press('v');
await p.waitForTimeout(100);
await p.screenshot({ path: 'docs/shot-landscape-practice.png' });
shots.push('landscape-practice');

console.log('截图:', shots.join(', '));
console.log('错误:', errors.length ? errors : '无');
await browser.close();
fs.writeFileSync('docs/.shots.json', JSON.stringify(shots));
