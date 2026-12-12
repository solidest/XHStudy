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
OUT = os.path.join(BASE, '2016年北京高考地理试卷（完整版·含图）.docx')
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
r = p.add_run('2016 年北京高考地理试卷')
set_font(r, cn='黑体', en='Arial', size=28, bold=True)

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('完整版 · 含原卷配图')
set_font(r, cn='黑体', en='Arial', size=16, bold=True)

doc.add_paragraph()
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('2016 年普通高等学校招生全国统一考试（北京卷）· 文科综合能力测试 地理部分')
set_font(r, size=11)

doc.add_paragraph()
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('11 道单选（44 分）· 第 36 题（36 分）· 40(2) 题（10 分）· 41(1) 题（10 分）')
set_font(r, cn='楷体', size=10.5)

for _ in range(2):
    doc.add_paragraph()

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('全卷 9 幅配图均按原卷扫描件裁切；题目、答案依原卷，解析综合各家教研版本')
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

para('2016 年北京卷文科综合满分 300 分、16 页、150 分钟，地理部分 100 分：第Ⅰ卷 11 道单项选择（第 1—11 题，每题 4 分，共 44 分），第Ⅱ卷为第 36 题（36 分，纯地理）、第 40 题第（2）问（10 分）、第 41 题第（1）问（10 分）。')

para('与 2014、2015 两年相比，2016 年的变化有两点最值得注意。第一，自然科学素材大幅增加：平顶海山形成过程、流域景观剖面、山地日出日落与逐时气温图、芬兰农业界线图、出行能耗象限图——几乎每个题组都要求"读一幅非常规图"。第二，跨学科综合题的地理设问开始"去地理化"包装：40 题以安阳高陵与海昏侯墓考古为壳，41 题以马赛港与中法文化交流为壳，地理知识藏在人文话题里。据当年评析，全卷难度系数约 0.52。')

h2('卷面结构一览')
table(['部分', '题号', '内容', '题量', '分值'],
      [['第Ⅰ卷', '1—11', '单项选择题（6 个题组）', '11 题', '44 分'],
       ['第Ⅱ卷', '36', '大别山区（安徽、湖北交界）', '4 小问', '36 分'],
       ['第Ⅱ卷', '40(2)', '海昏侯国遗址公园对当地旅游业的影响', '1 问', '10 分'],
       ['第Ⅱ卷', '41(1)', '马赛成为法国天然良港的条件', '1 问', '10 分'],
       ['合计', '—', '—', '—', '100 分']],
      widths=[2.4, 2.2, 7.6, 2.0, 2.2])

h2('考点分布')
table(['题号', '情境素材', '核心考点'],
      [['1—2', '第 33 届国际地理学大会', '节气、正午太阳高度、昼长、灾害带'],
       ['3', '海平面气压与空气质量指数', '锋面、等压线、污染扩散'],
       ['4', '平顶海山形成过程', '地质作用、板块运动'],
       ['5—6', '某流域局部景观示意', '河流地貌、冰川、水患、比例尺'],
       ['7—8', '山地日出日落与逐时气温', '气温日较差、海拔与气候、基带'],
       ['9—10', '芬兰农业界线图', '区域特征、暖流与地形、农业区位'],
       ['11', '居民出行次数与出行能耗', '城市功能区布局'],
       ['36', '大别山与灌区', '垂直分异、水利工程、交通、农产品加工'],
       ['40(2)', '海昏侯国遗址公园', '旅游资源开发的影响'],
       ['41(1)', '马赛港', '港口区位条件']],
      widths=[1.8, 7.0, 7.0], font=9)

page_break()

# ==================== 第Ⅰ卷 ====================
h1('第Ⅰ卷（选择题　共 44 分）')

para('本部分共 35 小题，每小题 4 分，共 140 分。在每小题列出的四个选项中，选出最符合题目要求的一项。（此处仅呈现地理部分第 1—11 题）',
     indent=False, size=9.5, color=(0x66, 0x66, 0x66))

grouped('2016 年 8 月 21～25 日，第 33 届国际地理学大会将在北京举办。往届大会曾在华盛顿、首尔等地举办。读图 1，回答第 1、2 题。')
figure('图1_地理大会举办地.png', '图 1　历届国际地理学大会举办城市的纬度与时区', maxw=14.5)

qhead('1．本届大会期间，北京（　　）')
options('A．适逢中国农历处暑节气')
options('B．八达岭长城漫山红叶')
options('C．比首尔正午太阳高度大')
options('D．比华盛顿日出时间晚')
answer('A')
explain('处暑在公历 8 月 23 日前后，正处在 8 月 21—25 日之间，A 对；长城红叶在 10 月前后，B 错；北京纬度高于首尔（约 40°N vs 37.5°N），且都在北回归线以北，故全年正午太阳高度北京更小，C 错；此时北半球昼长夜短、纬度越高白昼越长，北京纬度高于华盛顿，日出更早，D 错。')

qhead('2．图中举办地所在国家（　　）')
options('A．位于北半球中纬度')
options('B．地处环太平洋灾害带')
options('C．人口增长模式不同')
options('D．南部沿海有寒流经过')
answer('B')
explain('三国为中、韩、美：美国本土纬度偏低但主体在中纬，中国跨越中低纬，并非"都位于北半球中纬度"，A 错；三国均临太平洋，处环太平洋灾害带，B 对；均为现代型人口增长模式，C 错；中国南部沿海为暖流，D 错。')

grouped('图 2 表示某日 20 时海平面气压分布及 16～24 时北京空气质量指数变化。读图 2，回答第 3 题。')
figure('图2_气压与空气质量.png', '图 2　某日 20 时海平面气压分布及北京空气质量指数变化', maxw=11.0)

qhead('3．该日 20 时（　　）')
options('A．北京大风扬沙，空气污染加重')
options('B．东海海域天气晴朗，风大浪高')
options('C．低压天气系统中，P 强度最强')
options('D．Q 地位于暖锋锋前，出现降水')
answer('A')
explain('北京此时位于冷锋后、等压线密集处，风力大；西北方 1010 hPa 低压系统带来的偏北风把沙尘输向北京，配图左侧空气质量指数在 20—22 时明显抬升，A 对。东海受 1025 hPa 高压控制，盛行下沉气流，天气晴朗但风浪小，B 错；P 处等压线较稀疏，不是最强低压，C 错；Q 地位于冷锋锋后，D 错。')

grouped('图 3 示意平顶海山的形成过程。读图 3，回答第 4 题。')
figure('图3_平顶海山.png', '图 3　平顶海山的形成过程（阶段Ⅰ→Ⅲ）', maxw=8.5)

qhead('4．平顶海山（　　）')
options('A．为褶皱山')
options('B．由沉积岩构成')
options('C．顶部形态由内力作用塑造')
options('D．随着板块的移动没入水下')
answer('D')
explain('平顶海山由海底火山喷发形成，属岩浆岩，不是褶皱山，也不由沉积岩构成，A、B 错；顶部被海浪侵蚀削平，是外力作用的结果，C 错；随着板块运动远离洋中脊、洋壳冷却下沉，山体逐渐没入水下，D 对。图中"洋壳—岩石圈"的位移箭头正是这一过程的关键信息。')

grouped('图 4 为某流域局部景观示意图。读图 4，回答第 5、6 题。')
figure('图4_流域景观.png', '图 4　某流域局部景观示意', maxw=10.5)

qhead('5．图中（　　）')
options('A．①处冰川融化，湖泊水位升高')
options('B．②处流量稳定，河流的落差小')
options('C．③处谷宽、流速慢，适宜修建水库')
options('D．④处地形平坦，农业生产条件优越')
answer('D')
explain('①处冰川与湖泊之间隔着陡崖与瀑布，冰川融水不能直接补给湖泊，A 错；②处河道有瀑布跌水，落差大而非小，B 错；③处谷宽流缓，库容难以形成、淹没损失大，并不适宜建坝，C 错；④处位于下游平原，地势平坦、土层深厚、水源充足，农业条件最优，D 对。')

qhead('6．若该图示意中国某流域，图中（　　）')
options('A．地物按 1:10 万比例描绘，特征清晰')
options('B．冰川地处新疆，覆盖范围沿山脊延伸')
options('C．径流季节变化大，存在不同程度水患')
options('D．海域位于北回归线以南，港口数量少')
answer('C')
explain('若为中国某流域，冰川多分布于西部高山，但图中并未给出经纬度，无法断定在新疆、也无法断定海域在回归线以南，B、D 均属"过度推断"；1:10 万比例尺下地物细节应更为简略，"特征清晰"不成立，A 错；我国季风区河流径流季节变化大、水患多发，C 对。')

grouped('图 5 为某山地气象站一年中每天的日出、日落时间及逐时气温（℃）变化图。读图 5，回答第 7、8 题。')
figure('图5_日出日落气温.png', '图 5　某山地气象站日出日落时间与逐时气温变化', maxw=10.0)

qhead('7．气温日较差大的月份是（　　）')
options('A．1 月　　B．4 月　　C．7 月　　D．10 月')
answer('C')
explain('图中横轴为一年中的日期、纵轴为一天中的时刻，等温线在同一竖直线上的上下跨度即日较差。7 月前后正午时段等温线数值最高、且等温线在垂直方向拉得最长，说明日最高温与最低温之差最大，故选 C。')

qhead('8．该山地（　　）')
options('A．冬季受副热带高压带控制')
options('B．因台风暴雨引发的滑坡多')
options('C．基带的景观为热带雨林')
options('D．山顶海拔低于 1 000 米')
answer('C')
explain('图中全年昼长都在 12 小时左右、昼夜几乎等长，且各月气温普遍在 8—12 ℃ 以上，说明该站位于低纬热带；冬季仍多雨、气温不低，不受副高控制，A 错；热带地区台风影响有限且并非全年主导，B 错；热带山地基带为热带雨林，C 对；气温年较差很小而日较差较明显，是低纬高山（海拔较高）的特征，D 错。')

grouped('读图 6，回答第 9、10 题。')
figure('图6_芬兰.png', '图 6　芬兰城镇、河湖、丘陵分布与燕麦种植北界', maxw=10.0)

qhead('9．芬兰（　　）')
options('A．盛行西风，终年温和多雨')
options('B．山区水土流失严重，城镇数量少')
options('C．人口稀疏区以大牧场放牧业为主')
options('D．森林资源丰富，木材加工业发达')
answer('D')
explain('芬兰纬度高（60°—70°N），虽受西风与北大西洋暖流影响，但冬季严寒、并非终年温和，A 错；地形以丘陵、平原为主，植被覆盖好，水土流失不突出，B 错；人口稀疏区以林业为主，大牧场放牧业不符合，C 错；图中河湖丘陵密布、森林广布，木材加工业发达，D 对。')

qhead('10．燕麦种植北界呈图示走向，主要是由于该国（　　）')
options('A．东部地区的河湖密布，灌溉条件好')
options('B．西部受暖流、地形影响，气温偏高')
options('C．东南部土层较深厚，耕作技术高')
options('D．西北部多晴朗天气，日照时间长')
answer('B')
explain('燕麦种植北界呈"西北高、东南低"的斜向，说明西北部的水热条件反而更好。芬兰西部临波的尼亚湾，受北大西洋暖流影响显著，且地形以低缓丘陵为主，热量条件优于同纬度的东部内陆，故种植北界向西北推进，B 对。A、C 都解释不了"界线呈斜向"这一关键特征；西北部纬度更高，日照时间在生长季虽长，但"多晴朗天气"与当地气候不符，D 错。')

grouped('城市居民往返于居住地和各功能区之间所耗费的能量总和，即出行能耗。图 7 示意某大城市居民月出行次数与出行能耗的组合关系。读图 7，回答第 11 题。')
figure('图7_出行能耗.png', '图 7　居民月出行次数与出行能耗的组合关系', maxw=7.0)

qhead('11．据图推断（　　）')
options('A．甲区多公共服务设施，靠近住宅区')
options('B．乙是位于郊区的高新技术产业园区')
options('C．丙区商业网点等级低，服务半径小')
options('D．丁为中心商务区，能耗昼夜差异大')
answer('B')
explain('甲区出行次数少、能耗高，说明单程距离长而频次低，不像靠近住宅区的公共服务设施，A 错；乙区出行次数多、能耗也高，是典型的"距城远、往来频繁"的通勤型功能区，符合郊区高新技术产业园区，B 对；丙区能耗低、次数少，反而更像等级低、服务半径小的商业网点，C 说反了；丁区次数多、能耗低，更像居住区内部活动，中心商务区应表现为高能耗，D 错。')

page_break()

# ==================== 第Ⅱ卷 ====================
h1('第Ⅱ卷（非选择题　地理部分共 56 分）')

h2('36．（36 分）读图 12，回答下列问题。')
figure('图12_大别山区.png', '图 12　大别山区与灌区分布（安徽、湖北、河南交界）', maxw=15.5)

para('古人登上大别山主峰，不禁感叹南北两侧的景色："山之南山花烂漫，山之北白雪皑皑，此山大别于他山也！"')
para('（1）推断古人登山的季节，分析该季节南北景色差异的原因。（8 分）')
answer('春季。位于亚热带北部；主峰海拔高，气温低，有季节性积雪；山北为阴坡，山南为阳坡，阴坡气温低于阳坡。')

para('图示灌区是我国高产农田建设的重点区域之一，该区水利工程具有"蓄、引、提、排相结合"的特色。')
para('（2）简述形成该特色的自然条件，说明灌区水利工程在高产农田建设中的功能。（10 分）')
answer('地势低平，河网密布；年降水量较大且集中在夏季；降水量年际变化大。功能：灌溉、抗旱、蓄洪、排涝。')

para('（3）分析甲高速公路施工难度大的原因，概述该公路对大别山区社会经济发展的影响。（10 分）')
answer('施工难度大的原因：经过山地、河流，需要修建隧道、桥梁。影响：扩大对外联系；缩短距离，节约时间；带动相关产业；增加就业。')

para('国家大力推进信息化、工业化协同发展，实施精准扶贫政策，为大别山区农产品加工业发展带来新契机。')
para('（4）阐述大别山区发展农产品加工业的有利因素。（8 分）')
answer('政策和技术支持；农产品资源丰富，接近原料地；距合肥、武汉等大中城市较近，市场广阔；修建高速公路，交通运输条件改善。')

explain('第（1）题的关键是"山之南/北同时出现两种景观"——只有春季积雪未消、山南已回暖才成立，故先答"春季"再解释海拔与坡向。第（2）题"蓄引提排"四个字要一一对应自然条件，答功能时也要按四字展开。第（4）题落在"农产品加工业"，要从原料、市场、交通、政策与技术四方面组织，不能泛答工业区位。')

h2('40．（2）（10 分）')
para('河南安阳西高穴曹操墓和江西南昌刘贺墓都是近年来的重大考古发现。目前学术界基本上一致认为海昏侯墓的墓主就是刘贺，但在西高穴墓的墓主是否为曹操这一问题上还存在争议。')
para('海昏侯墓将规划建设成国家考古遗址公园。')
para('（2）列举该遗址公园对当地旅游业发展的影响。（10 分）')
answer('增加旅游资源数量，丰富旅游资源种类，扩展旅游线路，提高旅游目的地的知名度；扩大客源市场，增加旅游收入；促进旅游设施建设和交通条件改善。')
explain('这是一道"影响类"设问，按"资源—市场—设施"三层展开即可：先讲资源端（数量、种类、线路、知名度），再讲市场端（客源、收入），最后讲支撑端（设施、交通）。本题只问有利影响，不必刻意写弊端；若题干出现"影响"而未限定利弊，则应两面兼顾。')

h2('41．（1）（10 分）')
para('中法两国的文化交流源远流长。2016 年 4 月至 6 月，第十一届"中法文化之春"在中国举行。法国作家大仲马在《基督山伯爵》中，对马赛进行了刻画。图 13 为马赛的地理位置及港区旧貌图。马赛三面被石灰岩山丘所环抱，气候宜人，拥有法国最大的海港。读图 13，回答第（1）题。')
figure('图13_马赛港区.png', '图 13　马赛的地理位置及港区旧貌', maxw=10.5)

para('（1）简述马赛成为法国天然良港的条件。（10 分）')
answer('位于地中海沿岸；为基岩海岸，港阔水深；海湾风浪小，潮差小；靠近罗讷河口；腹地广阔。')
explain('港口条件从"水域 + 陆域"两条线答：水域讲位置（地中海沿岸）、海岸类型（基岩海岸、港阔水深）、水文（海湾内风浪小、潮差小）；陆域讲依托（罗讷河口便于河海联运）、腹地（连接法国南部与罗讷河流域，腹地广阔）。题干给的"三面被石灰岩山丘环抱"正是"基岩海岸、避风"的提示词。')

page_break()

# ==================== 命题特点 ====================
h1('附：本卷命题特点与使用建议')

h2('一、四个显著特征')
para('1. 非常规图成为主角。平顶海山的三阶段过程图、流域景观的立体剖面图、日出日落与逐时气温的二维图、芬兰的"人口分布北界 + 燕麦种植北界"叠加图、出行次数与能耗的象限图——这五幅图都是教材里没有的图形语言，考的是"第一次见到也能读懂"的能力。')

para('2. 跨学科题的地理设问被"包装"了。40 题讲考古、41 题讲中法文化交流，地理问题都藏在最后一个小问里。这类安排要求考生具备"从人文话题中识别地理问题"的能力，不能一看到"考古""文化"就默认与地理无关。')

para('3. "界线"类图频频出现。芬兰的 90% 人口分布北界、燕麦种植北界，本质都是"等值线/界线的走向及其成因"，与 2015 年"崇礼积雪日数与风速等值线"一脉相承，是北京卷最偏爱的设问方式。')

para('4. 选择题选项的"过度推断"陷阱多。第 6 题四个选项中有三个都是在题干没有给出经纬度的前提下强行断定区域位置或比例尺精度，第 11 题的丙、丁两项把功能区的特征说反——判断时要牢牢卡住"图上给了什么、没给什么"。')

h2('二、易失分点')
table(['题号', '易错表现', '提醒'],
      [['1', '忽略处暑的时间', '处暑约公历 8 月 23 日，正落在 8 月 21—25 日'],
       ['3', '只看等压线不看左侧柱状图', '空气质量指数在 20—22 时明显抬升是解题关键'],
       ['4', '把顶部平缓当成内力作用', '顶部被海浪削平，属外力（海蚀）作用'],
       ['6', '凭"冰川"推断在新疆', '题干未给经纬度，B、D 属过度推断'],
       ['8', '误以为昼夜等长即赤道', '昼长恒约 12 时 + 气温低而不结冰，指向低纬高山'],
       ['10', '只答暖流，漏掉地形', '界线呈斜向需"暖流 + 地形"共同解释'],
       ['36(1)', '直接答"冬季"', '南北同现花与雪，只有春季成立'],
       ['41(1)', '只答"港阔水深"', '须补齐避风、潮差、河口、腹地四个维度']],
      widths=[2.0, 7.6, 6.2], font=9)

h2('三、三年对照（2014—2016）')
table(['维度', '2014', '2015', '2016'],
      [['情境重心', '生活场景（校园、餐馆、地铁）', '文学 + 时事 + 大数据', '自然科学 + 考古人文'],
       ['图像重心', '区域图、等值线、剖面', '示意图、过程图', '非常规图、界线叠加图'],
       ['难度系数', '偏难', '略有加大', '约 0.52'],
       ['大题主线', '海河流域四问', '京张地区四问', '大别山区四问'],
       ['跨学科设问', '40(2) 川渝优势', '40(2) 丝路农业', '40(2) 遗址公园 + 41(1) 马赛港']],
      widths=[2.8, 4.6, 4.2, 4.2], font=9)

h2('四、使用建议')
para('第一遍限时做（选择题 20 分钟、36 题 18 分钟）。第二遍专攻"陌生图"：把第 5—6 题的立体流域图、第 7—8 题的二维等温线图分别用自己的话复述一遍"横轴是什么、纵轴是什么、每一根线代表什么"，这一步做通了，同类题基本就不会再失分。第三遍与 2014、2015 两卷并做，重点观察北京卷三年间"图越来越不像教材、情境越来越跨学科"的走向。')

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
