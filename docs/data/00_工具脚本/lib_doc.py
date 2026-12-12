# -*- coding: utf-8 -*-
"""统一重建 2014-2018 北京卷 Word 文档：统一命名、统一版式、统一插图规格"""
import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from PIL import Image

BASE = '/Users/solidest/WorkBuddy/spaces/2026_12_12_10-29-40'
TEXT_W = 16.0
ACCENT = (0x00, 0x5A, 0x9C)
GREY = (0x60, 0x60, 0x60)


class Builder:
    def __init__(self, year, title_suffix, subtitle, meta_line, fig_note):
        self.year = year
        self.imgdir = os.path.join(BASE, f'北京卷{year}', '03_插图')
        self.out = os.path.join(BASE, f'北京卷{year}', '01_成卷（Word）', f'{year}年北京高考地理试卷（完整版·含图）.docx')
        self.doc = Document()
        self._setup()
        self._cover(title_suffix, subtitle, meta_line, fig_note)

    def _setup(self):
        doc = self.doc
        sec = doc.sections[0]
        sec.page_width = Cm(21.0); sec.page_height = Cm(29.7)
        sec.left_margin = Cm(2.4); sec.right_margin = Cm(2.4)
        sec.top_margin = Cm(2.3); sec.bottom_margin = Cm(2.2)
        st = doc.styles['Normal']
        st.font.name = 'Times New Roman'
        st.font.size = Pt(10.5)
        st.element.rPr.rFonts.set(qn('w:eastAsia'), '宋体')
        st.paragraph_format.line_spacing = 1.45
        st.paragraph_format.space_after = Pt(3)
        # 页脚页码
        fp = sec.footer.paragraphs[0]
        fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = fp.add_run(); self._font(run, size=9)
        b = OxmlElement('w:fldChar'); b.set(qn('w:fldCharType'), 'begin')
        ins = OxmlElement('w:instrText'); ins.set(qn('xml:space'), 'preserve'); ins.text = ' PAGE '
        e = OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'), 'end')
        run._r.append(b); run._r.append(ins); run._r.append(e)

    def _font(self, run, cn='宋体', en='Times New Roman', size=10.5, bold=False, color=None):
        run.font.name = en
        run._element.rPr.rFonts.set(qn('w:eastAsia'), cn)
        run.font.size = Pt(size)
        run.bold = bold
        if color:
            run.font.color.rgb = RGBColor(*color)

    def _cover(self, suffix, subtitle, meta, note):
        doc = self.doc
        for _ in range(3):
            doc.add_paragraph()
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(f'{self.year} 年北京高考地理试卷'); self._font(r, cn='黑体', en='Arial', size=28, bold=True)
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(suffix); self._font(r, cn='黑体', en='Arial', size=16, bold=True)
        doc.add_paragraph()
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(subtitle); self._font(r, size=11)
        doc.add_paragraph()
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(meta); self._font(r, cn='楷体', size=10.5)
        for _ in range(2):
            doc.add_paragraph()
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(note); self._font(r, cn='楷体', size=9.5, color=(0x66, 0x66, 0x66))
        for _ in range(6):
            doc.add_paragraph()
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run('北京卷历年真题整理系列 · 2026 年 12 月'); self._font(r, size=10)
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run('仅供个人学习与研究使用，请勿用于商业传播'); self._font(r, cn='楷体', size=9, color=(0x88, 0x88, 0x88))
        self.page_break()

    def page_break(self):
        self.doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

    def h1(self, text):
        p = self.doc.add_paragraph()
        p.paragraph_format.space_before = Pt(14); p.paragraph_format.space_after = Pt(8)
        r = p.add_run(text); self._font(r, cn='黑体', en='Arial', size=15, bold=True)
        pPr = p._p.get_or_add_pPr()
        pbdr = OxmlElement('w:pBdr'); b = OxmlElement('w:bottom')
        b.set(qn('w:val'), 'single'); b.set(qn('w:sz'), '8')
        b.set(qn('w:space'), '4'); b.set(qn('w:color'), '444444')
        pbdr.append(b); pPr.append(pbdr)

    def h2(self, text):
        p = self.doc.add_paragraph()
        p.paragraph_format.space_before = Pt(10); p.paragraph_format.space_after = Pt(3)
        r = p.add_run(text); self._font(r, cn='黑体', en='Arial', size=11.5, bold=True)

    def para(self, text='', size=10.5, indent=True, color=None, before=0, after=3, align=None):
        p = self.doc.add_paragraph()
        if align is not None:
            p.alignment = align
        pf = p.paragraph_format
        pf.space_before = Pt(before); pf.space_after = Pt(after); pf.line_spacing = 1.45
        if indent:
            pf.first_line_indent = Pt(size * 2)
        if text:
            r = p.add_run(text); self._font(r, size=size, color=color)

    def grouped(self, text):
        p = self.doc.add_paragraph()
        pf = p.paragraph_format
        pf.space_before = Pt(5); pf.space_after = Pt(2); pf.line_spacing = 1.4
        r = p.add_run(text); self._font(r, cn='宋体', size=10.5)

    def qhead(self, text):
        p = self.doc.add_paragraph()
        pf = p.paragraph_format
        pf.space_before = Pt(4); pf.space_after = Pt(1); pf.line_spacing = 1.4
        r = p.add_run(text); self._font(r, cn='宋体', size=10.5, bold=True)

    def options(self, text):
        p = self.doc.add_paragraph()
        p.paragraph_format.left_indent = Pt(24)
        p.paragraph_format.space_after = Pt(2); p.paragraph_format.line_spacing = 1.4
        r = p.add_run(text); self._font(r, cn='宋体', size=10.5)

    def _tagged(self, tag, text, color):
        p = self.doc.add_paragraph()
        p.paragraph_format.left_indent = Pt(24)
        p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.line_spacing = 1.4
        r = p.add_run(tag); self._font(r, cn='黑体', size=9.5, bold=True, color=color)
        r2 = p.add_run(text); self._font(r2, cn='楷体', size=9.5, color=color)

    def answer(self, text):
        self._tagged('【答案】', text, ACCENT)

    def explain(self, text):
        p = self.doc.add_paragraph()
        p.paragraph_format.left_indent = Pt(24)
        p.paragraph_format.space_after = Pt(6); p.paragraph_format.line_spacing = 1.4
        r = p.add_run('【解析】'); self._font(r, cn='黑体', size=9.5, bold=True, color=GREY)
        r2 = p.add_run(text); self._font(r2, cn='楷体', size=9.5, color=GREY)

    def quote(self, text):
        p = self.doc.add_paragraph()
        p.paragraph_format.left_indent = Pt(18); p.paragraph_format.right_indent = Pt(12)
        p.paragraph_format.space_before = Pt(3); p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.line_spacing = 1.4
        r = p.add_run(text); self._font(r, cn='楷体', size=9.5, color=(0x44, 0x44, 0x44))
        pPr = p._p.get_or_add_pPr()
        pbdr = OxmlElement('w:pBdr'); left = OxmlElement('w:left')
        left.set(qn('w:val'), 'single'); left.set(qn('w:sz'), '12')
        left.set(qn('w:space'), '8'); left.set(qn('w:color'), 'BBBBBB')
        pbdr.append(left); pPr.append(pbdr)

    def figure(self, fname, caption, maxw=13.0, maxh=10.5):
        path = os.path.join(self.imgdir, fname)
        if not os.path.exists(path):
            self.para(f'[缺图：{fname}]', color=(0xCC, 0x00, 0x00))
            return
        w, h = Image.open(path).size
        ratio = w / h
        width = min(maxw, TEXT_W)
        if width / ratio > maxh:
            width = maxh * ratio
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(4); p.paragraph_format.space_after = Pt(2)
        p.add_run().add_picture(path, width=Cm(width))
        c = self.doc.add_paragraph()
        c.alignment = WD_ALIGN_PARAGRAPH.CENTER
        c.paragraph_format.space_after = Pt(6)
        r = c.add_run(caption); self._font(r, cn='楷体', size=9, color=(0x55, 0x55, 0x55))

    def shade(self, cell, hexcolor):
        tcPr = cell._tc.get_or_add_tcPr()
        shd = OxmlElement('w:shd')
        shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto'); shd.set(qn('w:fill'), hexcolor)
        tcPr.append(shd)

    def table(self, headers, rows, widths, font=9.5):
        t = self.doc.add_table(rows=1, cols=len(headers))
        t.style = 'Table Grid'; t.alignment = WD_TABLE_ALIGNMENT.CENTER
        hdr = t.rows[0].cells
        for i, hh in enumerate(headers):
            hdr[i].text = ''
            p = hdr[i].paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(2); p.paragraph_format.space_after = Pt(2)
            r = p.add_run(hh); self._font(r, cn='黑体', size=font, bold=True)
            self.shade(hdr[i], 'F0F0F0')
        for row in rows:
            cells = t.add_row().cells
            for i, v in enumerate(row):
                cells[i].text = ''
                p = cells[i].paragraphs[0]
                p.paragraph_format.space_before = Pt(2); p.paragraph_format.space_after = Pt(2)
                p.paragraph_format.line_spacing = 1.25
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                r = p.add_run(str(v)); self._font(r, size=font)
        for i, w in enumerate(widths):
            for row in t.rows:
                row.cells[i].width = Cm(w)

    def save(self):
        self.doc.save(self.out)
        return self.out
