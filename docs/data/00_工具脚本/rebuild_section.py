# -*- coding: utf-8 -*-
"""重建 2014—2018 年「一、标准答案速查」章节（顺序：标题→卷面构成→选择题答案表→答案行→
非选择题要点表→考点索引表→溯源说明），避免插入顺序错乱"""
import glob, json
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from docx.text.paragraph import Paragraph

LAYOUT = {
    '2014': '11 道单选（每题 4 分，44 分）+ 第 36 题（36 分）+ 40(2)（10 分）+ 41(1)（10 分）',
    '2015': '11 道单选（每题 4 分，44 分）+ 第 36 题（36 分）+ 40(2)（12 分）+ 41(1)（8 分）',
    '2016': '11 道单选（每题 4 分，44 分）+ 第 36 题（36 分）+ 40(2)（10 分）+ 41(1)（10 分）',
    '2017': '11 道单选（每题 4 分，44 分）+ 第 36 题（36 分）+ 40(1)（10 分）+ 41(1)（10 分）',
    '2018': '11 道单选（每题 4 分，44 分）+ 第 36 题（36 分）+ 40(1)（10 分）+ 41(1)（10 分）',
}

ACCENT = (0x00, 0x5A, 0x9C)


def sf(run, cn='宋体', en='Times New Roman', size=10.5, bold=False, color=None):
    run.font.name = en
    run._element.rPr.rFonts.set(qn('w:eastAsia'), cn)
    run.font.size = Pt(size)
    run.bold = bold
    if color:
        run.font.color.rgb = RGBColor(*color)


def add_p(after_el, parent, text='', cn='宋体', en='Times New Roman', size=10.5, bold=False,
          color=None, before=0, after=3, indent=False, align=None):
    el = OxmlElement('w:p')
    after_el.addnext(el)
    p = Paragraph(el, parent)
    if align is not None:
        p.alignment = align
    p.paragraph_format.space_before = Pt(before)
    p.paragraph_format.space_after = Pt(after)
    p.paragraph_format.line_spacing = 1.4
    if indent:
        p.paragraph_format.first_line_indent = Pt(size * 2)
    if text:
        r = p.add_run(text)
        sf(r, cn=cn, en=en, size=size, bold=bold, color=color)
    return el


def add_h1(after_el, parent, text):
    el = OxmlElement('w:p')
    after_el.addnext(el)
    p = Paragraph(el, parent)
    p.paragraph_format.space_before = Pt(12)
    p.paragraph_format.space_after = Pt(8)
    r = p.add_run(text)
    sf(r, cn='黑体', en='Arial', size=15, bold=True)
    pPr = p._p.get_or_add_pPr()
    pbdr = OxmlElement('w:pBdr')
    b = OxmlElement('w:bottom')
    b.set(qn('w:val'), 'single'); b.set(qn('w:sz'), '8')
    b.set(qn('w:space'), '4'); b.set(qn('w:color'), '444444')
    pbdr.append(b); pPr.append(pbdr)
    return el


def add_h2(after_el, parent, text):
    return add_p(after_el, parent, text, cn='黑体', en='Arial', size=11.5, bold=True,
                 before=10, after=3)


def shade(cell, color='F0F0F0'):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto'); shd.set(qn('w:fill'), color)
    tcPr.append(shd)


def add_table(after_el, doc, headers, rows, widths, font=9.0):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = 'Table Grid'
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    hdr = t.rows[0].cells
    for i, h in enumerate(headers):
        hdr[i].text = ''
        p = hdr[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(2); p.paragraph_format.space_after = Pt(2)
        r = p.add_run(h); sf(r, cn='黑体', size=font, bold=True)
        shade(hdr[i])
    for row in rows:
        cells = t.add_row().cells
        for i, v in enumerate(row):
            cells[i].text = ''
            p = cells[i].paragraphs[0]
            p.paragraph_format.space_before = Pt(2); p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.25
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if len(str(v)) < 10 else WD_ALIGN_PARAGRAPH.LEFT
            r = p.add_run(str(v)); sf(r, size=font)
    for i, w in enumerate(widths):
        for row in t.rows:
            row.cells[i].width = Cm(w)
    after_el.addnext(t._tbl)
    return t._tbl


def main():
    data = json.load(open('/tmp/sec_data.json'))
    for year in ['2014', '2015', '2016', '2017', '2018']:
        f = glob.glob(f'/Users/solidest/WorkBuddy/spaces/2026_12_12_10-29-40/北京卷{year}/01_成卷（Word）/*.docx')[0]
        doc = Document(f)
        body = doc.element.body
        kids = list(body)

        # 删除旧章节：从「一、标准答案速查」到「二、」之前（含重复标题段）
        s = e = None
        for i, k in enumerate(kids):
            if k.tag.endswith('}p'):
                t = ''.join(n.text or '' for n in k.iter() if n.tag.endswith('}t')).strip()
                if s is None and t.startswith('一、标准答案速查'):
                    s = i
                elif s is not None and t.startswith('二、'):
                    e = i
                    break
        for k in kids[s:e]:
            body.remove(k)

        # 重建：以「一、」之前的元素为锚点
        anchor = kids[s - 1] if s > 0 else None
        if anchor is None:
            anchor = kids[0]
            base = anchor
        else:
            base = anchor

        # 依次插入
        el = add_h1(base, doc.paragraphs[0]._parent, '一、标准答案速查')
        el = add_h2(el, doc.paragraphs[0]._parent, '卷面构成')
        el = add_p(el, doc.paragraphs[0]._parent,
                   LAYOUT[year] + '，地理合计约 100 分。', after=4)
        el = add_h2(el, doc.paragraphs[0]._parent, '选择题标准答案（11 题，每题 4 分，共 44 分）')

        ans = data[year]['ans']
        t = add_table(el, doc, ['题号'] + [str(i) for i in range(1, 12)],
                      [['答案'] + ans], [1.6] + [1.35] * 11, font=9)
        el = t
        el = add_p(el, doc.paragraphs[0]._parent,
                   '　'.join(f'{i}.{a}' for i, a in enumerate(ans, 1)),
                   size=10.5, color=ACCENT, before=4, after=6)

        el = add_h2(el, doc.paragraphs[0]._parent, '非选择题标准答案要点')
        big = data[year]['big']
        el = add_table(el, doc, ['题号', '设问指向', '标准答案要点'], big, [1.8, 4.6, 9.2], font=8.5)

        el = add_h2(el, doc.paragraphs[0]._parent, '选择题考点索引')
        topic = data[year]['topic']
        el = add_table(el, doc, ['题组', '情境', '考查内容', '模块'], topic, [1.8, 4.4, 7.0, 3.4], font=9)

        el = add_h2(el, doc.paragraphs[0]._parent, '答案溯源与校对说明')
        add_p(el, doc.paragraphs[0]._parent,
              '选择题答案与官方参考答案一致；非选择题为参考答案要点，实际阅卷按“关键词采点”给分，'
              '表述不必与原文逐字相同，但要点必须齐备。若与纸质教辅存在个别措辞差异，以北京教育考试院公布版本为准。')

        doc.save(f)
        print(year, '重建完成')


if __name__ == '__main__':
    main()
