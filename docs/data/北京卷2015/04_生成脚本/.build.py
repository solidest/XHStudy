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
OUT = os.path.join(BASE, '2015年北京高考地理试卷（完整版·含图）.docx')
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


def set_font(run, cn='宋体', en='Times New Roman', size=10.5, bold=False, color=None, italic=False):
    run.font.name = en
    run._element.rPr.rFonts.set(qn('w:eastAsia'), cn)
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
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
    from PIL import Image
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
r = p.add_run('2015 年北京高考地理试卷')
set_font(r, cn='黑体', en='Arial', size=28, bold=True)

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('完整版 · 含原卷配图')
set_font(r, cn='黑体', en='Arial', size=16, bold=True)

doc.add_paragraph()
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('2015 年普通高等学校招生全国统一考试（北京卷）· 文科综合 地理部分')
set_font(r, size=11)

doc.add_paragraph()
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('11 道单选（44 分）· 第 36 题（36 分）· 40(2) 题（12 分）· 41(1) 题（8 分）')
set_font(r, cn='楷体', size=10.5)

for _ in range(2):
    doc.add_paragraph()

p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('全卷 7 幅配图均取自原卷；题目、答案按原卷整理，解析综合各家教研版本')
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

para('2015 年北京卷文科综合满分 300 分、15 页、150 分钟，地理部分仍为 100 分：第Ⅰ卷 11 道单项选择（第 1—11 题，每题 4 分，共 44 分），第Ⅱ卷为第 36 题（36 分，纯地理）、第 40 题第（2）问（12 分）、第 41 题第（1）问（8 分）。')

para('与 2014 年相比，本卷结构完全稳定，但难度重心明显从"读图"移向"读材料"——开篇即以贾平凹《太白山记》的文学片段设题，第 6—8 题把 APEC 放假、河南景区门票减免、二十四节气串成一串，第 11 题用电商大数据"城市牵挂"图考人口迁移方向。北京市教研部门的官方评析概括为"稳中有变，变中求新"，并特别指出全卷各类地图共 10 幅（含政史地共用图）。')

h2('卷面结构一览')
table(['部分', '题号', '内容', '题量', '分值'],
      [['第Ⅰ卷', '1—11', '单项选择题（7 个题组）', '11 题', '44 分'],
       ['第Ⅱ卷', '36', '北京与张家口协同发展（纯地理）', '4 小问', '36 分'],
       ['第Ⅱ卷', '40(2)', '丝绸之路甲、乙两地农业', '1 问', '12 分'],
       ['第Ⅱ卷', '41(1)', '西雅图产业转型的主导区位因素', '1 问', '8 分'],
       ['合计', '—', '—', '—', '100 分']],
      widths=[2.4, 2.2, 7.6, 2.0, 2.2])

h2('考点分布')
table(['题号', '情境素材', '核心考点'],
      [['1—2', '贾平凹《太白山记》片段', '垂直地域分异、整体性、可持续发展公平性'],
       ['3', '公共设施服务范围示意图', '不同等级城市的服务范围'],
       ['4—5', '华北某地地质剖面与冲积扇', '外力作用、喀斯特、地下水埋深、水循环'],
       ['6—8', 'APEC 放假·河南景区门票减免', '旅游资源价值与多样性、地球运动（节气）'],
       ['9—10', '气旋"帕姆"移动路径', '气旋旋转方向、次生灾害、3S 技术'],
       ['11', '电商大数据"城市牵挂"', '人口迁移的方向与地区差异'],
       ['36', '北京—张家口·延怀河谷·崇礼', '交通运输变化、区域协作、气候条件、能源结构'],
       ['40(2)', '古代陆上丝绸之路', '农业区位（埃及与新疆比较）'],
       ['41(1)', '西雅图主导产业演进', '工业区位因素的变化']],
      widths=[1.8, 7.0, 7.0], font=9)

page_break()

# ==================== 第Ⅰ卷 ====================
h1('第Ⅰ卷（选择题　共 44 分）')

para('本部分共 35 小题，每小题 4 分，共 140 分。在每小题列出的四个选项中，选出最符合题目要求的一项。（此处仅呈现地理部分第 1—11 题）',
     indent=False, size=9.5, color=(0x66, 0x66, 0x66))

grouped('从太白山的北麓往上，越上树木越密越高，上到山的中腰再往上，树木则越稀越矮。待到大稀大矮的境界，繁衍着狼的族类，也居住了一户猎狼的人家（引自贾平凹《太白山记》。太白山为秦岭主峰，海拔 3 767 米）。据此，回答第 1、2 题。')

qhead('1．太白山（　　）')
options('A．北麓为亚热带常绿阔叶林带')
options('B．北坡山中腰降水量比山麓少')
options('C．又密又高的树木在针叶林带')
options('D．树木大稀大矮处为稀树草原')
answer('C')
explain('秦岭是亚热带与温带季风气候的分界，太白山北麓属温带季风气候，自然带为温带落叶阔叶林，A 错；山地降水自山麓至山顶先增后减，材料中"山腰树木又密又高"正说明山腰水分条件更好，B 错；由山麓向上，植被由落叶阔叶林过渡为针叶林，故山腰处茂密高大的为针叶林，C 对；稀树草原是热带草原气候的典型景观，秦岭北侧为温带，不会出现，D 错。')

qhead('2．如果过度猎狼，将会（　　）')
options('①造成山区生物多样性减少　　②增加山区的环境承载力')
options('③导致不良消费观念的形成　　④破坏可持续发展的公平性')
options('A．①②　　B．②③　　C．③④　　D．①④')
answer('D')
explain('狼减少后植食动物增多，草场被破坏，生态系统失衡，生物多样性下降，①对；生态破坏只会降低而非提高环境承载力，②错；猎狼与消费观念无直接关联，③错；过度猎捕违背了人与其他生物之间代内、代际的公平，④对。')

grouped('图 1 为某地公共设施的服务范围示意图。读图 1，回答第 3 题。')
figure('图1_公共设施服务范围.png', '图 1　某地公共设施的服务范围', maxw=12.0)

qhead('3．图中最有可能为博物馆、乡（镇）行政机构、集贸市场的依次是（　　）')
options('A．⑥①②　　B．⑤③⑥　　C．③②④　　D．①④⑤')
answer('B')
explain('服务范围由大到小依次为：博物馆（⑤，跨越县区界、辐射最广）→ 乡（镇）行政机构（③，受县区界严格约束）→ 集贸市场（⑥，范围最小）。')

grouped('图 2 为华北某地局部示意图。读图 2，回答第 4、5 题。')
figure('图2_华北某地局部.png', '图 2　华北某地局部示意（地质剖面与冲积扇）', maxw=15.0)

qhead('4．图中（　　）')
options('A．甲地陡峻，喀斯特地貌典型')
options('B．乙地低平，泥石流灾害频发')
options('C．丙村比丁村土层深厚')
options('D．丁村比丙村地下水埋藏浅')
answer('C')
explain('甲地基岩为花岗岩，不可能发育喀斯特（需可溶性石灰岩），A 错；乙地在平原，起伏小，泥石流多发于陡峻沟谷，B 错；丙村位于冲积扇扇缘，细颗粒沉积厚，丁村在扇顶、颗粒粗且土层薄，C 对；扇缘地势低、有泉水出露，地下水埋藏更浅，故丙比丁浅，D 错。')

qhead('5．图示地区（　　）')
options('A．地势西高东低、南高北低')
options('B．山前平原受外力侵蚀作用明显')
options('C．洪积扇面积差异取决于降水量')
options('D．渠水通过蒸发环节参与水循环')
answer('D')
explain('由地表水流向判断地势东低，由引水渠流向判断北高南低，A 错；山前平原是流水堆积形成，以堆积为主，B 错；洪积扇大小主要取决于河流输沙量，且本地降水差异不大，C 错；渠水蒸发是水循环的蒸发环节，D 对。')

grouped('2014 年 11 月 7 日至 12 日 APEC 北京会议放假期间，河南省针对北京游客实行景区门票减免优惠。据此，回答第 6～8 题。')

qhead('6．该优惠政策有助于（　　）')
options('A．游客对旅游目的地进行选择')
options('B．提升当地旅游资源价值')
options('C．降低游客交通与游览用时的比值')
options('D．提高旅游服务设施等级')
answer('A')
explain('门票减免降低了出游成本，直接影响游客的目的地选择，A 对。资源价值取决于资源本身的特色与品位，设施等级取决于投入与资源等级，均不受票价影响，B、D 错；交通与游览用时之比客观既定，C 错。')

qhead('7．下述景区组合中，旅游资源多样性最丰富的是（　　）')
options('A．大相国寺、清明上河园、禹王台、铁塔公园')
options('B．太行大峡谷、红旗渠、殷墟、马氏庄园')
options('C．老君山、鸡冠洞、龙峪湾、抱犊寨')
options('D．八里沟、万仙山、秋沟、齐王寨')
answer('B')
explain('A 组全为人文景观；C、D 组虽自然与人文兼有，但组合单一；B 组中太行大峡谷为自然地貌，殷墟为历史古迹，红旗渠为近现代人文工程，马氏庄园为古建筑，类型最全。')

qhead('8．放假期间（　　）')
options('A．时值我国立冬到小雪之间')
options('B．太阳直射点向赤道移动')
options('C．黄山 6 点前日出东北方向')
options('D．南极大陆极夜范围扩大')
answer('A')
explain('立冬约 11 月 7 日、小雪约 11 月 22 日，11 月 7—12 日正处于两者之间，A 对；此时直射点在南半球且继续南移，B 错；直射南半球时北半球昼短夜长，黄山 6 点后日出且方位偏东南，C 错；南极此时出现极昼且范围扩大，D 错。')

grouped('图 3 示意 2015 年 3 月 9 日～22 日气旋"帕姆"的移动路径。读图 3，回答第 9、10 题。')
figure('图3_气旋帕姆路径.png', '图 3　气旋"帕姆"的移动路径（2015 年 3 月 9—22 日）', maxw=13.0)

qhead('9．"帕姆"（　　）')
options('A．生成于西北太平洋热带洋面')
options('B．气流呈顺时针方向旋转')
options('C．移动路径受控于西风漂流')
options('D．自东向西穿过日界线')
answer('B')
explain('由图经纬度可知其生成于南太平洋低纬洋面，属南半球气旋，气流顺时针辐合，A 错、B 对；移动路径受副热带高压与西风带引导，与西风漂流无直接控制关系，C 错；路径是自西北向东南移动，D 错。')

qhead('10．该气旋（　　）')
options('A．标志当地进入台风多发季节')
options('B．引发滑坡、赤潮等次生灾害')
options('C．造成的灾情可以用 GPS 监测')
options('D．对瓦努阿图的危害最大')
answer('D')
explain('单个气旋不能说明进入多发季节，A 错；赤潮是海水富营养化所致，与气旋无因果关系，B 错；灾情范围监测靠遥感（RS），GPS 只能定位，C 错；图中气旋经瓦努阿图时达强热带气旋（台风）级别，风力最强，危害最大，D 对。')

grouped('图 4 为某网上商城通过大数据分析绘制的"城市牵挂"示意图。由于迁出人口比例较高，甲地网购收货量中，从异地下订单的寄达商品所占比例最高，从而成为 2014 年全国最受异地牵挂的城市。读图 4，回答第 11 题。')
figure('图4_城市牵挂.png', '图 4　"城市牵挂"示意（甲为 2014 年最受异地牵挂的城市）', maxw=11.0)

qhead('11．据图可以推断，甲地人口迁出比例（　　）')
options('A．北方地区比南方地区高')
options('B．直辖市比省级行政中心高')
options('C．珠江三角洲比四川盆地高')
options('D．内陆城市比沿海城市高')
answer('C')
explain('牵挂程度前列的城市中南方城市明显多于北方，A 错；直辖市数量少、省级行政中心数量多，总体低于后者，B 错；图中深圳（珠三角）与上海等地的牵挂联系紧密度显著高于成都（四川盆地），C 对；高强度联系集中于珠三角与沪京等沿海城市，内陆较少，D 错。')

page_break()

# ==================== 第Ⅱ卷 ====================
h1('第Ⅱ卷（非选择题　地理部分共 56 分）')

h2('36．（36 分）北京与河北张家口相邻，地域联系密切。读图 10，回答下列问题。')
figure('图10_京张地区.png', '图 10　北京—张家口地区 1905 年交通与现代农业气候条件', maxw=11.5, maxh=13.5)

para('（1）说明百余年来北京至张家口之间交通运输的变化，并分析此变化对聚落兴衰的影响。（10 分）')
answer('运输方式变化大；出现铁路、公路、高速公路；交通线路增多，路网密度变大。古驿站衰落；部分聚落（张家口、崇礼等）等级提升。')

para('2014 年 7 月，在北京市延庆县召开的第 11 届世界葡萄大会上，延庆与张家口市怀来县签订了葡萄产区合作协议，打造"延怀河谷·葡萄酒乡"品牌，促进区域协同发展。')
para('（2）简述"延怀河谷"协同发展葡萄产业对区域经济的影响。（10 分）')
answer('利用各自优势，实现资源优化配置；有助于扩大生产规模，延长产业链；增加劳动力就业，提高收入；缩小区域差异。')

para('北京市与张家口市联合申办 2022 年冬奥会。')
para('（3）概述崇礼作为雪上项目主赛场的气候条件。（8 分）')
answer('与周边地区相比较，崇礼冬季积雪时间较长，在 75 天以上；平均风速较小，在 2 米/秒以下。')

para('为了改善区域环境质量，张家口市积极推进能源生产结构调整。')
para('（4）举例说明张家口市能源生产结构调整的方向和地理条件。（8 分）')
answer('推进可再生能源和清洁能源产业发展；如风速较大，开发风能；日照较充足，开发太阳能；生物质能资源较丰富，开发生物能。')

explain('第（1）题"变化"要从方式、密度、布局三个维度答，"影响"要分"衰落"与"提升"两面。第（3）题必须回到图右上角的等值线图逐一读数：积雪日数 >75 天、平均风速 <2 米/秒，这是本题的得分核心，只答"冬季寒冷、降雪多"拿不到满分。第（4）题要"方向 + 条件"一一对应，方向是可再生与清洁能源，条件是风速、日照、生物质。')

h2('40．（2）（12 分）')
para('丝绸之路东起中国西安，西至埃及亚历山大。读图 12，回答问题。')
figure('图12_丝绸之路.png', '图 12　古代陆上丝绸之路示意（甲在埃及，乙在新疆塔里木盆地）', maxw=15.5)

para('古代陆上丝绸之路示意图。陆上丝绸之路是东西方交往的重要通道，分为东西两段，东段主要在今中国境内，其正式开通源自张骞通西域，汉与西域的交往主要通过河西走廊；南北朝时期，由于河西走廊被割据政权占领，南朝与西域的交往主要通过今青海境内的青海道；唐朝统一后，河西走廊又恢复了在丝绸之路中的主导地位；11 世纪西夏崛起，青海道和河西走廊被切断，北宋只能向北渡过黄河，再由河套地区向西进入西域。从元朝起，河西走廊成为中西方交往的稳定通道。')
para('（2）在上图的甲、乙两地中任选其一，说明主要农作物及其分布，并阐述农业发展的自然地理条件。（12 分）')
answer('甲地：盛产棉花、水稻、小麦等；农业集中分布在地中海沿岸、尼罗河沿岸及三角洲，土壤肥沃，灌溉水源充足；主要为热带沙漠气候，日照充足，热量丰富，温差大。')
answer('乙地：盛产棉花、水稻、小麦等；农业集中分布在盆地边缘的绿洲，土壤肥沃，灌溉水源充足；主要为温带大陆性气候，日照充足，热量丰富，温差大。')
explain('这是一道"二选一"的开放性设问，两地答案骨架相同（作物—分布—土壤—水源—气候），差异点在分布位置：甲地沿河沿海，乙地依绿洲。答题时务必先点明"选甲"或"选乙"，否则阅卷难以判分。')

h2('41．（1）（8 分）')
para('世界博览会通过展示科学技术成果，预示世界发展方向。1962 年世博会在美国西雅图举行。随着产业的不断升级，人类生活发生着巨大变化。图 13 是西雅图主导产业变化过程示意图。')
figure('图13_西雅图产业.png', '图 13　西雅图主导产业变化过程', maxw=12.0)

para('（1）归纳西雅图产业转型过程中主导区位因素的变化。（8 分）')
answer('从资源、劳动力密集型向资金密集型转型，再向知识和技术密集型转型。')
explain('读图沿时间轴排序列出：木材工业（资源）→ 造船业（劳动力、资金）→ 飞机制造业（资金、技术）→ 信息产业、生物技术产业（知识技术）→ 绿色产业（技术 + 生态）。据此归纳为"资源劳动力 → 资金 → 知识技术"三段式，答题要点是"阶段 + 对应的要素类型"，不必逐产业罗列。')

page_break()

# ==================== 命题特点 ====================
h1('附：本卷命题特点与使用建议')

h2('一、四个显著特征')
para('1. 材料先行，图是配角。2014 年是"图多"，2015 年则转向"文多"——第 1—2 题用文学片段，第 6—8 题用一段时事，第 11 题用一句大数据说明。北京市教研部门的评析明确点出这一取向："试题关注地理思维过程、思维品质的考查，较好地回避了死记硬背地理知识、套用地理模板答题的现象。"')

para('2. 传统文化与家国情怀入题。太白山（秦岭）、二十四节气（立冬、小雪）、大相国寺与殷墟、丝绸之路、京张冬奥——这一年的情境明显加重了中华文化元素，是"立德树人"在命题上的直接落地。')

para('3. 一个区域打穿到底。第 36 题以"北京—张家口"一个区域串起交通、农业协作、气候、能源四条线索，四问分别对应区域联系、区域协作、自然条件、可持续发展，是"小区域、多维度"的范本。')

para('4. 选项设计"近义干扰"多。第 4 题四个选项都围绕"甲陡、乙平、丙厚、丁浅"展开，第 9 题四个选项分别考生成海域、旋转方向、控制因素、移动方向——每个选项都是一个独立的知识点判断，蒙对概率极低。')

h2('二、易失分点')
table(['题号', '易错表现', '提醒'],
      [['1', '把秦岭北麓当成亚热带常绿阔叶林', '秦岭以北为温带季风气候，北麓是落叶阔叶林'],
       ['4', '见"陡峻"就联想喀斯特', '喀斯特需石灰岩，图示甲地为花岗岩'],
       ['5', '由"南高北低"推断错误', '地势判断要看地表水流向与引水渠流向两处'],
       ['8', '把立冬小雪记错日期', '立冬 11 月 7 日前后、小雪 11 月 22 日前后'],
       ['9', '误判为北半球气旋', '经纬度在 160°E—180° 且纬度向南增大，属南半球'],
       ['10', '把 RS 与 GPS 功能混淆', '范围监测用 RS，GPS 只做定位导航'],
       ['36(3)', '只答"冬季寒冷、降雪多"', '必须从图中读出积雪日数 >75 天、风速 <2 m/s'],
       ['40(2)', '不点明选甲还是选乙', '二选一题要先写"选甲"或"选乙"再作答']],
      widths=[2.0, 7.6, 6.2], font=9)

h2('三、与 2014 年卷的对照')
table(['维度', '2014 年', '2015 年'],
      [['情境来源', '校园、餐馆、胡同、地铁等生活场景', '文学作品、节气、时事政策、大数据'],
       ['图像数量', '8 幅（地理部分）', '7 幅（地理部分），官方口径全卷 10 幅'],
       ['难度分布', '选择题偏难，36 题平稳', '选择题进一步加难，综合题平稳'],
       ['大题主线', '海河流域：自然→农业→旅游→产业', '京张地区：交通→协作→气候→能源'],
       ['开放设问', '较少', '增多（40(2) 二选一）']],
      widths=[3.0, 6.6, 6.2], font=9)

h2('四、使用建议')
para('第一遍按考场节奏做（选择题 20 分钟、36 题 18 分钟）。第二遍专攻"材料 → 信息"的转换：把第 1—2 题的文学描写逐句改成地理语言（"越上树木越密越高"→"山腰水分条件较好"），把第 6—8 题的时事拆成"时间—地点—行为—影响"四要素。第三遍与 2014 年卷并做，重点体会北京卷两年之间从"读图能力"到"读文能力"的重心转移。')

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
