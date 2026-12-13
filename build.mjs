import fs from 'node:fs';

const css = fs.readFileSync('src/style.css', 'utf8');
const js = fs.readFileSync('src/app.js', 'utf8');
const data = fs.readFileSync('data.json', 'utf8');
const tpl = fs.readFileSync('src/template.html', 'utf8');

const out = tpl
  .replace('/*__CSS__*/', () => css)
  .replace('/*__DATA__*/', () => data)
  .replace('/*__JS__*/', () => js);

if (js.includes('</scr' + 'ipt>') || data.includes('</scr' + 'ipt>')) {
  console.error('内联脚本中出现 </script> 序列，需要转义');
  process.exit(1);
}
fs.writeFileSync('index.html', out);
console.log('index.html', (out.length / 1024).toFixed(1) + ' KB');
