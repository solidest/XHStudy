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
OUT = os.path.join(BASE, '2017年北京高考地理试卷（完整版·含图）.docx')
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
r = p.add_run('2017 年北京高考地理试卷')
set_font(r, cn='黑体', en='Arial', size=28, bold=True)

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('完整版 · 含原卷配图')
set_font(r, cn='黑体', en='Arial', size=16, bold=True)

doc.add_paragraph()
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('2017 年普通高等学校招生全国统一考试（北京卷）· 文科综合能力测试 地理部分')
set_font(r, size=11)

doc.add_paragraph()
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('11 道单选（44 分）· 第 36 题（36 分）· 40(1) 题（10 分）· 41(1) 题（10 分）')
set_font(r, cn='楷体', size=10.5)

for _ in range(2):
    doc.add_paragraph()

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('8 幅配图为原卷内嵌图像直接提取；题目、答案依原卷，解析综合各家教研版本')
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

para('2017 年北京卷文科综合满分 300 分、18 页、150 分钟，地理部分 100 分：第Ⅰ卷 11 道单项选择（第 1—11 题，每题 4 分，共 44 分），第Ⅱ卷为第 36 题（36 分，纯地理）、第 40 题第（1）问（10 分）、第 41 题第（1）问（10 分）。')

para('本年最鲜明的特点是"节气入题"。第 3—5 题直接用春分—秋分期间的降水量变化图串起清明、芒种、小暑三个节气，把二十四节气与雨带推移、太阳直射点运动绑在一起；第 5 题更是把"芒种至小暑期间"当作一个时间限定语。北京教育考试院当年的官方解析把这一设计表述为"引导考生从自然、人文不同角度分析地理现象随时间（节气）演变的规律"。')

para('另一个变化是选考模块的做法：40(1) 考故宫博物院的旅游价值与保护措施，41(1) 考马拉维的自然带与景观成因——前者属旅游地理，后者属自然地理，两题都嵌在跨学科大题里，且都只占一个小问。')

h2('卷面结构一览')
table(['部分', '题号', '内容', '题量', '分值'],
      [['第Ⅰ卷', '1—11', '单项选择题（6 个题组）', '11 题', '44 分'],
       ['第Ⅱ卷', '36', '匈牙利（地形、湖泊、水文、汽车工业）', '4 小问', '36 分'],
       ['第Ⅱ卷', '40(1)', '北京故宫博物院的旅游价值与保护', '1 问', '10 分'],
       ['第Ⅱ卷', '41(1)', '马拉维自然带与景观成因', '1 问', '10 分'],
       ['合计', '—', '—', '—', '100 分']],
      widths=[2.4, 2.2, 7.6, 2.0, 2.2])

h2('考点分布')
table(['题号', '情境素材', '核心考点'],
      [['1', '甲城市工作日机动车流量曲线', '时区计算'],
       ['2', '台风海面风力分布', '气旋结构、风向'],
       ['3—5', '跨 10 个经度区域降水量变化', '雨带推移、节气、区域特征'],
       ['6—7', '三省区土地利用结构', '土地利用类型、内蒙古区域特征'],
       ['8', '喜马拉雅山四站点气温', '垂直分异、坡向、板块边界'],
       ['9—11', '107 国道邯郸—武汉段', '交通意义、区域特征、休耕'],
       ['36', '匈牙利', '地形、断块湖、水文、工业集聚'],
       ['40(1)', '北京故宫博物院', '旅游资源价值、环境保护'],
       ['41(1)', '马拉维', '热带草原带、气压带风带']],
      widths=[1.8, 7.0, 7.0], font=9)

page_break()

# ==================== 第Ⅰ卷 ====================
h1('第Ⅰ卷（选择题　共 44 分）')

para('本部分共 35 小题，每小题 4 分，共 140 分。在每小题列出的四个选项中，选出最符合题目要求的一项。（此处仅呈现地理部分第 1—11 题）',
     indent=False, size=9.5, color=(0x66, 0x66, 0x66))

grouped('大数据显示，城市机动车流量变化在一定程度上可体现城市的生活节奏。机动车流量百分比是指某时段机动车流量占当日机动车总流量的比例。图 1 为甲城市工作日机动车流量变化图。读图 1，回答第 1 题。')
figure('图1_机动车流量.png', '图 1　甲城市工作日机动车流量变化（横轴为北京时间）', maxw=13.5)

qhead('1．甲城市所处时区是（　　）')
options('A．西二区　　B．西十区　　C．东十区　　D．东二区')
answer('D')
explain('城市工作时间为当地时 8—18 时。图中流量高峰（出勤）出现在北京时间约 14 时、下班高峰出现在约 0 时前后，即当地 8 时对应北京时间 14 时，比北京时间晚 6 小时（东八区减 6 个时区 = 东二区），故选 D。')

grouped('图 2 为影响我国的某台风海面风力分布示意图。读图 2，回答第 2 题。')
figure('图2_台风风力.png', '图 2　某台风海面风力分布示意', maxw=9.5)

qhead('2．该台风（　　）')
options('A．夏季生成于我国黄海海面')
options('B．小于 6 级风的范围降水最强')
options('C．气压值最低处风速最大')
options('D．西北侧的风向为偏北风')
answer('D')
explain('影响我国的台风主要在西北太平洋热带、副热带海面生成，黄海纬度偏高，A 错；降水最强处在台风中心附近的螺旋雨带，而非"小于 6 级风"的外围，B 错；台风中心（台风眼）气压最低但风力最小，C 错；北半球气旋逆时针辐合，西北侧吹偏北风，D 对。')

grouped('图 3 为某年内我国地跨 10 个经度区域的降水量变化图。读图 3，回答第 3～5 题。')
figure('图3_降水量变化.png', '图 3　某年内我国地跨 10 个经度区域的降水量变化', maxw=12.5)

qhead('3．据图可知（　　）')
options('A．清明节之前各地阴雨连绵')
options('B．5 月起雨带开始向北移动')
options('C．35°N 以南地区秋高气爽')
options('D．35°N 以北地区伏旱严重')
answer('B')
explain('清明（4 月初）之前，30°N 以北地区降水很少、多晴朗天气，A 错；5 月起 25°—30°N 一带的降水大值区逐渐北移，B 对；"秋高气爽"描述的是 35°N 以北的华北、东北一带，而非以南，C 错；伏旱出现在 35°N 以南的长江中下游地区，D 错。')

qhead('4．该区域（　　）')
options('A．位于地势二、三级阶梯')
options('B．绝大部分属于内流区')
options('C．东部降水受暖流影响大')
options('D．人口密度北部大于南部')
answer('A')
explain('该区域降水集中于夏季且雨带自南向北推移，属东部季风区，跨 25°—45°N、10 个经度，主要为地势第二、三级阶梯，A 对；东部季风区绝大部分属外流区，B 错；东部降水主要受夏季风（东南季风）影响，C 错；南部人口密度大于北部，D 错。')

qhead('5．芒种至小暑期间（　　）')
options('A．该区域南北气温差异大')
options('B．塔里木河蒸发量大，出现断流')
options('C．白昼时间北京比上海大')
options('D．"雪龙号"科考船抵达南极大陆')
answer('C')
explain('芒种（约 6 月 6 日）至小暑（约 7 月 7 日）太阳直射北半球且先北后南，北半球处于盛夏，南北普遍高温、温差小，A 错；此时塔里木河因高山冰雪大量融化进入汛期，不会断流，B 错；直射北半球时北半球纬度越高白昼越长，北京纬度高于上海，C 对；南极科考宜选南极夏季（北半球冬季），D 错。')

grouped('图 4 为我国的三个省级行政区土地利用结构图。读图 4，回答第 6、7 题。')
figure('图4_土地利用结构.png', '图 4　我国三个省级行政区土地利用结构', maxw=13.5)

qhead('6．甲和土地利用类型Ⅰ、Ⅱ分别为（　　）')
options('A．新，耕地、牧草地')
options('B．滇，耕地、居民点及工矿用地')
options('C．川，交通运输用地、牧草地')
options('D．藏，牧草地、居民点及工矿用地')
answer('A')
explain('看第一行"内蒙古"：Ⅱ 类占比最大，对应牧草地；看第二行"黔"（贵州）：Ⅰ 类比重很高，对应耕地。再看甲：其他及未利用地占比极大、牧草地次之，符合新疆（新）的特征。故选 A。')

qhead('7．内蒙古（　　）')
options('A．水域面积大，水能资源丰富')
options('B．受降水影响，森林覆盖率东部大于西部')
options('C．地势平坦，宜大幅度提高城市建设用地比例')
options('D．其他及未利用地面积比黔少，后备土地资源不足')
answer('B')
explain('内蒙古水域面积小、河流落差有限，水能资源不丰富，A 错；降水自东向西递减，森林覆盖率东部明显大于西部，B 对；内蒙古水资源不足、生态脆弱，不宜大幅提高建设用地比例，C 错；图中内蒙古"其他及未利用地"占比明显高于黔，后备土地资源相对充足，D 错。')

grouped('图 5 表示喜马拉雅山脉某区域不同海拔四个站点的最冷、最热月平均气温。读图 5，回答第 8 题。')
figure('图5_喜马拉雅气温.png', '图 5　喜马拉雅山脉某区域四个站点的最冷、最热月平均气温', maxw=12.5)

qhead('8．该山地（　　）')
options('A．海拔 3000 米左右积雪终年不化')
options('B．气温年较差随海拔升高递增')
options('C．位于喜马拉雅山脉南坡')
options('D．地处板块的生长边界')
answer('C')
explain('读图可知 3000 米站点最热月气温明显高于 0 ℃，说明该高度积雪并非终年不化，A 错；随海拔升高，最冷与最热月温差逐渐缩小，年较差递减，B 错；同海拔气温偏高，说明是阳坡、迎风的南坡（北坡为青藏高原，同海拔气温低），C 对；喜马拉雅山位于亚欧板块与印度洋板块的消亡边界，D 错。')

grouped('图 6 为 107 国道邯郸—武汉段及其附近区域简图。读图 6，回答第 9～11 题。')
figure('图6_107国道.png', '图 6　107 国道邯郸—武汉段及附近区域', maxw=9.0)

qhead('9．该段国道能够（　　）')
options('①增加沿线商业网点数量　　②促进沿线地区人口流动')
options('③缓解陇海铁路运输压力　　④促使省会城市空间形态呈带状分布')
options('A．①②　　B．③④　　C．①③　　D．②④')
answer('A')
explain('国道沿线交通便利，会带动商业网点增加与人口流动，①② 对；陇海铁路为东西走向，与该段南北向国道基本垂直，不构成分流关系，③ 错；省会城市空间形态受铁路、河流、地形等多重因素控制，单条国道难以造成"带状"形态，④ 错。')

qhead('10．图示区域内（　　）')
options('A．地形复杂多样，风能资源丰富')
options('B．以水田农业为主，水稻播种面积大')
options('C．国道以西公路建设难度小，路网密度大')
options('D．南部水资源丰富，可跨流域向北部调水')
answer('D')
explain('该区跨河北（冀）、河南（豫）、湖北（鄂），北部以平原为主，风能资源并不丰富，A 错；南部湖北以水田为主、北部冀豫以旱地小麦为主，"全区以水田为主"不成立，B 错；国道以西进入太行山、伏牛山地，地形起伏大、公路建设难度大、路网密度小，C 错；南部湖北水资源丰富，可向北调水（南水北调中线即取丹江口水库之水北上），D 对。')

qhead('11．图中黄河以北部分地区将生产冬小麦的土地休耕，种植雨热同季的春玉米。该做法可以（　　）')
options('①提高太阳辐射利用率　　②缓解地下水紧张状况')
options('③增强农作物抗旱能力　　④调整农业种植结构')
options('A．①②　　B．③④　　C．①③　　D．②④')
answer('D')
explain('冬小麦需大量抽取地下水灌溉，改为春玉米并用雨热同季的降水资源，可减少地下水开采，缓解华北地下水漏斗，② 对；把冬小麦改为春玉米本身即改变了作物构成与熟制，属调整种植结构，④ 对。该做法与太阳辐射利用率、作物本身的抗旱性无直接关系，①③ 错。')

page_break()

# ==================== 第Ⅱ卷 ====================
h1('第Ⅱ卷（非选择题　地理部分共 56 分）')

h2('36．（36 分）读图 14，回答下列问题。')
figure('图14_匈牙利.png', '图 14　匈牙利地形、水系与汽车工业城市分布', maxw=14.0)

para('（1）概述匈牙利的地形特征。（8 分）')
answer('匈牙利全境以平原为主，属多瑙河中游平原；多瑙河以东的匈牙利大平原，还有西北部的小平原；在多瑙河以西、小平原和巴拉顿湖之间，是阿尔卑斯山脉东延余脉；南部有巴兰尼亚丘陵。地势起伏小。')

para('（2）简述巴拉顿湖形成的主要过程。（6 分）')
answer('巴拉顿湖周边属于断块山，是经地壳运动形成的，地震使得沉积的地表变成了一个个盆地，盆地中不断聚集的雨水逐渐形成了湖泊。')

para('（3）与甲河段相比，说明乙河段的水文特征及形成原因。（10 分）')
answer('甲河段流经山区，落差大，河流流速快；流域面积小；流量小；且纬度高，结冰期较长。乙河段流经平原，河流流速慢；流域面积大；支流多，汇水量大，流量大；且纬度低，结冰期短。')

quote('匈牙利的汽车工业历史悠久。杰尔是全国重要的汽车工业城市，拥有多家与汽车工业相关的研发和教育机构。近年来，杰尔、肖普朗、埃斯泰尔戈姆和松博特海伊等城市吸引了诸多跨国汽车公司和零部件供应商投资建厂，80% 以上的产品用于出口。')

para('（4）说明匈牙利汽车工业分布特点和原因。（12 分）')
answer('分布特点：比较集中，主要分布在以杰尔为中心的周边城市，且多位于交通便利之处。原因：杰尔是全国重要的汽车工业城市，拥有众多与汽车生产相关的研发和教育机构，工业集聚效应好、规模效益大，便于企业间信息交流与联系；有公路、铁路通过，交通便利，便于原料进口与产品出口。')

explain('四问刚好对应"地形—地质—水文—工业"四条线。第（1）题答地形特征要按"类型 + 分布 + 地势"三层写，不可只写"以平原为主"。第（2）题的关键信息在图例里——巴拉顿湖周边标注为"断块山"，因此必须从内力作用（地壳断陷）切入，不能答成冰川湖或河成湖。第（3）题是典型的"对比型"设问，要一段答甲、一段答乙，从流速、流域面积、流量、结冰期四个维度对照。第（4）题"分布特点 + 原因"两问分开答，原因是"集聚 + 交通"双支柱。')

h2('40．（1）（10 分）')
quote('博物馆是一个城市乃至一个国家的文化符号，承载了丰富的文化内涵。联合国规定每年的 5 月 18 日是国际博物馆日。北京故宫博物院是在明清两代皇宫及其收藏的基础上建立起来的综合性博物馆，建筑艺术精湛，是中国最大的古代文化艺术博物馆。')
para('（1）阐述北京故宫博物院的主要旅游价值，列举故宫博物院在对公众开放游览方面应采取的环境保护措施。')
answer('价值：北京故宫博物院作为皇家宫殿，本身就具有历史文化价值；建筑艺术精湛，具有美学价值；博物院通过门票、广告收入等实现了经济价值。')
answer('措施：合理规划旅游路线；制定合理的游客数量；通过广播等多种手段宣传环境保护的有关规定及法律法规；设置废弃物回收箱，方便垃圾回收等。')
explain('旅游价值按"历史文化价值—美学价值—经济价值"三层作答，这是旅游资源价值的标准三分法。保护措施要针对"开放游览"这一限定，落在容量控制、线路规划、宣传引导、设施配套四个方面，答"关闭景区"之类反向措施不得分。')

h2('41．（1）（10 分）')
quote('伴随着古代陆上和海上丝绸之路的开通，东西方交往不断增加。在海上丝绸之路沿线的东非国家中，马拉维具有独特的自然景观。读图 17，回答问题。')
figure('图17_马拉维.png', '图 17　马拉维位置与降水量（柱状图对应图中箭头所指地点）', maxw=11.0)

para('（1）说出该国自然带的类型，并在 1 月和 7 月中任选其一，说明该自然带的景观特点和成因。（10 分）')
answer('热带草原带。')
answer('1 月：草木葱绿；受赤道低气压带控制，气流盛行上升运动，降水多，形成湿季。')
answer('7 月：草木枯黄；受信风带控制，风从陆地吹向海洋，降水少，形成干季。')
explain('东非高原虽处低纬，但因海拔高、气温较低、对流较弱，未形成热带雨林，而发育为热带草原。答题时务必先写"热带草原带"，再明确"选 1 月"或"选 7 月"，然后按"景观 + 控制气压带 + 降水成因"三步作答。核心逻辑是气压带风带的季节移动。')

page_break()

# ==================== 命题特点 ====================
h1('附：本卷命题特点与使用建议')

h2('一、四个显著特征')
para('1. 节气成为"时间坐标"。第 3—5 题把横轴直接设为春分—秋分，用清明、芒种、小暑作为时间锚点，考的不是"节气是什么"，而是"节气对应的太阳直射点位置与雨带位置"。这是把传统文化真正转化为地理思维工具的范例。')

para('2. 一图三题、层层递进。第 3—5 题共用图 3，分别考"降水随时间变化（读图）—区域定位（判区）—节气期间的地理现象（推理）"；第 9—11 题共用图 6，考"交通意义—区域特征—农业措施"。这种"串题"结构要求考生在同一幅图上完成三种思维动作。')

para('3. 区域从"中国"走向"世界"。36 题考匈牙利、41(1) 考马拉维，加上 40(1) 的故宫，形成"欧洲—非洲—中国"的空间格局。北京教育考试院当年的官方解析把这一点表述为"国际视野与国际理解能力"的考查。')

para('4. 选项设计多见"半对半错"。第 3 题的"C．35°N 以南地区秋高气爽"、第 10 题的"A．地形复杂多样，风能资源丰富"——前半句都对，后半句才错。这类选项必须逐句核对，不能凭前半句的熟悉感作答。')

h2('二、易失分点')
table(['题号', '易错表现', '提醒'],
      [['1', '把高峰时段算反', '当地 8 时 = 北京时间 14 时，故晚 6 小时，东二区'],
       ['2', '认为台风中心风速最大', '台风眼气压最低但风力最小'],
       ['3', '把"秋高气爽"安在南方', '该词描述 35°N 以北的华北、东北'],
       ['5', '认为塔里木河夏季断流', '夏季冰雪融水多，正是汛期'],
       ['8', '忽略"同海拔气温偏高"', '这是判断南坡的关键，北坡同海拔偏冷'],
       ['36(2)', '答成冰川湖、河成湖', '图例标明"断块山"，必须答内力（地壳断陷）'],
       ['36(3)', '只答乙河段', '对比题必须甲乙各写一段'],
       ['41(1)', '不写明选 1 月还是 7 月', '二选一题要先表态再作答']],
      widths=[2.0, 7.6, 6.2], font=9)

h2('三、四年对照（2014—2017）')
table(['维度', '2014', '2015', '2016', '2017'],
      [['核心情境', '生活场景', '文学·时事·大数据', '自然科学·考古', '节气·跨国区域'],
       ['图像特点', '区域图、等值线', '示意图、过程图', '非常规图、界线叠加', '统计图串题（一图三问）'],
       ['区域范围', '中国为主', '中国为主', '中国为主', '中国 + 欧洲 + 非洲'],
       ['大题主线', '海河流域', '京张地区', '大别山区', '匈牙利'],
       ['选考模块', '40(2) 川渝', '40(2) 丝路农业', '40(2) 遗址公园', '40(1) 故宫 + 41(1) 马拉维']],
      widths=[2.6, 3.6, 3.6, 3.6, 3.6], font=8.5)

h2('四、使用建议')
para('第一遍限时做（选择题 20 分钟、36 题 18 分钟）。第二遍做"串题复盘"：把第 3—5 题在同一幅图上分别标出"数据读取点、区域判定点、推理依据点"，体会一图多问的答题节奏。第三遍做"半错选项专练"：把近四年卷子里"前半句对、后半句错"的选项单独列出来，训练逐句核对的习惯——这是北京卷最常见的失分方式。')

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
