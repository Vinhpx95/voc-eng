"""Xuất nội dung bài học ra soat/soat-tieng-anh.xlsx để người giỏi tiếng Anh soát.
Chạy: python scripts/export-review.py. Không ghi đè file đã có, để khỏi mất phần người soát đã điền."""
import glob, json, math, re, sys
from pathlib import Path
from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

sys.stdout.reconfigure(encoding="utf-8"); sys.stderr.reconfigure(encoding="utf-8")
root = Path(__file__).resolve().parent.parent
out = root / 'soat' / 'soat-tieng-anh.xlsx'
if out.exists(): sys.exit(f'{out} đã có. Đổi tên hoặc chuyển đi rồi chạy lại.')
lessons = sorted((json.loads(Path(f).read_text(encoding='utf-8')) for f in glob.glob(str(root / 'content/lessons/*.json'))), key=lambda l: l['order'])
packs = {'phong-van': 'Phỏng vấn', 'hop-hanh': 'Họp hành', 'trinh-bay': 'Thuyết trình'}
level = lambda l: packs[l['pack']] if l.get('pack') else f"Cấp {l['level']}"
plain = lambda s: s.replace('*', '')
caps = lambda s: re.sub(r'\*([^*]+)\*', lambda m: m[1].upper(), s)

BLUE, SOFT, PINK, LINE = '2450E6', 'EEF1FF', 'FFF3F7', Side(style='thin', color='D5DAEE')
def sheet(ws, cols, rows, fill_cols, grey=lambda r: False):
    ws.append([c for c, _ in cols])
    for r in rows: ws.append(r)
    for i, (_, w) in enumerate(cols, 1): ws.column_dimensions[get_column_letter(i)].width = w
    for c in ws[1]:
        c.font = Font(name='Arial', size=10, bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor=BLUE)
        c.alignment = Alignment(wrap_text=True, vertical='center')
    ws.row_dimensions[1].height = 32
    for row in ws.iter_rows(min_row=2):
        dim = grey(row)
        lines = 1
        for c, (_, w) in zip(row, cols):
            c.font = Font(name='Arial', size=10, color='7A7F95' if dim else '14172E')
            c.alignment = Alignment(wrap_text=True, vertical='top'); c.border = Border(bottom=LINE)
            if c.column in fill_cols and not dim: c.fill = PatternFill('solid', fgColor=PINK)
            if c.value: lines = max(lines, math.ceil(len(str(c.value)) * 1.12 / w))
        ws.row_dimensions[row[0].row].height = 14 * lines + 6
    ws.auto_filter.ref = ws.dimensions
    ws.sheet_view.zoomScale = 110
    ws.page_setup.orientation = 'landscape'; ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True; ws.print_title_rows = '1:1'

def verdict(ws, col, n):
    dv = DataValidation(type='list', formula1='"OK,Sửa,Bỏ"', allow_blank=True); ws.add_data_validation(dv); dv.add(f'{col}2:{col}{n}')
    for v, color in (('OK', 'D6F2DF'), ('Sửa', 'FFE2A8'), ('Bỏ', 'FFC4C4')):
        ws.conditional_formatting.add(f'{col}2:{col}{n}', FormulaRule(formula=[f'${col}2="{v}"'], fill=PatternFill('solid', bgColor=color)))

wb = Workbook(); g = wb.active; g.title = 'Hướng dẫn'
p = wb.create_sheet('Câu học'); t = wb.create_sheet('Hội thoại')

P = [(x['id'], level(l), l['name'], f"{l['place']}. Nói với: {l['who']}", x['cue'], plain(x['en']), None, None, None, x['vi'], caps(x['en']),
      x.get('bad'), x['tip'], x['word']['en'], x['word']['ipa'], x['word']['vi']) for l in lessons for x in l['phrases']]
sheet(p, [('Mã (đừng sửa)', 15), ('Cấp', 11), ('Bài', 20), ('Tình huống', 22), ('Gợi ý cho người học', 28), ('Câu tiếng Anh', 34), ('Kết quả', 9),
          ('Sửa thành', 34), ('Ghi chú', 26), ('Nghĩa tiếng Việt', 28), ('Nhấn giọng (CHỮ HOA)', 30), ('Câu sai hay gặp', 26), ('Lưu ý hiện trên thẻ', 40),
          ('Từ', 15), ('Phiên âm (Mỹ)', 17), ('Nghĩa của từ', 18)], P, {7, 8, 9})
for r in p.iter_rows(min_row=2, min_col=6, max_col=6): r[0].font = Font(name='Arial', size=11, bold=True, color='14172E')
p.freeze_panes = 'B2'; verdict(p, 'G', p.max_row)

T = []
for l in lessons:
    en = {x['id']: x for x in l['phrases']}
    for v, k in ((1, 'talk'), (2, 'talk2')):
        for i, x in enumerate(l.get(k, []), 1):
            me = 'phrase' in x; s = en[x['phrase']] if me else x
            T.append((f"{l['id']}/{v}/{i}", level(l), l['name'], v, 'Người học' if me else l['who'], plain(s['en']), None, None, None, s['vi']))
sheet(t, [('Mã (đừng sửa)', 20), ('Cấp', 11), ('Bài', 22), ('Bản', 6), ('Ai nói', 17), ('Câu tiếng Anh', 48), ('Kết quả', 9), ('Sửa thành', 40), ('Ghi chú', 28), ('Nghĩa tiếng Việt', 44)],
      T, {7, 8, 9}, grey=lambda r: r[4].value == 'Người học')
thick = Side(style='medium', color=BLUE)
for r in t.iter_rows(min_row=2):
    if r[0].value.endswith('/1'):
        for c in r: c.border = Border(top=thick, bottom=LINE)
t.freeze_panes = 'B2'; verdict(t, 'G', t.max_row)

np, nt = len(P) + 1, len(T) + 1; mine = sum(r[4] != 'Người học' for r in T)
G = [('Soát tiếng Anh cho web học nói', 'h'),
 ('Web dạy người Việt đi học và đi làm nói tiếng Anh theo tình huống. Các câu do AI soạn và chưa có ai soát. Nhờ bạn đọc như người bản xứ hoặc giáo viên: có ai thật sự nói như vậy không?', ''),
 ('Cách làm', 'b'),
 ('1. Vào trang “Câu học”, đọc từng câu rồi chọn OK, Sửa hoặc Bỏ ở cột Kết quả.', ''),
 ('2. Nếu chọn Sửa, viết câu mới vào cột “Sửa thành”. Sai ở nghĩa, lưu ý, phiên âm hay chỗ nhấn thì viết vào “Ghi chú”.', ''),
 ('3. Vào trang “Hội thoại”, chỉ cần soát dòng chữ đen. Dòng xám là câu của người học, đã có ở trang “Câu học”. Đọc xem lời đáp có khớp nhau không.', ''),
 ('4. Đừng sửa cột Mã, đừng xóa dòng. Sắp xếp và lọc thì thoải mái.', ''),
 ('Nên để ý', 'b'),
 ('Câu có tự nhiên trong lời nói hằng ngày không, hay đúng ngữ pháp nhưng nghe như sách?', ''),
 ('Mức lịch sự có hợp người nghe không (sếp, khách, giáo viên, bạn bè)?', ''),
 ('“Câu sai hay gặp” có thật sự sai không? Nếu có người bản xứ vẫn nói vậy, xin ghi lại.', ''),
 ('Lưu ý có đúng không? Chỗ nhấn và phiên âm có đúng giọng Mỹ không?', ''),
 ('Cấp 1 dành cho người mới (A1). Lời của người kia có quá khó không?', ''),
 ('Tiến độ', 'b')]
g.column_dimensions['A'].width = 62; g.column_dimensions['B'].width = 14; g.column_dimensions['C'].width = 14; g.sheet_view.showGridLines = False
for i, (s, k) in enumerate(G, 1):
    c = g.cell(i, 1, s); c.alignment = Alignment(wrap_text=True, vertical='top')
    c.font = Font(name='Arial', size=18 if k == 'h' else 12 if k == 'b' else 11, bold=bool(k), color=BLUE if k else '14172E')
    if k != 'b': g.merge_cells(start_row=i, start_column=1, end_row=i, end_column=3)
    g.row_dimensions[i].height = 30 if k == 'h' else 28 if k == 'b' else 15 * math.ceil(len(s) / 84) + 6
n = len(G) + 1
for row in [('', 'Đã soát', 'Tổng'), ('Câu học', f"=COUNTA('Câu học'!G2:G{np})", len(P)), ('Hội thoại (dòng chữ đen)', f"=COUNTA('Hội thoại'!G2:G{nt})", mine),
            ('Cần sửa hoặc bỏ', f"=COUNTIF('Câu học'!G2:G{np},\"Sửa\")+COUNTIF('Câu học'!G2:G{np},\"Bỏ\")+COUNTIF('Hội thoại'!G2:G{nt},\"Sửa\")+COUNTIF('Hội thoại'!G2:G{nt},\"Bỏ\")", '')]:
    for j, v in enumerate(row, 1):
        c = g.cell(n, j, v); c.font = Font(name='Arial', size=11, bold=row[0] == ''); c.border = Border(bottom=LINE)
    n += 1
wb.save(out); print(out, len(P), len(T), mine)
