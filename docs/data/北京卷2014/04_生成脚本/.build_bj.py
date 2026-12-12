# -*- coding: utf-8 -*-
import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

BASE = os.path.dirname(os.path.abspath(__file__))
IMGDIR = os.path.join(BASE, '裁图')
OUT = os.path.join(BASE, '2014年北京高考地理试卷（完整版·含图）.docx')

TEXT_W = 16.0  # cm 可用正文宽度 21 - 2.4*2 = 16.2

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


def set_font(run, cn='宋体', en='Times New Roman', size=10.5, bold=False, color=None, italic=False):
    run.font.name = en
    run._element.rPr.rFonts.set(qn('w:eastAsia'), cn)
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    if color:
        run.font.color.rgb = RGBColor(*color)


def para(text='', size=10.5, bold=False, cn='宋体', align=None, indent=True,
         before=0, after=3, color=None, line=1.45, italic=False):
    p = doc.add_paragraph()
    if align is not None:
        p.alignment = align
    pf = p.paragraph_format
    pf.space_before = Pt(before); pf.space_after = Pt(after); pf.line_spacing = line
    if indent:
        pf.first_line_indent = Pt(size * 2)
    if text:
        r = p.add_run(text)
        set_font(r, cn=cn, size=size, bold=bold, color=color, italic=italic)
    return p


def h1(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14)
    p.paragraph_format.space_after = Pt(8)
    r = p.add_run(text)
    set_font(r, cn='黑体', en='Arial', size=15, bold=True)
    pPr = p._p.get_or_add_pPr()
    pbdr = OxmlElement('w:pBdr')
    bottom = OxmlElement('w:bottom')
    bottom.set(qn('w:val'), 'single'); bottom.set(qn('w:sz'), '8')
    bottom.set(qn('w:space'), '4'); bottom.set(qn('w:color'), '444444')
    pbdr.append(bottom); pPr.append(pbdr)
    return p


def h2(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(3)
    r = p.add_run(text)
    set_font(r, cn='黑体', en='Arial', size=11.5, bold=True)
    return p


def grouped(text, size=10.5):
    """题组导语：加粗小字号，无首行缩进"""
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(5)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.4
    r = p.add_run(text)
    set_font(r, cn='宋体', size=size)
    return p


def qhead(text):
    """题干：加粗"""
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(1)
    p.paragraph_format.line_spacing = 1.4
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


def figure(fname, caption, maxw=13.0):
    path = os.path.join(IMGDIR, fname)
    from PIL import Image
    w, h = Image.open(path).size
    ratio = w / h
    width = min(maxw, TEXT_W)
    # 限制高度不超过 11cm
    if width / ratio > 11.0:
        width = 11.0 * ratio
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
r = p.add_run('2014 年北京高考地理试卷')
set_font(r, cn='黑体', en='Arial', size=28, bold=True)

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('完整版 · 含原卷配图')
set_font(r, cn='黑体', en='Arial', size=16, bold=True)

doc.add_paragraph()
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('2014 年普通高等学校招生全国统一考试（北京卷）· 文科综合 地理部分')
set_font(r, size=11)

doc.add_paragraph()
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('11 道单选（44 分）· 第 36 题（36 分）· 40(2) 题（10 分）· 41(1) 题（10 分）')
set_font(r, cn='楷体', size=10.5)

for _ in range(2):
    doc.add_paragraph()

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('全卷 8 幅配图均为原卷扫描图，已裁切校对；题目、答案、解析均按原卷整理')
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

para('2014 年北京卷文科综合满分 300 分，考试时长 150 分钟，共 15 页。其中地理部分占 100 分：第Ⅰ卷 11 道单项选择题（第 1—11 题，每题 4 分，共 44 分），第Ⅱ卷为三道跨学科综合题中的地理设问——第 36 题（36 分，纯地理）、第 40 题第（2）问（10 分，政史地综合）、第 41 题第（1）问（10 分，政史地综合）。')

para('北京卷的结构特点十分鲜明：全卷只有一道完整的地理大题，其余分值分散在跨学科综合题中，因此"选择题 44 分 + 第 36 题 36 分"就是地理得分的主战场。据当年评析，本年北京卷图表数量明显增加，对图像信息的提取与解读要求提高，整体难度较往年上升，"稳中有变，变化主要在于对能力的提升"。')

h2('卷面结构一览')
table(['部分', '题号', '内容', '题量', '分值'],
      [['第Ⅰ卷', '1—11', '单项选择题（11 个题组中的 8 组）', '11 题', '44 分'],
       ['第Ⅱ卷', '36', '海河流域与京津冀（纯地理）', '4 小问', '36 分'],
       ['第Ⅱ卷', '40(2)', '长江经济带·川渝地区发展优势', '1 问', '10 分'],
       ['第Ⅱ卷', '41(1)', '气候对英国大气污染的影响', '1 问', '10 分'],
       ['合计', '—', '—', '—', '100 分']],
      widths=[2.4, 2.2, 7.6, 2.0, 2.2])

h2('考点分布')
table(['题号', '情境素材', '核心考点'],
      [['1—2', '玻利维亚发射通信卫星', '区域定位、洋流、垂直自然带、地球运动'],
       ['3', '中国 4 城市气候舒适度', '气候特征与影响因素'],
       ['4—5', '北半球夏季 4 个气旋路径', '气旋、气压带风带与移动路径'],
       ['6—7', '某河谷断面一次洪水过程', '地层新老、流水侵蚀与堆积'],
       ['8', '校园景观指示牌定位', '地图三要素、比例尺'],
       ['9—10', '四类餐馆在我国的分布', '地域文化、文化扩散'],
       ['11', '冶炼厂周边土壤铜含量等值线', '等值线判读、大气污染扩散'],
       ['36', '海河流域、京津冀', '气候地形与水利工程、水资源、旅游环境影响、产业结构'],
       ['40(2)', '长江经济带', '区域比较、区位优势'],
       ['41(1)', '伦敦烟雾事件', '气候对大气污染的影响']],
      widths=[1.8, 7.4, 6.6], font=9)

page_break()

# ==================== 第Ⅰ卷 ====================
h1('第Ⅰ卷（选择题　共 44 分）')

para('本卷共 11 小题，每小题 4 分，共 44 分。在每小题给出的四个选项中，只有一项是最符合题目要求的。', indent=False, size=9.5, color=(0x66, 0x66, 0x66))

grouped('北京时间 2013 年 12 月 21 日 0 时 42 分，我国为玻利维亚成功发射通信卫星。读图 1，回答第 1、2 题。')
figure('图1_玻利维亚.png', '图 1　玻利维亚位置与地形（原卷第 1 题配图）', maxw=12.0)

qhead('1．玻利维亚（　　）')
options('A．东邻巴西，西临太平洋')
options('B．受寒流影响，多雾少雨')
options('C．西南山地垂直地带谱复杂')
options('D．城市多分布于平原地区')
answer('C')
explain('图示玻利维亚东邻巴西，西临秘鲁和智利，为内陆国；因西部山地阻隔，寒流影响小；热带平原地区气候湿热，城市很少；西南部海拔高而纬度低，相对高度大，垂直带谱复杂。')

qhead('2．卫星发射当日（　　）')
options('A．玻利维亚在傍晚可收看卫星发射直播')
options('B．赤道正午太阳高度角接近 90°')
options('C．中国南极昆仑站所在地出现极昼现象')
options('D．地球接近公转轨道的远日点')
answer('C')
explain('由图经度可判玻利维亚约在西四区，比北京时间晚 12 小时，收看直播时当地约为中午，A 错；12 月 21 日太阳直射南回归线附近，赤道正午太阳高度接近 66°34′，B 错；此时南极圈内出现极昼，昆仑站在南极圈以南，C 对；地球接近近日点（1 月初），D 错。')

grouped('气候舒适度主要与气温、湿度、风速等因素相关。图 2 示意中国 4 个城市气候舒适度的月变化。读图 2，回答第 3 题。')
figure('图2_气候舒适度.png', '图 2　中国 4 个城市气候舒适度的月变化（最上一行为北京）', maxw=12.5)

qhead('3．甲、乙、丙分别是（　　）')
options('A．贵阳、西安、长春')
options('B．昆明、海口、哈尔滨')
options('C．兰州、上海、沈阳')
options('D．南宁、武汉、石家庄')
answer('B')
explain('以北京为参照可知：冬季严寒或夏季高温都会降低舒适度。甲全年基本处于舒适与较舒适状态，符合"四季如春"、海拔较高的昆明；乙冬季舒适而 6—7 月最不舒适，说明夏季炎热、冬季温和，符合海口；丙 11 月至次年 3 月长时间不舒适，冬季漫长严寒，符合哈尔滨。')

grouped('图 3 示意北半球夏季 4 个气旋的移动路径。读图 3，回答第 4、5 题。')
figure('图3_气旋路径.png', '图 3　北半球夏季 4 个气旋的移动路径（极地俯视）', maxw=9.0)

qhead('4．气旋（　　）')
options('A．①给南亚地区带来大风暴雨天气')
options('B．②自东南向西北方向移动')
options('C．③移动方向与地球自转方向相反')
options('D．④生成于太平洋热带洋面')
answer('D')
explain('①位于大西洋，影响北美东海岸，不影响南亚；②自西南向东北移动；③自西向东移动，与北半球俯视图中地球自转方向（逆时针）一致；④生成于太平洋低纬洋面。')

qhead('5．影响气旋④移动路径的主要是（　　）')
options('A．东南信风　　B．副热带高压　　C．极地东风　　D．北赤道暖流')
answer('B')
explain('气旋移动路径基本上沿副热带高压外缘、自东向西移动。东南信风影响南半球，极地东风位于高纬，北赤道暖流位于赤道附近且与气旋移动无因果关系。')

grouped('图 4 示意某河谷断面经历的一次洪水过程。读图 4，回答第 6、7 题。')
figure('图4_河谷洪水.png', '图 4　某河谷断面经历的洪水过程（初期—中期—后期）', maxw=15.0)

qhead('6．该河谷（　　）')
options('A．岩层①比岩层②形成年代早')
options('B．岩层②比岩层①易受侵蚀')
options('C．是断层上发育形成的向斜谷')
options('D．呈"V"型，适宜修建水库')
answer('A')
explain('岩层①位于岩层②之下，形成年代较早；岩层①受流水侵蚀更明显，更易被侵蚀；岩层无明显弯曲变形，不是向斜；谷地沿断层发育，地质不稳定且易渗漏，不宜建水库。')

qhead('7．本次洪水（　　）')
options('A．水位上升时，河流搬运作用减弱')
options('B．水位下降时，河流含沙量增加')
options('C．流量增大时，河流堆积作用增强')
options('D．河流侵蚀作用使河床加宽变深')
answer('D')
explain('水位上升、流量增大时流速快，侵蚀与搬运作用增强、堆积减弱；水位下降时流速减慢，以沉积为主，含沙量减少。对比三期断面可见河床被侵蚀而加宽、加深。')

grouped('图 5(a) 为某校地理小组设计的校徽景观指示牌，图 5(b) 为校园图局部。读图 5，回答第 8 题。')
figure('图5_指示牌与校园.png', '图 5　(a) 校园景观指示牌　(b) 校园图局部', maxw=14.5)

qhead('8．指示牌在图 5(b) 中的位置是（　　）')
options('A．①　　B．②　　C．③　　D．④')
answer('B')
explain('依比例尺核算图上距离：指示牌距校训碑 80 m、气象站 150 m、老校门 200 m、地理园 350 m，再结合牌面指示的方位，只有②处同时满足距离与方向。①距老校门大于 200 m，③④距老校门小于 200 m。')

grouped('图 6 示意不同类型餐馆在我国部分地区的分布状况。读图 6，回答第 9、10 题。')
figure('图6_餐馆分布.png', '图 6　①②③④四类餐馆在我国部分地区的分布（原卷第 9、10 题配图）', maxw=15.0)

qhead('9．①②③④依次示意（　　）')
options('A．川菜馆、湘菜馆、粤菜馆、西餐馆')
options('B．粤菜馆、西餐馆、川菜馆、湘菜馆')
options('C．西餐馆、川菜馆、湘菜馆、粤菜馆')
options('D．湘菜馆、粤菜馆、西餐馆、川菜馆')
answer('A')
explain('按集聚中心定位：①集中于四川，为川菜馆；②集中于湖南，为湘菜馆；③集中于广东，为粤菜馆；④散布于东部大城市，为西餐馆。')

qhead('10．各类餐馆如此分布，能够（　　）')
options('A．降低餐馆原料的运输成本')
options('B．加速农业地域类型转变')
options('C．促进城市服务范围的扩大')
options('D．体现出地域文化的扩散')
answer('D')
explain('各类餐馆既有相对集中的原生地，又在其他地区扩散分布，反映地域文化的扩散。餐馆原料多就地取材；其分布不会改变农业地域类型；扩散只会缩小而非扩大单个城市的服务范围。')

grouped('图 7 为我国北方某冶炼厂周边土壤中污染物铜含量等值线图。读图 7，回答第 11 题。')
figure('图7_铜含量等值线.png', '图 7　某冶炼厂周边土壤铜含量等值线（单位：mg/kg）', maxw=13.0)

qhead('11．土壤铜含量（　　）')
options('A．因河水稀释而逐渐变小')
options('B．从冶炼厂向北递增幅度小')
options('C．高值区沿盛行风向延伸')
options('D．在居民点大于 200 mg/kg')
answer('C')
explain('等值线沿东南—西北方向拉长，与我国北方冬夏季风（西北风、东南风）方向一致，说明污染物随盛行风扩散。河流流经处等值线并未变化，说明河水稀释影响不明显；冶炼厂以北等值线更密集，递减幅度大；居民点处铜含量低于 200 mg/kg。')

page_break()

# ==================== 第Ⅱ卷 ====================
h1('第Ⅱ卷（非选择题　地理部分共 56 分）')

h2('36．（36 分）读图，回答下列问题。')
figure('图15_海河流域.png', '图　海河水系流域和水利（原卷第 36 题配图，原卷标注为图 15）', maxw=10.5)

para('20 世纪 50 年代以来，针对海河流域频发的旱涝灾害，在流域西部、北部修建了大量水库，在东部新开了多条入海河道。')
para('（1）结合流域气候和地形特点，分析修建水库和新开入海河道的自然原因。（12 分）')
answer('流域内降水量偏少且集中于夏季，季节和年际变化大。中上游地区以山地、高原为主，平时地表径流量少，暴雨时洪峰流量大，修建水库蓄水调节，可缓解旱涝灾害。下游地区以平原为主，排水不畅，支流集中汇聚于海河，易发生洪涝，开挖人工河道，主要用于排水泄洪。')

para('海河流域人均水资源占有量不足全国的 1/7。')
para('（2）针对流域水资源匮乏的现状，简述农业生产应采取的对策。（8 分）')
answer('推广耐旱作物（调整作物类型、进行品种改良）；应用喷灌、滴灌、微灌等节水技术，发展节水农业；加强农业基础设施建设，提高抵御旱灾的能力。')

para('（3）指出河源地区旅游开发和景区建设给河流带来的环境问题，列举一项应对措施。（8 分）')
answer('问题：河水污染（水质下降）；径流量减少（变化大）；河流含沙量增加。应对措施（示例）：合理规划，加强监测，立法管理，控制旅游人数，保护植被，植树种草等。')

para('依据 2014 年《政府工作报告》精神，京津冀地区逐步淘汰钢铁、水泥、平板玻璃等行业，加快产业结构调整。')
para('（4）简述京津冀地区产业结构调整的方向以及对改善大气质量的作用。（8 分）')
answer('发展生产性服务业、文化创意产业；发展高新技术产业；发展新能源、新材料等产业。减少污染源，降低污染物的排放（量）。')

explain('第（1）题的关键是"气候 + 地形"双线索：气候决定水多水少与季节分配，地形决定水往哪存、往哪排。第（2）题注意限定在"农业生产"，不能答跨流域调水等工程措施。第（3）题影响与措施须一一对应。第（4）题产业结构调整方向要结合京津冀"高校多、科研机构多"的条件，落到第三产业与高新技术产业上。')

h2('40．（2）（10 分）')
para('"十二五"期间，依据国家区域发展新格局，要依托黄金水道，建设长江经济带。读图，回答问题。')
para('（2）与长江三角洲地区相比，概述川渝地区发展的地理优势。')
answer('川渝地区位于长江上游，土地广阔（面积大），价格较低；矿产、能源、水力等资源丰富；政策支持；劳动力丰富；市场广阔；经济发展潜力较大。')
explain('"与长三角相比"是比较类设问，须逐项对比作答：土地——面积大而地价低；资源——矿产、能源、水能更丰富；政策——长江经济带与西部大开发；劳动力——数量多且廉价；市场——潜力大。')

h2('41．（1）（10 分）')
para('维护和平、发展经济、保障民生和保护环境是人类共同的任务，需要世界各国的积极参与。工业革命在给英国带来财富的同时，也产生了严重的大气污染。1952 年 12 月的伦敦烟雾事件震惊世界。')
para('（1）分析气候对英国大气污染的影响。')
answer('英国地处欧洲西部，迎着盛行西风，污染物容易扩散；年降水量丰富，季节分配较均匀，利于污染物沉降；冬季多雾，雾天不利于污染物扩散。')
explain('注意"影响"含有利与不利两面：终年西风与降水多、分配均匀，利于污染物扩散和沉降；但冬季多雾、易出现逆温，大气稳定，反而加剧污染——这正是伦敦烟雾事件的直接气象背景。')

page_break()

# ==================== 命题特点 ====================
h1('附：本卷命题特点与使用建议')

h2('一、三个显著特征')
para('1. 图多、图杂、图新。全卷 8 幅地理配图，类型涵盖区域图、坐标统计图、极地俯视图、地质剖面图、等值线图、平面示意图、分布点状图。当年评析明确指出"图的数量加得非常多，对图的理解和信息提取难度更大"，这是北京卷难度上升的主要原因。')

para('2. 情境彻底生活化。气候舒适度、校园指示牌、餐馆分布、地铁文化、胡同垃圾分类——没有一个情境是"教材原题"，全部要求把地理原理迁移到日常经验上。第 8 题（校园指示牌）与第 9、10 题（餐馆分布）是这一取向的标志性题目，也被此后多年各地模拟卷广泛模仿。')

para('3. 一道大题承担全局。第 36 题四小问共 36 分，覆盖气候与地形、水资源与农业、旅游环境影响、产业结构与大气质量四个板块，链条从"自然原因"到"人类对策"完整贯通，是"小区域、深挖掘"的典型。')

h2('二、易失分点')
table(['题号', '易错表现', '提醒'],
      [['2', '把"落日/近远日点"记反', '12 月 21 日接近近日点（1 月初），不是远日点'],
       ['3', '凭印象选贵阳或兰州', '要以"北京"这一已知行为参照逐月比对'],
       ['4', '把俯视图当侧视图判方向', '北半球俯视为逆时针，③与自转同向'],
       ['6', '误以为"断层谷适合建水库"', '断层处地质不稳、易渗漏，不宜建库'],
       ['8', '不核算比例尺，凭方位猜', '必须用 80/150/200/350 m 校验图上距离'],
       ['11', '漏看"盛行风向"这条隐含线索', '等值线延伸方向即污染扩散方向'],
       ['36(2)', '答成跨流域调水、海水淡化', '设问限定"农业生产应采取的对策"']],
      widths=[2.0, 7.4, 6.4], font=9)

h2('三、使用建议')
para('第一遍限时做：选择题建议 20 分钟、第 36 题 18 分钟，模拟文综节奏。第二遍逐题复盘：把每道选择题的"图像→信息→原理→结论"链条写出来，特别是第 8、11 题这类必须"用数据说话"的题。第三遍纵向对比：把本卷与同期新课标Ⅰ卷对照，体会"生活情境命题"与"科研情境命题"在设问方式上的差别——前者重迁移，后者重推理。')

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
