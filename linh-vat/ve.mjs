// Linh vật Voc Lang Eng, vẽ từ Thầy Bao của Voc-Lang HSK (nguon/, giữ nguyên bản gốc).
// Chỉ khác: biểu tượng trên mũ và ly trà không còn chữ Hán. Biểu tượng là nét vẽ, không phụ thuộc phông chữ.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({});
vm.runInContext(['core', 'goi-don', 'bao'].map((f) => readFileSync(new URL(`nguon/linh-vat-${f}.js`, import.meta.url), 'utf8')).join('\n') + '\n;this.x={BAO_HOC,BH_EXPR,BH_VB,BH_AVB,BH,OUT,drawCharX};', ctx);
export const { BAO_HOC, BH_EXPR, BH_VB, BH_AVB, BH, OUT, drawCharX } = ctx.x;
/** Nét vàng viền đậm, cùng kiểu với chữ trên mũ gốc. */
const glyph = (d, w = 4) => `<path d="${d}" fill="none" stroke="${OUT}" stroke-width="${w + 3.4}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${BH.GOLD}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const bubble = (inner) => `<path d="M136 83 H164 Q169 83 169 88 V97 Q169 102 164 102 H149 L141 109 L142 102 H136 Q131 102 131 97 V88 Q131 83 136 83Z" fill="${BH.GOLD}" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><path d="${inner}" fill="none" stroke="${OUT}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
export const emblems = {
  'hi': bubble('M141.500 87.500V97.500M150 87.500V97.500M141.500 92.500H150M157.500 92.500V97.500M157.500 88.200V88.300'),
  'aa': glyph('M133 103L140.500 84L148 103M136 97H145M165 92V103M165 97.500A5.800 5.800 0 1 1 153.400 97.500A5.800 5.800 0 1 1 165 97.500'),
  'abc': glyph('M118 99L123.500 85L129 99M120.500 94.500H126.500M144 88V103H150.500A3.900 3.900 0 0 0 150.500 95.200H144M144 95.200V87.500H149.500A3.800 3.800 0 0 1 149.500 95.200M181 88.500A6.600 6.600 0 1 0 181 97', 3.4),
};
const HAN_HAT = /<text x="150" y="104"[^>]*>学<\/text>/, HAN_TEA = /<text [^>]*>茶<\/text>/;
/** Trà túi lọc: sợi dây và mác nhỏ thả ngoài ly. */
const teabag = '<path d="M199 211 V219" fill="none" stroke="#2A1B14" stroke-width="2.200" stroke-linecap="round"/><rect x="192.500" y="219" width="13" height="13" rx="2" fill="#FCD34D" stroke="#2A1B14" stroke-width="2.500"/>';
const TEAL = { [BH.RED]: '#0D9488', [BH.PLEAT]: '#5EC9BE', [BH.SHADE]: '#0B7268' };
export function draw(expr, emblem, { viewBox = BH_VB, teal = false } = {}) {
  let s = drawCharX(BAO_HOC, expr, viewBox);
  if (!HAN_HAT.test(s)) throw new Error('Không thấy chữ trên mũ để thay');
  s = s.replace(HAN_HAT, emblems[emblem]);
  if (expr === 'tra') s = s.replace(HAN_TEA, teabag);
  if (teal) for (const [a, b] of Object.entries(TEAL)) s = s.replaceAll(a, b);
  if (/\p{Script=Han}/u.test(s)) throw new Error('Còn chữ Hán ở ' + expr);
  return s;
}
/** Dáng vẫy tay chào, ghép từ dáng khen: đổi tay phải, lông mày, miệng. Lớp .wave để trang web cho tay đung đưa. */
export function wave() {
  let s = draw('khen', 'hi');
  const swap = (re, by = '') => { if (!re.test(s)) throw new Error('Không thấy nét để thay: ' + re); s = s.replace(re, by); };
  const line = (d, w, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const arm = 'M250 212 Q286 194 278 152', at = (deg, len) => `M278 146L${(278 + len * Math.sin(deg * Math.PI / 180)).toFixed(1)} ${(146 - len * Math.cos(deg * Math.PI / 180)).toFixed(1)}`;
  const fingers = [[-34, 21], [-12, 24], [11, 24], [33, 21], [-88, 19]].map(([a, l]) => at(a, l)).join('');
  swap(/<path d="M250 212 Q280 210 282 182"[\s\S]*?(?=<path d="M60 258)/, `<g class="wave">${line(arm, 17, OUT)}${line(arm, 9, BH.RED)}${line(fingers, 12, OUT)}<circle cx="278" cy="146" r="14" fill="${OUT}"/>${line(fingers, 5.5, BH.RED)}<circle cx="278" cy="146" r="10.500" fill="${BH.RED}"/></g>`);
  swap(/<path d="M212 138[^>]*\/>/); swap(/<path d="M228 160[^>]*\/>/);
  swap(/<path d="M163 165 L192 165"[^>]*\/>/, line('M192 160 Q178 151 163 160', 7, OUT));
  swap(/<path d="M138 211 Q152 222 166 207"[^>]*\/>/, `<path d="M133 208 Q150 214 167 208 Q165 231 150 231 Q135 231 133 208Z" fill="#7F1D1D" stroke="${OUT}" stroke-width="4.500" stroke-linejoin="round"/><path d="M141 225 Q150 217 159 225 Q156 229 150 229 Q144 229 141 225Z" fill="#FB7185"/>`);
  return s;
}
