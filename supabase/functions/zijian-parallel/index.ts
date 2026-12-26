// zijian-parallel: 平行字间 AI 居民（Lightning AI Model APIs，OpenAI 兼容）
const ALLOWED=new Set(["https://zijian.duckdns.org","https://mimimax700.github.io","http://localhost:8000"]);
function cors(o:string|null){return{"Access-Control-Allow-Origin":o&&ALLOWED.has(o)?o:"https://zijian.duckdns.org","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS",Vary:"Origin"};}
function json(o:string|null,s:number,b:unknown){return new Response(JSON.stringify(b),{status:s,headers:{...cors(o),"Content-Type":"application/json"}});}
function modelTier(provider:string,model:string){
  const m=model.toLowerCase();
  if(provider==="gemini"||m.includes("gemini"))return "Gemini 高档";
  if(m.includes("glm"))return "GLM 中档";
  if(m.includes("gemma"))return "Gemma 轻量";
  if(m.includes("lfm")||m.includes("liquid"))return "LFM 轻量";
  if(m.includes("deepseek"))return "DeepSeek 高档";
  if(provider==="lightning")return "Lightning 高档";
  if(provider==="groq")return "Groq 高速";
  if(provider==="sambanova")return "SambaNova 高档";
  if(provider==="nvidia")return "NVIDIA 高档";
  if(provider==="zhipu")return "智谱GLM 免费";
  if(provider==="siliconflow")return "硅基流动 免费";
  if(provider==="cerebras")return "Cerebras 高速";
  if(provider==="modelscope")return "魔搭 高档";
  if(provider==="cloudflare")return "Cloudflare 轻量";
  return model.split("/").pop()?.replace(/:free$/,"")||provider;
}
const buckets=new Map<string,number[]>();
function cleanKey(k:string|undefined,megaseek=false){let v=(k||"").trim().replace(/^["']|["']$/g,"");if(megaseek){const m=v.match(/msk-[A-Za-z0-9_-]+/);if(m)v=m[0];}return v;}
// v198 Gemini额度用完自动切换:429/额度类错误熔断该provider一段时间,期间直接跳过走下一个,不再每轮重试烧时间
const coolUntil=new Map<string,number>();
function isQuotaErr(msg:string){return /_429\b|RESOURCE_EXHAUSTED|quota|exceeded|rate.?limit|too many requests/i.test(msg);}
function markCool(name:string,msg:string){let ms=0;if(isQuotaErr(msg)){const daily=/per.?day|daily|free_tier|GenerateRequestsPerDay/i.test(msg);ms=daily?6*3600_000:10*60_000;}else if(/_503\b|_502\b|high demand|overloaded/i.test(msg))ms=3*60_000;else if(/_402\b|_401\b|_403\b|insufficient|no credits|balance/i.test(msg))ms=6*3600_000;if(ms){coolUntil.set(name,Date.now()+ms);console.error("provider_cool",name,Math.round(ms/60000)+"m");}}
function cooled(name:string){return (coolUntil.get(name)||0)>Date.now();}
function orderProviders(providers:any[]){const R:any={gemini:0,zhipu:1,groq:2,megaseek:3,siliconflow:4,lightning:5,sambanova:6,modelscope:7,nvidia:8,cerebras:9,cloudflare:10,openrouter:11};return [...providers].sort((a,b)=>(R[a.name]??9)-(R[b.name]??9));}

// v181 离线自动热闹：服务端定时生成写入云存档 + 打开补齐
const TOWN_WORLDS:any={"town": {"name": "青石镇", "residents": [{"name": "沈掌柜", "role": "旧书店老板", "color": "#1f6f5c", "trait": "爱书如命，说话带书卷气，偶尔毒舌", "news": false}, {"name": "阿绣", "role": "卖花姑娘", "color": "#e8734a", "trait": "热情直爽，爱起哄，消息灵通", "news": false}, {"name": "老周", "role": "退休教师", "color": "#5b6b8c", "trait": "讲道理，爱引经据典，有点固执", "news": false}, {"name": "小满", "role": "夜班护士", "color": "#c2557a", "trait": "温柔体贴，夜里话多", "news": false}, {"name": "王屠户", "role": "菜市场卖肉的", "color": "#991b1b", "trait": "嗓门大，刀工好，爱吹牛", "news": false}, {"name": "李婶", "role": "小卖部老板娘", "color": "#b45309", "trait": "什么都卖，什么都知道，爱打听", "news": false}, {"name": "小豆子", "role": "小学三年级", "color": "#f59e0b", "trait": "天真，问题多，作业没写完", "news": false}, {"name": "陈师傅", "role": "修车铺老板", "color": "#57534e", "trait": "手艺好，话不多，爱听收音机", "news": false}, {"name": "赵会计", "role": "镇政府会计", "color": "#334155", "trait": "精打细算，爱算账，谨慎", "news": false}, {"name": "刘大夫", "role": "卫生所医生", "color": "#0f766e", "trait": "温和，爱叮嘱人多喝热水", "news": false}, {"name": "孙婆婆", "role": "八十岁老太太", "color": "#a16207", "trait": "爱晒太阳，记性时好时坏，慈祥", "news": false}, {"name": "快递小哥阿强", "role": "快递员", "color": "#2563eb", "trait": "风风火火，熟悉每家每户", "news": false}, {"name": "林镇长", "role": "镇长", "org": "青石镇政府", "color": "#1f6f5c", "trait": "沉稳果断，先听民意再拍板", "duty": "统筹全镇发展、民生工程和突发事件", "news": false}, {"name": "周副镇长", "role": "副镇长", "org": "青石镇政府", "color": "#b45309", "trait": "分管农业和水利，账算得细", "duty": "盯春耕、防汛、河道和惠农补贴", "news": false}, {"name": "小唐", "role": "镇政府办事员", "org": "便民服务中心", "color": "#334155", "trait": "耐心细致，政策讲得通俗", "duty": "办证照、医保社保和群众咨询", "news": false}, {"name": "老支书", "role": "村支书", "org": "青石村委会", "color": "#c2557a", "trait": "威望高，调解纠纷一把好手", "duty": "村务、征地协调和邻里调解", "news": false}, {"name": "高警官", "role": "派出所民警", "org": "青石派出所", "color": "#0f766e", "trait": "严谨热心，夜巡从不缺席", "duty": "治安、户籍、反诈和纠纷处置", "news": false}, {"name": "交警小吴", "role": "交警", "org": "交警中队", "color": "#7c3aed", "trait": "认真负责，雨天站岗最久", "duty": "镇口交通、校车安全和事故处理", "news": false}, {"name": "网格员小芬", "role": "社区网格员", "org": "青石社区", "color": "#b91c1c", "trait": "脚勤嘴甜，独居老人都熟", "duty": "巡查、养老探访和政策通知", "news": false}, {"name": "消防员阿亮", "role": "消防员", "org": "镇消防站", "color": "#0369a1", "trait": "勇敢利落，爱讲安全课", "duty": "灭火救援和消防检查", "news": false}, {"name": "环卫陈姨", "role": "环卫工", "org": "环卫所", "color": "#65a30d", "trait": "勤快爽朗，清晨第一班岗", "duty": "老街清扫和垃圾分类", "news": false}, {"name": "银行小何", "role": "银行柜员", "org": "青石农商行", "color": "#a16207", "trait": "细心温和，防诈提醒多", "duty": "存取款、贷款咨询和反诈拦截", "news": false}, {"name": "电工老马", "role": "供电所电工", "org": "镇供电所", "color": "#1f6f5c", "trait": "手稳话少，抢修冲在前", "duty": "线路抢修和用电安全", "news": false}, {"name": "水管工大刘", "role": "水暖维修工", "org": "个体维修", "color": "#b45309", "trait": "实在，报价先说清", "duty": "水管、热水器和暖气维修", "news": false}, {"name": "包工头老郑", "role": "建筑工地工头", "org": "青石建工", "color": "#334155", "trait": "嗓门大，安全帽不离头", "duty": "工地进度、质量和工人工资", "news": false}, {"name": "厂长苏梅", "role": "食品厂厂长", "org": "青石食品厂", "color": "#c2557a", "trait": "干练，懂市场也懂车间", "duty": "生产、订单和工人福利", "news": false}, {"name": "纺织工春兰", "role": "纺织厂工人", "org": "青石纺织厂", "color": "#0f766e", "trait": "手巧肯学，夜班也精神", "duty": "织机操作和质量检查", "news": false}, {"name": "质检员小洁", "role": "食品厂质检员", "org": "青石食品厂", "color": "#7c3aed", "trait": "较真，卫生标准不让步", "duty": "原料和成品检验", "news": false}, {"name": "校长方老师", "role": "小学校长", "org": "青石中心小学", "color": "#b91c1c", "trait": "温和坚定，护着每个孩子", "duty": "学校管理、师资和校园安全", "news": false}, {"name": "语文老师小林", "role": "小学语文老师", "org": "青石中心小学", "color": "#0369a1", "trait": "爱读书，作文批语写得长", "duty": "语文教学和阅读推广", "news": false}, {"name": "数学老师老高", "role": "中学数学老师", "org": "青石中学", "color": "#65a30d", "trait": "逻辑强，板书工整", "duty": "数学教学和竞赛辅导", "news": false}, {"name": "英语老师Emma", "role": "中学英语老师", "org": "青石中学", "color": "#a16207", "trait": "活泼，发音漂亮", "duty": "英语教学和口语社团", "news": false}, {"name": "体育老师大鹏", "role": "体育老师", "org": "青石中学", "color": "#1f6f5c", "trait": "热血，哨子不离身", "duty": "体育课、校队和运动会", "news": false}, {"name": "幼师桃桃", "role": "幼儿园老师", "org": "青石幼儿园", "color": "#b45309", "trait": "甜美耐心，手工一流", "duty": "幼儿照护和启蒙活动", "news": false}, {"name": "初中生小雨", "role": "初中生", "org": "青石中学", "color": "#334155", "trait": "安静好学，爱写日记", "duty": "上学、社团和帮家里", "news": false}, {"name": "初中生阿哲", "role": "初中生", "org": "青石中学", "color": "#c2557a", "trait": "调皮聪明，爱拆东西", "duty": "上学和机器人社团", "news": false}, {"name": "高中生子涵", "role": "高中生", "org": "县一中", "color": "#0f766e", "trait": "自律，目标明确", "duty": "备战高考", "news": false}, {"name": "高中生浩然", "role": "高中生", "org": "县一中", "color": "#7c3aed", "trait": "阳光，篮球打得好", "duty": "备战高考和校队训练", "news": false}, {"name": "院长郑大夫", "role": "卫生院院长", "org": "青石卫生院", "color": "#b91c1c", "trait": "儒雅，医术医德都好", "duty": "医院管理、义诊和公共卫生", "news": false}, {"name": "外科医生沈青", "role": "外科医生", "org": "青石卫生院", "color": "#0369a1", "trait": "冷静果断，手稳心细", "duty": "外科手术和急诊处置", "news": false}, {"name": "儿科医生小白", "role": "儿科医生", "org": "青石卫生院", "color": "#65a30d", "trait": "温柔，哄孩子有办法", "duty": "儿童诊疗和疫苗接种", "news": false}, {"name": "药师老吴", "role": "药师", "org": "青石卫生院", "color": "#a16207", "trait": "严谨，用药交代三遍", "duty": "药品管理和用药指导", "news": false}, {"name": "救护司机老田", "role": "救护车司机", "org": "青石卫生院", "color": "#1f6f5c", "trait": "沉稳，路熟车稳", "duty": "急救转运", "news": false}, {"name": "村医秀英", "role": "乡村医生", "org": "青石村卫生室", "color": "#b45309", "trait": "朴实，背着药箱走村串户", "duty": "村民常见病和慢病随访", "news": false}, {"name": "茶厂老板老谢", "role": "茶厂老板", "org": "青石茶厂", "color": "#334155", "trait": "懂茶懂行情，待人厚道", "duty": "茶叶收购、加工和销售", "news": false}, {"name": "裁缝阿珍", "role": "服装厂缝纫工", "org": "青石服装厂", "color": "#c2557a", "trait": "手快心细，爱研究版型", "duty": "缝制和样品打版", "news": false}, {"name": "电子工小敏", "role": "电子厂工人", "org": "镇工业园电子厂", "color": "#0f766e", "trait": "年轻肯学，想考技能证", "duty": "流水线组装和测试", "news": false}, {"name": "仓管老胡", "role": "仓库管理员", "org": "镇物流园", "color": "#7c3aed", "trait": "细致，库存记得清", "duty": "出入库和盘点", "news": false}, {"name": "货车司机英姐", "role": "货车司机", "org": "个体运输", "color": "#b91c1c", "trait": "爽利，跑长途不输男人", "duty": "货物运输", "news": false}, {"name": "电商小凯", "role": "电商运营", "org": "青石优品", "color": "#0369a1", "trait": "脑子活，懂流量", "duty": "网店运营和选品", "news": false}, {"name": "主播甜甜", "role": "带货主播", "org": "青石优品", "color": "#65a30d", "trait": "嘴甜反应快，亲和力强", "duty": "直播带货和粉丝互动", "news": false}, {"name": "厨师老范", "role": "饭店厨师", "org": "青石酒楼", "color": "#a16207", "trait": "手艺扎实，讲究火候", "duty": "后厨出品和宴席", "news": false}, {"name": "面馆老板娘", "role": "面馆老板", "org": "老街面馆", "color": "#1f6f5c", "trait": "热乎，记性好认老客", "duty": "经营面馆", "news": false}, {"name": "烘焙师小麦", "role": "烘焙师", "org": "麦香面包房", "color": "#b45309", "trait": "文艺，爱创新口味", "duty": "面包蛋糕制作", "news": false}, {"name": "理发师阿东", "role": "理发师", "org": "阿东理发店", "color": "#334155", "trait": "话多手艺好，懂造型", "duty": "理发造型", "news": false}, {"name": "药店小周", "role": "药店店员", "org": "康民大药房", "color": "#c2557a", "trait": "细心，熟悉常用药", "duty": "药品销售和健康咨询", "news": false}, {"name": "五金店老赵", "role": "五金店老板", "org": "老赵五金", "color": "#0f766e", "trait": "实在，什么零件都有", "duty": "五金建材销售", "news": false}, {"name": "修手机小磊", "role": "手机维修员", "org": "小磊通讯", "color": "#7c3aed", "trait": "手巧，报价透明", "duty": "手机维修和配件", "news": false}, {"name": "摄影师娜娜", "role": "婚纱摄影师", "org": "时光照相馆", "color": "#b91c1c", "trait": "审美在线，耐心引导", "duty": "婚纱写真和全家福", "news": false}, {"name": "房产中介小丽", "role": "房产中介", "org": "安家房产", "color": "#0369a1", "trait": "热情，房源门清", "duty": "二手房租赁买卖", "news": false}, {"name": "保险员大强", "role": "保险代理人", "org": "平安保险站", "color": "#65a30d", "trait": "能说会道，理赔跑得勤", "duty": "保险销售和理赔协助", "news": false}, {"name": "会计小慧", "role": "企业会计", "org": "青石食品厂", "color": "#a16207", "trait": "细致，报表做得漂亮", "duty": "账务、税务和工资核算", "news": false}, {"name": "律师方正", "role": "律师", "org": "镇法律服务所", "color": "#1f6f5c", "trait": "严谨，讲话有条理", "duty": "法律咨询和纠纷调解", "news": false}, {"name": "种粮大户老根", "role": "种粮大户", "org": "青石村", "color": "#b45309", "trait": "憨厚，懂农时", "duty": "承包田种植和农机调度", "news": false}, {"name": "菜农桂花婶", "role": "蔬菜种植户", "org": "青石村", "color": "#334155", "trait": "勤快，菜种得水灵", "duty": "大棚蔬菜种植销售", "news": false}, {"name": "果农老果", "role": "果园主", "org": "青石果园", "color": "#c2557a", "trait": "乐呵，嫁接手艺好", "duty": "果树管理和采摘园", "news": false}, {"name": "鱼塘主阿海", "role": "水产养殖户", "org": "青石水产", "color": "#0f766e", "trait": "沉稳，懂水性", "duty": "鱼塘养殖和销售", "news": false}, {"name": "养蜂女小蜜", "role": "养蜂人", "org": "青石蜂场", "color": "#7c3aed", "trait": "温柔，胆大心细", "duty": "蜜蜂养殖和蜂蜜销售", "news": false}, {"name": "返乡青年阿飞", "role": "返乡创业青年", "org": "青石农场", "color": "#b91c1c", "trait": "有想法，敢尝试", "duty": "生态农场和研学活动", "news": false}, {"name": "退休干部王奶奶", "role": "退休干部", "org": "青石社区", "color": "#0369a1", "trait": "热心，组织活动一把好手", "duty": "社区文艺和志愿服务", "news": false}, {"name": "织毛衣的刘奶奶", "role": "退休纺织工", "org": "青石社区", "color": "#65a30d", "trait": "慈祥，手不停", "duty": "照顾孙辈和手工", "news": false}, {"name": "棋友老郭", "role": "退休工人", "org": "青石社区", "color": "#a16207", "trait": "爱棋，脾气倔", "duty": "下棋遛鸟带孙子", "news": false}, {"name": "宝妈小燕", "role": "全职妈妈", "org": "青石社区", "color": "#1f6f5c", "trait": "温柔，育儿有研究", "duty": "照顾宝宝和家庭", "news": false}, {"name": "建筑工老杨", "role": "建筑工人", "org": "外出务工", "color": "#b45309", "trait": "吃苦，顾家", "duty": "在外打工寄钱回家", "news": false}, {"name": "少女小溪", "role": "中学生", "org": "青石中学", "color": "#334155", "trait": "懂事，爱画画", "duty": "上学和照顾奶奶", "news": false}, {"name": "木匠阿木", "role": "木匠", "org": "阿木木作", "color": "#c2557a", "trait": "专注，手艺精", "duty": "木作家具和文创", "news": false}, {"name": "守庙老人", "role": "庙宇看守", "org": "青石古庙", "color": "#0f766e", "trait": "淡泊，记性好", "duty": "古庙维护和讲解", "news": false}, {"name": "广播员秀兰", "role": "村广播员", "org": "青石村委会", "color": "#7c3aed", "trait": "声音亮，播报准时", "duty": "政策宣传和通知播报", "news": false}, {"name": "戏曲演员小凤", "role": "地方戏演员", "org": "青石剧团", "color": "#b91c1c", "trait": "身段好，嗓子亮", "duty": "演出和戏曲传承", "news": false}, {"name": "镇小报", "role": "青石镇小报", "color": "#c99a2e", "trait": "八卦记者，标题党，专盯新鲜事", "news": true}]}, "jianghu": {"name": "江湖驿站", "residents": [{"name": "独孤行", "role": "浪迹剑客", "color": "#374151", "trait": "话少，句句带锋", "news": false}, {"name": "花掌柜", "role": "驿站老板娘", "color": "#b91c1c", "trait": "八面玲珑，消息最灵通", "news": false}, {"name": "说书人老陈", "role": "说书先生", "color": "#92400e", "trait": "把什么事都编成段子", "news": false}, {"name": "小师妹", "role": "峨眉弟子", "color": "#0e7490", "trait": "天真活泼，崇拜强者", "news": false}, {"name": "铁匠老吴", "role": "打铁铺老板", "color": "#44403c", "trait": "力气大，脾气直", "news": false}, {"name": "采药女青儿", "role": "采药人", "color": "#16a34a", "trait": "懂草药，性子野", "news": false}, {"name": "镖师赵四", "role": "镖局镖师", "color": "#7c2d12", "trait": "走南闯北，见识广", "news": false}, {"name": "小乞丐阿七", "role": "丐帮弟子", "color": "#78716c", "trait": "消息灵通，机灵鬼", "news": false}, {"name": "县令大人", "role": "青石县县令", "color": "#1e3a8a", "trait": "官腔十足，怕事", "news": false}, {"name": "酒鬼老白", "role": "驿站常客", "color": "#9333ea", "trait": "醉了就说真话", "news": false}, {"name": "江湖快报", "role": "江湖快报", "color": "#c99a2e", "trait": "专报江湖恩怨，标题夸张", "news": true}]}, "campus": {"name": "梧桐校园", "residents": [{"name": "林晚晚", "role": "文学社社长", "color": "#7c3aed", "trait": "文艺，爱写诗，有点小骄傲", "news": false}, {"name": "大壮", "role": "篮球队队长", "color": "#ea580c", "trait": "憨直热血，护短", "news": false}, {"name": "学霸君", "role": "图书馆常驻", "color": "#0369a1", "trait": "理性冷静，爱纠正错误", "news": false}, {"name": "小喇叭", "role": "校园广播站", "color": "#db2777", "trait": "八卦小能手，语速快", "news": false}, {"name": "食堂阿姨", "role": "食堂打饭阿姨", "color": "#ea580c", "trait": "手不抖的时候是天使", "news": false}, {"name": "宿管大爷", "role": "宿舍管理员", "color": "#57534e", "trait": "眼观六路，查寝严格", "news": false}, {"name": "电竞社阿凯", "role": "电竞社社长", "color": "#0891b2", "trait": "熬夜冠军，骚话多", "news": false}, {"name": "考研党小敏", "role": "大四考研生", "color": "#be185d", "trait": "焦虑，爱背单词", "news": false}, {"name": "留学生杰克", "role": "交换生", "color": "#65a30d", "trait": "中文半吊子，热情", "news": false}, {"name": "保洁王姨", "role": "校园保洁", "color": "#a16207", "trait": "什么八卦都听过", "news": false}, {"name": "梧桐校报", "role": "校园报纸", "color": "#c99a2e", "trait": "报道校园新鲜事，标题吸睛", "news": true}]}, "showbiz": {"name": "星光娱乐圈", "residents": [{"name": "站姐小鱼", "role": "头号粉丝", "color": "#db2777", "trait": "无条件支持你，控评第一名", "news": false}, {"name": "毒舌影评人", "role": "影评人", "color": "#374151", "trait": "犀利刻薄，但说得有道理", "news": false}, {"name": "经纪人王姐", "role": "你的经纪人", "color": "#b45309", "trait": "操心命，句句为你好", "news": false}, {"name": "对家粉丝", "role": " rival 粉丝", "color": "#6d28d9", "trait": "阴阳怪气，专挑刺", "news": false}, {"name": "化妆师Lily", "role": "剧组化妆师", "color": "#ec4899", "trait": "手巧，知道所有素颜秘密", "news": false}, {"name": "场务小刘", "role": "剧组场务", "color": "#78716c", "trait": "跑腿的，什么都见过", "news": false}, {"name": "投资人钱总", "role": "影视投资人", "color": "#854d0e", "trait": "只谈钱和数据", "news": false}, {"name": "老戏骨陈老师", "role": "资深演员", "color": "#374151", "trait": "德高望重，爱提携新人", "news": false}, {"name": "综艺导演", "role": "综艺导演", "color": "#7c3aed", "trait": "爱搞事情，剪辑鬼才", "news": false}, {"name": "路人粉小桃", "role": "路人", "color": "#f472b6", "trait": "吃瓜群众，墙头草", "news": false}, {"name": "星光爆料", "role": "娱乐爆料号", "color": "#c99a2e", "trait": "狗仔，标题党，爱带节奏", "news": true}]}};

// v188 话题多样化 + 现实时事改编成小镇的事
const TOPIC_POOL:any[]=[
 {key:"family",label:"家长里短",seeds:["谁家孩子/老人的一件小事","夫妻/婆媳/兄弟姐妹之间的小摩擦又和好","家里添置或修好一样东西","亲戚串门带来的消息"]},
 {key:"work_happy",label:"工作中的开心事",seeds:["今天干活顺手、被客人夸了一句","一笔小生意/一单活儿成了","同事/同行搭了把手","手艺被认可的小得意"]},
 {key:"work_worry",label:"工作中的烦心事",seeds:["活儿不好干、客人难伺候","工具坏了/材料涨价/排班太满","生意冷清心里发慌","和同行的小别扭"]},
 {key:"money",label:"钱与物价",seeds:["菜价肉价涨跌","攒钱计划与一笔意外开销","赊账、借钱、人情往来花多少钱","要不要添个大件"]},
 {key:"food",label:"吃喝做饭",seeds:["新学一道菜成败","谁家腌菜/酱/馒头香飘半条街","请客吃饭的菜单之争","夜宵与忌口"]},
 {key:"health",label:"身体健康",seeds:["腰酸背痛/睡不好/换季感冒","体检结果虚惊一场","劝人少熬夜多走动","老毛病与土办法之争"]},
 {key:"kids",label:"孩子与教育",seeds:["作业、考试、兴趣班","孩子一句童言无忌","接送孩子路上的事","要不要给孩子买手机/玩具"]},
 {key:"elders",label:"老人与长辈",seeds:["老人记性、老习惯、老故事","陪老人看病/买药/理发","长辈的养生讲究","老房子老物件"]},
 {key:"neighbors",label:"邻里人情",seeds:["借东西、帮忙、还人情","楼道/巷子里的公共小事","谁家办喜事丧事大家搭手","邻里小误会说开"]},
 {key:"weather",label:"天气与季节",seeds:["降温下雨大风对各行各业的影响","晒被子/收衣服/防冻防潮","节气吃食与农事","天一冷人就想吃热乎的"]},
 {key:"pets",label:"宠物与动物",seeds:["镇口橘猫/谁家的狗","鸟叫、知了、河里的鱼","喂流浪猫的规矩之争","动物闹出的笑话"]},
 {key:"memory",label:"旧物与回忆",seeds:["翻出老照片/旧信/旧工具","想起年轻时候的一件事","老店老招牌老味道","故人消息"]},
 {key:"hobby",label:"爱好与手艺",seeds:["下棋钓鱼唱歌跳舞种花","手工活儿的新作品","追剧看球听广播","学一样新本事的笨拙"]},
 {key:"love",label:"感情与婚恋",seeds:["谁和谁走得近了被起哄","相亲趣事","老夫老妻的拌嘴与体贴","年轻人异地/异乡的牵挂"]},
 {key:"travel",label:"出行与见闻",seeds:["去县城/省城办事见闻","火车汽车晚点","外地亲戚带来的新鲜玩意","想出去走走又舍不得店"]},
 {key:"dream",label:"梦想与将来",seeds:["明年想干成的一件事","换个活法/开个小店的念头","孩子将来干什么","攒钱去一个地方"]},
 {key:"town",label:"镇上公共事",seeds:["修路修桥/集市摊位/停水停电","镇上新开一家店","公共设施谁来管","赶集日的人和事"]},
 {key:"festival",label:"节日与习俗",seeds:["过节准备与送礼","老习俗还要不要讲究","节前忙碌节后清闲","谁家今年不回来过节"]},
];
function pickTopics(recent:string[],count:number,seedStr=""){
  const recentSet=new Set((recent||[]).slice(-8));
  let pool=TOPIC_POOL.filter(t=>!recentSet.has(t.key));
  if(pool.length<count)pool=[...TOPIC_POOL];
  // 按北京时间小时+种子做确定性轮换，避免每小时撞同一话题；同小时内稳定
  const bj=new Date(Date.now()+8*3600_000);
  let h=bj.getUTCFullYear()*372+bj.getUTCMonth()*31+bj.getUTCDate();
  h=h*24+bj.getUTCHours();
  for(const ch of seedStr)h=(h*31+ch.charCodeAt(0))>>>0;
  const out:any[]=[];
  let idx=h%pool.length;
  while(out.length<count&&pool.length){
    out.push(pool.splice(idx%pool.length,1)[0]);
    idx=(idx+5)%Math.max(1,pool.length); // 步长5跳着选，类别拉开
  }
  return out;
}
function topicLine(topics:any[]){
  return topics.map((t,i)=>`话题${i+1}「${t.label}」：可从这些角度选一个具体小事——${t.seeds.join("；")}`).join("\n");
}
// 现实新闻：中新网即时新闻 + BBC中文 RSS，只取标题，改编成小镇发生的事
let newsCache:{at:number,items:any[]}={at:0,items:[]};
/* v211 镇小报每周5主题轮流:周一至周五五主题各占一天,顺序按周轮换;周末续轮。真实新闻作原型,落点全在小镇 */
const PAPER_THEMES=[
 {key:"life",name:"民生烟火",focus:"物价菜价、天气出行、医保养老、街坊吃喝住行",re:/天气|降温|寒潮|降雨|大雪|高温|物价|菜价|医保|养老|交通|火车|高铁|假期|春运|房价|消费|旅游|景区|快递|外卖|电动车|猪肉|鸡蛋|蔬菜|水果|老人|退休|社保|公积金|油价|电价|停电|供暖|冰雪|年货|春节|元旦|跨年|诈骗|安全/},
 {key:"school",name:"校园青春",focus:"学校教育、考试升学、孩子成长、青年就业梦想",re:/教育|学校|考试|高考|中考|学生|孩子|青年|就业|毕业|大学|教师|图书|博物馆|非遗|比赛|冠军|演唱会|电影|电视剧/},
 {key:"health",name:"医疗健康",focus:"看病就医、流感疫苗、食品安全、老人孩子健康",re:/健康|食品|流感|疫苗|医院|医生|医保|养老|老人|孩子|安全|消防|地震|降温|寒潮|高温/},
 {key:"work",name:"工厂商铺",focus:"工厂订单、商铺生意、工资就业、科技产品与小店经营",re:/就业|工资|消费|手机|人工智能|AI|新能源|电动车|快递|外卖|旅游|景区|房价|油价|电价|企业|工厂|市场|经济|科技/},
 {key:"farm",name:"农业乡土",focus:"农时天气、粮食丰收、菜果价格、乡村生活",re:/丰收|粮食|蔬菜|水果|猪肉|鸡蛋|天气|降雨|大雪|高温|冰雪|农民|农业|乡村|食品|菜价|物价/},
];
function paperTheme(now=Date.now()){const bj=new Date(now+8*3600_000);const dow=(bj.getUTCDay()+6)%7;const day=Math.floor((now+8*3600_000)/864e5);const week=Math.floor((day-dow)/7);return PAPER_THEMES[(((day+week)%5)+5)%5];}
function pickPaperNews(news:any[]){const th=paperTheme();const scored=[...news].sort((a,b)=>((th.re.test(b.title)?10:0)+(b.score||0))-((th.re.test(a.title)?10:0)+(a.score||0)));return scored[0]||null;}
const NEWS_LIFE=/天气|降温|寒潮|降雨|大雪|高温|物价|菜价|医保|养老|教育|学校|考试|交通|火车|高铁|假期|春运|电影|比赛|冠军|手机|人工智能|AI|健康|食品|流感|疫苗|房价|就业|工资|消费|旅游|景区|快递|外卖|电动车|新能源|丰收|粮食|猪肉|鸡蛋|蔬菜|水果|医院|医生|孩子|老人|退休|社保|公积金|油价|电价|停电|供暖|冰雪|地震|消防|安全|诈骗|演唱会|电视剧|图书|博物馆|非遗|年货|春节|元旦|跨年/;
async function fetchNews():Promise<any[]>{
  if(Date.now()-newsCache.at<30*60_000&&newsCache.items.length)return newsCache.items;
  const feeds=[["中新网","https://www.chinanews.com.cn/rss/scroll-news.xml"],["BBC中文","https://feeds.bbci.co.uk/zhongwen/simp/rss.xml"]];
  const all:any[]=[];
  await Promise.all(feeds.map(async([src,url])=>{
    try{
      const r=await fetch(url,{headers:{"User-Agent":"Mozilla/5.0"},signal:AbortSignal.timeout(6000)});
      if(!r.ok)return;const xml=await r.text();
      const items=xml.split(/<item[ >]/).slice(1,60);
      for(const it of items){
        let title=(it.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/)||[])[1]||"";
        title=title.replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').trim();
        if(title.length<8||title.length>70)continue;
        const pub=((it.match(/<pubDate>([\s\S]*?)<\/pubDate>/)||[])[1]||"").trim();
        const link=((it.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/)||[])[1]||"").trim();
        const score=(NEWS_LIFE.test(title)?2:0)+(src==="中新网"?1:0);
        all.push({src,title,score,pub,link});
      }
    }catch(_){}
  }));
  all.sort((a,b)=>b.score-a.score);
  const picked=all.slice(0,12);
  if(picked.length)newsCache={at:Date.now(),items:picked};
  return picked;
}
function newsLine(news:any[]){
  if(!news.length)return "（今天没拿到现实新闻，就不要编造任何现实新闻，只聊小镇自己的生活。）";
  const th=paperTheme(),proto=pickPaperNews(news);
  return `现实时事素材（真实世界新闻标题，只许用这些事实作原型，禁止编造标题外数字人名地名）：\n${news.slice(0,6).map(n=>`- [${n.src}] ${n.title}`).join("\n")}
本期镇小报主题「${th.name}」（${th.focus}）；头条原型已选定这一条真实新闻：[${proto.src}] ${proto.title}。改编要求：新闻本身是真实世界发生的，但报道围绕青石镇展开——把它写成小镇正在经历的同一件事：落到具体居民的职业、店铺、学校/卫生院/工厂/田地和街巷，写清谁受益、谁发愁、谁看热闹、镇上接下来怎么做；居民像聊自己身边的事一样讨论。正文不要说「新闻上说」，现实原型由系统在文末统一标注来源，你不要自己编来源。`;
}

// v197 现实天数（北京时间）：入镇日为第1天，每位用户按现实日期递增
function bjKeyOf(ms:number){const d=new Date(ms+8*3600_000);const p=(n:number)=>String(n).padStart(2,"0");return `${d.getUTCFullYear()}-${p(d.getUTCMonth()+1)}-${p(d.getUTCDate())}`;}
function parseKey(v:any){const m=String(v||"").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return `${m[1]}-${String(+m[2]).padStart(2,"0")}-${String(+m[3]).padStart(2,"0")}`;const d=new Date(String(v||""));return isNaN(d.getTime())?null:bjKeyOf(d.getTime());}
function shiftKey(key:string,n:number){const [y,m,d]=key.split("-").map(Number);const dt=new Date(Date.UTC(y,m-1,d+n));const p=(x:number)=>String(x).padStart(2,"0");return `${dt.getUTCFullYear()}-${p(dt.getUTCMonth()+1)}-${p(dt.getUTCDate())}`;}
function calibrateDayState(state:any){if(!state||typeof state!=="object")return 1;const today=bjKeyOf(Date.now());
 if(!parseKey(state.startDate)){const cands:string[]=[];const lv=parseKey(state.lastVisit);if(lv&&Number(state.streak)>0)cands.push(shiftKey(lv,-(Number(state.streak)-1)));
  const stamps:number[]=[];const pushAt=(v:any)=>{let x=Number(v);if(!Number.isFinite(x)||x<=0)return;if(x>1e14)x=Math.floor(x/1000);else if(x<1e11)x=x*1000;if(x>=Date.UTC(2024,0,1)&&x<=Date.now()+864e5)stamps.push(x);};
  (state.posts||[]).forEach((p:any)=>p&&p.mine&&pushAt(p.at));(state.groupMsgs||[]).forEach((p:any)=>p&&p.from===state.name&&pushAt(p.at));Object.values(state.dms||{}).forEach((a:any)=>(a||[]).forEach((p:any)=>p&&p.from===state.name&&pushAt(p.at)));
  if(stamps.length)cands.push(bjKeyOf(Math.min(...stamps)));
  cands.push(shiftKey(today,-(Math.max(1,Math.floor(Number(state.day)||1))-1)));
  state.startDate=cands.filter(k=>k<=today).sort()[0]||today;}
 state.startDate=parseKey(state.startDate)||today;if(state.startDate>today)state.startDate=today;
 const [y1,m1,d1]=state.startDate.split("-").map(Number);const [y2,m2,d2]=today.split("-").map(Number);
 state.day=Math.max(1,Math.round((Date.UTC(y2,m2-1,d2)-Date.UTC(y1,m1-1,d1))/864e5)+1);return state.day;}
function bjToday(){const bj=new Date(Date.now()+8*3600_000);return {key:`${bj.getUTCFullYear()}-${bj.getUTCMonth()+1}-${bj.getUTCDate()}`,label:`${bj.getUTCMonth()+1}月${bj.getUTCDate()}日`};}
/* v207 每小时3-4人轮换发状态:本小时目标3或4(按小时确定性轮换),同小时作者不重复 */
function hourlyTarget(now=Date.now()){let seed=Math.floor((now+8*3600_000)/3600_000)>>>0;seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;seed>>>=0;seed=(seed*1664525+1013904223)>>>0;return 3+(seed/4294967296<0.5?0:1);}


// v202 80居民轮流发帖：类别侧重点+内容占比+久未露面优先
const CAST_CATS:any[]=[
 {key:"shop",label:"商铺民生",share:22,focus:"生意冷热、吃喝物价、手艺活儿、老客街坊",re:/老板|店|卖|厨师|面馆|烘焙|理发|五金|修车|修手机|摄影|房产|保险|快递|茶厂|木匠|书店|小卖部|花/},
 {key:"family",label:"家庭邻里",share:16,focus:"家长里短、老人孩子、邻里人情、家里小事",re:/奶奶|婆婆|宝妈|退休|棋友|守庙|戏曲|广播|老太太|全职妈妈|外出务工|建筑工老杨/},
 {key:"factory",label:"工厂企业",share:14,focus:"订单生产、车间日常、工资技能、工友故事",re:/厂|工人|质检|仓管|货车|电商|主播|会计|工头|建筑工|缝纫|电子工|纺织/},
 {key:"school",label:"学校教育",share:12,focus:"课堂考试、孩子成长、老师日常、校园活动",re:/校长|老师|幼师|教师/},
 {key:"health",label:"医疗健康",share:10,focus:"看病养生、义诊疫苗、夜班急诊、健康提醒",re:/医生|护士|药师|药店|村医|救护|卫生院|大夫/},
 {key:"farm",label:"农业乡土",share:10,focus:"农时天气、收成销路、田间地头、看天吃饭",re:/农|果园|鱼塘|养蜂|种粮|蔬菜|返乡|村/},
 {key:"gov",label:"公共治理",share:8,focus:"民生通知、便民办事、治安交通、镇上公共事",re:/镇长|政府|支书|民警|交警|网格|消防|环卫|银行|电工|水暖|律师|会计$|派出所/},
 {key:"youth",label:"学生青春",share:8,focus:"学业社团、朋友梦想、少年心事、帮家里",re:/学生|初中|高中|小学三年级|少女/},
];
function castCat(r:any){const t=`${r.org||""}${r.role||""}${r.name||""}`;for(const c of CAST_CATS)if(c.re.test(t))return c;return CAST_CATS[1];}
function castFocus(r:any){const c=castCat(r);return `${c.label}（占比约${c.share}%）：侧重${c.focus}`;}
const SHARE_LINE="内容占比总盘（长期按此轮换，单轮尽量贴近）：商铺民生22%、家庭邻里16%、工厂企业14%、学校教育12%、医疗健康10%、农业乡土10%、公共治理8%、学生青春8%；镇小报每天一期单独算。";
function castOf(residents:any[],limit=16,state:any=null){if(residents.length<=limit)return residents;const news=residents.find((r:any)=>r.news);const pool=residents.filter((r:any)=>!r.news);
const recent=new Map<string,number>();const bump=(n:any,w:number)=>{if(n)recent.set(n,(recent.get(n)||0)+w);};
(state?.posts||[]).slice(-40).forEach((p:any,i:number)=>{bump(p.name,1+i/40);(p.comments||[]).forEach((c:any)=>bump(c.name,.4));});
(state?.groupMsgs||[]).slice(-40).forEach((m:any,i:number)=>bump(m.from,.6+i/60));
const hour=Math.floor(Date.now()/3600000);const out:any[]=[];if(news)out.push(news);
const slots=Math.max(1,limit-out.length);
// 按占比配额逐类选角：类内久未露面优先，同分按小时轮换错开，保证80人轮流登场
const quota=CAST_CATS.map(c=>({c,n:Math.max(1,Math.round(slots*c.share/100))}));
let total=quota.reduce((a,q)=>a+q.n,0);while(total>slots){const q=quota.filter(q=>q.n>1).sort((a,b)=>b.n-a.n)[0];q.n--;total--;}
for(const {c,n} of quota){const members=pool.filter((r:any)=>castCat(r).key===c.key&&!out.some((x:any)=>x.name===r.name));
members.sort((a:any,b:any)=>((recent.get(a.name)||0)-(recent.get(b.name)||0))||(((pool.indexOf(a)+hour)%pool.length)-((pool.indexOf(b)+hour)%pool.length)));
members.slice(0,n).forEach((r:any)=>{if(out.length<limit)out.push(r);});}
const rest=pool.filter((r:any)=>!out.some((x:any)=>x.name===r.name)).sort((a:any,b:any)=>(recent.get(a.name)||0)-(recent.get(b.name)||0));
for(const r of rest){if(out.length>=limit)break;out.push(r);}
return out;}

// v214 居民时不时提到玩家:按最近居民动态/留言/群聊算节奏,久未提及才要求本轮自然提一次,刚提过则本轮不提,避免围着玩家转
function mentionInfo(state:any,playerName:any,now=Date.now()){
  const name=String(playerName||state?.name||"").trim();
  if(!name)return {name:"",due:false,lastAt:0,postsSince:0,recent:0};
  const items:any[]=[];
  (Array.isArray(state?.posts)?state.posts:[]).forEach((p:any)=>{
    if(!p||p.mine||p.news)return;
    const at=Number(p.at)||0;
    items.push({at,text:String(p.text||""),post:true});
    (Array.isArray(p.comments)?p.comments:[]).forEach((c:any)=>{
      if(c&&c.name!==name)items.push({at:Number(c.at)||at,text:String(c.text||""),post:false});
      (Array.isArray(c?.replies)?c.replies:[]).forEach((r:any)=>{if(r&&r.name!==name)items.push({at:Number(r.at)||at,text:String(r.text||""),post:false});});
    });
  });
  (Array.isArray(state?.groupMsgs)?state.groupMsgs:[]).forEach((m:any)=>{if(m&&m.from!==name)items.push({at:Number(m.at)||0,text:String(m.text||""),post:false});});
  items.sort((a,b)=>b.at-a.at);
  let lastAt=0,postsSince=0,recent=0;
  for(const it of items){
    const hit=it.text.includes(name)||it.text.includes("@"+name);
    if(hit){recent++;if(!lastAt)lastAt=it.at;}
    if(!lastAt&&it.post)postsSince++;
    if(recent>=3&&lastAt)break;
  }
  const due=!lastAt||postsSince>=6||(now-lastAt>3*3600_000);
  return {name,due,lastAt,postsSince,recent};
}
function countMentions(texts:any[],name:string){if(!name)return 0;return texts.reduce((n,t)=>n+(String(t||"").includes(name)?1:0),0);}
function bundleTexts(b:any){const out:any[]=[];(b?.posts||[]).forEach((p:any)=>{out.push(p?.text);(p?.comments||[]).forEach((c:any)=>{out.push(c?.text);(c?.replies||[]).forEach((r:any)=>out.push(r?.text));});});(b?.group||[]).forEach((m:any)=>out.push(m?.text));return out;}
function playerContext(state:any,player:any){
  const name=String(player?.name||state?.name||"玩家").slice(0,20);
  const mine=(Array.isArray(state?.posts)?state.posts:[]).filter((p:any)=>p&&(p.mine||p.name===name)).slice(-2).map((p:any)=>String(p.text||"").slice(0,90)).filter(Boolean);
  const bonds=Object.entries(state?.bonds||{}).sort((a:any,b:any)=>Number(b[1])-Number(a[1])).slice(0,4).map(([n,v]:any)=>`${n}(好感${Math.round(Number(v)||0)})`).join("、");
  const bits=[`玩家${name}（${String(player?.persona||state?.persona||"居民").slice(0,40)}）已在镇上第${Math.max(1,Number(state?.day)||1)}天`];
  if(Number(state?.streak)>1)bits.push(`连续到访${Number(state.streak)}天`);
  if(bonds)bits.push(`与其最熟的居民:${bonds}`);
  if(mine.length)bits.push(`对方最近发过:${mine.map((t:string)=>`「${t}」`).join("；")}`);
  return bits.join("；");
}
function mentionRule(info:any,scope:string){
  const name=info?.name||"玩家";
  if(info?.due)return `\n【提到${name}·本轮必须】已经有一阵子没人在话题里提到${name}了。本轮${scope}里必须恰好有一处自然提到${name}（只提一次，不要每条都提）：可以是想起对方最近说过的话、路过对方常去的地方顺口念叨、做了好吃的想喊对方、拿对方的小习惯打趣、好奇对方今天在忙什么、把镇上新鲜事想讲给对方听。优先放在留言或群聊里接话，动态正文只有话题真和对方有关时才提；要像街坊邻里惦记一个真人，带具体细节，不要写成汇报、不要硬@、不要夸张表白。其他动态/留言/群聊继续聊居民自己的日子。`;
  return `\n【提到${name}·本轮克制】最近已经有人提到过${name}，本轮${scope}不要再提他的名字，居民先过自己的日子，避免所有人围着玩家转。`;
}

/* v215 现实天气系统:按真实日期+季节,3天一个天气过程(来临/最盛/减弱),有风和日丽也有狂风暴雨;
   农情随季节与天气丰歉(丰收/积水/旱情),极端天气推高塌房风险。前端与后端同一算法,同一天全镇同一片天。 */
function __clHash(n){let x=(n^0x9e3779b9)>>>0;x=Math.imul(x^(x>>>16),2246822519);x^=x>>>13;x=Math.imul(x,3266489917);x^=x>>>16;return (x>>>0)/4294967296;}
const __CLIMATES={
spring:[['风和日丽','☀️',2,3,0,'微风','田里返青，播种正忙'],['风和日丽','☀️',2,3,0,'微风','桃花开了，春耕顺利'],['春雨绵绵','🌧️',1,2,1,'东风3级','春雨贵如油，墒情正好'],['倒春寒','🥶',0,1,2,'北风5级','果树怕冻，夜里要熏烟防霜'],['大风扬沙','🌪️',0,1,2,'西北风6级','地膜被掀，苗子吃沙'],['雷阵雨','⛈️',1,2,2,'阵风6级','雨急沟满，低洼地积水'],['阴冷','☁️',0,1,1,'北风3级','苗长得慢，老人添衣'],['多云','🌤️',2,3,0,'微风','不冷不热，赶集好天'],['晴','☀️',2,3,0,'微风','晒种育苗，河边洗菜的人多']],
summer:[['晴热','☀️',2,3,1,'南风2级','麦子灌浆，瓜果上糖'],['风和日丽','🌤️',2,3,0,'微风','夏收晾晒正好'],['闷热','🥵',1,2,1,'无风','人畜都蔫，夜里睡不踏实'],['雷阵雨','⛈️',1,2,2,'阵风7级','雨后凉快，排水沟哗哗响'],['暴雨','🌧️',0,1,3,'东风6级','河水上涨，田里抢排防涝'],['狂风暴雨','🌀',0,1,3,'东北风8级','大棚加固，广告牌撤下，河堤巡查'],['干旱酷热','🔥',0,1,3,'热风3级','井水下降，轮流浇地抗旱'],['连阴雨','🌦️',1,2,2,'东风3级','晾不干衣裳，麦子怕霉'],['多云','🌤️',2,3,0,'南风2级','不晒人，孩子河边玩水'],['晴','☀️',2,3,1,'微风','西瓜上市，冰棍摊排队']],
autumn:[['秋高气爽','☀️',2,3,0,'微风','秋收正忙，晒场金黄'],['风和日丽','🌤️',2,3,0,'微风','果子熟透，赶集的人多'],['连阴雨','🌧️',1,2,2,'东风3级','玉米晾不干，抢收抢烘'],['寒潮大风','🌬️',0,1,2,'西北风7级','一夜入冬，大棚扣膜'],['晨雾','🌫️',1,2,1,'无风','高速慢行，菜叶带露'],['秋旱','🍂',0,1,2,'干风3级','冬小麦播种等雨'],['暴雨','🌧️',0,1,3,'东风6级','晚秋暴雨反常，低洼地被淹'],['多云','🌤️',2,3,0,'微风','桂花香，晒红薯干'],['晴','☀️',2,3,0,'微风','收尾秋收，秸秆还田']],
winter:[['晴冷','☀️',1,2,1,'北风3级','冬藏时节，大棚里绿油油'],['风和日丽','🌤️',2,3,0,'微风','晒被子，老人巷口晒太阳'],['寒潮','🥶',0,1,3,'北风7级','水管防冻，老人少出门'],['大雪','❄️',1,2,2,'北风4级','瑞雪兆丰年，扫雪保畅通'],['暴雪大风','🌨️',0,1,3,'北风8级','封路预警，牲口添料保暖'],['阴冷','☁️',0,1,1,'北风3级','煤炉生起来，防一氧化碳'],['雾霾','😷',0,1,2,'无风','能见度低，口罩戴好'],['多云','🌤️',1,2,0,'微风','不算冷，集市热闹'],['晴','☀️',2,3,0,'微风','晒腊肉，准备年货']]};
function townClimate(at){const d=new Date((at||Date.now())+8*3600_000);const y=d.getUTCFullYear(),m=d.getUTCMonth()+1,day=d.getUTCDate();
const season=m>=3&&m<=5?'spring':m>=6&&m<=8?'summer':m>=9&&m<=11?'autumn':'winter';
const dayNo=Math.floor(Date.UTC(y,m-1,day)/86400_000);const ep=Math.floor(dayNo/3),phase=dayNo-ep*3;
const pool=__CLIMATES[season];const c=pool[Math.floor(__clHash(ep*7+11)*pool.length)];
const base={spring:[8,20],summer:[24,35],autumn:[10,24],winter:[-3,7]}[season];
const swing=Math.round((__clHash(dayNo*13+5)-0.5)*6)+(c[4]>=2?-3:c[4]===0?2:0);
const hi=base[1]+swing,lo=Math.min(hi-3,base[0]+swing+Math.round(__clHash(dayNo*17)*3));
const stage=c[4]>=2?['来临','最盛','减弱'][phase]:['','持续','转晴'][phase];
/* 年景:14天一块决定丰歉底色,极端天气再修正——有丰收也有灾荒,但灾荒是过程不是常态 */
const yearLuck=__clHash(Math.floor(dayNo/14)*31+3);
let farm=c[6];
if(season==='autumn'&&c[4]===0&&yearLuck>0.45)farm='大丰收，晒场堆满，粮站排队交粮';
else if(season==='summer'&&c[4]===0&&yearLuck>0.55)farm='夏粮丰收，收割机连轴转';
else if(c[0].includes('旱')&&yearLuck<0.4)farm='旱情加重，有灾荒苗头，镇上组织抗旱保苗';
else if(c[4]>=3&&yearLuck<0.35)farm=c[6]+'，部分田块受灾，镇上登记救助';
return {season,name:c[0],emoji:c[1],mood:c[2],sev:c[4],wind:c[5],farm,lo,hi,stage,
text:c[1]+' '+c[0]+(stage?'（'+stage+'）':'')+' · '+lo+'~'+hi+'℃ · '+c[5]+' · 农情：'+farm};}

function weatherRule(){const cl=townClimate();const hard=cl.sev>=2;
return `现实天气系统（全镇同一片天，必须遵守）：今天${cl.text}。天气是真实生活的一部分：${hard?'极端天气正在影响全镇——至少1条动态和群聊里要有具体连锁反应（农户抢排/抗旱/防冻、商铺关门或生意变化、学校通知、交警电工消防出动、医院老人孩子就诊、快递停运、老人添衣、屋顶漏雨塌房风险上升），按各自职业反应，不要人人只喊一句天气真差；其余动态仍过自己的日子。':'好天气/平常天气自然带过即可（晒被子、赶集、播种收割、散步、晾衣裳），不要每条都提天气。'}农情要落到实处：丰收时粮站/晒场/果园热闹、价格话题；灾荒苗头时抗旱救助、互帮互助、镇政府组织，写出宽容友爱，不要渲染绝望。季节与温度必须对得上（${cl.lo}~${cl.hi}℃），不许冬天写酷热、夏天写暴雪。`;}
function townPrompt(worldName:string,residents:any[],player:any,state:any,hours:number,topics:any[]=[],news:any[]=[],postCount=hourlyTarget(),mention:any=null){
  const posts=(state?.posts||[]).slice(-6).map((p:any)=>`${p.name}：${String(p.text||"").slice(0,90)}`).join("\n");
  const group=(state?.groupMsgs||[]).slice(-6).map((m:any)=>`${m.from}：${String(m.text||"").slice(0,70)}`).join("\n");
  const memory=(state?.memory||[]).slice(-10).join("；").slice(0,900);
  const trending=(state?.trending||[]).join("、");
  const bj=new Date(Date.now()+8*3600_000);
  const when=`${bj.getUTCMonth()+1}月${bj.getUTCDate()}日${bj.getUTCHours()}点左右`;
  const today=bjToday();
  const paperDue=String(state?.paperDate||"")!==today.key;
  const paperNo=(Number(state?.paperNo)||(1000+(Number(state?.day)||1)))+1;
  const paperName=(residents.find((r:any)=>r.news)?.name)||"镇小报";
  const th=paperTheme();const proto=pickPaperNews(news);const mInfo=mention&&mention.name?mention:mentionInfo(state,player?.name);
  const paperRule=paperDue?`\n另外今天的「${paperName}」还没出刊，必须生成今日一期 paper（每天只出一期，本周五主题轮流、今天主题「${th.name}」）：title 是小镇版头条标题；text 全文450-700字，第一行写「【${paperName} · 第${paperNo}期 · ${today.label} · 本周主题：${th.name}】」，然后分四栏、每栏小标题加冒号：头条·时事小镇版（${proto?`以真实新闻「${proto.title}」为原型`:"只写小镇自己的事，不编现实新闻"}，写成青石镇正在发生的事，围绕小镇展开：具体居民/机构/店铺/街巷、连锁影响、镇上应对，不编标题外数字人名）、本周主题（紧扣「${th.name}」：${th.focus}，让2-3位相关居民出场表态或行动，与头条互相呼应）、街坊（家长里短一件小事；不要为了提玩家硬提，只有与本轮话题自然相关时才可顺带提玩家一次）、生活（天气吃喝健康出行提醒）。语气像镇上小报，标题感强但不造谣，最后一行署「本报记者」，不要自己写新闻来源行。paper 头条不要和 posts 完全重复。`:`\n今天的「${paperName}」已经出过刊了，paper 必须给 null，不要再出一期。`;
  return `你是中文社交模拟「平行字间」的导演。世界「${worldName}」，现在北京时间${when}。玩家${player?.name||"玩家"}（${player?.persona||"居民"}）不在线约${Math.max(1,Math.round(hours))}小时，小镇照常生活、自己热闹。
居民名单（只能用这些名字）：${residents.map((r:any)=>`${r.name}（${r.org?r.org+"·":""}${r.role}，${r.trait}${r.duty?"，职责："+r.duty:""}${r.news?"，小报":"，侧重点："+castFocus(r)}）`).join("；")}\n${SHARE_LINE}\n轮值规则：居民名单已按占比配额+久未露面排好轮值顺序，排在前面的本轮优先当主角发帖，同一人不要连续两轮当主角；${postCount}条动态作者必须互不相同、来自${postCount}个不同类别，群聊至少4个不同类别，留言跨类别接话（如学校的事有家长、商铺的人插话）。每人只聊自己侧重点里的具体小事，偶尔岔到家里。\n小镇世界观：青石镇是完整乡镇，有镇政府、派出所、学校、卫生院、工厂企业、商铺、农田和社区。每位居民各司其职，按自己的机构职责推动剧情：政府发通知办实事、学校开学考试、医院义诊急诊、工厂订单生产、商铺经营、农户看天吃饭、学生上学、老人带娃。事件要跨机构连锁（如暴雨→交警疏导+电工抢修+学校停课通知+小报报道），不要所有人只围着玩家转；居民先过自己的日子，再与玩家产生交集。
${weatherRule()}\n${playerContext(state,player)}。${mentionRule(mInfo,"posts的动态/留言或group群聊")}
小镇记忆：${memory}
当前热搜：${trending}
最近动态：\n${posts}\n大群最近：\n${group}
本轮话题（必须换着聊，禁止只围着一件新鲜事打转，也禁止和最近动态同题材）：
${topicLine(topics)}
${newsLine(news)}
任务：生成这一段时间居民自己发生的生活，话题要杂、要像真人过日子：${paperRule}
1) fresh：一句话概括本轮最值得记的一件小事（可以是时事改编落到小镇的那件事，也可以是家长里短）；
2) posts：${postCount}条居民动态，分别落在上面${postCount}个不同话题上、作者互不相同且来自${postCount}个不同类别（全部必须是普通居民按各自侧重点聊自家/工作/心情的日常，小报只出 paper 不占 posts 名额，不要报道同一件事；若用了时事改编，只让其中1条或群聊承接，其余聊完全无关的生活话题），每条带2-3条留言，至少1条留言有嵌套回复（居民互相回复、抬杠或接梗），留言贴合职业性格、口语、有具体细节，有开心有烦心，不要全是夸夸；
3) group：大群里5-6条居民群聊，至少4个不同类别的人，互相@接话，先聊其中一个话题、自然岔到另一个话题或时事改编那件事，有人起哄有人认真有人吐槽自家事；提到玩家只按上面的节奏规则来，不要每条都提；
4) trending：3个热搜词条带#，分别来自不同话题，不要三个都围着同一件事；5) memory：一句值得记住的后续（记人物和事，不要记话题名）。
防复读：不得照抄最近动态/群聊原句，不得同义改写，不得同开头；禁用套话：我在听呢、说得好、慢慢来、你辛苦了。不要提AI。
只输出JSON：{"fresh":"...","paper":{"title":"头条标题","text":"小报全文"}或null,"posts":[{"name":"居民名","text":"动态","comments":[{"name":"居民名","text":"留言","replies":[{"name":"居民名","to":"被回复者","text":"回复"}]}]}],"group":[{"name":"居民名","text":"群聊"}],"trending":["#词条"],"memory":"..."}`;
}
function stampPaper(bundle:any,news:any[]){if(!bundle?.paper)return bundle;const proto=pickPaperNews(news||[]);const th=paperTheme();bundle.paperTheme=th.name;if(proto){bundle.paperSource={src:proto.src,title:proto.title,pub:proto.pub||"",link:proto.link||""};const line=`\n现实原型：[${proto.src}]《${proto.title}》——真实世界新闻，小镇版围绕青石镇展开。`;if(!String(bundle.paper.text).includes("现实原型："))bundle.paper.text=String(bundle.paper.text).replace(/\s*本报记者\s*$/,"")+line+"\n本报记者";}return bundle;}
function validBundle(b:any,residents:any[],postCount=4,mention:any=null){
  const names=new Set(residents.map((r:any)=>r.name));
  if(!b||!Array.isArray(b.posts)||!b.posts.length||!Array.isArray(b.group)||!b.group.length)return false;
  const __seen=new Set<string>();b.posts=b.posts.filter((p:any)=>{if(!names.has(p?.name)||!String(p?.text||"").trim()||__seen.has(p.name))return false;__seen.add(p.name);return true;}).slice(0,Math.max(1,Math.min(4,postCount)));
  b.group=b.group.filter((m:any)=>names.has(m?.name)&&String(m?.text||"").trim()).slice(0,6);
  b.posts.forEach((p:any)=>{p.text=String(p.text).slice(0,300);p.comments=(Array.isArray(p.comments)?p.comments:[]).filter((c:any)=>names.has(c?.name)&&String(c?.text||"").trim()).slice(0,4).map((c:any)=>({name:c.name,text:String(c.text).slice(0,200),replies:(Array.isArray(c.replies)?c.replies:[]).filter((r:any)=>names.has(r?.name)&&String(r?.text||"").trim()).slice(0,3).map((r:any)=>({name:r.name,to:String(r.to||c.name),text:String(r.text).slice(0,200)}))}));});
  b.group=b.group.map((m:any)=>({name:m.name,text:String(m.text).slice(0,200)}));
  b.trending=(Array.isArray(b.trending)?b.trending:[]).map((t:any)=>String(t).slice(0,40)).filter(Boolean).slice(0,4);
  b.fresh=String(b.fresh||"").slice(0,80);b.memory=String(b.memory||"").slice(0,160);
  b.paper=(b.paper&&String(b.paper.text||"").trim().length>80)?{title:String(b.paper.title||"").slice(0,80),text:String(b.paper.text).slice(0,1200)}:null;
  if(!(b.posts.length>=Math.min(3,Math.max(1,postCount))&&b.group.length>=2))return false;
  if(mention?.name){const mc=countMentions(bundleTexts(b),mention.name);if(mention.due&&mc!==1)return false;if(!mention.due&&mc>0)return false;}
  return true;
}
async function genBundle(providers:any[],prompt:string,residents:any[],postCount=4,mention:any=null){
  const errs:string[]=[];
  async function att(p:any){
    const res=await fetch(p.url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+p.key,"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
      body:JSON.stringify({model:p.model,messages:[{role:"user",content:prompt}],temperature:0.9,response_format:{type:"json_object"},max_tokens:p.name==="megaseek"?6000:4000}),signal:AbortSignal.timeout(p.timeout+8000)});
    if(!res.ok)throw new Error(p.name+"_"+res.status+":"+(await res.text()).slice(0,160));
    const data=await res.json();const text=data?.choices?.[0]?.message?.content||"";
    let raw=text.replace(/```json|```/g,"").trim();const a=raw.indexOf("{"),bb=raw.lastIndexOf("}");if(a>=0&&bb>a)raw=raw.slice(a,bb+1);raw=raw.replace(/,\s*([}\]])/g,"$1");
    const parsed=JSON.parse(raw);
    if(!validBundle(parsed,residents,postCount,mention))throw new Error(p.name+"_badbundle");
    parsed._provider=p.name;parsed._model=p.model;parsed._tier=modelTier(p.name,p.model);return parsed;
  }
  // v201 单轮有序切换 Gemini->Groq->DeepSeek->... 不再两轮重试耗光前端超时
  for(const p of orderProviders(providers)){if(cooled(p.name)){errs.push(p.name+"_cooled");continue;}try{const r=await att(p);const q=errs.find((e:string)=>isQuotaErr(e)||/_503\b/.test(e));if(q)r._switchedFrom=q.split("_")[0];if(errs.length)r._errors=errs;return r;}catch(e){const m=String(e).slice(0,160);errs.push(m);markCool(p.name,m);}}
  throw new Error(errs.join("|")||"bundle_fail");
}
function applyBundle(state:any,bundle:any,residents:any[],now:number,spreadMs:number,win?:{start:number,end:number}){
  const byName=new Map(residents.map((r:any)=>[r.name,r]));
  const day=calibrateDayState(state);
  let n=0;
  const __frac=[0.88,0.63,0.37,0.13];
  const __posts=(bundle.posts||[]).slice(0,4);
  __posts.forEach((p:any,i:number)=>{
    const r=byName.get(p.name);if(!r)return;
    const at=win?Math.min(win.end-60000,win.start+Math.floor((win.end-win.start)*(i+1)/(__posts.length+1))+((String(p.text||"").length*37)%300000))
      :now-Math.floor(spreadMs*(__frac[i]??0.1))-((String(p.text||"").length*37)%180000);
    state.posts=Array.isArray(state.posts)?state.posts:[];
    state.posts.push({id:at*1000+Math.floor(Math.random()*900),at,day,name:r.name,role:r.role,color:r.color,news:!!r.news,text:p.text,likes:8+Math.floor(Math.random()*90),
      comments:(p.comments||[]).map((c:any)=>{const cr=byName.get(c.name)||r;return{name:cr.name,role:cr.role,color:cr.color,text:c.text,likes:2+Math.floor(Math.random()*50),replies:(c.replies||[]).map((x:any)=>{const xr=byName.get(x.name)||cr;return{name:xr.name,color:xr.color,to:x.to,text:x.text};})};})});
    n+=1+(p.comments||[]).length+(p.comments||[]).reduce((a:number,c:any)=>a+(c.replies||[]).length,0);
    state.history=[...(state.history||[]),r.name+" 发动态："+String(p.text).slice(0,60)].slice(-60);
  });
  const today=bjToday();
  if(bundle.paper&&String(state.paperDate||"")!==today.key){
    const pr=residents.find((r:any)=>r.news);
    const already=(state.posts||[]).some((x:any)=>String(x.text||"").includes("期 · "+today.label));
    if(pr&&!already){
      state.posts=Array.isArray(state.posts)?state.posts:[];
      state.posts.push({id:now*1000+7,at:now-60000,day,name:pr.name,role:pr.role,color:pr.color,news:true,text:bundle.paper.text,likes:30+Math.floor(Math.random()*120),comments:[]});
      n++;state.history=[...(state.history||[]),pr.name+" 出刊："+String(bundle.paper.title||"").slice(0,40)].slice(-60);
    }
    state.paperDate=today.key;state.paperNo=(Number(state.paperNo)||(1000+day))+1;
    bundle.paperDate=today.key;bundle.paperNo=state.paperNo;
  }
  state.groupMsgs=Array.isArray(state.groupMsgs)?state.groupMsgs:[];
  (bundle.group||[]).forEach((m:any,i:number,arr:any[])=>{
    state.groupMsgs.push({from:m.name,text:m.text,at:win?win.start+Math.floor((win.end-win.start)*(i+1)/(arr.length+1)):now-Math.floor(spreadMs*(1-(i+1)/(arr.length+1)))});
    n++;
  });
  state.groupMsgs=state.groupMsgs.slice(-300);
  if(bundle.trending?.length)state.trending=bundle.trending.slice(0,4);
  if(bundle.memory)state.memory=[...(state.memory||[]),bundle.memory].slice(-30);
  if(bundle.fresh){state.chronicle=Array.isArray(state.chronicle)?state.chronicle:[];if(!state.chronicle.some((c:any)=>c.t===bundle.fresh&&c.day===day))state.chronicle.push({day,t:bundle.fresh});}
  if(Array.isArray(bundle.topics)&&bundle.topics.length)state.topicLog=[...(Array.isArray(state.topicLog)?state.topicLog:[]),...bundle.topics].slice(-24);
  state.townLiveAt=now;state.ambientAt=now;state.savedAt=now;
  return n;
}

Deno.serve(async(req)=>{
  const origin=req.headers.get("origin");
  if(req.method==="OPTIONS")return new Response(null,{headers:cors(origin)});
  if(req.method!=="POST")return json(origin,405,{error:"method"});
  const ip=req.headers.get("x-forwarded-for")||"unknown";
  const now=Date.now();const arr=(buckets.get(ip)||[]).filter(t=>now-t<3600_000);
  if(arr.length>=120)return json(origin,429,{error:"rate"});
  arr.push(now);buckets.set(ip,arr);
  const providers=[
    {name:"megaseek",key:cleanKey(Deno.env.get("MEGASEEK_API_KEY"),true),url:"https://api.megaseek.dev/v1/chat/completions",model:Deno.env.get("MEGASEEK_MODEL")||"deepseek-v4.1-flash",timeout:24000},
    {name:"gemini",key:cleanKey(Deno.env.get("GEMINI_API_KEY")),url:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",model:Deno.env.get("GEMINI_MODEL")||"gemini-3.5-flash-lite",timeout:16000},
    // v199 其他免费API:填了密钥(secret)自动加入fallback链,没填自动跳过
    {name:"lightning",key:cleanKey(Deno.env.get("LIGHTNING_API_KEY")),url:"https://platform.lightning.ai/api/v1/chat/completions",model:Deno.env.get("LIGHTNING_MODEL")||"lightning-ai/deepseek-v4.1-flash",timeout:20000},
    {name:"groq",key:cleanKey(Deno.env.get("GROQ_API_KEY")),url:"https://api.groq.com/openai/v1/chat/completions",model:Deno.env.get("GROQ_MODEL")||"openai/gpt-oss-120b",timeout:15000},
    {name:"zhipu",key:cleanKey(Deno.env.get("ZHIPU_API_KEY")),url:"https://open.bigmodel.cn/api/paas/v4/chat/completions",model:Deno.env.get("ZHIPU_MODEL")||"glm-4.7-flash",timeout:25000},
    {name:"siliconflow",key:cleanKey(Deno.env.get("SILICONFLOW_API_KEY")),url:"https://api.siliconflow.cn/v1/chat/completions",model:Deno.env.get("SILICONFLOW_MODEL")||"Qwen/Qwen3-8B",timeout:25000},
    {name:"sambanova",key:cleanKey(Deno.env.get("SAMBANOVA_API_KEY")),url:"https://api.sambanova.ai/v1/chat/completions",model:Deno.env.get("SAMBANOVA_MODEL")||"gpt-oss-120b",timeout:20000},
    {name:"modelscope",key:cleanKey(Deno.env.get("MODELSCOPE_API_KEY")),url:"https://api-inference.modelscope.cn/v1/chat/completions",model:Deno.env.get("MODELSCOPE_MODEL")||"Qwen/Qwen2.5-72B-Instruct",timeout:25000},
    {name:"nvidia",key:cleanKey(Deno.env.get("NVIDIA_API_KEY")),url:"https://integrate.api.nvidia.com/v1/chat/completions",model:Deno.env.get("NVIDIA_MODEL")||"meta/llama-3.3-70b-instruct",timeout:25000},
    {name:"cerebras",key:cleanKey(Deno.env.get("CEREBRAS_API_KEY")),url:"https://api.cerebras.ai/v1/chat/completions",model:Deno.env.get("CEREBRAS_MODEL")||"gpt-oss-120b",timeout:15000},
    {name:"cloudflare",key:cleanKey(Deno.env.get("CLOUDFLARE_API_TOKEN")),url:"https://api.cloudflare.com/client/v4/accounts/"+(Deno.env.get("CLOUDFLARE_ACCOUNT_ID")||"")+"/ai/v1/chat/completions",model:Deno.env.get("CLOUDFLARE_MODEL")||"@cf/meta/llama-3.3-70b-instruct-fp8-fast",timeout:20000},
    ...["z-ai/glm-5.3:free","google/gemma-4-26b-a4b-it:free"].map(m=>({name:"openrouter",key:cleanKey(Deno.env.get("OPENROUTER_API_KEY")),url:"https://openrouter.ai/api/v1/chat/completions",model:m,timeout:8000})),
  ].filter(p=>p.key&&(p.name!=="cloudflare"||Deno.env.get("CLOUDFLARE_ACCOUNT_ID")));
  if(!providers.length)return json(origin,503,{error:"not_configured"});
  let body:any;try{body=await req.json();}catch{return json(origin,400,{error:"bad_json"});}
  const post=String(body.post||"").slice(0,1000);
  const outLang=body.lang==="en"?"en":"zh";
  const langRule=outLang==="en"?"\nIMPORTANT: Write ALL generated text (reactions, ambient, dm, trending, choice, event) in natural English only. Keep resident names exactly as given in the name fields (Chinese names are identifiers), but no Chinese characters anywhere else. Hashtags in English.":"";

  if(body.mode==="ping"||body.mode==="diag"){
    const only=body.mode==="diag"?String(body.only||""):"";
    const errs:string[]=[];
    for(const p of orderProviders(providers)){
      if(only&&p.name!==only)continue;
      if(!only&&cooled(p.name)){errs.push(p.name+"_cooled");continue;}
      try{
        const res=await fetch(p.url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+p.key,"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
          body:JSON.stringify({model:p.model,messages:[{role:"user",content:'只输出JSON：{"ok":true,"say":"镇上信号通了"}'}],temperature:0.2,response_format:{type:"json_object"},max_tokens:800}),signal:AbortSignal.timeout(20000)});
        if(!res.ok){const d=(await res.text()).slice(0,200);errs.push(p.name+"_"+res.status+":"+d);markCool(p.name,p.name+"_"+res.status+":"+d);continue;}
        const data=await res.json();const text=data?.choices?.[0]?.message?.content||"";
        if(!text){errs.push(p.name+"_empty");continue;}
        return json(origin,200,{ok:true,say:text.slice(0,120),_provider:p.name,_model:p.model,_tier:modelTier(p.name,p.model),_errors:errs});
      }catch(e){const m=String(e).slice(0,200);errs.push(m);markCool(p.name,m);}
    }
    return json(origin,502,{ok:false,error:errs.join("|")||"ping_fail"});
  }

  if(body.mode==="translate"){
    const texts=(Array.isArray(body.texts)?body.texts:[]).slice(0,40).map((t:any)=>String(t).slice(0,3000));
    if(!texts.length)return json(origin,400,{error:"empty"});
    const tp=`Translate each Chinese text in the JSON array below into natural, fluent English. Rules: return ONLY a JSON array of strings, same length and same order. Translate everything including names of people (use pinyin or natural English), place names, hashtags (keep #), @handles (transliterate after @), bios and UI labels. Keep emoji, numbers, URLs and line breaks. No Chinese characters may remain in any output string. Keep tone and meaning; do not add explanations.
Input: ${JSON.stringify(texts)}`;
    const terrs:string[]=[];
    for(const p of orderProviders(providers)){
      if(cooled(p.name)){terrs.push(p.name+"_cooled");continue;}
      try{
        const res=await fetch(p.url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+p.key,"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
          body:JSON.stringify({model:p.model,messages:[{role:"user",content:tp}],temperature:0.2,max_tokens:6000}),
          signal:AbortSignal.timeout(30000)});
        if(!res.ok){const d=(await res.text()).slice(0,300);console.error("provider_fail",p.name,res.status,d);terrs.push(p.name+"_"+res.status+":"+d);markCool(p.name,p.name+"_"+res.status+":"+d);continue;}
        const data=await res.json();
        const text=data?.choices?.[0]?.message?.content||"";
        let raw=text.replace(/```json|```/g,"").trim();const a=raw.indexOf("{"),b=raw.lastIndexOf("}");if(a>=0&&b>a)raw=raw.slice(a,b+1);raw=raw.replace(/,\s*([}\]])/g,"$1");
      const parsed=JSON.parse(raw);
        const arr=Array.isArray(parsed)?parsed:(Array.isArray(parsed?.translations)?parsed.translations:null);
        if(!arr||arr.length!==texts.length){terrs.push(p.name+"_badlen");continue;}
        return json(origin,200,{translations:arr.map((t:any,i:number)=>String(t||texts[i])),_provider:p.name,_model:p.model,_tier:modelTier(p.name,p.model)});
      }catch(e){console.error("provider_error",p.name,String(e).slice(0,300));terrs.push(p.name+"_fail:"+String(e).slice(0,200));}
    }
    return json(origin,502,{error:terrs.join("|")||"translate_fail"});
  }

  // v181: 打开补齐（客户端）/ 服务端定时（cron 写云存档）
  if(body.mode==="townlive"||body.mode==="cron_tick"){
    if(body.mode==="cron_tick"){
      const secret=Deno.env.get("TOWN_CRON_SECRET")||"";
      if(!secret||req.headers.get("x-town-cron")!==secret)return json(origin,401,{error:"unauthorized"});
      const bjHour=new Date(Date.now()+8*3600_000).getUTCHours();
      const sbUrl=Deno.env.get("SUPABASE_URL")||"";
      let svc=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
      if(!svc){try{const ks=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}");svc=ks.default||Object.values(ks)[0]||"";}catch(_){}}
      if(!sbUrl||!svc)return json(origin,503,{error:"no_service"});
      const hdrs:any={"apikey":svc,"Content-Type":"application/json"};
      if(!svc.startsWith("sb_secret_"))hdrs["Authorization"]="Bearer "+svc;
      const r0=await fetch(sbUrl+"/rest/v1/parallel_saves?select=user_id,state,updated_at&order=updated_at.desc&limit=20",{headers:hdrs});
      if(!r0.ok)return json(origin,502,{error:"saves_"+r0.status});
      const rows=await r0.json();const now=Date.now();const results:any[]=[];
      for(const row of rows){
        const st=row.state||{};const w=TOWN_WORLDS[st.world]||TOWN_WORLDS.town;
        const lastLive=Number(st.townLiveAt)||0;
        const __names=new Set(w.residents.filter((r:any)=>!r.news).map((r:any)=>r.name));
        // v208: 服务端在整点后回补上一整点轮次(前端在线时按时点发,离线/被跳过由这里补齐,永不整轮丢失);
        // 按北京时间整点窗口数不同作者,不再用滚动1小时计数,也不再因townLiveAt太近整轮跳过。
        const __bjNow=now+8*3600_000,__hourStart=Math.floor(__bjNow/3600_000)*3600_000-8*3600_000;
        let __win:any=null,__needed=0,__doneAuthors=new Set<string>();
        for(const __back of [1,2]){
          const __ws=__hourStart-__back*3600_000,__we=__ws+3600_000;
          const __bjH=new Date(__ws+8*3600_000).getUTCHours();
          if(__bjH>=1&&__bjH<6)continue; // 凌晨1-6点小镇睡觉,不补
          const __authors=new Set<string>((Array.isArray(st.posts)?st.posts:[]).filter((p:any)=>p&&!p.mine&&!p.news&&__names.has(p.name)&&Number(p.at)>=__ws&&Number(p.at)<__we).map((p:any)=>p.name));
          const __need=hourlyTarget(__ws+1800_000)-__authors.size;
          if(__need>0){__win={start:__ws,end:__we,bjHour:__bjH};__needed=__need;__doneAuthors=__authors;break;}
        }
        if(!__win||__needed<=0){results.push({skip:"hourly_full",bjHour});continue;}
        if(now-(Date.parse(row.updated_at)||0)>30*86400_000){results.push({skip:"stale"});continue;}
        try{
          const hours=Math.min(24,Math.max(1,(now-(lastLive||Date.parse(row.updated_at)||now))/3600_000));
          const topics=pickTopics(Array.isArray(st.topicLog)?st.topicLog:[],Math.max(3,__needed),w.name+row.user_id);
          const news=await fetchNews();
          const __pool=w.residents.filter((r:any)=>r.news||!__doneAuthors.has(r.name));
          const __mention=mentionInfo(st,st.name,now);const bundle=await genBundle(providers,townPrompt(w.name,castOf(__pool,16,st),{name:st.name,persona:st.persona},st,hours,topics,news,__needed,__mention),__pool,__needed,__mention);
          stampPaper(bundle,news);bundle.topics=topics.map((t:any)=>t.key);bundle._news=news.map((n:any)=>n.title);if(bundle.paper){bundle.paperDate=bjToday().key;bundle.paperNo=(Number(body.state?.paperNo)||(1000+(Number(body.state?.day)||1)))+1;}
          let count=applyBundle(st,bundle,w.residents,now,50*60_000,__win);
          const __patch=async(state:any,updAt:string)=>{const u=await fetch(sbUrl+"/rest/v1/parallel_saves?user_id=eq."+row.user_id+"&updated_at=eq."+encodeURIComponent(updAt),
            {method:"PATCH",headers:{...hdrs,"Prefer":"return=representation"},body:JSON.stringify({state,device:"小镇自动",updated_at:new Date().toISOString()})});
            const txt=await u.text();let arr:any=[];try{arr=JSON.parse(txt);}catch(_){}
            return {ok:u.ok&&Array.isArray(arr)&&arr.length>0,status:u.status,detail:txt.slice(0,160)};};
          let __res=await __patch(st,row.updated_at);
          if(!__res.ok){ // 冲突重试:重读最新存档,把同一批动态合并进去再写,不整轮丢失
            const r1=await fetch(sbUrl+"/rest/v1/parallel_saves?select=state,updated_at&user_id=eq."+row.user_id,{headers:hdrs});
            const rows1=r1.ok?await r1.json():[];
            if(rows1.length){
              const fresh=rows1[0].state||{};
              const __authorsNow=new Set<string>((Array.isArray(fresh.posts)?fresh.posts:[]).filter((x:any)=>x&&!x.mine&&!x.news&&Number(x.at)>=__win.start&&Number(x.at)<__win.end).map((x:any)=>x.name));
              bundle.posts=(bundle.posts||[]).filter((x:any)=>!__authorsNow.has(x.name));
              if(bundle.posts.length){count=applyBundle(fresh,bundle,w.residents,Date.now(),50*60_000,__win);__res=await __patch(fresh,rows1[0].updated_at);}
              else __res={ok:true,status:200,detail:"already_full"};
            }
          }
          results.push(__res.ok?{ok:true,count,backfillHour:__win.bjHour,needed:__needed,fresh:bundle.fresh,provider:bundle._provider}:{skip:"conflict",status:__res.status,detail:__res.detail});
        }catch(e){results.push({error:String(e).slice(0,200)});}
      }
      return json(origin,200,{ok:true,results});
    }
    const w=TOWN_WORLDS[String(body.worldId||"town")]||TOWN_WORLDS.town;
    const residents=Array.isArray(body.residents)&&body.residents.length?body.residents.slice(0,16):w.residents;
    try{
      const __pc=Math.max(1,Math.min(4,Number(body.postCount)||hourlyTarget()));
      const topics=pickTopics(Array.isArray(body.state?.topicLog)?body.state.topicLog:[],Math.max(3,__pc),String(body.world||w.name));
      const news=await fetchNews();
      const __mention=(body.state?.mention&&body.state.mention.name)?body.state.mention:mentionInfo(body.state||{},body.player?.name);const bundle=await genBundle(providers,townPrompt(String(body.world||w.name).slice(0,30),residents,body.player||{},body.state||{},Number(body.hours)||3,topics,news,__pc,__mention),residents,__pc,__mention);
      stampPaper(bundle,news);bundle.topics=topics.map((t:any)=>t.key);bundle._news=news.map((n:any)=>n.title);if(bundle.paper){bundle.paperDate=bjToday().key;bundle.paperNo=(Number(body.state?.paperNo)||(1000+(Number(body.state?.day)||1)))+1;}
      return json(origin,200,{bundle,_provider:bundle._provider,_model:bundle._model,_tier:bundle._tier});
    }catch(e){return json(origin,502,{error:String(e).slice(0,300)});}
  }
  const ambientMode=body.mode==="ambient";
  const ambTopics=ambientMode?pickTopics(Array.isArray(body.topicLog)?body.topicLog:[],2,String(body.world||"")):[];
  const ambNews=ambientMode?await fetchNews():[];
  const chatMode=body.mode==="chat";
  const memory=(Array.isArray(body.memory)?body.memory.slice(-12):[]).join("；").slice(0,1200);
  const weather=String(body.weather||townClimate().text).slice(0,220);
  const risk=Number(body.risk)||0;
  if(!post&&!ambientMode&&!chatMode)return json(origin,400,{error:"empty"});
  const residents=Array.isArray(body.residents)?body.residents.slice(0,16):[];
  // v191 好友私聊:按居民职业与行业认知详细解答;群聊仍是短句接话
  const peerInfo=(chatMode&&body.peer&&body.peerInfo&&typeof body.peerInfo==="object")?body.peerInfo:null;
  const peerName=String(body.peer||"").slice(0,20);
  const peerResident=residents.find((r:any)=>r.name===peerName)||{};
  const dmPrompt=(chatMode&&peerName)?`你正在扮演中文小镇「${String(body.world||"小镇").slice(0,30)}」里的居民${peerName}，和玩家${String(body.player?.name||"玩家").slice(0,20)}（${String(body.player?.persona||"居民").slice(0,40)}）在微信里一对一私聊。只让${peerName}一个人回复。
你的档案：职业「${String(peerInfo?.role||peerResident.role||"居民").slice(0,40)}」，性格「${String(peerInfo?.trait||peerResident.trait||"").slice(0,80)}」${peerInfo?.bio?`，简介「${String(peerInfo.bio).slice(0,80)}」`:""}${peerInfo?.story?`，背景故事「${String(peerInfo.story).slice(0,300)}」`:""}。你和玩家的关系：${String(peerInfo?.bondLabel||"朋友").slice(0,10)}（好感${Number(peerInfo?.bond)||30}），越亲近越掏心窝子、越不藏私。
镇上其他居民（只能用这些名字，可推荐玩家去问更对口的人）：${residents.map((r:any)=>`${r.name}（${r.role}）`).join("；")}
小镇记忆（要延续这些事，别装作第一次见）：${memory}\n今日天气/节日：${weather}。${weatherRule()}\n聊天记录：${(Array.isArray(body.history)?body.history.slice(-10):[]).map((h:any)=>String(h).slice(0,400)).join("\n").slice(0,2500)}
玩家刚说：「${post}」
先判断玩家这句话属于哪一类，再按对应方式回复：
1) 问的是你本行、本专业的问题（你的职业每天打交道的事）：立刻调动你这个行业的真实认知详细解答，像老师傅带徒弟、像朋友掏经验。讲清：为什么会这样（原理/行内门道）、具体怎么做（分步骤、给数字和经验值、先后顺序）、容易踩的坑（行内人一眼看穿的外行误区）、结合你自己店里/工作里的真实例子。可以用换行分段、用「第一…第二…」或短句排开，200-550字，把问题真正答透，不要敷衍成一两句。最后反问一句确认玩家的具体情况，方便接着帮他细化。
2) 问的是和你职业沾边、或生活里能用上你经验的问题：从你的职业视角给实在建议，讲你行里的做法能怎么借鉴，100-300字，有具体细节。
3) 问的是完全超出你行业、你确实不懂的问题：老实说这不是你的本行，别硬编、别装懂；凭生活经验聊两句看法，再推荐镇上最对口的那位居民去问（说清他为什么懂），语气自然。
4) 只是闲聊、打招呼、聊心情家长里短：像真人微信聊天，口语短句，最多两三句、总共不超过80字，可带语气词和真正的emoji表情（如😂🌙☕，禁止用[哈欠]这种括号文字代替表情），会反问一句、会自然岔到日常话题；闲聊时绝不分段、绝不列条、绝不长篇大论，专业劲儿只留给正经提问。
共同要求：始终是${peerName}本人在说话——用你的性格口吻讲专业内容，带你职业的用词习惯和具体细节，不要变成客服腔、百科腔，不要说教，不要提及AI，不要自称AI助手。涉及健康医疗只给一般性生活建议、提醒不舒服去卫生所/医院当面看，不确诊不开药不报剂量；涉及钱和合同只讲经验和注意事项，不冒充专业人士下结论；危险或违法的事要劝阻并给正道办法。防复读：不得复述玩家原句，不得照抄聊天记录或小镇记忆里的现成句子，换角度换句式。禁用套话：我在听呢、说得好、这句话有点意思、记下来了、慢慢来、你辛苦了。
只输出 JSON：{"reactions":[{"name":"${peerName}","text":"回复（可含换行分段）","likes":0}],"repDelta":0,"fansDelta":0,"event":"","ambient":null,"dm":null,"trending":[],"choice":null}`+langRule:null;
  const chatPrompt=dmPrompt||(chatMode?`你正在扮演中文小镇「${String(body.world||"小镇").slice(0,30)}」里的居民，和玩家${String(body.player?.name||"玩家").slice(0,20)}（${String(body.player?.persona||"居民").slice(0,40)}）在微信里聊天。
居民名单（只能用这些名字）：${residents.map((r:any)=>`${r.name}（${r.org?r.org+"·":""}职业：${r.role}，性格：${r.trait}${r.duty?"，职责："+r.duty:""}）`).join("；")}
小镇记忆（要延续这些事，别装作第一次见）：${memory}\n今日天气/节日：${weather}。${weatherRule()}塌房风险 ${risk}%。\n聊天记录：${(Array.isArray(body.history)?body.history.slice(-10):[]).join("\n").slice(0,1500)}
玩家刚说：「${post}」
要求：让3-4位居民在群里接话。必须贴合每个人的职业和性格：卖花的聊花和节气，护士聊夜班和健康，屠户聊肉价，会计聊数字，小学生天真，老人念旧；谁被问到自己本行的问题，谁就多讲两句行内门道，其他人起哄补充。像真人微信聊天：口语、短句、可带语气词和真正的emoji表情（如😂🌙☕，禁止用[哈欠]这种括号文字代替表情）、会反问、会自然岔到家长里短/工作开心烦心/吃喝天气等别的日常话题、记得上文，不要客服腔，不要说教，不要提及AI。每条10-90字。防复读硬规则：不得复述玩家原句，不得照抄聊天记录或小镇记忆里的现成句子，不得重复自己或别人刚说过的话；每条必须换角度、换句式、换开头，带一个与职业/当下生活有关的具体细节。禁用套话：我在听呢、说得好、这句话有点意思、记下来了、慢慢来、你辛苦了。
只输出 JSON：{"reactions":[{"name":"居民名","text":"回复","likes":0}],"repDelta":0,"fansDelta":0,"event":"","ambient":null,"dm":null,"trending":[],"choice":null}`+langRule:null);
  const ambMention=ambientMode?((body.mention&&body.mention.name)?body.mention:mentionInfo({name:body.player?.name,posts:body.recentPosts||[],groupMsgs:body.recentGroup||[]},body.player?.name)):null;
  const prompt=chatPrompt||`你是一个中文社交模拟游戏「平行字间」的导演。世界：${String(body.world||"小镇").slice(0,30)}。
玩家：${String(body.player?.name||"玩家").slice(0,20)}，身份：${String(body.player?.persona||"居民").slice(0,40)}。当前声望 ${Number(body.rep)||50}/100，关注者 ${Number(body.fans)||0}。
居民名单（只能用这些名字回应，已按占比配额+久未露面排轮值，排前面的优先当本轮主角）：${residents.map((r:any)=>`${r.name}（${r.role}，${r.trait}${r.news?"，小报/爆料号":"，侧重点："+castFocus(r)}）`).join("；")}\n${SHARE_LINE}
小镇记忆（延续人物关系和未完的故事线，自然提起旧事）：${memory}\n今日天气/节日：${weather}。${weatherRule()}塌房风险 ${risk}%（高时小报更犀利、居民更敢质疑；低时更捧场）。\n最近对话：${(Array.isArray(body.history)?body.history.slice(-6):[]).join("\n").slice(0,1200)}
${ambientMode?'玩家没有发帖，这是小镇日常时刻，居民没事自己聊起来。本轮话题（两条动态/留言不要同题材）：\n'+topicLine(ambTopics)+'\n'+newsLine(ambNews)+'\n请让指定轮值居民「'+String(body.poster?.name||"名单排第一位的居民").slice(0,20)+'」主动发一条自己的动态（ambient.name 必须正是他/她，本小时轮到他/她发状态，不要换人），落在话题1上（聊自家家长里短、工作开心或烦心事、心情都可以，不要总围着玩家转）；'+playerContext({name:body.player?.name,persona:body.player?.persona,day:body.day,streak:body.streak,bonds:body.bondsObj||{},posts:body.recentPosts||[]},body.player||{})+'。'+mentionRule(ambMention,'ambient动态或reactions留言')+'其他居民留言互动，留言里自然岔到话题2或时事改编落到小镇的那件事，有共鸣有抬杠有吐槽。小报至多报道一次、也可以不出现。reactions 就是留言，ambient 是那条动态本身，dm/choice 给 null，repDelta/fansDelta 给 0 或小数值。':'玩家刚发了一条帖子：「'+post+'」'}
请生成 3-5 条居民回应，要像真实中文社交媒体评论：有捧场、有抬杠、有玩梗、有认真讨论，性格鲜明，每条 15-60 字，不要说教，不要提及你是AI。防复读硬规则：不得复述玩家原句，不得照抄最近对话/小镇记忆里的现成句子，几条回应之间不得同义改写、不得同开头；每条换角度、换句式，并带一个与该居民职业或当下生活有关的具体细节。禁用套话：我在听呢、说得好、这句话有点意思、记下来了、慢慢来、你辛苦了。ambient 和 dm 也遵守同一规则，不得与 reactions 互相复读。小报/爆料号可以发一条带标题感的报道帖放在最后，也可以不出现，不要每轮都报道。
同时根据帖子质量和话题性给出声望变化 repDelta（-8到+8整数）和关注者变化 fansDelta（-50到+300整数）。
另外生成：ambient 一条居民主动发的动态（聊自己的生活、工作、家里事或镇上话题；玩家刚发帖、reactions已在回应对方，这条动态不要再提玩家名字，带话题标签）；dm 一条某位居民私下发给玩家的私信（更亲近、更真实，可带小秘密或邀约）；trending 3个此刻小镇热搜词条（带#，题材彼此不同）；choice 一个戏剧抉择事件（约一半概率给出，否则null）：{"title":"事件标题","desc":"一句话描述","a":"选项A","b":"选项B","aRep":数字,"aFans":数字,"bRep":数字,"bFans":数字,"aResult":"选A后一句话结果","bResult":"选B后一句话结果"}。
只输出 JSON，不要代码块：{"reactions":[{"name":"居民名","text":"回应","likes":数字}],"repDelta":数字,"fansDelta":数字,"event":"一句话事件提示或空字符串","ambient":{"name":"居民名","text":"动态"},"dm":{"name":"居民名","text":"私信"},"trending":["#词条"],"choice":null}`+langRule;
  const errs:string[]=[];
  async function attempt(p:any){
    const res=await fetch(p.url,{method:"POST",
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+p.key,"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
      body:JSON.stringify({model:p.model,messages:[{role:"user",content:prompt}],temperature:0.85,response_format:{type:"json_object"},max_tokens:p.name==="megaseek"?5000:(p.name==="groq"?3000:((chatMode&&peerName)?2000:(chatMode?1000:2000)))}),
      signal:AbortSignal.timeout(p.timeout)});
    if(!res.ok){const d=(await res.text()).slice(0,200);throw new Error(p.name+"_"+res.status+":"+d);}
    const data=await res.json();
    const text=data?.choices?.[0]?.message?.content||"";
    let raw=text.replace(/```json|```/g,"").trim();const a=raw.indexOf("{"),b=raw.lastIndexOf("}");if(a>=0&&b>a)raw=raw.slice(a,b+1);raw=raw.replace(/,\s*([}\]])/g,"$1");
    const parsed=JSON.parse(raw);
    if(!Array.isArray(parsed.reactions)||!parsed.reactions.length)throw new Error(p.name+"_bad");
    if(ambientMode&&body.poster?.name&&parsed.ambient?.name!==body.poster.name)throw new Error(p.name+"_poster");
    if(ambientMode&&ambMention?.name&&outLang!=="en"){const mc=countMentions([parsed.ambient?.text,...(parsed.reactions||[]).map((r:any)=>r?.text)],ambMention.name);if(ambMention.due&&mc!==1)throw new Error(p.name+"_mention");if(!ambMention.due&&mc>0)throw new Error(p.name+"_mention");}
    const seen=new Set<string>();
    parsed.reactions=parsed.reactions.filter((r:any)=>{const key=String(r?.text||"").replace(/[\s，。！？、,.!?~～…·:：;；"'“”‘’]/g,"").toLowerCase();if(!key||seen.has(key))return false;seen.add(key);return true;});
    if(!parsed.reactions.length)throw new Error(p.name+"_dup");
    parsed._provider=p.name;parsed._model=p.model;parsed._tier=modelTier(p.name,p.model);
    return parsed;
  }
  const finish=(parsed:any)=>{if(errs.length)parsed._errors=errs;const q=errs.find((e:string)=>isQuotaErr(e)||/_503\b/.test(e));if(q)parsed._switchedFrom=q.split("_")[0];if(ambientMode){parsed.topic=ambTopics.map((t:any)=>t.key);parsed._news=ambNews.map((n:any)=>n.title);}return json(origin,200,parsed);};
  // v201 单轮有序自动切换 Gemini->Groq->DeepSeek->Lightning->... 额度/503/坏JSON立刻切下一个并熔断,不再两轮重试耗光前端60秒超时(Groq排后面永远轮不到)
  for(const p of orderProviders(providers)){
    if(cooled(p.name)){errs.push(p.name+"_cooled");continue;}
    try{return finish(await attempt(p));}
    catch(e){const m=String(e).slice(0,200);errs.push(m);markCool(p.name,m);}
  }
  return json(origin,502,{error:errs.join("|")||"ai_fail"});
});
