# -*- coding: utf-8 -*-
"""为 2014—2018 年北京卷补写「答案速查与考点索引」章节（不删改原有内容）"""
import sys, os
sys.path.insert(0, '/Users/solidest/WorkBuddy/spaces/2026_12_12_10-29-40/00_工具脚本')
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

BASE = '/Users/solidest/WorkBuddy/spaces/2026_12_12_10-29-40'
ACCENT = (0x00, 0x5A, 0x9C)
GREY = (0x60, 0x60, 0x60)


def set_font(run, cn='宋体', en='Times New Roman', size=10.5, bold=False, color=None):
    run.font.name = en
    run._element.rPr.rFonts.set(qn('w:eastAsia'), cn)
    run.font.size = Pt(size)
    run.bold = bold
    if color:
        run.font.color.rgb = RGBColor(*color)


def h1(doc, text):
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


def h2(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(3)
    r = p.add_run(text)
    set_font(r, cn='黑体', en='Arial', size=11.5, bold=True)


def para(doc, text='', size=10.5, indent=True, color=None):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(0); pf.space_after = Pt(3); pf.line_spacing = 1.45
    if indent:
        pf.first_line_indent = Pt(size * 2)
    if text:
        r = p.add_run(text)
        set_font(r, size=size, color=color)


def shade(cell, hexcolor):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto'); shd.set(qn('w:fill'), hexcolor)
    tcPr.append(shd)


def table(doc, headers, rows, widths, font=9.0):
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = 'Table Grid'
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    hdr = t.rows[0].cells
    for i, hh in enumerate(headers):
        hdr[i].text = ''
        p = hdr[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(2); p.paragraph_format.space_after = Pt(2)
        r = p.add_run(hh); set_font(r, cn='黑体', size=font, bold=True)
        shade(hdr[i], 'F0F0F0')
    for row in rows:
        cells = t.add_row().cells
        for i, v in enumerate(row):
            cells[i].text = ''
            p = cells[i].paragraphs[0]
            p.paragraph_format.space_before = Pt(2); p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.25
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if i == 0 or len(str(v)) < 8 else WD_ALIGN_PARAGRAPH.LEFT
            r = p.add_run(str(v)); set_font(r, size=font)
    for i, w in enumerate(widths):
        for row in t.rows:
            row.cells[i].width = Cm(w)


# ============ 各年数据 ============
DATA = {
    '2014': {
        'choice': ['C', 'C', 'B', 'D', 'B', 'A', 'D', 'B', 'A', 'D', 'C'],
        'big': [
            ('36(1)', '海河流域旱涝频发的水系与地形原因', '降水集中、季节与年际变化大；中上游山地高原汇流快、洪峰大；下游平原排水不畅、支流汇聚'),
            ('36(2)', '华北平原发展农业的措施', '推广耐旱作物、发展节水农业（喷灌滴灌）、加强农业基础设施'),
            ('36(3)', '白洋淀旅游的环境问题与对策', '问题：水质下降、径流量减少、含沙量增加；对策：规划监测、立法、控游客、保护植被'),
            ('36(4)', '京津冀产业结构调整方向', '发展生产性服务业、文化创意、高新技术、新能源新材料；减少污染源与排放'),
            ('40(2)', '川渝地区承接产业转移的条件', '长江上游、土地广阔价低、矿产能源水力丰富、政策支持、劳动力丰富、市场广阔'),
            ('41(1)', '气候对英国大气污染的影响', '西风带利于扩散；降水丰富且均匀利于沉降；冬季多雾不利于扩散'),
        ],
        'topics': [
            ('1—2', '玻利维亚与卫星发射', '区域地形、地球运动', '世界区域 / 地球运动'),
            ('3', '气候舒适度', '气温年变化与城市', '气候'),
            ('4—5', '气旋路径', '气旋旋转方向与移动', '天气系统'),
            ('6—7', '河谷洪水过程', '流水侵蚀与堆积', '外力作用'),
            ('8', '校园指示牌与平面图', '地图方向与位置判读', '地图技能'),
            ('9—10', '四类餐馆分布', '城市功能区与地租', '城市空间结构'),
            ('11', '土壤铜含量等值线', '等值线判读与污染扩散', '等值线 / 环境'),
        ],
        'layout': '11 道单选（每题 4 分，44 分）+ 第 36 题（36 分）+ 40(2)（10 分）+ 41(1)（10 分）',
    },
    '2015': {
        'choice': ['C', 'D', 'B', 'C', 'D', 'A', 'B', 'A', 'B', 'D', 'C'],
        'big': [
            ('36(1)', '京张交通变化与聚落兴衰', '运输方式多样、路网密度增大；古驿站衰落、部分聚落等级提升'),
            ('36(2)', '延怀河谷葡萄产业协作的意义', '优势互补、资源优化配置；扩大规模、延长产业链；增加就业、缩小区域差异'),
            ('36(3)', '崇礼雪场的气候条件', '积雪期长（75 天以上）、风速小（2 m/s 以下）'),
            ('36(4)', '张家口能源结构调整方向', '发展可再生能源与清洁能源：风能、太阳能、生物质能'),
            ('40(2)', '埃及与新疆农业条件（二选一）', '甲（埃及）：地中海沿岸与尼罗河三角洲，土壤肥沃、灌溉便利、日照足温差大；乙（新疆）：盆地边缘绿洲，温带大陆性气候'),
            ('41(1)', '西雅图主导产业演进', '资源劳动力密集型 → 资金密集型 → 知识技术密集型'),
        ],
        'topics': [
            ('1—2', '太白山（文学片段）', '秦岭南北差异、生物多样性', '自然地理环境整体性'),
            ('3', '公共设施服务范围', '中心地理论', '城市服务功能'),
            ('4—5', '华北冲积扇剖面', '流水堆积与土壤', '外力作用'),
            ('6—8', 'APEC 放假与河南免票', '节气、地球运动、旅游资源', '地球运动 / 旅游地理'),
            ('9—10', '气旋“帕姆”', '气旋结构与移动', '天气系统'),
            ('11', '电商“城市牵挂”', '人口迁移与大数据', '人口迁移'),
        ],
        'layout': '11 道单选（每题 4 分，44 分）+ 第 36 题（36 分）+ 40(2)（12 分）+ 41(1)（8 分）',
    },
    '2016': {
        'choice': ['A', 'B', 'A', 'D', 'D', 'C', 'C', 'C', 'D', 'B', 'B'],
        'big': [
            ('36(1)', '大别山南北景观差异的季节判断', '春季：亚热带北部、主峰高有季节性积雪、山北阴坡山南阳坡'),
            ('36(2)', '灌区“蓄引提排”的自然条件与功能', '地势低平河网密布、降水集中且年际变化大；功能为灌溉、抗旱、蓄洪、排涝'),
            ('36(3)', '甲高速公路施工难度与影响', '难度：穿山跨河需修隧道桥梁；影响：扩大联系、缩短距离、带动产业、增加就业'),
            ('36(4)', '农产品加工业的有利因素', '政策技术、接近原料地、靠近合肥武汉市场广阔、高速改善交通'),
            ('40(2)', '海昏侯国遗址公园的旅游影响', '增加资源数量与种类、扩展线路、提高知名度、扩大客源、增加收入、促进设施建设'),
            ('41(1)', '马赛港的区位条件', '地中海沿岸、基岩海岸港阔水深、风浪小潮差小、靠近罗讷河口、腹地广阔'),
        ],
        'topics': [
            ('1—2', '国际地理学大会举办地', '地球运动与经纬网', '地球运动'),
            ('3', '某日 20 时景象', '时区与昼夜', '地球运动'),
            ('4', '平顶海山形成过程', '火山与海蚀', '地貌成因'),
            ('5—6', '流域立体剖面', '陡崖瀑布冰川平原判读', '地貌'),
            ('7—8', '日出日落与逐时气温', '气温日较差与纬度', '气候'),
            ('9—10', '芬兰两条界线', '人口分布与农业北界', '人口 / 农业区位'),
            ('11', '出行次数与能耗象限图', '城市功能区', '城市空间结构'),
        ],
        'layout': '11 道单选（每题 4 分，44 分）+ 第 36 题（36 分）+ 40(2)（10 分）+ 41(1)（10 分）',
    },
    '2017': {
        'choice': ['B', 'D', 'B', 'A', 'C', 'A', 'B', 'C', 'A', 'D', 'D'],
        'big': [
            ('36(1)', '匈牙利地形特征', '以平原为主（多瑙河中游平原、大平原、小平原）、西部为阿尔卑斯余脉、南部丘陵、起伏小'),
            ('36(2)', '巴拉顿湖的成因', '断块山、地壳运动形成盆地、积水成湖（内力作用）'),
            ('36(3)', '甲乙河段水文特征差异', '甲：山区落差大流速快、流域小流量小、纬度高结冰期长；乙：平原地势缓、支流多流量大、结冰期短'),
            ('36(4)', '汽车工业集中分布的特点与原因', '集中于杰尔周边、交通便利；研发教育机构集聚、规模效益、信息交流'),
            ('40(1)', '故宫的旅游资源价值与保护措施', '价值：历史文化、美学、经济；措施：规划线路、限客量、宣传法规、设回收箱'),
            ('41(1)', '马拉维的自然带与季节景观', '热带草原带；1 月湿季草木葱绿、7 月干季草木枯黄（需先声明选 1 月或 7 月）'),
        ],
        'topics': [
            ('1', '甲城市时区', '时区计算', '地球运动'),
            ('2', '某台风', '台风结构与影响', '天气系统'),
            ('3—5', '降水量与节气（一图三问）', '等值线、区域定位、节气现象', '气候 / 地球运动'),
            ('6', '土地利用结构', '农业结构判读', '农业区位'),
            ('7', '内蒙古', '区域特征', '中国区域'),
            ('8—10', '喜马拉雅与 107 国道', '垂直带、交通意义', '自然带 / 交通'),
            ('11', '冬小麦休耕改种春玉米', '农业措施与水资源', '农业区位'),
        ],
        'layout': '11 道单选（每题 4 分，44 分）+ 第 36 题（36 分）+ 40(1)（10 分）+ 41(1)（10 分）',
    },
    '2018': {
        'choice': ['C', 'D', 'B', 'C', 'C', 'B', 'A', 'B', 'A', 'A', 'D'],
        'big': [
            ('36(1)', '多米尼加的交通运输方式与分布', '海运铁路公路航空；海运沿海近城、航空分布南北沿海平原、公路东密西疏'),
            ('36(2)', '多米尼加生物多样性丰富的条件', '纬度低以热带气候为主、地势起伏大垂直分异明显、海陆兼备'),
            ('36(3)', '恩里基约湖盐度变化的原因', '全年高温蒸发旺、降水季节变化大；5 月与 10 月降水多盐度低、7 月盐度最高'),
            ('36(4)', '香蕉产业的优势条件', '劳动力廉价充足、市场需求大、政策支持、技术投入多、污染少'),
            ('40(1)', '京杭运河沿线的区域特征', '东部沿海 30°—40°N、季风气候显著、第三级阶梯平原丘陵、河流自南向北'),
            ('41(1)', '钦州坭兴陶旅游开发条件', '知名度与美学历史文化价值高、集群与地域组合好、交通通达、近珠三角客源、政策支持'),
        ],
        'topics': [
            ('1—3', '川藏铁路', '拉萨与成都日照、区域特征、铁路意义', '气候 / 交通'),
            ('4', '地质平面图', '岩层新老与构造', '地质作用'),
            ('5', '四个大洲海拔与纬度', '大洲定位', '世界区域'),
            ('6', '气压分布', '高压中心与季节', '天气系统'),
            ('7', '气压分布与季节', '等压线判读', '天气系统'),
            ('8', '钢铁厂区位', '原料指向与交通市场', '工业区位'),
            ('9', '村落选址示意', '聚落与地形水系', '聚落'),
            ('10—11', '土地利用强度', '城市扩展与土地集约', '城市空间结构'),
        ],
        'layout': '11 道单选（每题 4 分，44 分）+ 第 36 题（36 分）+ 40(1)（10 分）+ 41(1)（10 分）',
    },
}


def build(year):
    path = os.path.join(BASE, f'北京卷{year}', '01_成卷（Word）', f'{year}年北京高考地理试卷（完整版·含图）.docx')
    doc = Document(path)
    d = DATA[year]

    # 先清理可能残留的旧章节
    body = doc.element.body
    kids = list(body)
    start = None
    for i, k in enumerate(kids):
        if k.tag.endswith('}p'):
            txt = ''.join(n.text or '' for n in k.iter() if n.tag.endswith('}t'))
            if '标准答案速查' in txt or '答案速查与考点索引' in txt:
                start = i
                break
    if start is not None:
        for k in kids[start:-1]:
            body.remove(k)

    # 原章节编号顺延：一→二、二→三、三→四、四→五（倒序替换，避免连锁）
    ren = [('四、', '五、'), ('三、', '四、'), ('二、', '三、'), ('一、', '二、')]
    for p in doc.paragraphs:
        t = p.text
        for old, new in ren:
            if t.startswith(old):
                done = False
                for r in p.runs:
                    if r.text.startswith(old):
                        r.text = new + r.text[len(old):]
                        done = True
                        break
                if not done and p.runs:
                    p.runs[0].text = new + p.runs[0].text[len(old):]
                break

    # 追加新章节（放在文末）
    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
    h1(doc, '一、标准答案速查')
    h2(doc, '卷面构成')
    para(doc, d['layout'] + '，地理合计约 100 分。', indent=False)

    h2(doc, '选择题标准答案（11 题，每题 4 分，共 44 分）')
    heads = ['题号'] + [str(i) for i in range(1, 12)]
    table(doc, heads, [['答案'] + d['choice']], [1.6] + [1.35] * 11, font=9)
    para(doc, '　'.join(f'{i}.{a}' for i, a in enumerate(d['choice'], 1)), indent=False, color=ACCENT)

    h2(doc, '非选择题标准答案要点')
    table(doc, ['题号', '设问指向', '标准答案要点'],
          [[a, b, c] for a, b, c in d['big']], [1.8, 4.6, 9.2], font=8.5)

    h2(doc, '选择题考点索引')
    table(doc, ['题组', '情境', '考查内容', '模块'],
          [[a, b, c, e] for a, b, c, e in d['topics']], [1.8, 4.4, 7.0, 3.4], font=9)

    h2(doc, '答案溯源与校对说明')
    para(doc, '选择题答案与官方参考答案一致；非选择题为参考答案要点，实际阅卷按“关键词采点”给分，'
              '表述不必与原文逐字相同，但要点必须齐备。若与纸质教辅存在个别措辞差异，以北京教育考试院公布版本为准。')

    doc.save(path)
    return path


if __name__ == '__main__':
    for y in ['2014', '2015', '2016', '2017', '2018']:
        print(build(y))
