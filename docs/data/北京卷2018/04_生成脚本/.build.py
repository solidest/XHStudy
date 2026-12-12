# -*- coding: utf-8 -*-
import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from PIL import Image

BASE = os.path.dirname(os.path.abspath(__file__))
IMGDIR = os.path.join(BASE, '裁图')
OUT = os.path.join(BASE, '2018年北京高考地理试卷（完整版·含图）.docx')
TEXT_W = 16.0

doc = Document()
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


def set_font(run, cn='宋体', en='Times New Roman', size=10.5, bold=False, color=None):
    run.font.name = en
    run._element.rPr.rFonts.set(qn('w:eastAsia'), cn)
    run.font.size = Pt(size)
    run.bold = bold
    if color:
        run.font.color.rgb = RGBColor(*color)


def para(text='', size=10.5, bold=False, cn='宋体', align=None, indent=True,
         before=0, after=3, color=None, line=1.45):
    p = doc.add_paragraph()
    if align is not None:
        p.alignment = align
    pf = p.paragraph_format
    pf.space_before = Pt(before); pf.space_after = Pt(after); pf.line_spacing = line
    if indent:
        pf.first_line_indent = Pt(size * 2)
    if text:
        r = p.add_run(text)
        set_font(r, cn=cn, size=size, bold=bold, color=color)
    return p


def h1(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14)
    p.paragraph_format.space_after = Pt(8)
    r = p.add_run(text)
    set_font(r, cn='黑体', en='Arial', size=15, bold=True)
    pPr = p._p.get_or_add_pPr()
    pbdr = OxmlElement('w:pBdr')
    b = OxmlElement('w:bottom')
    b.set(qn('w:val'), 'single'); b.set(qn('w:sz'), '8')
    b.set(qn('w:space'), '4'); b.set(qn('w:color'), '444444')
    pbdr.append(b); pPr.append(pbdr)
    return p


def h2(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(3)
    r = p.add_run(text)
    set_font(r, cn='黑体', en='Arial', size=11.5, bold=True)
    return p


def grouped(text, size=10.5):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(5); pf.space_after = Pt(2); pf.line_spacing = 1.4
    r = p.add_run(text)
    set_font(r, cn='宋体', size=size)
    return p


def qhead(text):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(4); pf.space_after = Pt(1); pf.line_spacing = 1.4
    r = p.add_run(text)
    set_font(r, cn='宋体', size=10.5, bold=True)
    return p


def options(text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Pt(24)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.4
    r = p.add_run(text)
    set_font(r, cn='宋体', size=10.5)
    return p


def answer(text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Pt(24)
    p.paragraph_format.space_before = Pt(1)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.line_spacing = 1.4
    r = p.add_run('【答案】')
    set_font(r, cn='黑体', size=9.5, bold=True, color=(0x00, 0x5A, 0x9C))
    r2 = p.add_run(text)
    set_font(r2, cn='楷体', size=9.5, color=(0x00, 0x5A, 0x9C))
    return p


def explain(text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Pt(24)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.line_spacing = 1.4
    r = p.add_run('【解析】')
    set_font(r, cn='黑体', size=9.5, bold=True, color=(0x60, 0x60, 0x60))
    r2 = p.add_run(text)
    set_font(r2, cn='楷体', size=9.5, color=(0x60, 0x60, 0x60))
    return p


def quote(text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Pt(18)
    p.paragraph_format.right_indent = Pt(12)
    p.paragraph_format.space_before = Pt(3)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.4
    r = p.add_run(text)
    set_font(r, cn='楷体', size=9.5, color=(0x44, 0x44, 0x44))
    pPr = p._p.get_or_add_pPr()
    pbdr = OxmlElement('w:pBdr')
    left = OxmlElement('w:left')
    left.set(qn('w:val'), 'single'); left.set(qn('w:sz'), '12')
    left.set(qn('w:space'), '8'); left.set(qn('w:color'), 'BBBBBB')
    pbdr.append(left); pPr.append(pbdr)
    return p


def figure(fname, caption, maxw=13.0, maxh=10.5):
    path = os.path.join(IMGDIR, fname)
    w, h = Image.open(path).size
    ratio = w / h
    width = min(maxw, TEXT_W)
    if width / ratio > maxh:
        width = maxh * ratio
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(2)
    p.add_run().add_picture(path, width=Cm(width))
    c = doc.add_paragraph()
    c.alignment = WD_ALIGN_PARAGRAPH.CENTER
    c.paragraph_format.space_after = Pt(6)
    r = c.add_run(caption)
    set_font(r, cn='楷体', size=9, color=(0x55, 0x55, 0x55))
    return p


def shade(cell, hexcolor):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), hexcolor)
    tcPr.append(shd)


def table(headers, rows, widths, font=9.5):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = 'Table Grid'
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    hdr = t.rows[0].cells
    for i, hh in enumerate(headers):
        hdr[i].text = ''
        p = hdr[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(2); p.paragraph_format.space_after = Pt(2)
        r = p.add_run(hh)
        set_font(r, cn='黑体', size=font, bold=True)
        shade(hdr[i], 'F0F0F0')
    for row in rows:
        cells = t.add_row().cells
        for i, v in enumerate(row):
            cells[i].text = ''
            p = cells[i].paragraphs[0]
            p.paragraph_format.space_before = Pt(2); p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.25
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r = p.add_run(str(v))
            set_font(r, size=font)
    for i, w in enumerate(widths):
        for row in t.rows:
            row.cells[i].width = Cm(w)
    return t


def page_break():
    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)


# ==================== 封面 ====================
for _ in range(3):
    doc.add_paragraph()

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('2018 年北京高考地理试卷')
set_font(r, cn='黑体', en='Arial', size=28, bold=True)

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('完整版 · 高清晰配图')
set_font(r, cn='黑体', en='Arial', size=16, bold=True)

doc.add_paragraph()
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('2018 年普通高等学校招生全国统一考试（北京卷）· 文科综合能力测试 地理部分')
set_font(r, size=11)

doc.add_paragraph()
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('11 道单选（44 分）· 第 36 题（36 分）· 40(1) 题（10 分）· 41(1) 题（10 分）')
set_font(r, cn='楷体', size=10.5)

for _ in range(2):
    doc.add_paragraph()

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('全卷 10 幅配图，取自分辨率最高的可用原卷源，按 6 倍矢量渲染重出')
set_font(r, cn='楷体', size=9.5, color=(0x66, 0x66, 0x66))

for _ in range(6):
    doc.add_paragraph()

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('资料整理 · 2026 年 12 月')
set_font(r, size=10)

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('仅供个人学习与研究使用，请勿用于商业传播')
set_font(r, cn='楷体', size=9, color=(0x88, 0x88, 0x88))

page_break()

# ==================== 卷首说明 ====================
h1('卷首说明')

para('2018 年是北京卷的转折年：地理从"文科综合中的 100 分"正式变为独立设卷。当年试卷结构作过一次调整，最终施行的版本是——第Ⅰ卷 11 道单项选择（第 1—11 题，每题 4 分，共 44 分），第二部分非选择题共 56 分，其中第 36 题（36 分，纯地理）、第 40 题第（1）问（10 分）、第 41 题第（1）问（10 分），地理合计 100 分。')

para('本年最突出的特点是"区域跨度大、情境多线并行"。第 1—3 题用川藏铁路牵出青藏高原与四川盆地的区域对比；第 36 题一口气考多米尼加的交通、生物多样性、咸水湖、有机香蕉四个层面；第 40(1) 借京杭运河向意大利"讲中国地理"，第 41(1) 借坭兴陶考钦州旅游开发。北京教育考试院当年的《典型试题分析》把这条思路概括为"将区域地理问题的认知方法同国家经济发展的重大问题融合起来"。')

h2('关于配图来源（重要）')
para('2018 年这一卷在网上流传的版本质量参差很大，且有多份"标着 2018、实际是 2017 卷"的错误文件。本汇编在比对 9 个来源后，选定图片分辨率最高的一份作为图源，并对全部 10 幅图做了逐一目视核对。')
table(['来源', '性质', '图幅最大分辨率', '是否采用'],
      [['新东方逐题解析', '机构解析版', '1608×454（图 1）', '采用（图源基准）'],
       ['江苏考试院上传版', '原卷文字版', '817×250（图 1）', '不采用'],
       ['某题库静态版', '实际为 2017 卷', '—', '排除（年份错）'],
       ['北京考试院《典型试题分析》', '官方 1 页缩略图', '920×154', '仅作命题意图参考'],
       ['微信公众号图文版', '网页图片', '不可批量获取', '不采用']],
      widths=[5.2, 4.4, 4.6, 4.4], font=9)

h2('卷面结构')
table(['部分', '题号', '内容', '题量', '分值'],
      [['第Ⅰ卷', '1—11', '单项选择题（6 个题组）', '11 题', '44 分'],
       ['第Ⅱ卷', '36', '多米尼加（交通·生物多样性·湖泊·农业）', '4 小问', '36 分'],
       ['第Ⅱ卷', '40(1)', '京杭运河沿线自然地理特征', '1 问', '10 分'],
       ['第Ⅱ卷', '41(1)', '钦州"坭兴陶文化"旅游开发条件', '1 问', '10 分'],
       ['合计', '—', '—', '—', '100 分']],
      widths=[2.4, 2.2, 7.6, 2.0, 2.2])

h2('考点分布')
table(['题号', '情境素材', '核心考点'],
      [['1—3', '川藏铁路成都—雅安段铺轨', '区域差异、板块边界、地势阶梯、交通影响'],
       ['4', '某地地质剖面示意', '岩石成因、断层时序、变质作用、溶洞'],
       ['5', '四个大洲海拔面积比例与纬度', '大洲定位与区域特征'],
       ['6—7', '北半球某日 02 时海平面气压', '等压线判读、季节判断'],
       ['8', '某流域钢铁厂分布', '工业区位（原料型与废钢型）'],
       ['9', '乡村振兴·村史馆与培训中心选址', '地图判读与方位'],
       ['10—11', '城市土地利用强度空间差异', '城市功能区、卫星城'],
       ['36', '多米尼加', '交通方式、生物多样性、湖泊盐度、农业区位'],
       ['40(1)', '京杭运河', '沿线自然地理特征描述'],
       ['41(1)', '钦州坭兴陶', '旅游资源开发条件评价']],
      widths=[1.8, 7.0, 7.0], font=9)

page_break()

# ==================== 第Ⅰ卷 ====================
h1('第Ⅰ卷（选择题　共 44 分）')

para('本部分共 11 小题，每小题 4 分，共 44 分。在每小题列出的四个选项中，选出最符合题目要求的一项。',
     indent=False, size=9.5, color=(0x66, 0x66, 0x66))

grouped('2018 年 4 月，川藏铁路成都至雅安段开始铺轨。读图 1，回答第 1—3 题。')
figure('图1_川藏铁路.jpg', '图 1　川藏铁路沿线区域简图', maxw=15.5)

qhead('1．与成都相比，拉萨（　　）')
options('A．日出早，白昼长　　　　B．正午太阳高度角小')
options('C．海拔高，日照强　　　　D．大气逆辐射强')
answer('C')
explain('拉萨位于成都以西，日出更晚，A 错；拉萨纬度低于成都且两地都在北回归线以北，全年正午太阳高度拉萨更大，B 错；拉萨地处青藏高原，海拔高、空气稀薄，大气对太阳辐射削弱少，日照强，C 对；空气稀薄则大气逆辐射弱，D 错。')

qhead('2．图示区域（　　）')
options('A．地处板块的生长边界　　B．河流的流向自西向东')
options('C．自然景观为高寒荒漠　　D．跨地势第一、二级阶梯')
answer('D')
explain('该区位于亚欧板块与印度洋板块的消亡边界，A 错；河流多自西北向东南流，B 错；自然景观自东向西由常绿阔叶林过渡到高寒草甸、高寒荒漠，并非单一荒漠，C 错；西部青藏高原属第一级阶梯、东部四川盆地属第二级阶梯，D 对。')

qhead('3．川藏铁路开通后，能够（　　）')
options('①缓解青藏铁路运输压力　　②改善西藏物资供应')
options('③消除区域内灾害的影响　　④促进地域文化交流')
options('A．①②③　　B．①②④　　C．①③④　　D．②③④')
answer('B')
explain('新增进藏通道可分流青藏铁路运量，① 对；提高通达度可改善物资进出，② 对；铁路只能提升救灾能力，不可能"消除"滑坡、泥石流、地震等灾害影响，③ 错（"消除"是绝对化表述）；加强区际联系促进文化交流，④ 对。')

grouped('图 2 为某地的地质剖面示意图。读图 2，回答第 4 题。')
figure('图2_地质剖面.jpg', '图 2　某地地质剖面示意', maxw=13.0)

qhead('4．图中（　　）')
options('A．甲处的物质主要来源于地壳')
options('B．断层发生在花岗岩形成之后')
options('C．岩浆侵入可能导致乙处岩石变质')
options('D．丙处的溶洞景观由岩浆活动造成')
answer('C')
explain('甲为花岗岩，岩浆来自上地幔顶部的软流层，A 错；图中断层上覆砂岩层中含岩浆侵入体，说明断层早于花岗岩形成，B 错；乙为石灰岩，岩浆侵入带来高温，可使其发生变质作用，C 对；丙处溶洞由流水溶蚀（化学侵蚀）形成，D 错。')

grouped('读图 3，回答第 5 题。')
figure('图3_四个大洲.jpg', '图 3　四个大洲不同海拔面积比例及纬度范围', maxw=13.5)

qhead('5．四个大洲中（　　）')
options('A．甲地形复杂多样，中低产田多，农业生产技术落后')
options('B．乙平原广，高纬地区受寒流影响强，港口封冻期长')
options('C．丙纬度跨度大，地形中部高四周低，是水稻主产区')
options('D．丁为高原大陆，人口自然增长率低，城市化水平高')
answer('C')
explain('按纬度范围定位：甲为 7°N—72°N，是北美洲；乙为 36°N—71°N，无热带、平原占比近 60%，是欧洲；丙为 10°S—80°N，是亚洲；丁为 35°S—37°N，南北纬度相当，是非洲。北美（美、加）农业技术先进，A 错；欧洲高纬受北大西洋暖流影响，港口封冻期短，B 错；亚洲纬度跨度大、中部青藏高原高、四周低，东亚东南亚南亚为水稻主产区，C 对；非洲是人口自然增长率最高、城市化水平最低的大洲，D 错。')

grouped('图 4 为北半球某日 02 时海平面气压分布图（单位：百帕）。读图 4，回答第 6、7 题。')
figure('图4_气压分布.jpg', '图 4　北半球某日 02 时海平面气压分布', maxw=11.5)

qhead('6．据图推断（　　）')
options('A．北京风速大，风向偏东南')
options('B．甲地可能出现强降水天气')
options('C．极地气温低，气压值最高')
options('D．热带太平洋洋面生成台风')
answer('B')
explain('北京周边等压线稀疏，风速较小，且为偏北风（高压在南、低压在北），A 错；甲处为闭合低压中心，气流上升，易成云致雨，B 对；图中气压最高值出现在蒙古一带（1060 百帕以上），而非极地，C 错；热带太平洋洋面在图中并无低压中心，D 错。')

qhead('7．依据气压分布，该日最接近（　　）')
options('A．冬至　　B．小满　　C．夏至　　D．立秋')
answer('A')
explain('蒙古一带形成强盛的亚洲高压（中心气压高于 1060 百帕），这是冬季风最强时段的典型形势。亚洲高压在 1 月最盛，四个节气中冬至（12 月 22 日前后）最接近，故选 A。')

grouped('随着汽车等工业产品的废弃量增加，主要利用废钢冶炼的电炉炼钢技术日渐普及。图 5 示意国外某流域的钢铁厂分布。读图 5，回答第 8 题。')
figure('图5_钢铁厂.jpg', '图 5　国外某流域的钢铁厂分布', maxw=12.0)

qhead('8．甲、乙两类钢铁厂在区位选择上均靠近（　　）')
options('①铁矿　　②大城市　　③交通线路　　④钢铁消费量')
options('A．①②　　B．③④　　C．①③　　D．②④')
answer('B')
explain('甲类以铁矿石为原料、乙类以废钢为原料，二者的原料指向相反，因此不可能"均靠近铁矿"，① 错；乙类（废钢型）分布到几乎所有城镇，而甲类只在大城市与港口附近，故"均靠近大城市"不成立，② 错；图中两类厂均紧邻铁路线，③ 对；大城市与城镇既是甲类的销售市场，又是乙类的废钢来源地，故均靠近钢铁消费量，④ 对。')

grouped('在乡村振兴计划中，某行政村拟修建的村史馆和培训中心分别位于该村西南部和东北部。该村东西宽 2 千米，南北长 1 千米，主干道从南向北穿过，河流自东向西流经该村。读图 6，回答第 9 题。')
figure('图6_村落示意.jpg', '图 6　甲、乙、丙、丁四幅村落示意图', maxw=15.5)

qhead('9．与上述信息相符的是（　　）')
options('A．甲　　B．乙　　C．丙　　D．丁')
answer('A')
explain('用"文字作图法"逐个排除：一是主干道必须南北向（丙、丁两条道路斜穿，不符）；二是河流必须东西向且位于主干道一侧（乙图河流虽为东西向，但村史馆在西北、培训中心在东南，方位不对）；三是主干道长度应为 1 千米（丁图中主干道明显长于 1 千米）。只有甲图同时满足：主干道南北向、河流东西向、村史馆在西南、培训中心在东北。')

grouped('城市某区域土地利用强度，可以用建设用地面积占该区域土地面积的比值表示。读图 7，回答第 10、11 题。')
figure('图7_土地利用强度.jpg', '图 7　某大城市土地利用强度空间差异示意', maxw=13.0)

qhead('10．该城市（　　）')
options('A．Ⅰ区高档写字楼密度大')
options('B．Ⅱ区适宜建垃圾填埋场')
options('C．Ⅲ区商业网点最为密集')
options('D．Ⅳ区城市热岛效应最强')
answer('A')
explain('Ⅰ区紧邻市中心、土地利用强度最高，为中心商务区，高档写字楼密度大，A 对；Ⅱ区距市中心较近、地价高，垃圾填埋场污染大应远离城区，B 错；商业网点密度自中心向外递减，Ⅲ区不及Ⅰ区，C 错；热岛效应以市中心最强，Ⅳ区最弱，D 错。')

qhead('11．甲处土地利用强度增大，最可能的原因是（　　）')
options('A．建设民俗博物馆　　B．划定耕地保护区')
options('C．增加种植业投入　　D．扩大卫星城规模')
answer('D')
explain('甲处位于城市外围，土地利用强度出现局部回升且幅度较大（约 10%）。民俗博物馆依托既有建筑、增量有限；耕地保护区与种植业投入都属于农用地，不属于建设用地，不会提高该比值；只有卫星城规模扩大，大量新增建设用地，才能显著抬高土地利用强度，故选 D。')

page_break()

# ==================== 第Ⅱ卷 ====================
h1('第Ⅱ卷（非选择题　地理部分共 56 分）')

h2('36．（36 分）在全球化背景下，中国与多米尼加等拉丁美洲国家的经济交流合作不断深化。读图 16，回答下列问题。')
figure('图16_多米尼加.jpg', '图 16　多米尼加位置、地形、交通与希马尼气候资料', maxw=15.5)

para('（1）列举该国主要交通运输方式，任选其一概述分布特点。（8 分）')
answer('主要交通运输方式：海运（水路）、铁路、公路、航空。分布特点（任选其一）：海运——沿海分布，靠近城市；航空——机场主要分布于北部和南部沿海平原地区，靠近城市；铁路——分布于北部和南部沿海平原地区；公路——东部平原密集、西部山区稀疏。')

para('多米尼加动植物种类丰富，东北部海域为大西洋座头鲸的洄游区。中部山区的植物达数千种，西南部湖泊是世界著名鳄鱼保护区。')
para('（2）说明多米尼加生物多样性丰富的原因。（8 分）')
answer('纬度低，以热带气候为主；地势起伏大，自然带垂直分异明显；海陆兼备。')

para('希马尼东北的恩里基约湖为咸水湖。')
para('（3）分析气候对该湖泊水位和盐度季节变化的影响。（10 分）')
answer('该地区全年高温，蒸发旺盛，降水季节变化大；湖泊主要补给水源是大气降水。5 月和 10 月降水多，湖泊水位高，盐度低；7 月气温最高、降水少，湖泊水位最低，盐度最高；其他月份降水少，湖泊水位较低，盐度较高。')

para('多米尼加自然环境优美，经济以农业为主，全国半数人口从事农业生产。为满足全球对有机农产品的需求，该国增加有机香蕉的种植面积，设立环境监测、质量保障等管理机构，加大投入，提高有机香蕉的产量和品质。')
para('（4）概括该国生产有机香蕉的社会经济条件。（10 分）')
answer('劳动力廉价而充足；市场需求量大；政府政策支持；技术投入多；环境污染少。')

explain('第（1）题是开放式设问，四种方式都可列举，但必须"任选其一"并给出与该方式对应的分布特征，切忌四种都写却都不细。第（2）题从三个维度切：纬度（热量）、地形（垂直分异）、海陆位置（兼得海洋与陆地生境）。第（3）题必须结合右上角"希马尼"的气温降水图读数——5 月、10 月为双峰，7 月为低谷，这是本题的得分关键。第（4）题要严格限定在"社会经济条件"，不能混入气候、土壤等自然条件。')

h2('40．（1）（10 分）')
quote('中国和意大利都有悠久的历史，两国文化交往源远流长。中国原创歌剧《运之河》在意大利罗马、米兰等地演出，引起当地民众广泛关注。')
para('（1）为进一步向意大利民众介绍京杭运河，运用所学地理知识，据图 18 简述京杭运河沿线区域的自然地理特征。')
figure('图18_京杭运河.jpg', '图 18　京杭运河简图', maxw=10.0)

answer('地处我国东部沿海，位于北纬 30°—40° 之间；季风气候显著，淮河以北为温带季风气候，植被为温带落叶阔叶林，淮河以南为亚热带季风气候，植被为亚热带常绿阔叶林；地处我国地势第三级阶梯，以平原、丘陵为主，中部略高、南北较低；主要河流自西向东流，河湖南多北少，水量季节变化大。')
explain('"自然地理特征"是模板型设问，按"位置—气候—植被—地形—水文"五项逐条落实。最容易漏的是"淮河南北分属两种气候与两种植被"这一条，而这恰恰是京杭运河纵贯南北的地理意义所在；其次是地势（第三级阶梯）与河湖南北差异。')

h2('41．（1）（10 分）')
quote('坭兴陶、宜兴陶、建水陶和荣昌陶并称中国四大名陶。随着全域旅游的兴起，"坭兴陶文化"成为广西钦州市旅游业发展的重要品牌之一。')
para('（1）读图 19，简述钦州市"坭兴陶文化"主题旅游开发的有利条件。')
figure('图19_钦州旅游.jpg', '图 19　钦州市旅游资源分布及对外交通示意', maxw=14.0)

answer('"坭兴陶"文化知名度高，美学价值高；历史文化价值高；附近知名旅游资源多，构成集群，地域组合状况好；铁路、公路较发达，交通通达度高，基础设施较为完善；离经济发达地区（珠江三角洲）近，距客源市场近，政策支持。')
explain('旅游资源开发条件的评价有五要素：资源价值、地域组合、交通通达度、客源市场、基础设施与政策。本题图上信息很"给"——钦州周边密集分布着八寨沟、国家森林公园、国家地质公园、越州古城、滨海旅游区等景点（对应"集群与组合好"），铁路公路干线交汇（对应"通达度"），紧邻珠三角（对应"客源市场"）。答题时把图例中的每一项都对应到一个要素上，就能拿满。')

page_break()

# ==================== 命题特点 ====================
h1('附：本卷命题特点与使用建议')

h2('一、四个显著特征')
para('1. "大跨度区域对比"成为主线。第 1—3 题把拉萨与成都放在一起比日照、比昼夜、比地势；第 5 题用四条海拔比例条带逼你在四个大洲间定位；第 36 题把多米尼加从交通一直考到香蕉。这种"同一区域多面切开"的考法，比单纯考知识点更考验区域认知的完整性。')

para('2. 图表类型横跨"统计—剖面—等压线—示意"。四道题用了四种完全不同的图形语言：条带比例图（图 3）、地质剖面图（图 2）、极地投影等压线图（图 4）、点线示意图（图 6、图 7）。没有一幅是可以用模板套的。')

para('3. "绝对化表述"是最大的陷阱。第 3 题的"消除区域内灾害的影响"、第 6 题的"气压值最高"、第 9 题的方位组合，都是在考生最容易"读个大概"的地方埋了错。凡见"消除""彻底""必然"一类词，一律回图核对。')

para('4. 官方解析的用词透露命题意图。北京教育考试院在《典型试题分析》中对第 1 题的解析明确写道：“拉萨素有‘日光之城’之称……大气更加稀薄，大气对太阳辐射的削弱作用小”，用的是“削弱作用”而非“保温作用”——这正是区分 C、D 两个选项的关键概念。')

h2('二、易失分点')
table(['题号', '易错表现', '提醒'],
      [['1', '把拉萨日照强归因于"大气逆辐射强"', '削弱作用弱→日照强；逆辐射弱→保温差，方向相反'],
       ['2', '误选"板块生长边界"', '亚欧与印度洋板块为消亡边界'],
       ['3', '误选含"消除灾害"的组合', '铁路只能提升救灾能力，不能消除灾害'],
       ['4', '认为断层晚于花岗岩', '上覆岩层中有侵入体，说明断层更早'],
       ['5', '把甲当作亚洲', '甲 7°N—72°N 是北美洲，丙 10°S—80°N 才是亚洲'],
       ['8', '误选"均靠近铁矿"', '乙类以废钢为原料，原料指向与甲类相反'],
       ['9', '忽略主干道长度校验', '主干道应为 1 千米，丁图明显偏长'],
       ['36(3)', '不看希马尼降水图', '5、10 月为降水双峰，7 月为低谷'],
       ['41(1)', '只答"资源价值高"', '五要素齐答才算完整']],
      widths=[2.0, 7.4, 6.4], font=9)

h2('三、五年走势（2014—2018）')
table(['年份', '核心情境', '图像特征', '区域范围', '选考/大题主线'],
      [['2014', '生活场景', '区域图、等值线', '中国', '海河流域'],
       ['2015', '文学·时事·大数据', '示意图、过程图', '中国', '京张地区'],
       ['2016', '自然科学·考古', '非常规图、界线叠加', '中国', '大别山区'],
       ['2017', '节气·跨国区域', '统计图串题', '中国+欧洲+非洲', '匈牙利'],
       ['2018', '交通工程·拉美', '条带、剖面、极地投影', '中国+拉美+欧洲', '多米尼加']],
      widths=[1.8, 4.0, 4.2, 3.4, 2.4], font=8.5)

para('五年连起来看，有一条清晰的轨迹：情境从"身边"走向"世界"，图形从"教材常见"走向"从未见过"，设问从"描述现象"走向"评价与论证"。2018 年是这条轨迹上"区域跨度"拉得最大的一年。')

h2('四、使用建议')
para('第一遍限时做（选择题 20 分钟、36 题 18 分钟）。第二遍做"图形语言翻译"：把图 3 的四条条带、图 4 的极地投影、图 6 的四宫格分别用自己的话说明"横轴是什么、怎么读、读到什么结论"，这一步是本年最大的提分空间。第三遍做"绝对化词语专练"：把近五年卷子里含"消除""彻底""最""必然"的选项集中比对，训练"见到极端词就回图核对"的条件反射。')

# ---------- 页脚 ----------
footer = sec.footer
fp = footer.paragraphs[0]
fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = fp.add_run()
set_font(run, size=9)
b = OxmlElement('w:fldChar'); b.set(qn('w:fldCharType'), 'begin')
ins = OxmlElement('w:instrText'); ins.set(qn('xml:space'), 'preserve'); ins.text = ' PAGE '
e = OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'), 'end')
run._r.append(b); run._r.append(ins); run._r.append(e)

doc.save(OUT)
print('saved', OUT)
