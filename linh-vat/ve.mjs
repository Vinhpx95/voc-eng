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
