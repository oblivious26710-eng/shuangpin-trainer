// 生成双拼练习数据：音节 + 汉字 → 小鹤双拼两键编码
import { pinyin } from 'pinyin-pro';
import fs from 'node:fs';

const INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w'];

// 小鹤键位：韵母 → 键
const FINAL_KEY = {
  a: 'a', o: 'o', e: 'e', i: 'i', u: 'u', 'ü': 'v', v: 'v',
  ai: 'd', ei: 'w', ui: 'v', ao: 'c', ou: 'z', iu: 'q', ie: 'p',
  ue: 't', 'üe': 't', er: 'r',
  an: 'j', en: 'f', in: 'b', un: 'y', 'ün': 'y',
  ang: 'h', eng: 'g', ing: 'k', ong: 's',
  ia: 'x', ua: 'x', iao: 'n', ian: 'm', iang: 'l', uang: 'l',
  iong: 's', uo: 'o', uai: 'k', uan: 'r', 'üan': 'r',
};
const INITIAL_KEY = { zh: 'v', ch: 'i', sh: 'u' };
// 零声母：两字母音节保留原拼写，三字母用首字母+韵母键，单字母重复
const ZERO_DIRECT = new Set(['ai', 'ei', 'ao', 'ou', 'an', 'en', 'er']);

export function splitPy(py) {
  let s = py.replace(/v/g, 'ü');
  for (const ini of INITIALS) {
    if (s.startsWith(ini)) return { ini, fin: s.slice(ini.length) };
  }
  return { ini: '', fin: s };
}

export function toCode(py) {
  const { ini, fin } = splitPy(py);
  if (!ini) {
    if (fin.length === 1) return fin[0] + fin[0];      // a→aa
    if (ZERO_DIRECT.has(fin)) return fin;               // ai→ai
    const k = FINAL_KEY[fin];
    if (!k) throw new Error('零声母韵母无法映射: ' + py);
    return fin[0] + k;                                  // ang→ah
  }
  const ik = INITIAL_KEY[ini] || ini;
  const fk = FINAL_KEY[fin];
  if (!fk) throw new Error('韵母无法映射: ' + py + ' (韵母=' + fin + ')');
  return ik + fk;
}

function pyOf(text) {
  return pinyin(text, { toneType: 'none', type: 'array', nonZh: 'consecutive' });
}

// 一组汉字 → 单元数组（每字一个单元）
function uniqChars(text) {
  const seen = new Set();
  return [...text].filter((c) => (seen.has(c) ? false : (seen.add(c), true))).join('');
}
function uniqWords(list) {
  const seen = new Set();
  return list.filter((w) => (seen.has(w) ? false : (seen.add(w), true)));
}

function units(text) {
  const chars = [...text].filter((c) => c.trim());
  const pys = pyOf(text).filter((p) => /^[a-zü]+$/.test(p));
  if (chars.length !== pys.length) throw new Error(`长度不一致: ${text} / ${pys.join(' ')}`);
  return chars.map((ch, i) => {
    const py = pys[i];
    return { ch, py, code: toCode(py) };
  });
}

// 一组音节 → 单元数组
function syls(list) {
  return list.map((py) => ({ ch: '', py, code: toCode(py) }));
}

const L = [];
const add = (id, title, desc, items, extra = {}) => L.push({ id, title, desc, items, ...extra });

add('s1', '声母热身', 'zh ch sh 在 V I U，和 z c s 交替着来', syls([
  'zhi', 'chi', 'shi', 'zi', 'ci', 'si',
  'zha', 'cha', 'sha', 'za', 'ca', 'sa',
  'zhe', 'che', 'she', 'ze', 'ce', 'se',
  'zhu', 'chu', 'shu', 'zu', 'cu', 'su',
]));

add('s2', '单韵母 a o e i u ü', '韵母就是按键本身，ü 在 V 键上', syls([
  'ba', 'pa', 'ma', 'fa', 'bo', 'po', 'mo', 'fo',
  'de', 'te', 'ne', 'le', 'ge', 'ke', 'he',
  'ji', 'qi', 'xi', 'bu', 'pu', 'mu', 'fu',
  'du', 'tu', 'nu', 'lu', 'gu', 'ku', 'hu', 'nü', 'lü',
]));

add('s3', '复韵母 ai ei ao ou', 'ai→D  ei→W  ao→C  ou→Z', syls([
  'bai', 'pai', 'mai', 'dai', 'tai', 'nai', 'lai', 'gai', 'kai', 'hai',
  'bei', 'pei', 'mei', 'fei', 'gei', 'hei',
  'bao', 'pao', 'mao', 'dao', 'tao', 'lao', 'gao', 'kao', 'hao',
  'pou', 'mou', 'fou', 'dou', 'tou', 'lou', 'gou', 'kou', 'hou',
]));

add('s4', '复韵母 iu ie ui ue er', 'iu→Q  ie→P  ui→V  üe→T  er→R', [
  ...syls([
    'diu', 'niu', 'liu', 'jiu', 'qiu', 'xiu',
    'bie', 'pie', 'mie', 'die', 'tie', 'nie', 'lie', 'jie', 'qie', 'xie',
    'gui', 'kui', 'hui', 'zhui', 'chui', 'shui', 'rui', 'zui', 'cui', 'sui',
    'jue', 'que', 'xue', 'yue', 'nüe', 'lüe',
  ]),
  ...units('儿耳二而'),
]);

add('s5', '鼻韵母 an en in un', 'an→J  en→F  in→B  un→Y', syls([
  'ban', 'pan', 'man', 'fan', 'dan', 'tan', 'nan', 'lan', 'gan', 'kan', 'han',
  'ben', 'pen', 'men', 'fen', 'gen', 'ken', 'hen',
  'bin', 'pin', 'min', 'nin', 'lin', 'jin', 'qin', 'xin',
  'dun', 'tun', 'lun', 'gun', 'kun', 'hun', 'zun', 'cun', 'sun',
]));

add('s6', '鼻韵母 ang eng ing ong', 'ang→H  eng→G  ing→K  ong→S', syls([
  'bang', 'pang', 'mang', 'fang', 'dang', 'tang', 'nang', 'lang', 'gang', 'kang', 'hang',
  'beng', 'peng', 'meng', 'feng', 'deng', 'teng', 'neng', 'leng', 'geng', 'keng', 'heng',
  'bing', 'ping', 'ming', 'ding', 'ting', 'ning', 'ling', 'jing', 'qing', 'xing',
  'dong', 'tong', 'nong', 'long', 'gong', 'kong', 'hong', 'zong', 'cong', 'song',
]));

add('s7', '长韵母', 'ia/ua→X  ian→M  iao→N  iang/uang→L  iong→S  uo→O  uai→K  uan→R', [
  ...syls([
    'jia', 'qia', 'xia', 'gua', 'kua', 'hua',
    'bian', 'pian', 'mian', 'dian', 'tian', 'nian', 'lian', 'jian', 'qian', 'xian',
    'biao', 'piao', 'miao', 'diao', 'tiao', 'niao', 'liao', 'jiao', 'qiao', 'xiao',
    'liang', 'niang', 'jiang', 'qiang', 'xiang', 'guang', 'kuang', 'huang',
    'jiong', 'qiong', 'xiong',
    'duo', 'tuo', 'nuo', 'luo', 'guo', 'kuo', 'huo', 'zuo', 'cuo', 'suo',
    'guai', 'kuai', 'huai', 'zhuai', 'chuai', 'shuai',
    'duan', 'tuan', 'nuan', 'luan', 'guan', 'kuan', 'huan', 'zuan', 'cuan', 'suan',
  ]),
]);

add('z1', '零声母', '单字母重复 aa/oo/ee；两字母照写 ai/an/en/er；三字母首字母+键 ang→AH eng→EG', [
  ...units('啊哦额爱诶奥欧安恩昂二儿耳'),
  ...syls(['ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'er', 'a', 'o', 'e']),
]);

add('d1', '高频单字', '闭着眼也要敲出来的字', units(uniqChars(
  '我你他的 是 在 有 这 个 们 中 来 上 大 为 和 国 地 到 以 说 时 要 就 不 人 都 一 他 会 着 没 日 于 对 生 能 而 子 那 得 于 着 下 自 之 年 过 发 后 作 里 用 道 行 所 然 家 种 事 成 方 多 经 么 去 法 学 如 都 同 现 当 没 动 面 起 看 定 天 分 还 进 好 小 部 其 些 主 样 理 心 她 本 前 开 但 因 只 从 想 实'
    .replace(/\s/g, ''))));

const WORD_LIST = [
  '你好', '谢谢', '时间', '学习', '中国', '手机', '输入', '练习', '键盘', '朋友',
  '工作', '生活', '今天', '明天', '早点', '休息', '电脑', '打字', '正确', '速度',
  '双拼', '拼音', '记忆', '进步', '每天', '十分钟', '加油', '一起', '慢慢', '熟练',
];
add('d2', '常用双字词', '每个字还是两键，节奏感比单字重要', units(uniqWords(WORD_LIST).join('')));

add('d3', '短句', '注意分句，别急，正确优先', units(
  '今天天气很好' +
  '我在学习双拼输入法' +
  '熟能生巧贵在坚持' +
  '每天练习十分钟就够' +
  '先把准确率提上去再提速' +
  '双拼不难只要多动手'
));

// 限时测试素材：高频字 + 词
const TEST_POOL = units(
  '的一是在不了有和人这中大为上个国我以要他时来用们生到作地于出就分对成会可主发年动同工也能下过子说产种面而方后多定行学法所民得经十三之进着等部度家电力里如水化高自二理起小物现实加量都两体制机当使点从业本去把性好应开它合还因由其些然前外天政四日那社义事平形相全表间样与关各重新线内数正心反你明看原又么利比或但质气第向道命此变条只没结解问意建月公无系军很情者最立代想已通并提直题党程展五果料象员革位入常文总次品式活设及管特件长求老头基资边流路级少图山统接知较将组见计别她手角期根论运农指几九区强放决西被干做必战先回则任取据处队南给色光门即保治北造百规热领七海口东导器压志世金增争济阶油思术极交受联什认六共权收证改清己美再采转更单风切打白教速花带安场身车例真务具万每目至达走积示议声报斗完类八离华名确才科张信马节话米整空元况今集温传土许步群广石记需段研界拉林律叫且究观越织装影算低持音众书布复容儿须际商非验连断深难近矿千周委素技备半办青省列习响约支般史感劳便团往酸历市克何除消构府称太准精值号率族维划选标写存候毛亲快效斯院查江型眼王按格养易置派层片始却专状育厂京识适属圆包火住调满县局照参红细引听该铁价严'
    .replace(/\s/g, '').replace(/([\u4e00-\u9fa5])\1+/g, '$1'));

const FINALS_CHART = Object.entries(FINAL_KEY).map(([f, k]) => ({ f, k }));
const data = {
  scheme: '小鹤双拼',
  levels: L.map((x, i) => ({ ...x, index: i + 1, len: x.items.length })),
  testPool: TEST_POOL,
  finalsChart: FINALS_CHART,
};

fs.writeFileSync('data.json', JSON.stringify(data, null, 0));
console.log('关卡数:', L.length, '总单元:', L.reduce((a, b) => a + b.items.length, 0));
for (const lv of L) {
  console.log(`\n== ${lv.title} (${lv.items.length})`);
  console.log(lv.items.slice(0, 200).map((u) => `${u.ch || ''}${u.py}→${u.code}`).join(' '));
}
