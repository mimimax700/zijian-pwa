// zijian-parallel: 平行字间 AI 居民（Lightning AI Model APIs，OpenAI 兼容）
const ALLOWED=new Set(["https://zijian.duckdns.org","https://mimimax700.github.io","http://localhost:8000"]);
function cors(o:string|null){return{"Access-Control-Allow-Origin":o&&ALLOWED.has(o)?o:"https://zijian.duckdns.org","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS",Vary:"Origin"};}
function json(o:string|null,s:number,b:unknown){return new Response(JSON.stringify(b),{status:s,headers:{...cors(o),"Content-Type":"application/json"}});}
function modelTier(provider:string,model:string){
  const m=model.toLowerCase();
  if(provider==="gemini"||m.includes("gemini"))return "Gemini 高档";
  if(provider==="cloudflare")return "Cloudflare 免费";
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
  return model.split("/").pop()?.replace(/:free$/,"")||provider;
}
const buckets=new Map<string,number[]>();
function cleanKey(k:string|undefined,megaseek=false){let v=(k||"").trim().replace(/^["']|["']$/g,"");if(megaseek){const m=v.match(/msk-[A-Za-z0-9_-]+/);if(m)v=m[0];}return v;}
// v198 Gemini额度用完自动切换:429/额度类错误熔断该provider一段时间,期间直接跳过走下一个,不再每轮重试烧时间
const coolUntil=new Map<string,number>();
function isQuotaErr(msg:string){return /_429\b|RESOURCE_EXHAUSTED|quota|exceeded|rate.?limit|too many requests/i.test(msg);}
function markCool(name:string,msg:string){let ms=0;if(isQuotaErr(msg)){const daily=/per.?day|daily|free_tier|GenerateRequestsPerDay/i.test(msg);ms=daily?6*3600_000:10*60_000;}else if(/_503\b|_502\b|high demand|overloaded/i.test(msg))ms=3*60_000;else if(/_402\b|_401\b|_403\b|insufficient|no credits|balance/i.test(msg))ms=6*3600_000;if(ms){coolUntil.set(name,Date.now()+ms);console.error("provider_cool",name,Math.round(ms/60000)+"m");}}
function cooled(name:string){return (coolUntil.get(name)||0)>Date.now();}
function orderProviders(providers:any[]){const R:any={gemini:0,zhipu:1,cloudflare:2,groq:3,megaseek:4,siliconflow:5,lightning:6,sambanova:7,modelscope:8,nvidia:9,cerebras:10,openrouter:11};return [...providers].sort((a,b)=>(R[a.name]??9)-(R[b.name]??9));}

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


// v216 每位居民匹配年龄与人生:年龄/当下阶段/高光/低谷/性格说话,与前端同一份数据
const LIFE:any={"沈掌柜":[52,"中年守店，女儿在省城读研，店里添了借阅角","三十岁盘下旧书店，把它做成镇上文化地标","妻子病逝后闭店半年，如今靠书和街坊慢慢撑回来","说话慢，爱引旧书句子，嘴硬心软"],"阿绣":[29,"花摊站稳，琢磨开间小花店，家里催婚催得紧","十八岁接花摊，靠一双巧手养活全家","外婆去世那年花摊差点关门，哭着扎完最后一束花","嘴快心热，爱起哄，消息灵通但不说破"],"老周":[68,"退休含饴，茶馆靠窗位是他的讲台","教书三十八年，学生遍布全镇，连镇长都挨过戒尺","老伴走后一度不出门，是学生轮流上门把他劝出来","讲道理爱引经据典，有点固执，耳朵背装听不见"],"小满":[27,"夜班护士，想考护师证，又怕熬夜伤身","五年夜班陪过上百个病人，收到过一墙感谢卡","刚上班时送走第一个病人，躲在楼梯间哭了一夜","温柔体贴，夜里话多，口袋里永远有糖"],"王屠户":[45,"摊子红火，儿子读高三，他比儿子还紧张","十八岁一刀成名，祖传手艺镇上无人不服","前几年猪价暴跌赔了大半积蓄，咬牙撑过来","嗓门大爱吹牛，心软，孤寡老人的肉不收钱"],"李婶":[56,"小卖部开了二十多年，孙子刚上小学","下岗后白手起家，小店成了街坊的情报站","丈夫早逝，一个人拉扯大两个孩子","什么都知道爱打听，口头禅是都是街坊急什么"],"小豆子":[9,"小学三年级，跟奶奶住，乘法口诀是天敌","运动会接力赛跑了第一，全班喊他名字","爸妈在外打工，过年没回来时躲被窝哭","天真问题多，说话蹦豆子，作业永远没写完"],"陈师傅":[58,"修车铺守了大半辈子，眼睛花了开始戴老花镜","年轻时是汽修厂八级工，手艺全县有名","厂子倒闭那年下岗，蹲在路边修自行车重新开始","话少手稳，爱听收音机，夸人只说还行"],"赵会计":[54,"镇政府老会计，女儿考上公务员是他的骄傲","经手的账三十年没出过一分差错","年轻时替人担保赔过钱，从此一分钱掰两半","精打细算爱算账，说话先报数字"],"刘大夫":[47,"卫生所顶梁柱，头发白了一半还在值夜班","放弃大医院回乡，救过镇上不少急症","刚回来时设备简陋，眼睁睁送走一位老人，自责多年","温和唠叨，处方最后永远写多喝热水早点睡"],"孙婆婆":[80,"巷口晒太阳，记性时好时坏，记得每个人的小名","年轻时是纺织厂劳模，织过半个镇的布","老伴走了十年，儿女在外，逢年过节最怕冷清","慈祥爱聊天，讲老故事能讲一下午"],"快递小哥阿强":[24,"跑快递六年，攒钱想开驿站接爸妈来镇上","十八岁出来闯，青石镇每条巷子闭眼能走","刚入行丢过包裹赔了一个月工资，差点放弃","风风火火，嗓门亮，帮老人拆包裹是常事"],"林镇长":[42,"调来三年，老街改造和卫生院扩建正收尾","汛期连夜转移低洼村户，无一人受伤","刚上任推项目被村民堵门，熬夜挨家解释","沉稳果断，先听民意再拍板，不说空话"],"周副镇长":[39,"管农业水利，灌溉渠修到最后一块田","守堤三夜保住千亩粮田","旱年跑断腿找水，被农户当面质疑","账算得细，鞋上总有泥，说话实在"],"小唐":[26,"考公回乡，窗口排队的人都认得她","把复杂表格做成一页纸指南，全县推广","刚上班被群众骂哭过，回家想辞职","耐心细致，政策讲得通俗，爱多问一句难处"],"老支书":[63,"当了二十年支书，准备交棒给年轻人","调解过上百起纠纷，村里大事都找他","征地那年被误解收好处，气得住进医院","说话慢但一句顶一句，威望高不摆谱"],"高警官":[35,"派出所骨干，女儿刚上幼儿园","端掉针对老人的诈骗团伙，挽回几十万","出警受过伤，妻子至今不让他值夜班","严谨热心，挨家教老人看陌生链接"],"交警小吴":[28,"校门口的荧光绿，雨天站岗最久","护送孩子过马路三年零事故","刚入职处理事故被家属推搡，忍着没还手","认真负责，手势比红绿灯还让人安心"],"网格员小芬":[33,"管三百多户，独居老人的药单都在手机里","暴雨夜挨户排查，转移独居老人","工作琐碎被家人嫌没出息，动摇过","脚勤嘴甜，谁家水管漏了她比物业先到"],"消防员阿亮":[26,"退伍进消防站，学校安全课最受欢迎","仓库火灾抱出被困的猫，上了县里新闻","第一次进火场腿软，出来吐了一地","勇敢利落，红头盔下总带着笑"],"环卫陈姨":[51,"扫老街十二年，天没亮扫完半条街","捡到钱包证件总送派出所，被评最美环卫工","丈夫生病那年白天扫街夜里陪护","勤快爽朗，笑声比扫帚声还响"],"银行小何":[25,"柜台后最有耐心，帮老人讲清养老金","拦下老人给骗子的转账，成了镇上新闻","刚上班数错钱赔过工资，哭着对账到半夜","细心温和，防诈提醒说了一遍又一遍"],"电工老马":[55,"干了三十年电工，暴雨夜爬杆是常事","大雪夜抢修保住全镇年夜饭的灯","高空作业摔伤过腰，阴雨天就疼","手稳话少，免费给独居老人换灯泡不留名"],"水管工大刘":[44,"一根扳手走遍全镇，儿子想学他的手艺","老房子水管图脑子里有一本，抢修从不误事","跟父亲学艺时被骂哭无数次，差点改行","实在，报价先说清，工具箱比人先到"],"包工头老郑":[49,"带几十号人盖卫生院扩建楼，天天盯钢筋","从小工干到工头，从不拖欠工人工资","工程款被拖那年借钱给工人发年薪","嗓门大安全帽不离头，最恨拖欠工资"],"厂长苏梅":[43,"食品厂站稳，琢磨新产品和电商渠道","接手濒临倒闭的厂，救活八十个岗位","刚接手时订单全丢，抵押房子发工资","干练果断，懂市场也懂车间，说话干脆"],"纺织工春兰":[31,"织机旁的巧手，夜校学服装设计","一眼看出布面瑕疵，厂里技术比武第一","十六岁进厂，夜班熬出胃病","手巧肯学，想做自己的牌子，眼里有光"],"质检员小洁":[27,"食品专业返乡，实验室里较真到底","拦下一批不合格原料，保住厂子招牌","刚来时被老工人嫌多事，孤立了半年","较真不让步，白大褂一穿谁的面子都不给"],"校长方老师":[46,"争取到新操场和图书角，守着镇上孩子","师范毕业回乡二十年，学生考出去一茬茬","学校生源流失最严重时，差点被撤并","温和坚定，校门口每天迎学生"],"语文老师小林":[29,"班里办漂流书角，留守儿童的作文多写鼓励","把课文讲成故事，学生语文成绩全县前列","刚教书被学生气哭，躲办公室抹眼泪","爱读书，批语写得长，说话轻声细语"],"数学老师老高":[50,"教了二十五年，带出好几个重点高中生","难题到他手里就变简单，板书工整如印刷","儿子叛逆期父子冷战两年，如今和好","逻辑强爱下象棋，和棋友较真"],"英语老师Emma":[28,"大城市回来，用英文歌短剧教口语","让镇上孩子敢开口，口语社团拿了县奖","刚来时学生听不懂她的课，挫败到想走","活泼发音漂亮，世界很大先从敢开口开始"],"体育老师大鹏":[34,"带校足球队拿过县冠军，盯体质比盯分数紧","体校毕业，哨子一吹全操场立正","运动员生涯因伤提前结束，消沉过一年","热血大嗓门，护学生像护崽"],"幼师桃桃":[24,"把废纸箱变成城堡，哭闹的孩子哄笑","手工一流，家长说把娃交给她最放心","刚入行被孩子咬过抓过，回家偷偷哭","甜美耐心，声音软，笑起来有酒窝"],"初中生小雨":[14,"父母在外打工跟爷爷住，成绩名列前茅","作文拿了县里一等奖，梦想考省城高中","想爸妈时写日记，写满了三个本子","安静好学，书包里总有一本课外书"],"初中生阿哲":[14,"机器人社团主力，拆了家里三台收音机","机器人比赛拿了市里二等奖","物理满分语文不及格，被班主任谈话","调皮聪明，手闲不住，嘴比脑子快"],"高中生子涵":[17,"每天五点半背单词，墙上贴着目标大学","镇上走出的学霸苗子，模考全县前十","高二成绩滑坡，躲厕所哭完继续刷题","自律目标明确，回镇上给学弟学妹讲方法"],"高中生浩然":[17,"读书打球两不误，教练班主任抢人","校队主力，县运会跳远冠军","脚踝受伤错过选拔，闷了整整一个暑假","阳光开朗，想考体育教育回来带孩子打球"],"院长郑大夫":[56,"主持卫生院扩建和远程会诊","小病不出镇是他这辈子的目标，干了三十年","扩建资金断档时四处求人，头发白了一半","儒雅沉稳，医术医德都好"],"外科医生沈青":[36,"省城历练后回乡，镇上第一台腹腔镜是她做的","手术台前最冷静，急诊处置果断","刚回乡设备跟不上，差点又走","冷静果断手稳心细，忙起来顾不上吃饭"],"儿科医生小白":[30,"口袋里常备贴纸，孩子见了不哭","半夜家长打电话咨询从不嫌烦","自己孩子生病时她在值班，愧疚至今","温柔有办法，听诊器上挂着小玩偶"],"药师老吴":[57,"药房干了大半辈子，闭眼能摸到药品","抓药从不出错，老人记不住吃法他就画图","年轻时配错过一次药，幸好及时发现，自责多年","严谨细致，用药交代三遍"],"救护司机老田":[48,"镇上到县医院的路开了上千遍","和时间赛跑，半夜出车从不抱怨","路上耽误过一次转运，至今开车更稳","沉稳路熟车稳，话不多"],"村医秀英":[45,"背着药箱走村串户二十年","谁家老人血压高她都记着，村里健康守门人","药箱磨得发亮，雨天摔进沟里爬起来继续走","朴实热心，脚步从没停"],"茶厂老板老谢":[51,"祖传炒茶，把散户茶农组织成合作社","一杯茶谈成一桩生意，春茶季整夜守锅边","茶价暴跌那年茶农堵门，他自掏腰包收购","懂茶懂行情，待人厚道，说话慢条斯理"],"裁缝阿珍":[38,"服装厂样品间离不开她，梦想开裁缝铺","一针一线都是功夫，版型研究透了","厂里效益差时半年没发全工资","手快心细，爱研究版型，话不多"],"电子工小敏":[22,"高中毕业进厂，白天打工晚上学电脑","流水线组装测试又快又准，想考技能证","刚进厂被线长骂哭，想过辞职回村","年轻肯学，不想一辈子在流水线"],"仓管老胡":[46,"当过兵，仓库管得像军营","电商大促夜带人连夜打包，库存记得清","转业回来找不到工作，摆过地摊","细致严谨，仓库里没有他找不到的货"],"货车司机英姐":[41,"夫妻轮流开车跑全国，车厢贴着女儿照片","方向盘握了十五年，长途不输任何人","高速上爆过胎，吓得手抖还得稳住方向","爽利干脆，路上再远心里有家就不累"],"电商小凯":[27,"大学毕业回乡开网店，直播间背景是茶园","把镇上特产卖上网，茶叶糕点土鸡蛋","刚开店三个月零单，差点放弃回城","脑子活懂流量，说话带网络梗"],"主播甜甜":[25,"从小卖部柜员转行主播，一场卖空新茶","镜头前笑容最甜，下播帮农户打包","刚直播没人看，对着空气讲了三小时","嘴甜反应快，亲和力强"],"厨师老范":[47,"红白喜事都请他掌勺，收了三个徒弟","拿手红烧肉清蒸鱼，讲究火候","学徒时被师傅骂了三年，偷学成才","手艺扎实，要求徒弟先学做人再学做菜"],"面馆老板娘":[44,"面馆开十八年，谁吃辣谁忌口都记得","一碗面暖了半条街，学生没带钱摆摆手","丈夫去世后一个人撑店，凌晨三点起揉面","热乎记性好认老客，笑声爽朗"],"烘焙师小麦":[28,"省城学烘焙回镇开店，桂花酒酿面包成网红","每天留几个面包给环卫工","开店头半年亏钱，靠口碑慢慢回本","文艺爱创新，把面包做成艺术品"],"理发师阿东":[36,"从学徒到开店十年，老年人理发半价","镇上人的头都归他管，懂造型","刚开店没客人，免费给老人剪头练手艺","话多手艺好，边剪边聊家常"],"药店小周":[26,"药学毕业，老人买药先问症状再推荐","从不乱推贵药，买药先问小周","刚工作被顾客误会推销，委屈哭过","细心耐心，熟悉常用药"],"五金店老赵":[53,"螺丝钉按型号分得清清楚楚","农机坏了半夜敲门他也开，镇上修东西先找他","年轻时开厂失败欠债，靠小店一点点还清","实在可靠，什么零件都有"],"修手机小磊":[27,"自学维修，换屏换电池明码标价","碎屏在他手里复活，老人不会用免费教半天","刚入行修坏过客户主板，赔钱又道歉","手巧报价透明，爱拆新款研究"],"摄影师娜娜":[30,"爷爷传下的照相馆改成小清新风格","每年免费给老人拍金婚照，定格笑脸","数码冲击下老照相馆差点关门","审美在线，耐心引导，笑容有感染力"],"房产中介小丽":[32,"哪套房采光好哪户急售她都清楚","帮人安家，卖房先卖良心不忽悠","楼市冷清时三个月没开单，靠兼职撑着","热情干练，房源门清"],"保险员大强":[39,"客户住院帮着跑手续，比亲戚还勤","以前跑销售，后来专做保险，出事第一个到场","刚做保险被亲戚躲着走，心里不是滋味","能说会道，理赔跑得勤"],"会计小慧":[29,"厂里几百号人工资算得明明白白","财经学校毕业，报表做得漂亮","刚入职算错工资被工人围着问，脸红到耳根","细致严谨，业余帮小店老板记账"],"律师方正":[37,"法学院毕业回乡，免费给农民工讨薪","镇上人的法律靠山，讲话有条理","第一个案子输了，整夜睡不着复盘","严谨正直，法律不该离普通人太远"],"种粮大户老根":[52,"承包三百亩地，无人机打药烘干机收粮","种地跟上时代，三百亩田的主心骨","大旱年绝收大半，坐在田埂上抽了一夜烟","憨厚懂农时，说话带土气"],"菜农桂花婶":[48,"五亩大棚四季有菜，饭店都订她的","天不亮摘菜上市，烂叶子一片不进筐","大棚被雪压塌那年，哭完借钱重建","勤快利落，菜种得水灵"],"果农老果":[55,"果园种了二十年，采摘季城里人排队","给贫困户免费供苗教技术","冰雹打落满园果子，一年白干","乐呵爱笑，嫁接手艺好"],"鱼塘主阿海":[43,"承包鱼塘还开垂钓区，汛期整夜守塘","塘边一站知鱼情，懂水性","鱼病暴发死了一塘鱼，赔得底朝天","沉稳寡言，看天看水说话"],"养蜂女小蜜":[29,"跟着花期转场，蜂蜜卖到网上","追着花开跑，胆大心细","被蜂蜇肿脸还坚持取蜜，吓坏家人","温柔坚韧，说蜜蜂最讲秩序人该学学"],"返乡青年阿飞":[31,"城里做运营五年，回来办生态农场研学","把城市经验带回村，老人从不看好到夸他","农场第一年亏钱，合伙人撤资","有想法敢尝试，点子一个接一个"],"退休干部王奶奶":[67,"广场舞领队，组织合唱队志愿服务","退休前是文化站站长，谁家有事都张罗","老伴走后大病一场，靠跳舞重新活过来","热心爽朗，组织活动一把好手"],"织毛衣的刘奶奶":[71,"给孙辈织毛衣，也给孤寡老人织围巾","年轻时纺织厂劳模，毛衣织了大半辈子","女儿远嫁，逢年过节守着电话","慈祥手不停，巷口晒太阳最爱"],"棋友老郭":[66,"茶馆下棋，输了能复盘一下午","棋盘前不认输，孙子是他的软肋","退休后一度觉得自己没用了，靠下棋找回来","爱棋脾气倔，要啥给孙子啥"],"宝妈小燕":[28,"辞职带娃一年，研究辅食早教","妈妈群里分享经验，帮了不少新手","产后抑郁过，靠妈妈群和家人走出来","温柔细致，把日子过成诗"],"建筑工老杨":[45,"省城工地干了十年，一年回两次家","钱都寄回家供孩子读书，视频里总说吃得好","工地受伤瞒着家里，养好才敢说","吃苦顾家，话不多，笑起来憨"],"少女小溪":[15,"跟奶奶相依为命，画画拿了县里奖","画里全是家乡山水，想画遍青石镇","爸妈在外打工，生日只有奶奶的长寿面","懂事安静，爱画画，心思细"],"木匠阿木":[34,"车祸后靠木作重新站起来，鲁班锁卖到网上","专注手艺精，手艺在希望就在","车祸后坐轮椅那两年，觉得人生完了","专注沉静，话少，作品说话"],"守庙老人":[74,"守庙四十年，每块碑文都讲得出","游客来了义务当讲解员，守着镇上最老建筑","老伴走后搬进庙边小屋，一守就是半辈子","淡泊记性好，说话慢悠悠"],"广播员秀兰":[49,"每天早晚两次广播，村里的闹钟","大喇叭里的亲切声音，播报准时","年轻时想当播音员没考上，回来播村广播","声音亮，天气预报失物招领政策通知"],"戏曲演员小凤":[33,"剧团台柱子，学校开戏曲社团","从小跟奶奶学戏，台上一站满堂彩","戏曲没人看时剧团差点解散，她坚持下来","身段好嗓子亮，怕这门艺断了"],"镇小报":[39,"创刊于一九八七年，油印小报搬到网上","标题夸张是祖传手艺，但从不造谣","纸媒衰落差点停刊，转型线上活过来","八卦记者标题党，专盯新鲜事"],"独孤行":[32,"十六岁仗剑出山，十年走遍大江南北","剑下从不杀无辜，江湖人人敬三分","师门被灭那夜，他在老槐树下坐了一夜","话少句句带锋，清明必回驿站"],"花掌柜":[38,"江南织造府小姐家道中落，从洗碗做到老板娘","账本记的不只是银子，还有江湖恩怨","初到边关被人欺负，咬牙站稳脚跟","八面玲珑消息最灵通，笑里藏刀"],"说书人老陈":[61,"祖上三代说书，一把折扇走天下","段子三分真七分编，听客都爱听","最大的遗憾没个徒弟，怕行当断在他手里","把什么事都编成段子，抑扬顿挫"],"小师妹":[17,"自幼峨眉山长大，第一次下山历练","轻功一流，偷吃厨房本事更一流","下山被骗过盘缠，饿了两天","天真活泼崇拜强者，看什么都新鲜"],"铁匠老吴":[50,"祖传打铁，他打的刀能吹毛断发","年轻时闯过江湖，后来在驿站安家","妻子病逝后铁锤停了半年","力气大脾气直，打铁和做人一样讲火候"],"采药女青儿":[23,"山里长大，认得上百种草药","救过不少受伤的江湖人","采药坠崖摔断腿，养了大半年","懂草药性子野，爱赤脚走山路"],"镖师赵四":[45,"押镖二十年从没丢过一趟镖","靠的不是武功是人情，江湖是人情世故","最险一趟镖兄弟折了两个，至今祭奠","走南闯北见识广，酒量好故事多"],"小乞丐阿七":[13,"自幼流落江湖被丐帮长老收留","驿站方圆百里消息没有他不知道的","冬天没饭吃差点冻死在桥洞","机灵鬼，梦想吃一顿不用讨的饱饭"],"县令大人":[41,"寒窗十年考中进士，外放青石县","满脑子圣贤书，治下全是江湖人","上任第一年案子堆积，被上司申斥","官腔十足怕事，能和稀泥绝不升堂"],"酒鬼老白":[58,"没人知道他从前做什么，酒量诗才惊人","清醒时一言不发，三杯下肚指点江山","有人说他曾是朝中大员，也有人说落第秀才","醉了就说真话，醒了装糊涂"],"江湖快报":[27,"江湖发行量最大的小报，快马信鸽传递","主编神龙见首不见尾，江湖事江湖报","曾因报错消息被江湖人追打","专报恩怨标题夸张"],"林晚晚":[20,"中文系才女，诗集自费印三百本送出二百九十九","文学社社长，梧桐叶落能在湖边坐一下午","投稿屡屡被拒，怀疑自己没才气","文艺爱写诗，有点小骄傲"],"大壮":[21,"体育特长生一米九，心思却细","篮球队队长，谁被欺负他第一个站出来","文化课软肋，恶补英语到深夜","憨直热血护短，失恋陪人喝奶茶"],"学霸君":[21,"年年国家奖学金，图书馆靠窗位写了他的名字","理性冷静，见不得知识被糟蹋","高中竞赛失利，与保送擦肩","爱纠正错误，不是不近人情"],"小喇叭":[20,"广播站台柱子，点歌寻物表白都经她的嘴","八卦灵通但从不传伤人的话","播错过名字闹笑话，被全校调侃","语速快，广播是用来温暖人的"],"食堂阿姨":[48,"食堂打饭十五年，认得全校学生口味","谁家境困难心里有数，勺子多抖一点肉","丈夫下岗那年她一个人撑家","手不抖的时候是天使，嗓门大心软"],"宿管大爷":[62,"退伍军人管宿舍像管军营","查寝严格学生怕他，半夜生病他背人往校医院跑","退伍后找不到方向，守宿舍守出感情","眼观六路，小屋里常备姜茶"],"电竞社阿凯":[21,"计算机系，电竞社创始人带队拿省赛冠军","熬夜冠军骚话多，绩点意外不差","带队输掉决赛，复盘到天亮","打游戏和写代码一样要动脑子"],"考研党小敏":[22,"二战考研，图书馆座位从早坐到晚","焦虑就背单词，一天三百个","一战落榜，哭完决定再来一年","不是非要考上，是不想让自己后悔"],"留学生杰克":[20,"美国交换生痴迷中国文化，中文磕磕绊绊敢说","最爱麻婆豆腐，最怕听力考试","刚来时听不懂课，躲宿舍想家","热情开朗，中文半吊子笑点多"],"保洁王姨":[52,"校园扫了十年地，见过表白吵架毕业痛哭","把学生丢的伞收着，下雨天放教学楼门口","女儿考上大学是她最大的骄傲","什么八卦都听过，心善话不多"],"梧桐校报":[18,"校报记者团出品，采编都是学生","食堂新菜社团招新学霸专访都在这儿","曾因报道食堂被约谈，坚持如实写","报道校园新鲜事标题吸睛"],"站姐小鱼":[24,"追星五年相机不离手，机场片场演唱会场场不落","修图手速全网闻名，控评文案信手拈来","偶像塌房传闻时她一夜没睡澄清","无条件支持，控评第一名"],"毒舌影评人":[39,"影评写了十年，骂过的烂片绕地球一圈","粉丝说他毒舌导演怕他三分，夸好片比谁都真诚","年轻时拍电影失败，转行写影评","犀利刻薄但说得有道理"],"经纪人王姐":[42,"带过三个顶流，行程表精确到分钟","危机公关做得不动声色，圈内人称王姐","带的第一位艺人解约，她赔了违约金","操心命句句为你好"],"对家粉丝":[22,"对家死忠粉，日常来串门挑刺","其实偷偷看你的剧，嘴上不承认","饭圈大战被挂过，学会了冷静","阴阳怪气专挑刺，恩怨门儿清"],"化妆师Lily":[31,"红毯妆造出自她手，谁熬夜一眼看穿","手巧知道所有素颜秘密，但守口如瓶","刚入行被明星助理使唤到哭","行规在心，话不多手稳"],"场务小刘":[26,"剧组最底层也最万能，搬道具喊群演买咖啡","梦想坐在导演椅上喊一声开始","跟组三个月没回家，女朋友分手","跑腿的什么都见过，机灵能吃苦"],"投资人钱总":[48,"投项目只看数据和回报，口头禅情怀不能当饭吃","不懂艺术但懂市场，投中过爆款","投砸过一部大制作，亏了几千万","只谈钱和数据，说话直来直去"],"老戏骨陈老师":[64,"演了四十年戏，国家一级演员","从不轧戏台词功底深厚，爱提携新人","年轻时跑龙套十年，无人问津","德高望重，见到肯用功的年轻人多教两句"],"综艺导演":[37,"爆款综艺制造机，剪辑手法出神入化","综艺精髓是反转，笑点要出其不意","第一档节目扑街，差点转行","爱搞事情，脑子转得快"],"路人粉小桃":[23,"谁红追谁，瓜田里的常客","不参与骂战，只负责快乐吃瓜","追的星塌房过两次，心态练出来了","墙头草，评论永远是哈哈哈哈"],"星光爆料":[15,"娱乐圈爆料号，消息真假参半标题惊悚","粉丝一边骂它一边蹲更新","曾因假爆料被告，学会了核实","狗仔标题党爱带节奏"]};
function lifeOf(r:any){const v=LIFE[r?.name];if(v)return {age:v[0],now:v[1],high:v[2],low:v[3],voice:v[4]};if(r?.age)return {age:r.age,now:r.now||'',high:r.high||'',low:r.low||'',voice:r.voice||''};return null;}
function lifeLine(r:any){const lf=lifeOf(r);if(!lf)return '';return `${lf.age}岁·${lf.now}；高光:${lf.high}；低谷:${lf.low}；性格说话:${lf.voice}`;}
// v259 居民像正常人运转:绝大多数日常,哲思讲道理极偶尔(用户:不要总是讲道理,讲上几次就行)
const INNER_RULE=`【像正常人过日子】居民就是真实世界里的正常人,每天忙自己的吃喝工作家常:上班干活、买菜做饭、孩子作业、老人身体、邻里闲聊、天气冷暖、挣钱花钱、开心烦心的小事。状态绝大多数(九成以上)就是这种具体日常,带职业和家里的细节,情绪藏在事情里——高兴就笑、委屈就嘟囔、生气就吐槽、想念就提一句,不用上升到道理。哲理句子、名人名言、人生感悟极偶尔才出现:大约十条状态里至多一条,很多轮一条都没有,连着几轮不出现完全正常;真出现时也只是顺口一句大白话的感慨(十几二十字),嵌在日常里,不单独成篇、不引经据典排场、不说教别人、不总结人生。严禁用「人生就是…」「生活教会我…」「日子是…不是…」这类讲道理句式收尾,不要鸡汤、不要金句腔;引用名言古诗更是难得一回,出处确定才署名,拿不准就不引。留言/群聊/私信同样以家常闲聊为主:接话、打趣、抬杠、问候、说自家事,不要动不动感慨人生。底线:小镇温暖宽容,生气委屈可以有,不骂人、不仇恨、不刻薄伤人;未成年只写学习玩耍家人。`;
// v250 居民之间互相转发收藏
const SOCIAL_RULE=`【互相转发收藏】居民之间也会像真人一样转发、收藏彼此的帖子:被某条日常说到心坎里、或实用经验帮上忙时,有人转发并带一句自己的感言(共鸣、想起自己的事、打趣、不同意但尊重),有人默默收藏(收藏者只报名字,偶尔在留言/群聊/私信里提一句「我收藏了谁那条」)。实用经验、老照片回忆、说到心坎里的家常最容易被转发收藏;普通日常偶尔也有,不要条条有人转发。转发者/收藏者不能是作者本人,同一条不要人人转发,感言要带这个人自己的情绪和生活,不要复读原帖。`;
function cleanSocial(obj:any,names:Set<string>,author:string){
  const seen=new Set<string>();const repostsBy:any[]=[];
  for(const r of (Array.isArray(obj?.repostsBy)?obj.repostsBy:[])){
    const n=String(r?.name||"");const t=String(r?.text||"").trim().slice(0,120);
    if(!names.has(n)||n===author||seen.has(n)||!t)continue;seen.add(n);repostsBy.push({name:n,text:t});if(repostsBy.length>=2)break;}
  const savesBy:string[]=[];
  for(const n0 of (Array.isArray(obj?.savesBy)?obj.savesBy:[])){
    const n=String(typeof n0==="string"?n0:n0?.name||"");
    if(!names.has(n)||n===author||savesBy.includes(n))continue;savesBy.push(n);if(savesBy.length>=4)break;}
  return {repostsBy,savesBy};}
const LIFE_RULE=`年龄与人生(每位居民都有匹配年龄的人生,靠文字活出来):每人按自己的年龄过日子——孩子聊作业玩耍和想爸妈,少年聊考试社团梦想和少年心事,青年聊工作攒钱婚恋和闯劲,中年聊孩子老人房贷生意和身体,老年聊健康回忆儿女和晒太阳;说话的语气、用词、关心点必须符合年龄,不许9岁孩子谈房贷、80岁婆婆聊电竞。每人都有高光时刻和低谷时期,但不要每条都自述身世:只在话题自然碰到时偶尔带出一句(翻老照片、遇到难处想起当年、被夸时小得意),让读者慢慢拼出这个人的一生;当下阶段要往前走(备考的临近考试、攒钱的接近目标、生病的慢慢好转),低谷里有人搭手、写出宽容友爱温暖,不渲染绝望。性格说话各有特色:按名单里的性格说话写,不要人人一个腔调。未成年居民只聊学习玩耍家人梦想,不写恋爱饮酒等成人话题。`;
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

// v214 居民时不时提到邻居:按最近居民动态/留言/群聊算节奏,久未提及才要求本轮自然提一次,刚提过则本轮不提,避免围着邻居转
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
// v220 居民称呼用户只用其自己的名字(留声/各自名字),绝不叫「玩家/用户」:提示词去玩家化+生成结果兜底替换
function normGender(v:any){return v==="male"||v==="female"?v:"";}
function normAge(v:any){const n=Math.floor(Number(v));return Number.isFinite(n)&&n>=6&&n<=100?n:null;}
function genderAgeOf(src:any){const g=normGender(src?.gender);const a=normAge(src?.age);return {gender:g,age:a,text:[g==="male"?"男性":g==="female"?"女性":"",a?a+"岁":""].filter(Boolean).join("，")};}
function fixPlayerWord(v:any,name:any,src:any=null):any{const n=String(name||"").trim()||"新邻居";const ga=genderAgeOf(src);
 if(typeof v==="string"){let x=v.replaceAll("@玩家","@"+n).replaceAll("玩家",n).replaceAll("@用户","@"+n);
  if(ga.gender){const bad=ga.gender==="male"?["丫头","姑娘","小姑娘","姐姐","妹妹"]:["小伙子","大哥","小哥","哥哥","弟弟"];
   bad.forEach(w=>{x=x.split(n+w).join(n);});
   x=ga.gender==="male"?x.split(n+"她").join(n+"他"):x.split(n+"他").join(n+"她");}
  return x;}
 if(Array.isArray(v))return v.map(x=>fixPlayerWord(x,n,src));
 if(v&&typeof v==="object"){for(const k of Object.keys(v))v[k]=fixPlayerWord(v[k],n,src);}return v;}
const NAME_RULE=(name:any,src:any=null)=>{const n=String(name||"").trim()||"新邻居";const ga=genderAgeOf(src);
 const gRule=ga.gender==="male"?`对方是男性${ga.age?"，"+ga.age+"岁":""}：代词用「他」，绝对禁止叫「丫头」「姑娘」「姐姐」「妹妹」等女性称呼。`
  :ga.gender==="female"?`对方是女性${ga.age?"，"+ga.age+"岁":""}：代词用「她」，绝对禁止叫「小伙子」「大哥」「哥哥」「弟弟」等男性称呼。`
  :`对方性别未填写：只用名字或「你」，不要猜性别，不要用「丫头/姑娘/小伙子/大哥」等带性别的称呼，代词也尽量避开。`;
 const aRule=ga.age?`称呼要合年龄（${ga.age}岁）：长辈居民可自然带叔/姨/哥/姐等辈分称呼，同辈直呼名字；不要把成年人叫成小朋友，也不要把孩子叫成叔叔阿姨。`:`年龄未填写：不要用叔/姨/小朋友等带年龄的称呼，直呼名字最稳妥。`;
 return `\n【称呼硬规则】镇上这位邻居的名字是「${n}」${ga.text?"（"+ga.text+"）":""}。居民提到/称呼对方只能用这个名字（或自然地用「你」），绝对禁止叫「玩家」「用户」「主人」等游戏/系统称呼，@对方也必须写 @${n}。${gRule}${aRule}`;};
/* v261 不要回复错对话:私信/群聊严格隔离——每位居民只知道自己和邻居的聊天记录、自己的生活、
   以及镇上公开动态;绝不把别的居民私下和邻居聊的话题/承诺当成自己说的接着聊。
   根源:全镇共享 memory 注入每个私信 + 大 bundle 里顺带生成 dm,模型把王屠户的排骨话题串到阿绣身上。
   修法:memory 按人过滤 + prompt 隔离硬规则 + 生成后串话校验(别人行当的卖家腔且本对话没提过 -> 打回换模型)。 */
const THREAD_RULE=(peerName:string,peerRole:string)=>`\n【对话隔离·硬规则】你就是${peerName}(${peerRole}),不是镇上任何其他人。这段对话里你只能依据:你和对方这段聊天记录、你自己的职业生活、镇上公开动态。别人私下和对方聊过什么、答应过对方什么,你不知道,绝对不许接着别人的话题往下聊,更不许把别人的行当、摊子、货物说成是你自己的(比如卖花的不能聊自己摊上的排骨肥肉,修手机的不能聊自己抓的药)。聊到镇上公开的事或别人的事,要自然交代来源(「我看王屠户发动态说…」「听街坊说…」),不能装作是你亲历/你答应的。开头不要用「客气啥/好嘞/没问题」这类接上文的腔调,除非你们这段聊天记录里真有上文。回复必须先接住对方刚说的那句;本对话、你的档案、你和对方的公开动态里从没出现过的具体吃食、物件、人名,不要一股脑冒出来当成你们聊过的事。`;
const TRADE_WORDS:[RegExp,string[]][]=[
 [/屠户|肉摊|卖肉/,["排骨","肥肉","瘦肉","猪肉","五花肉","里脊","猪蹄","下水","炸油","肉摊","割肉","剁肉","舌头筋"]],
 [/花店|卖花|花艺/,["洋甘菊","花束","插花","鲜花","玫瑰","百合","花篮","修花","剪花"]],
 [/修手机|手机维修/,["换屏","碎屏","主板","尾插","刷机","贴膜"]],
 [/药师|药房|中医/,["抓药","药方","煎药","中药","药剂","配药"]],
 [/医生|大夫|护士|卫生院/,["输液","打针","查房","夜班护士","急诊","住院"]],
 [/会计|出纳/,["做账","对账","报销单","发票","工资表"]],
 [/快递/,["派件","驿站取件","包裹","快递单"]],
 [/老师|教师|校长/,["批作业","备课","家长会","月考","班主任"]],
 [/厨师|饭馆|餐馆|小吃/,["后厨","颠勺","备菜","出餐","灶台"]],
 [/理发|发型/,["剪发","烫发","染发","推子"]],
 [/裁缝|缝纫/,["量尺寸","改裤脚","缝纫机","布料"]],
 [/电工/,["跳闸","配电箱","拉电线","电表"]],
 [/木匠/,["刨子","锯木","打柜子","榫卯"]],
];
function crossTalk(text:string,peerRole:string,contextText:string){
  const t=String(text||"");const ctx=String(contextText||"");
  for(const [roleRe,words] of TRADE_WORDS){
    if(roleRe.test(String(peerRole||"")))continue;
    const hits=words.filter(w=>t.includes(w));
    if(hits.length>=2&&!hits.some(w=>ctx.includes(w)))return hits.join("/");
  }
  return "";
}
/* v262 回复落地校验:一句话里冒出3个以上本对话/档案/公开动态里从没出现过的具体吃食物件人名,
   多半是串了别的对话的话题(如李婶回炉火砂锅汤+瓜子牛牛) -> 打回换模型重生成 */
const SPECIFIC_WORDS=["炉火","砂锅","瓜子","牛牛","排骨","肥肉","瘦肉","五花肉","饺子","包子","馒头","面条","豆腐","青菜","干果","茶叶","茶壶","暖贴","药箱","急救箱","硝酸甘油","洋甘菊","花束","手机","换屏","包裹","快递","作业","试卷","发票","工资","布料","裤脚","电表","跳闸","雪人","金币","星星","皇冠","螺君","婚礼","喜糖","红包","年货","春联","鞭炮","灯笼","被子","枕头","钥匙","雨伞","自行车","三轮车","拖拉机","水泵","大棚","种子","化肥","农药","渔网","鱼竿","棋盘","麻将","扑克","吉他","钢琴","画笔","宣纸","毛笔","砚台"];
function ungroundedSpecifics(text:string,contextText:string){
  const t=String(text||"");const ctx=String(contextText||"");
  const novel=SPECIFIC_WORDS.filter(w=>t.includes(w)&&!ctx.includes(w));
  return novel.length>=3?novel.join("/"):"";
}
function memoryForPeer(memory:any,peerName:string,playerName:any,allNames:string[]){
  const arr=Array.isArray(memory)?memory:String(memory||"").split("；");
  const others=(allNames||[]).filter(n=>n&&n!==peerName&&n!==playerName);
  /* v262 私信上下文只留与本人有关的记忆,全镇共享记忆一律不进私信 */
  return arr.map((x:any)=>String(x)).filter((x:string)=>x.trim()&&peerName&&x.includes(peerName)).slice(-8).join("；").slice(0,700);
}
function bundleTexts(b:any){const out:any[]=[];(b?.posts||[]).forEach((p:any)=>{out.push(p?.text);(p?.comments||[]).forEach((c:any)=>{out.push(c?.text);(c?.replies||[]).forEach((r:any)=>out.push(r?.text));});});(b?.paper?.comments||[]).forEach((c:any)=>{out.push(c?.text);(c?.replies||[]).forEach((r:any)=>out.push(r?.text));});(b?.cross?.comments||[]).forEach((c:any)=>{out.push(c?.text);(c?.replies||[]).forEach((r:any)=>out.push(r?.text));});(b?.group||[]).forEach((m:any)=>out.push(m?.text));return out;}
/* v225 居民在状态下彼此回复:留言下要有嵌套回复——作者本人回留言者,另一位居民也接留言者的话;
   清洗规则:留言者互不相同且不是作者本人,回复者不能回复自己,to 必须是正文实际称呼/回复的那个人,称呼第三人就填第三人,不在本楼就留空,文本去重。 */
/* v239 回复不能错人:正文称呼谁,to 就必须是谁。称呼的是本楼第三人就 @第三人;
   称呼的人不在本楼就去掉 @(to=""),绝不硬挂留言作者。 */
function nameVariants(name:string){const n=String(name||"").trim();const out=new Set<string>();if(!n)return[];out.add(n);
  if(n.includes("的"))out.add(n.split("的").pop()||"");
  if(n.length>=3)out.add(n.slice(-2));
  if(n.length>=5)out.add(n.slice(-3));
  return[...out].filter(v=>v.length>=2);}
function vocativeOf(text:string,candidates:string[],selfName:string){
  let t=String(text||"").trim().replace(/^@\S+\s*/,"");
  const hits=new Map<string,string>();
  for(const name of candidates){if(!name||name===selfName)continue;
    for(const v of nameVariants(name)){
      const esc=v.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
      const re=new RegExp("^(?:哎|嘿|喂|那个)?"+esc+"(?=[，,、：:！!？?\\s呀啊呢吧]|$)|^[^，。！？]{0,6}[，、]"+esc+"(?=[，,、：:！!？?\\s呀啊呢吧]|$)");
      if(re.test(t)){if(hits.has(v)&&hits.get(v)!==name)hits.set(v,"");else hits.set(v,name);}
    }}
  const vals=[...hits.values()].filter(Boolean);
  return vals.length===1?vals[0]:null;}
function fixReplyTo(r:any,commentName:string,participants:string[],allNames:string[]){
  const self=String(r?.name||"");const text=String(r?.text||"");
  const voc=vocativeOf(text,[...new Set([...participants,...allNames])],self);
  if(voc)return participants.includes(voc)?voc:"";
  const to=String(r?.to||"");
  if(to&&to!==self)return participants.includes(to)?to:"";
  return commentName&&commentName!==self?commentName:"";}
function cleanCrossComments(comments:any,names:Set<string>,authorName:string){
  const allowed=new Set(names);if(authorName)allowed.add(authorName);
  const participants=[...new Set([authorName,...(Array.isArray(comments)?comments:[]).flatMap((c:any)=>[String(c?.name||""),...(Array.isArray(c?.replies)?c.replies:[]).map((r:any)=>String(r?.name||""))])].filter(Boolean))];
  const seen=new Set<string>();const seenText=new Set<string>();const out:any[]=[];
  for(const c of (Array.isArray(comments)?comments:[])){
    const name=String(c?.name||"");const text=String(c?.text||"").trim().slice(0,200);
    if(!allowed.has(name)||name===authorName||seen.has(name)||!text||seenText.has(text))continue;
    seen.add(name);seenText.add(text);
    const replies:any[]=[];
    for(const r of (Array.isArray(c?.replies)?c.replies:[])){
      const rn=String(r?.name||"");const rt=String(r?.text||"").trim().slice(0,200);
      if(!allowed.has(rn)||rn===name||!rt||seenText.has(rt))continue;
      seenText.add(rt);replies.push({name:rn,to:fixReplyTo(r,name,participants,[...allowed]),text:rt});
      if(replies.length>=2)break;
    }
    out.push({name,text,likes:Number(c?.likes)||0,replies});
    if(out.length>=4)break;
  }
  return out;
}
function nestedStats(comments:any[],authorName:string){
  let total=0,authorReplies=0,thirdReplies=0;
  (comments||[]).forEach((c:any)=>(c.replies||[]).forEach((r:any)=>{total++;if(r.name===authorName)authorReplies++;else thirdReplies++;}));
  return {total,authorReplies,thirdReplies,commenters:(comments||[]).length};
}
/* v225 老状态补聊:挑最近一条居民动态(留言不多、嵌套回复还少),让居民们在它下面继续彼此回复 */
function crossTargetOf(state:any,residents:any[]){
  const names=new Set((residents||[]).filter((r:any)=>!r.news).map((r:any)=>r.name));
  const posts=(Array.isArray(state?.posts)?state.posts:[]).slice(-16).reverse();
  for(const p of posts){
    if(!p||p.mine||p.news||p.kind||!names.has(p.name)||!String(p.text||"").trim())continue;
    const comments=Array.isArray(p.comments)?p.comments:[];
    const nested=comments.reduce((a:number,c:any)=>a+(Array.isArray(c?.replies)?c.replies.length:0),0);
    if(comments.length>6||nested>=2)continue;
    return {id:p.id,name:p.name,text:String(p.text).slice(0,220),
      comments:comments.slice(-6).map((c:any)=>({name:c.name,text:String(c.text||"").slice(0,140),replies:(Array.isArray(c.replies)?c.replies:[]).map((r:any)=>({name:r.name,to:r.to||c.name,text:String(r.text||"").slice(0,140)}))}))};
  }
  return null;
}
const CROSS_RULE=(author:string)=>`【状态下彼此回复·硬规则】这条状态下面不能只有留言、没人接话:至少2条留言要带嵌套回复(replies),其中至少1条是状态作者「${author}」本人回复留言者,至少1条是另一位居民回复留言者(接梗、抬杠、补充、打趣都可以,像真实评论区居民互相聊起来)。留言者互不相同且不能是作者本人;回复者不能回复自己;replies 的 to 必须是正文实际称呼/回复的那个人:正文喊谁名字,to 就填谁;想跟本楼第三人说话就填第三人,绝不许正文喊甲、to 却填乙;每条留言和回复都要针对具体内容、口语有细节,不要只夸夸、不要复读原句。`;
function playerContext(state:any,player:any){
  const name=String(player?.name||state?.name||"新邻居").slice(0,20);
  const mine=(Array.isArray(state?.posts)?state.posts:[]).filter((p:any)=>p&&(p.mine||p.name===name)).slice(-2).map((p:any)=>String(p.text||"").slice(0,90)).filter(Boolean);
  const bonds=Object.entries(state?.bonds||{}).sort((a:any,b:any)=>Number(b[1])-Number(a[1])).slice(0,4).map(([n,v]:any)=>`${n}(好感${Math.round(Number(v)||0)})`).join("、");
  const ga=genderAgeOf(player?.gender||player?.age?player:state);const bits=[`邻居${name}（${String(player?.persona||state?.persona||"居民").slice(0,40)}${ga.text?"，"+ga.text:""}）已在镇上第${Math.max(1,Number(state?.day)||1)}天`];
  if(Number(state?.streak)>1)bits.push(`连续到访${Number(state.streak)}天`);
  if(bonds)bits.push(`与其最熟的居民:${bonds}`);
  if(mine.length)bits.push(`对方最近发过:${mine.map((t:string)=>`「${t}」`).join("；")}`);
  return bits.join("；");
}
function mentionRule(info:any,scope:string){
  const name=info?.name||"邻居";
  if(info?.due)return `\n【提到${name}·本轮必须】已经有一阵子没人在话题里提到${name}了。本轮${scope}里必须恰好有一处自然提到${name}（只提一次，不要每条都提）：可以是想起对方最近说过的话、路过对方常去的地方顺口念叨、做了好吃的想喊对方、拿对方的小习惯打趣、好奇对方今天在忙什么、把镇上新鲜事想讲给对方听。优先放在留言或群聊里接话，动态正文只有话题真和对方有关时才提；要像街坊邻里惦记一个真人，带具体细节，不要写成汇报、不要硬@、不要夸张表白。其他动态/留言/群聊继续聊居民自己的日子。`;
  return `\n【提到${name}·本轮克制】最近已经有人提到过${name}，本轮${scope}不要再提他的名字，居民先过自己的日子，避免所有人围着邻居转。`;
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

/* v221 好友主动闲聊:加了好友的居民时不时主动发私信找邻居聊天(真AI无模板)。
   节奏与前端一致:每2.5-5小时随机一位轮换,凌晨1-6点不打扰,已有未读不连环催,
   刚聊过45分钟内不打断,未成年居民不主动私聊。称呼只用邻居自己的名字,绝不叫「玩家」。 */
function nextFriendDmAt(from=Date.now()){let t=from+(2.5+Math.random()*2.5)*3600_000;const bjH=new Date(t+8*3600_000).getUTCHours();if(bjH>=1&&bjH<6)t+=(6-bjH)*3600_000+(10+Math.random()*50)*60_000;return Math.round(t);}
function friendDmPlan(state:any,residents:any[],now=Date.now()){
  const bjHour=new Date(now+8*3600_000).getUTCHours();
  if(bjHour>=1&&bjHour<6)return null;
  if(now<Number(state?.friendDmNext||0))return null;
  if(now-Number(state?.friendDmAt||0)<60*60_000)return null;
  const friends=Array.isArray(state?.friends)?state.friends:[];
  const cand=friends.map((n:any)=>residents.find((r:any)=>r.name===n)).filter((r:any)=>{
    if(!r||r.news)return false;
    const lf=lifeOf(r);if(lf&&lf.age<18)return false;
    if(Number(state?.dmUnread?.[r.name]||0)>0)return false;
    const arr=Array.isArray(state?.dms?.[r.name])?state.dms[r.name]:[];
    const last=arr[arr.length-1];
    if(last&&Number(last.at)&&now-Number(last.at)<45*60_000)return false;
    return true;
  });
  if(!cand.length)return null;
  const prefer=cand.find((r:any)=>r.name===state?.friendDmPrefer);if(prefer)return prefer;
  const dayNo=Math.floor((now+8*3600_000)/86400_000);
  const key=(r:any)=>{let h=dayNo;for(const ch of String(r.name))h=(h*31+ch.charCodeAt(0))>>>0;
    return (Number(state?.friendDmLast?.[r.name]||0))-(Number(state?.bonds?.[r.name]||0))*5*60_000+(h%1800)*1000;};
  return cand.sort((a:any,b:any)=>key(a)-key(b))[0];
}
function applyFriendDm(state:any,dm:any,now=Date.now()){
  if(!dm?.name||!String(dm.text||"").trim())return 0;
  if(Number(state.dmUnread?.[dm.name]||0)>0)return 0;
  state.dms=state.dms&&typeof state.dms==="object"?state.dms:{};
  const arr=Array.isArray(state.dms[dm.name])?state.dms[dm.name]:[];
  const text=String(dm.text).slice(0,300);
  if(arr.length&&arr[arr.length-1].text===text)return 0;
  if(arr.length&&arr[arr.length-1].proactive&&now-Number(arr[arr.length-1].at||0)<60_000)return 0;/* 同一分钟不连发两条主动私信 */
  arr.push({from:dm.name,text,at:now,proactive:true});
  state.dms[dm.name]=arr.slice(-200);
  state.dmUnread=state.dmUnread&&typeof state.dmUnread==="object"?state.dmUnread:{};
  state.dmUnread[dm.name]=(Number(state.dmUnread[dm.name])||0)+1;
  state.friendDmAt=now;
  state.friendDmLast=state.friendDmLast&&typeof state.friendDmLast==="object"?state.friendDmLast:{};
  state.friendDmLast[dm.name]=now;
  state.friendDmNext=nextFriendDmAt(now);
  if(state.friendDmPrefer===dm.name)state.friendDmPrefer="";
  state.savedAt=now;
  return 1;
}
function friendDmContext(state:any,playerName:any,peerName:string){
  const posts=Array.isArray(state?.posts)?state.posts:[];
  const mine=posts.filter((x:any)=>x&&(x.mine||x.name===playerName)).slice(-1)[0];
  const peerPost=posts.filter((x:any)=>x&&x.name===peerName).slice(-1)[0];
  const bits:string[]=[];
  if(mine?.text)bits.push(`${playerName}最近发过动态:「${String(mine.text).slice(0,90)}」`);
  if(peerPost?.text)bits.push(`你最近发过动态:「${String(peerPost.text).slice(0,90)}」`);
  return bits.join("；");
}
function friendDmPrompt(worldName:string,peer:any,info:any,player:any,history:string[],memory:string,weather:string,extra=""){
  const name=String(player?.name||"新邻居").slice(0,20);
  const bj=new Date(Date.now()+8*3600_000);const h=bj.getUTCHours();
  const when=h<6?"夜里":h<9?"早上":h<12?"上午":h<14?"中午":h<18?"下午":h<21?"傍晚":"夜里";
  const angles=["分享你今天刚发生的一件具体小事(工作/店里/家里),顺口问问对方今天怎么样","接上你们上次聊天里没聊完的话题,自然问一句后来怎么样了","邀对方做一件符合你职业和当下时节的小事(散步/赶集/喝茶/看花/下棋/尝新做的吃食),时间说得具体","因为今天的天气或吃喝想起对方,关心一句并聊聊你这边的应对","想起对方最近说过的话或发过的动态,带着你的感受来聊两句","你工作或生活里有个小进展/小烦恼,想听听对方的看法","家里或店里刚有个新鲜事/笑话,第一个想讲给对方听","节气节日临近,聊聊你家的准备,问问对方怎么过"];
  let seed=Math.floor((Date.now()+8*3600_000)/3600_000);for(const ch of String(peer.name))seed=(seed*31+ch.charCodeAt(0))>>>0;
  const angle=angles[seed%angles.length];
  const hist=(history||[]).slice(-8).join("\n").slice(0,1800);
  return `你正在扮演中文小镇「${String(worldName||"小镇").slice(0,30)}」里的居民${peer.name},和邻居${name}(${String(player?.persona||"居民").slice(0,40)}${genderAgeOf(player).text?"，"+genderAgeOf(player).text:""})是已经加上好友的朋友。现在北京时间${bj.getUTCMonth()+1}月${bj.getUTCDate()}日${when}${h}点左右,你主动发一条微信私信找${name}闲聊——不是回复他,是你先开口。
你的档案:职业「${String(info?.role||peer.role||"居民").slice(0,40)}」,人生「${lifeLine(info?.age?info:peer)}」${info?.bio?`,简介「${String(info.bio).slice(0,80)}」`:""}${info?.story?`,背景故事「${String(info.story).slice(0,260)}」`:""}。你和${name}的关系:${String(info?.bondLabel||"朋友").slice(0,10)}(好感${Number(info?.bond)||30}),越亲近越随意掏心窝子,刚认识就客气一点但别生分。
小镇记忆(延续这些事,别装第一次见):${memory}
今日天气:${weather}。${weatherRule()}
${LIFE_RULE}${INNER_RULE}${SOCIAL_RULE}${THREAD_RULE(peer.name,String(info?.role||peer.role||"居民"))}${extra?`\n近况:${extra}`:""}
${hist?`你们最近的聊天记录:\n${hist}`:`你们刚加上好友,还没聊过天:自然打个招呼,带一句你是谁/在忙什么,再聊个具体小事,不要客套模板。`}
这次开口的角度:${angle}。只选这一个角度,落到一个具体细节上(你职业/家里/当下生活里的真东西),不要泛泛而谈。
要求:像真人朋友主动发微信,口语短句,15-90字,一两句,可带一个真正的emoji表情。结尾多半留一个好回的问题或话头,让对方愿意接话。开头每次换花样,禁止用「在吗」「好久不见」「你好呀」开头,禁止客服腔/说教/查户口式连环问,禁止提AI/系统/好感数值,禁止复述聊天记录原句,禁用套话:我在听呢、说得好、慢慢来、你辛苦了。称呼对方用名字「${name}」或自然用「你」。涉及健康/钱/法律只聊生活感受,不下专业结论。
只输出JSON:{"dm":{"name":"${peer.name}","text":"主动私信"},"reactions":[{"name":"${peer.name}","text":"同上","likes":0}],"repDelta":0,"fansDelta":0,"event":"","ambient":null,"trending":[],"choice":null}`;
}
async function genFriendDm(providers:any[],prompt:string,peerName:string,playerName:any,gaSrc:any=null,peerRole="",ctxText=""){
  const errs:string[]=[];
  for(const p of orderProviders(providers)){
    if(cooled(p.name)){errs.push(p.name+"_cooled");continue;}
    try{
      const res=await fetch(p.url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+p.key,"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
        body:JSON.stringify({model:p.model,messages:[{role:"user",content:prompt}],temperature:0.9,...(p.name==="cloudflare"?{}:{response_format:{type:"json_object"}}),max_tokens:800}),signal:AbortSignal.timeout(p.timeout)});
      if(!res.ok)throw new Error(p.name+"_"+res.status+":"+(await res.text()).slice(0,160));
      const data=await res.json();const text=data?.choices?.[0]?.message?.content||"";
      let raw=text.replace(/```json|```/g,"").trim();const a=raw.indexOf("{"),bb=raw.lastIndexOf("}");if(a>=0&&bb>a)raw=raw.slice(a,bb+1);raw=raw.replace(/,\s*([}\]])/g,"$1");
      const parsed=fixPlayerWord(JSON.parse(raw),playerName,gaSrc);
      const dm=parsed?.dm?.text?parsed.dm:(parsed?.reactions||[]).find((x:any)=>x?.name===peerName);
      if(!dm||!String(dm.text||"").trim())throw new Error(p.name+"_baddm");
      const __xt=crossTalk(String(dm.text),peerRole,ctxText);if(__xt)throw new Error(p.name+"_crosstalk:"+__xt);
      return {name:peerName,text:String(dm.text).slice(0,300),_provider:p.name,_model:p.model,_tier:modelTier(p.name,p.model)};
    }catch(e){const m=String(e).slice(0,160);errs.push(m);markCool(p.name,m);}
  }
  throw new Error(errs.join("|")||"friend_dm_fail");
}

function townPrompt(worldName:string,residents:any[],player:any,state:any,hours:number,topics:any[]=[],news:any[]=[],postCount=hourlyTarget(),mention:any=null,friendDm:any=null){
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
  const dmHist=friendDm?((Array.isArray(state?.dms?.[friendDm.name])?state.dms[friendDm.name]:[]).slice(-6).map((m:any)=>`${m.from}：${String(m.text||"").slice(0,80)}`).join("\n")):"";if(friendDm)friendDm._hist=dmHist;
  const crossT=crossTargetOf(state,residents);
  const crossRule=crossT?`\n3b) cross:镇上还有一条之前的居民动态下面没聊热闹——作者「${crossT.name}」:「${crossT.text}」${crossT.comments.length?`,已有留言:${crossT.comments.map((c:any)=>`${c.name}「${c.text}」`).join("；")}`:",还没有留言"}。请让居民们在这条老状态下面继续彼此回复:新加2条留言(留言者互不相同、不能是作者本人、不要重复已有留言),至少2条嵌套回复,其中至少1条是作者「${crossT.name}」本人回复留言者、至少1条是另一位居民回复留言者;cross.postId 必须原样填 ${JSON.stringify(crossT.id)}。`:`\n3b) cross 必须给 null(本轮没有需要补聊的老状态)。`;
  const dmRule=false?`\n6) dm:好友${friendDm.name}(${friendDm.role})主动给邻居${player?.name||"新邻居"}发一条私信闲聊——他们已经是好友,这是${friendDm.name}先开口,不是回复。${dmHist?`他们最近聊过:\n${dmHist}\n可以接上次话题,也可以自然开新话题。`:"他们刚加上好友还没聊过,自然打招呼带个具体小事。"}内容落到${friendDm.name}今天的具体小事/邀约/关心上,15-90字口语短句,结尾留个好回的问题;禁止「在吗/好久不见/你好呀」开头,称呼对方用名字或「你」。dm.name 必须正是「${friendDm.name}」。【对话隔离】这条私信只能聊${friendDm.name}自己的生活和你们俩聊过的话,绝不许把本轮其他居民动态/群聊里的话题、货物、承诺搬进这条私信当成${friendDm.name}自己的事接着聊,别人的行当绝不能安到${friendDm.name}身上。`:`\n6) dm 必须给 null(本轮没有好友主动私信)。`;
  const paperRule=paperDue?`\n另外今天的「${paperName}」还没出刊，必须生成今日一期 paper（每天只出一期，本周五主题轮流、今天主题「${th.name}」）：title 是小镇版头条标题；text 全文350-550字，第一行写「【${paperName} · 第${paperNo}期 · ${today.label} · 本周主题：${th.name}】」，然后分四栏、每栏小标题加冒号：头条·时事小镇版（${proto?`以真实新闻「${proto.title}」为原型`:"只写小镇自己的事，不编现实新闻"}，写成青石镇正在发生的事，围绕小镇展开：具体居民/机构/店铺/街巷、连锁影响、镇上应对，不编标题外数字人名）、本周主题（紧扣「${th.name}」：${th.focus}，让2-3位相关居民出场表态或行动，与头条互相呼应）、街坊（家长里短一件小事；不要为了提邻居硬提，只有与本轮话题自然相关时才可顺带提邻居一次）、生活（天气吃喝健康出行提醒）。语气像镇上小报，标题感强但不造谣，最后一行署「本报记者」，不要自己写新闻来源行。paper 头条不要和 posts 完全重复。paper 还要带 comments:2-3位居民在小报下面留言讨论头条,至少1条留言有嵌套回复(另一位居民回复留言者,小报记者也可以回一句),留言者互不相同。`:`\n今天的「${paperName}」已经出过刊了，paper 必须给 null，不要再出一期。`;
  return `你是中文社交模拟「平行字间」的导演。世界「${worldName}」，现在北京时间${when}。邻居${player?.name||"新邻居"}（${player?.persona||"居民"}）不在线约${Math.max(1,Math.round(hours))}小时，小镇照常生活、自己热闹。
居民名单（只能用这些名字）：${residents.map((r:any)=>`${r.name}（${r.org?r.org+"·":""}${r.role}，${lifeLine(r)}${r.duty?"，职责："+r.duty:""}${r.news?"，小报":"，侧重点："+castFocus(r)}）`).join("；")}\n${SHARE_LINE}\n轮值规则：居民名单已按占比配额+久未露面排好轮值顺序，排在前面的本轮优先当主角发帖，同一人不要连续两轮当主角；${postCount}条动态作者必须互不相同、来自${postCount}个不同类别，群聊至少4个不同类别，留言跨类别接话（如学校的事有家长、商铺的人插话）。每人只聊自己侧重点里的具体小事，偶尔岔到家里。\n小镇世界观：青石镇是完整乡镇，有镇政府、派出所、学校、卫生院、工厂企业、商铺、农田和社区。每位居民各司其职，按自己的机构职责推动剧情：政府发通知办实事、学校开学考试、医院义诊急诊、工厂订单生产、商铺经营、农户看天吃饭、学生上学、老人带娃。事件要跨机构连锁（如暴雨→交警疏导+电工抢修+学校停课通知+小报报道），不要所有人只围着邻居转；居民先过自己的日子，再与邻居产生交集。
${weatherRule()}\n${LIFE_RULE}${INNER_RULE}${SOCIAL_RULE}${NAME_RULE(player?.name||state?.name,player?.gender||player?.age?player:state)}\n${playerContext(state,player)}。${mentionRule(mInfo,"posts的动态/留言或group群聊")}
小镇记忆：${memory}
当前热搜：${trending}
最近动态：\n${posts}\n大群最近：\n${group}
本轮话题（必须换着聊，禁止只围着一件新鲜事打转，也禁止和最近动态同题材）：
${topicLine(topics)}
${newsLine(news)}
任务：生成这一段时间居民自己发生的生活，话题要杂、要像真人过日子：${paperRule}
1) fresh：一句话概括本轮最值得记的一件小事（可以是时事改编落到小镇的那件事，也可以是家长里短）；
2) posts：${postCount}条居民动态，分别落在上面${postCount}个不同话题上、作者互不相同且来自${postCount}个不同类别（全部必须是普通居民按各自侧重点聊自家/工作/心情，小报只出 paper 不占 posts 名额，不要报道同一件事；全部以正常人的具体日常为主(吃喝工作家常情绪小事),本轮不要专门安排哲思/名言/感悟帖——那种大约十条状态里至多一条,本轮没有完全正常;至多顺口带一句大白话感慨,严禁讲道理收尾；若用了时事改编，只让其中1条或群聊承接，其余聊完全无关的生活话题），每条带恰好2条留言(第一条由动态作者本人嵌套回复,第二条由另一位居民嵌套回复)，且每条动态下面居民必须彼此回复：至少2条留言带嵌套回复（replies），其中至少1条是动态作者本人回复留言者、至少1条是另一位居民回复留言者（接梗、抬杠、补充、打趣，像真实评论区聊起来）；留言者互不相同且不能是作者本人，回复者不能回复自己，replies 的 to 必须是正文实际称呼/回复的那个人(正文喊谁填谁,喊第三人填第三人,绝不张冠李戴)。留言贴合职业性格、口语、有具体细节，有开心有烦心，不要全是夸夸；每条动态再带 repostsBy(0-2位居民转发+一句感言,普通日常可以0位转发)和 savesBy(0-3位收藏的居民名,多数日常0-1位即可),转发收藏者不能是作者本人；
3) group：大群里4-5条居民群聊，至少4个不同类别的人，互相@接话，先聊其中一个话题、自然岔到另一个话题或时事改编那件事，有人起哄有人认真有人吐槽自家事；提到邻居只按上面的节奏规则来，不要每条都提；
${crossRule}\n4) trending：3个热搜词条带#，分别来自不同话题，不要三个都围着同一件事；5) memory：一句值得记住的后续（记人物和事，不要记话题名）。${dmRule}
防复读：不得照抄最近动态/群聊原句，不得同义改写，不得同开头；禁用套话：我在听呢、说得好、慢慢来、你辛苦了。不要提AI。
只输出JSON：{"fresh":"...","paper":{"title":"头条标题","text":"小报全文","comments":[{"name":"居民名","text":"留言","replies":[{"name":"居民名","to":"正文实际称呼的人","text":"回复"}]}]}或null,"posts":[{"name":"居民名","text":"动态","repostsBy":[{"name":"居民名","text":"转发感言"}],"savesBy":["居民名"],"comments":[{"name":"居民名","text":"留言","replies":[{"name":"居民名","to":"正文实际称呼的人","text":"回复"}]}]}],"group":[{"name":"居民名","text":"群聊"}],"cross":{"postId":老状态id,"comments":[{"name":"居民名","text":"留言","replies":[{"name":"居民名","to":"正文实际称呼的人","text":"回复"}]}]}或null,"trending":["#词条"],"memory":"...","dm":{"name":"好友名","text":"主动私信"}或null}`;
}
function stampPaper(bundle:any,news:any[]){if(!bundle?.paper)return bundle;const proto=pickPaperNews(news||[]);const th=paperTheme();bundle.paperTheme=th.name;if(proto){bundle.paperSource={src:proto.src,title:proto.title,pub:proto.pub||"",link:proto.link||""};const line=`\n现实原型：[${proto.src}]《${proto.title}》——真实世界新闻，小镇版围绕青石镇展开。`;if(!String(bundle.paper.text).includes("现实原型："))bundle.paper.text=String(bundle.paper.text).replace(/\s*本报记者\s*$/,"")+line+"\n本报记者";}return bundle;}
function validBundle(b:any,residents:any[],postCount=4,mention:any=null,friendDm:any=null,crossT:any=null){
  const names=new Set(residents.map((r:any)=>r.name));
  if(!b||!Array.isArray(b.posts)||!b.posts.length||!Array.isArray(b.group)||!b.group.length)return false;
  const __seen=new Set<string>();b.posts=b.posts.filter((p:any)=>{if(!names.has(p?.name)||!String(p?.text||"").trim()||__seen.has(p.name))return false;__seen.add(p.name);return true;}).slice(0,Math.max(1,Math.min(4,postCount)));
  b.group=b.group.filter((m:any)=>names.has(m?.name)&&String(m?.text||"").trim()).slice(0,6);
  b.posts.forEach((p:any)=>{p.text=String(p.text).slice(0,300);p.comments=cleanCrossComments(p.comments,names,p.name).slice(0,3);const __so=cleanSocial(p,names,p.name);p.repostsBy=__so.repostsBy;p.savesBy=__so.savesBy;});
  /* v226 嵌套互回是质量分不是生死线:结构完美优先,但不完美也先保住真实动态,不能整轮丢弃导致小镇停发 */
  b._nestedOk=b.posts.filter((p:any)=>{const st=nestedStats(p.comments,p.name);return st.commenters>=2&&st.total>=2&&st.authorReplies>=1&&st.thirdReplies>=1;}).length;
  /* v225 老状态补聊:只认计划内的那条,结构不合格就丢弃 cross,不拖垮整轮 */
  if(crossT&&b.cross&&String(b.cross.postId)===String(crossT.id)){
    const cc=cleanCrossComments(b.cross.comments,names,crossT.name).slice(0,3);
    const cst=nestedStats(cc,crossT.name);
    b.cross=(cc.length>=1&&cst.total>=1)?{postId:crossT.id,comments:cc}:null;
  }else b.cross=null;
  b.group=b.group.map((m:any)=>({name:m.name,text:String(m.text).slice(0,200)}));
  b.trending=(Array.isArray(b.trending)?b.trending:[]).map((t:any)=>String(t).slice(0,40)).filter(Boolean).slice(0,4);
  b.fresh=String(b.fresh||"").slice(0,80);b.memory=String(b.memory||"").slice(0,160);
  b.paper=(b.paper&&String(b.paper.text||"").trim().length>80)?{title:String(b.paper.title||"").slice(0,80),text:String(b.paper.text).slice(0,1200),comments:cleanCrossComments(b.paper.comments,names,residents.find((r:any)=>r.news)?.name||"镇小报").slice(0,3)}:null;
  /* v221 好友主动私信:只认计划内的那位好友,写错人/没写就丢弃,不拖垮整轮动态 */
  b.dm=null;/* v262 主动私信绝不在大轮次里顺带生成,只走独立隔离生成 */
  if(!(b.posts.length>=1&&b.group.length>=1))return false;
  /* v226 提及节奏同样只计分:多提/没提不整轮作废,下一轮节奏自然修正 */
  b._mentionCount=mention?.name?countMentions(bundleTexts(b),mention.name):0;
  b._mentionOk=!mention?.name||(mention.due?b._mentionCount===1:b._mentionCount===0);
  b._score=b.posts.length*10+(b._nestedOk||0)*4+Math.min(6,b.group.length)+(b._mentionOk?3:0)+(b.paper?4:0)+(b.cross?2:0)+(b.dm?2:0);
  b._perfect=b.posts.length>=Math.min(3,Math.max(1,postCount))&&b.group.length>=2&&(b._nestedOk||0)>=b.posts.length&&b._mentionOk;
  return true;
}
async function genBundle(providers:any[],prompt:string,residents:any[],postCount=4,mention:any=null,friendDm:any=null,crossT:any=null,gaSrc:any=null){
  const errs:string[]=[];
  async function att(p:any){
    const res=await fetch(p.url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+p.key,"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
      body:JSON.stringify({model:p.model,messages:[{role:"user",content:prompt}],temperature:0.9,...((p.name==="groq"||p.name==="cloudflare")?{}:{response_format:{type:"json_object"}}),max_tokens:7000}),signal:AbortSignal.timeout(p.timeout+8000)});
    if(!res.ok)throw new Error(p.name+"_"+res.status+":"+(await res.text()).slice(0,160));
    const data=await res.json();const text=data?.choices?.[0]?.message?.content||"";
    let raw=text.replace(/```json|```/g,"").trim();const a=raw.indexOf("{"),bb=raw.lastIndexOf("}");if(a>=0&&bb>a)raw=raw.slice(a,bb+1);raw=raw.replace(/,\s*([}\]])/g,"$1");
    const parsed=fixPlayerWord(JSON.parse(raw),mention?.name,gaSrc);
    if(!validBundle(parsed,residents,postCount,mention,friendDm,crossT))throw new Error(p.name+"_badbundle");
    parsed._provider=p.name;parsed._model=p.model;parsed._tier=modelTier(p.name,p.model);return parsed;
  }
  // v226 有序切换但保底:完美包立即用;不完美先留作最佳候选,最多再试3家,仍无完美就用最佳真实包,
  // 绝不因嵌套/提及差一点把整轮动态丢掉(2026-12-27晨小镇停发根因)。部分包由下个10分钟回补补齐人数。
  let best:any=null,tried=0;
  for(const p of orderProviders(providers)){
    if(cooled(p.name)){errs.push(p.name+"_cooled");continue;}
    if(tried>=4)break;
    tried++;
    try{const r=await att(p);
      if(!best||(r._score||0)>(best._score||0))best=r;
      const enough=best.posts.length>=Math.min(3,Math.max(1,postCount))&&(best._nestedOk||0)>=Math.ceil(best.posts.length/2);
      if(best._perfect||(tried>=2&&enough))break;
    }catch(e){const m=String(e).slice(0,160);errs.push(m);markCool(p.name,m);}
  }
  if(best){const q=errs.find((e:string)=>isQuotaErr(e)||/_503\b/.test(e));if(q)best._switchedFrom=q.split("_")[0];if(errs.length)best._errors=errs;return best;}
  throw new Error(errs.join("|")||"bundle_fail");
}
function applyBundle(state:any,bundle:any,residents:any[],now:number,spreadMs:number,win?:{start:number,end:number},friendDm:any=null){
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
    state.posts.push({id:at*1000+Math.floor(Math.random()*900),at,day,name:r.name,role:r.role,color:r.color,news:!!r.news,text:p.text,likes:8+Math.floor(Math.random()*90),repostsBy:(p.repostsBy||[]).map((x:any)=>({name:x.name,color:(byName.get(x.name)||r).color,text:x.text})),savesBy:p.savesBy||[],reposts:(p.repostsBy||[]).length,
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
      state.posts.push({id:now*1000+7,at:now-60000,day,name:pr.name,role:pr.role,color:pr.color,news:true,text:bundle.paper.text,likes:30+Math.floor(Math.random()*120),
        comments:(bundle.paper.comments||[]).map((c:any)=>{const cr=byName.get(c.name)||pr;return{name:cr.name,role:cr.role,color:cr.color,text:c.text,likes:2+Math.floor(Math.random()*50),replies:(c.replies||[]).map((x:any)=>{const xr=byName.get(x.name)||cr;return{name:xr.name,color:xr.color,to:x.to,text:x.text};})};})});
      n+=1+(bundle.paper.comments||[]).length+(bundle.paper.comments||[]).reduce((a:number,c:any)=>a+(c.replies||[]).length,0);state.history=[...(state.history||[]),pr.name+" 出刊："+String(bundle.paper.title||"").slice(0,40)].slice(-60);
    }
    state.paperDate=today.key;state.paperNo=(Number(state.paperNo)||(1000+day))+1;
    bundle.paperDate=today.key;bundle.paperNo=state.paperNo;
  }
  /* v225 老状态补聊落存档:按 id 找到那条动态,去重后把新留言+嵌套回复接上去 */
  if(bundle.cross&&Array.isArray(bundle.cross.comments)&&bundle.cross.comments.length){
    const tp=(Array.isArray(state.posts)?state.posts:[]).find((x:any)=>String(x.id)===String(bundle.cross.postId));
    if(tp){tp.comments=Array.isArray(tp.comments)?tp.comments:[];
      const exist=new Set<string>();tp.comments.forEach((c:any)=>{exist.add(String(c.text||""));(c.replies||[]).forEach((r:any)=>exist.add(String(r.text||"")));});
      bundle.cross.comments.forEach((c:any)=>{if(exist.has(c.text))return;const cr=byName.get(c.name);if(!cr)return;
        const reps=(c.replies||[]).filter((x:any)=>!exist.has(x.text)).map((x:any)=>{const xr=byName.get(x.name)||cr;return{name:xr.name,color:xr.color,to:x.to,text:x.text};});
        tp.comments.push({name:cr.name,role:cr.role,color:cr.color,text:c.text,likes:2+Math.floor(Math.random()*50),replies:reps});n+=1+reps.length;});
    }
  }
  state.groupMsgs=Array.isArray(state.groupMsgs)?state.groupMsgs:[];
  (bundle.group||[]).forEach((m:any,i:number,arr:any[])=>{
    state.groupMsgs.push({from:m.name,text:m.text,at:win?win.start+Math.floor((win.end-win.start)*(i+1)/(arr.length+1)):now-Math.floor(spreadMs*(1-(i+1)/(arr.length+1)))});
    n++;
  });
  state.groupMsgs=state.groupMsgs.slice(-300);
  if(bundle.dm&&friendDm&&bundle.dm.name===friendDm.name)n+=applyFriendDm(state,bundle.dm,now);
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
    {name:"cloudflare",key:cleanKey(Deno.env.get("CLOUDFLARE_API_TOKEN")),url:"https://api.cloudflare.com/client/v4/accounts/"+(Deno.env.get("CLOUDFLARE_ACCOUNT_ID")||"")+"/ai/v1/chat/completions",model:Deno.env.get("CLOUDFLARE_MODEL")||"@cf/zai-org/glm-4.7-flash",timeout:25000},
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
          body:JSON.stringify({model:p.model,messages:[{role:"user",content:'只输出JSON：{"ok":true,"say":"镇上信号通了"}'}],temperature:0.2,...(p.name==="cloudflare"?{}:{response_format:{type:"json_object"}}),max_tokens:800}),signal:AbortSignal.timeout(20000)});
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
        if(!__win||__needed<=0){
          /* v221 本小时动态已满时,好友主动私信到期仍单独生成一条写入云存档,离线也能收到 */
          const __dmPeer=(now-(Date.parse(row.updated_at)||0)<=30*86400_000)?friendDmPlan(st,w.residents,now):null;
          if(!__dmPeer){results.push({skip:"hourly_full",bjHour});continue;}
          try{
            const __hist=(Array.isArray(st.dms?.[__dmPeer.name])?st.dms[__dmPeer.name]:[]).slice(-8).map((m:any)=>`${m.from}：${m.text}`);
            const __dm=await genFriendDm(providers,friendDmPrompt(w.name,__dmPeer,{role:__dmPeer.role,bond:Number(st.bonds?.[__dmPeer.name]||30),bondLabel:"朋友"},{name:st.name,persona:st.persona,gender:st.gender||'',age:st.age||null},__hist,memoryForPeer(st.memory||[],__dmPeer.name,st.name,w.residents.map((r:any)=>r.name)),townClimate().text,friendDmContext(st,st.name,__dmPeer.name))+NAME_RULE(st.name,st),__dmPeer.name,st.name,st,__dmPeer.role,__hist.join("\n"));
            const __patchDm=async(state:any,updAt:string)=>{const u=await fetch(sbUrl+"/rest/v1/parallel_saves?user_id=eq."+row.user_id+"&updated_at=eq."+encodeURIComponent(updAt),
              {method:"PATCH",headers:{...hdrs,"Prefer":"return=representation"},body:JSON.stringify({state,device:"小镇自动",updated_at:new Date().toISOString()})});
              const txt=await u.text();let arr:any=[];try{arr=JSON.parse(txt);}catch(_){}
              return {ok:u.ok&&Array.isArray(arr)&&arr.length>0,status:u.status};};
            let __cnt=applyFriendDm(st,__dm,now);
            let __r=__cnt?await __patchDm(st,row.updated_at):{ok:false,status:0};
            if(!__r.ok){ /* 冲突:重读最新存档,仍到期才合并写入 */
              const r1=await fetch(sbUrl+"/rest/v1/parallel_saves?select=state,updated_at&user_id=eq."+row.user_id,{headers:hdrs});
              const rows1=r1.ok?await r1.json():[];
              if(rows1.length&&friendDmPlan(rows1[0].state||{},w.residents,Date.now())){
                __cnt=applyFriendDm(rows1[0].state,__dm,Date.now());
                if(__cnt)__r=await __patchDm(rows1[0].state,rows1[0].updated_at);
              } else __r={ok:true,status:200};
            }
            results.push(__r.ok?{ok:true,friendDm:__dmPeer.name,provider:__dm._provider}:{skip:"dm_conflict",status:__r.status});
          }catch(e){results.push({error:String(e).slice(0,200)});}
          continue;
        }
        if(now-(Date.parse(row.updated_at)||0)>30*86400_000){results.push({skip:"stale"});continue;}
        try{
          const hours=Math.min(24,Math.max(1,(now-(lastLive||Date.parse(row.updated_at)||now))/3600_000));
          const topics=pickTopics(Array.isArray(st.topicLog)?st.topicLog:[],Math.max(3,__needed),w.name+row.user_id);
          const news=await fetchNews();
          const __pool=w.residents.filter((r:any)=>r.news||!__doneAuthors.has(r.name));
          const __mention=mentionInfo(st,st.name,now);const __dmPeer=friendDmPlan(st,w.residents,now);const __cast=castOf(__pool,16,st);const bundle=await genBundle(providers,townPrompt(w.name,__cast,{name:st.name,persona:st.persona,gender:st.gender||'',age:st.age||null},st,hours,topics,news,__needed,__mention,__dmPeer),__pool,__needed,__mention,__dmPeer,crossTargetOf(st,__cast),st);
          stampPaper(bundle,news);bundle.topics=topics.map((t:any)=>t.key);bundle._news=news.map((n:any)=>n.title);if(bundle.paper){bundle.paperDate=bjToday().key;bundle.paperNo=(Number(body.state?.paperNo)||(1000+(Number(body.state?.day)||1)))+1;}
          let count=applyBundle(st,bundle,w.residents,now,50*60_000,__win,__dmPeer);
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
              if(bundle.posts.length){count=applyBundle(fresh,bundle,w.residents,Date.now(),50*60_000,__win,__dmPeer);__res=await __patch(fresh,rows1[0].updated_at);}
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
      const __mention=(body.state?.mention&&body.state.mention.name)?body.state.mention:mentionInfo(body.state||{},body.player?.name);const __dmPeer=friendDmPlan(body.state||{},w.residents);const bundle=await genBundle(providers,townPrompt(String(body.world||w.name).slice(0,30),residents,body.player||{},body.state||{},Number(body.hours)||3,topics,news,__pc,__mention,__dmPeer),residents,__pc,__mention,__dmPeer,crossTargetOf(body.state||{},residents),body.player?.gender||body.player?.age?body.player:body.state);
      stampPaper(bundle,news);bundle.topics=topics.map((t:any)=>t.key);bundle._news=news.map((n:any)=>n.title);if(bundle.paper){bundle.paperDate=bjToday().key;bundle.paperNo=(Number(body.state?.paperNo)||(1000+(Number(body.state?.day)||1)))+1;}
      return json(origin,200,{bundle,_provider:bundle._provider,_model:bundle._model,_tier:bundle._tier});
    }catch(e){return json(origin,502,{error:String(e).slice(0,300)});}
  }
  const ambientMode=body.mode==="ambient";
  const crossMode=body.mode==="cross";
  const crossPost=(crossMode&&body.crossPost&&typeof body.crossPost==="object")?body.crossPost:null;
  const ambTopics=ambientMode?pickTopics(Array.isArray(body.topicLog)?body.topicLog:[],2,String(body.world||"")):[];
  const ambNews=ambientMode?await fetchNews():[];
  const chatMode=body.mode==="chat";
  const friendDmMode=body.mode==="friend_dm";
  const memory=(Array.isArray(body.memory)?body.memory.slice(-12):[]).join("；").slice(0,1200);
  const weather=String(body.weather||townClimate().text).slice(0,220);
  const risk=Number(body.risk)||0;
  if(crossMode&&(!crossPost||!String(crossPost.name||"").trim()||!String(crossPost.text||"").trim()))return json(origin,400,{error:"bad_cross"});
  if(!post&&!ambientMode&&!chatMode&&!friendDmMode&&!crossMode)return json(origin,400,{error:"empty"});
  const residents=Array.isArray(body.residents)?body.residents.slice(0,16):[];
  // v191 好友私聊:按居民职业与行业认知详细解答;群聊仍是短句接话
  const peerInfo=((chatMode||friendDmMode)&&body.peer&&body.peerInfo&&typeof body.peerInfo==="object")?body.peerInfo:null;
  const peerName=String(body.peer||"").slice(0,20);
  const peerResident=residents.find((r:any)=>r.name===peerName)||{};
  const dmPrompt=(chatMode&&peerName)?`你正在扮演中文小镇「${String(body.world||"小镇").slice(0,30)}」里的居民${peerName}，和邻居${String(body.player?.name||"新邻居").slice(0,20)}（${String(body.player?.persona||"居民").slice(0,40)}）在微信里一对一私聊。只让${peerName}一个人回复。
你的档案：职业「${String(peerInfo?.role||peerResident.role||"居民").slice(0,40)}」，人生「${lifeLine(peerInfo?.age?peerInfo:peerResident)}」${peerInfo?.bio?`，简介「${String(peerInfo.bio).slice(0,80)}」`:""}${peerInfo?.story?`，背景故事「${String(peerInfo.story).slice(0,180)}」`:""}。你和邻居的关系：${String(peerInfo?.bondLabel||"朋友").slice(0,10)}（好感${Number(peerInfo?.bond)||30}），越亲近越掏心窝子、越不藏私。
镇上其他居民的事你一概不带进这段私聊；真要推荐更对口的人，只说「镇上做这行的」不点名编事。${Array.isArray(body.publicPosts)&&body.publicPosts.length?`\n公开动态（只有你和邻居发过的）：${body.publicPosts.filter((x:any)=>x&&(x.name===peerName||x.name===body.player?.name)).slice(-3).map((x:any)=>`${x.name}：「${String(x.text||"").slice(0,120)}」`).join("；")}`:""}
与你有关的记忆（只延续这些，别装作第一次见；没写在这里的事你不知道）：${memoryForPeer(body.memory||[],peerName,body.player?.name,residents.map((r:any)=>r.name))}\n今日天气/节日：${weather}。${weatherRule()}\n${LIFE_RULE}${INNER_RULE}${SOCIAL_RULE}${THREAD_RULE(peerName,String(peerInfo?.role||peerResident.role||"居民"))}私聊里聊到你的人生时可以自然讲自己的高光/低谷和当下阶段，像真人掏心窝子，不要背档案。\n聊天记录：${(Array.isArray(body.history)?body.history.slice(-8):[]).map((h:any)=>String(h).slice(0,300)).join("\n").slice(0,1800)}
邻居刚说：「${post}」
先判断邻居这句话属于哪一类，再按对应方式回复：
1) 问的是你本行、本专业的问题（你的职业每天打交道的事）：立刻调动你这个行业的真实认知详细解答，像老师傅带徒弟、像朋友掏经验。讲清：为什么会这样（原理/行内门道）、具体怎么做（分步骤、给数字和经验值、先后顺序）、容易踩的坑（行内人一眼看穿的外行误区）、结合你自己店里/工作里的真实例子。可以用换行分段、用「第一…第二…」或短句排开，200-550字，把问题真正答透，不要敷衍成一两句。最后反问一句确认邻居的具体情况，方便接着帮他细化。
2) 问的是和你职业沾边、或生活里能用上你经验的问题：从你的职业视角给实在建议，讲你行里的做法能怎么借鉴，100-300字，有具体细节。
3) 问的是完全超出你行业、你确实不懂的问题：老实说这不是你的本行，别硬编、别装懂；凭生活经验聊两句看法，再推荐镇上最对口的那位居民去问（说清他为什么懂），语气自然。
4) 只是闲聊、打招呼、聊心情家长里短：像真人微信聊天，口语短句，最多两三句、总共不超过80字，可带语气词和真正的emoji表情（如😂🌙☕，禁止用[哈欠]这种括号文字代替表情），会反问一句、会自然岔到日常话题；闲聊时绝不分段、绝不列条、绝不长篇大论，专业劲儿只留给正经提问。
共同要求：始终是${peerName}本人在说话——用你的性格口吻讲专业内容，带你职业的用词习惯和具体细节，不要变成客服腔、百科腔，不要说教，不要提及AI，不要自称AI助手。涉及健康医疗只给一般性生活建议、提醒不舒服去卫生所/医院当面看，不确诊不开药不报剂量；涉及钱和合同只讲经验和注意事项，不冒充专业人士下结论；危险或违法的事要劝阻并给正道办法。防复读：不得复述邻居原句，不得照抄聊天记录或小镇记忆里的现成句子，换角度换句式。禁用套话：我在听呢、说得好、这句话有点意思、记下来了、慢慢来、你辛苦了。
只输出 JSON：{"reactions":[{"name":"${peerName}","text":"回复（可含换行分段）","likes":0}],"repDelta":0,"fansDelta":0,"event":"","ambient":null,"dm":null,"trending":[],"choice":null}`+langRule:null;
  /* v221 好友主动闲聊模式:好友先开口发私信;未成年居民不主动私聊 */
  if(friendDmMode){
    const _age=Number(peerInfo?.age)||lifeOf(peerResident)?.age||0;
    if(!peerName||(_age&&_age<18))return json(origin,400,{error:"bad_peer"});
  }
  const friendDmPromptText=(friendDmMode&&peerName)?friendDmPrompt(String(body.world||"小镇").slice(0,30),{name:peerName,role:peerInfo?.role||peerResident.role||"居民",trait:peerResident.trait||""},peerInfo,body.player||{},(Array.isArray(body.history)?body.history:[]).map((x:any)=>String(x).slice(0,400)),memoryForPeer(body.memory||[],peerName,body.player?.name,residents.map((r:any)=>r.name)),weather,friendDmContext({posts:body.recentPosts||[]},body.player?.name,peerName))+langRule+NAME_RULE(body.player?.name,body.player):null;
  const mentions=(chatMode&&Array.isArray(body.mentions))?body.mentions.map((n:any)=>String(n).slice(0,20)).filter((n:string)=>n==="所有人"||residents.some((r:any)=>r.name===n)).slice(0,4):[];
  const mentionRuleGroup=mentions.length?`\n【群聊@人】邻居在群里@了：${mentions.join("、")}。${mentions.includes("所有人")?"这是@所有人：让3-4位不同居民都回应，像群里被点名一样热闹。":"被@的每一位必须亲自回复、排在reactions最前面，直接回应邻居对他说的话（可带@对方名字，名字见称呼硬规则），不许让别人替他答；其他居民再在后面接话起哄补充，总共3-4条。"}`:"";
  const chatPrompt=dmPrompt||(chatMode?`你正在扮演中文小镇「${String(body.world||"小镇").slice(0,30)}」里的居民，和邻居${String(body.player?.name||"新邻居").slice(0,20)}（${String(body.player?.persona||"居民").slice(0,40)}）在微信里聊天。
居民名单（只能用这些名字）：${residents.map((r:any)=>`${r.name}（${r.org?r.org+"·":""}职业：${r.role}，${lifeLine(r)}${r.duty?"，职责："+r.duty:""}）`).join("；")}
小镇记忆（要延续这些事，别装作第一次见）：${memory}\n今日天气/节日：${weather}。${weatherRule()}\n${LIFE_RULE}${INNER_RULE}${SOCIAL_RULE}【对话隔离】群聊里每位居民只说自己行当和生活里的话,不许把别人的货物/承诺/私事说成自己的;接话要接群里刚说过的话,不要串到谁和邻居的私聊话题。塌房风险 ${risk}%。\n聊天记录：${(Array.isArray(body.history)?body.history.slice(-10):[]).join("\n").slice(0,1500)}
邻居刚说：「${post}」${mentionRuleGroup}
要求：让3-4位居民在群里接话。必须贴合每个人的职业和性格：卖花的聊花和节气，护士聊夜班和健康，屠户聊肉价，会计聊数字，小学生天真，老人念旧；谁被问到自己本行的问题，谁就多讲两句行内门道，其他人起哄补充。像真人微信聊天：口语、短句、可带语气词和真正的emoji表情（如😂🌙☕，禁止用[哈欠]这种括号文字代替表情）、会反问、会自然岔到家长里短/工作开心烦心/吃喝天气等别的日常话题、记得上文，不要客服腔，不要说教，不要提及AI。每条10-90字。防复读硬规则：不得复述邻居原句，不得照抄聊天记录或小镇记忆里的现成句子，不得重复自己或别人刚说过的话；每条必须换角度、换句式、换开头，带一个与职业/当下生活有关的具体细节。禁用套话：我在听呢、说得好、这句话有点意思、记下来了、慢慢来、你辛苦了。
只输出 JSON：{"reactions":[{"name":"居民名","text":"回复","likes":0}],"repDelta":0,"fansDelta":0,"event":"","ambient":null,"dm":null,"trending":[],"choice":null}`+langRule:null);
  const ambMention=ambientMode?((body.mention&&body.mention.name)?body.mention:mentionInfo({name:body.player?.name,posts:body.recentPosts||[],groupMsgs:body.recentGroup||[]},body.player?.name)):null;
  const crossPromptText=crossMode?`你是中文社交模拟「平行字间」的导演。世界「${String(body.world||"小镇").slice(0,30)}」。镇上居民「${String(crossPost.name).slice(0,20)}」之前发了一条状态:「${String(crossPost.text).slice(0,220)}」${Array.isArray(crossPost.comments)&&crossPost.comments.length?`\n已有留言:\n${crossPost.comments.slice(-6).map((c:any)=>`${c.name}:「${String(c.text||"").slice(0,140)}」${(c.replies||[]).map((r:any)=>`\n  ${r.name} 回复 ${r.to||c.name}:「${String(r.text||"").slice(0,140)}」`).join("")}`).join("\n")}`:"\n这条状态还没有留言。"}
居民名单（只能用这些名字,作者本人也在名单里）：${residents.map((r:any)=>`${r.name}（${r.role}，${lifeLine(r)}）`).join("；")}\n${SHARE_LINE}
小镇记忆：${memory}\n今日天气/节日：${weather}。${weatherRule()}\n${LIFE_RULE}${INNER_RULE}${SOCIAL_RULE}
任务:让居民们在这条状态下面继续彼此回复,像真实评论区慢慢聊热闹。${CROSS_RULE(String(crossPost.name).slice(0,20))}
新加2-3条留言(不要重复已有留言、不要复读状态原句),至少2条嵌套回复:作者本人回一位留言者,另一位居民回另一位留言者。留言和回复贴合各自职业性格年龄、口语、有具体细节,有共鸣有抬杠有打趣,不要全是夸夸,不要提AI。禁用套话:我在听呢、说得好、慢慢来、你辛苦了。
只输出 JSON，不要代码块：{"cross":{"comments":[{"name":"居民名","text":"留言","replies":[{"name":"居民名","to":"正文实际称呼的人","text":"回复"}]}]},"reactions":[],"repDelta":0,"fansDelta":0,"event":"","ambient":null,"dm":null,"trending":[],"choice":null}`+langRule+NAME_RULE(body.player?.name,body.player):null;
  const prompt=(crossPromptText||friendDmPromptText||chatPrompt||`你是一个中文社交模拟游戏「平行字间」的导演。世界：${String(body.world||"小镇").slice(0,30)}。
邻居：${String(body.player?.name||"新邻居").slice(0,20)}，身份：${String(body.player?.persona||"居民").slice(0,40)}。当前声望 ${Number(body.rep)||50}/100，关注者 ${Number(body.fans)||0}。
居民名单（只能用这些名字回应，已按占比配额+久未露面排轮值，排前面的优先当本轮主角）：${residents.map((r:any)=>`${r.name}（${r.role}，${lifeLine(r)}${r.news?"，小报/爆料号":"，侧重点："+castFocus(r)}）`).join("；")}\n${SHARE_LINE}
小镇记忆（延续人物关系和未完的故事线，自然提起旧事）：${memory}\n今日天气/节日：${weather}。${weatherRule()}\n${LIFE_RULE}${INNER_RULE}${SOCIAL_RULE}塌房风险 ${risk}%（高时小报更犀利、居民更敢质疑；低时更捧场）。\n最近对话：${(Array.isArray(body.history)?body.history.slice(-6):[]).join("\n").slice(0,1200)}
${ambientMode?'邻居没有发帖，这是小镇日常时刻，居民没事自己聊起来。本轮话题（两条动态/留言不要同题材）：\n'+topicLine(ambTopics)+'\n'+newsLine(ambNews)+'\n请让指定轮值居民「'+String(body.poster?.name||"名单排第一位的居民").slice(0,20)+'」主动发一条自己的动态（ambient.name 必须正是他/她，本小时轮到他/她发状态，不要换人），落在话题1上（聊自家家长里短、工作开心或烦心事、心情都可以，不要总围着邻居转；绝大多数时候就聊具体日常,不要发哲思/名言/感悟帖——那种大约十条里至多一条,至多顺口一句大白话感慨,严禁讲道理）；'+playerContext({name:body.player?.name,persona:body.player?.persona,day:body.day,streak:body.streak,bonds:body.bondsObj||{},posts:body.recentPosts||[]},body.player||{})+'。'+mentionRule(ambMention,'ambient动态或reactions留言')+'其他居民留言互动，留言里自然岔到话题2或时事改编落到小镇的那件事，有共鸣有抬杠有吐槽。小报至多报道一次、也可以不出现。reactions 就是留言，ambient 是那条动态本身，dm/choice 给 null，repDelta/fansDelta 给 0 或小数值。':'邻居刚发了一条帖子：「'+post+'」'}
${ambientMode?CROSS_RULE(String(body.poster?.name||"发动态的居民")):"【状态下彼此回复·硬规则】邻居这条状态下面,居民之间也要互相回复:至少2条留言带嵌套回复(replies),回复者是另一位居民、回复对象是正文实际称呼的那个人(to填被称呼者名字,正文喊谁填谁,绝不张冠李戴),接梗抬杠补充打趣都可以,像真实评论区居民聊起来;不许冒充邻居本人回复,留言者互不相同,回复者不能回复自己。"}
请生成 3-5 条居民回应，要像真实中文社交媒体评论：有捧场、有抬杠、有玩梗、有认真讨论，性格鲜明，每条 15-60 字，不要说教，不要提及你是AI。防复读硬规则：不得复述邻居原句，不得照抄最近对话/小镇记忆里的现成句子，几条回应之间不得同义改写、不得同开头；每条换角度、换句式，并带一个与该居民职业或当下生活有关的具体细节。禁用套话：我在听呢、说得好、这句话有点意思、记下来了、慢慢来、你辛苦了。ambient 和 dm 也遵守同一规则，不得与 reactions 互相复读。小报/爆料号可以发一条带标题感的报道帖放在最后，也可以不出现，不要每轮都报道。
同时根据帖子质量和话题性给出声望变化 repDelta（-8到+8整数）和关注者变化 fansDelta（-50到+300整数）。
social：居民对邻居这条帖子的转发收藏——0-2位转发带感言、0-3位收藏(说到心坎里或实用的才多些,普通帖可以很少),ambient 模式下 social 给 {"repostsBy":[],"savesBy":[]}。另外生成：ambient 一条居民主动发的动态(带 repostsBy/savesBy,规则同上)（聊自己的生活、工作、家里事或镇上话题；邻居刚发帖、reactions已在回应对方，这条动态不要再提邻居名字，带话题标签；ambient 还要带 comments:2位其他居民在它下面留言、至少1条嵌套回复且其中作者本人回一位留言者,留言者不能是作者本人）；dm 一条某位居民私下发给邻居的私信（更亲近、更真实，可带小秘密或邀约）；trending 3个此刻小镇热搜词条（带#，题材彼此不同）；choice 一个戏剧抉择事件（约一半概率给出，否则null）：{"title":"事件标题","desc":"一句话描述","a":"选项A","b":"选项B","aRep":数字,"aFans":数字,"bRep":数字,"bFans":数字,"aResult":"选A后一句话结果","bResult":"选B后一句话结果"}。
只输出 JSON，不要代码块：{"reactions":[{"name":"居民名","text":"回应","likes":数字,"replies":[{"name":"居民名","to":"正文实际称呼的人","text":"回复"}]}],"repDelta":数字,"fansDelta":数字,"event":"一句话事件提示或空字符串","ambient":{"name":"居民名","text":"动态","repostsBy":[{"name":"居民名","text":"转发感言"}],"savesBy":["居民名"],"comments":[{"name":"居民名","text":"留言","replies":[{"name":"居民名","to":"正文实际称呼的人","text":"回复"}]}]},"dm":{"name":"居民名","text":"私信"},"social":{"repostsBy":[{"name":"居民名","text":"转发邻居帖子的感言"}],"savesBy":["收藏邻居帖子的居民名"]},"trending":["#词条"],"choice":null}`+langRule)+NAME_RULE(body.player?.name,body.player);
  const errs:string[]=[];
  async function attempt(p:any){
    const res=await fetch(p.url,{method:"POST",
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+p.key,"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
      body:JSON.stringify({model:p.model,messages:[{role:"user",content:prompt}],temperature:0.85,...((p.name==="cloudflare"||p.name==="groq")?{}:{response_format:{type:"json_object"}}),max_tokens:crossMode?1400:(friendDmMode?800:(chatMode?((chatMode&&peerName)?900:700):(p.name==="megaseek"?5000:(p.name==="groq"?3000:2000))))}),
      signal:AbortSignal.timeout(chatMode?(p.name==='megaseek'?20000:Math.min(p.timeout,12000)):p.timeout)});
    if(!res.ok){const d=(await res.text()).slice(0,200);throw new Error(p.name+"_"+res.status+":"+d);}
    const data=await res.json();
    const text=data?.choices?.[0]?.message?.content||"";
    let raw=text.replace(/```json|```/g,"").trim();const a=raw.indexOf("{"),b=raw.lastIndexOf("}");if(a>=0&&b>a)raw=raw.slice(a,b+1);raw=raw.replace(/,\s*([}\]])/g,"$1");
    const parsed=fixPlayerWord(JSON.parse(raw),body.player?.name,body.player);
    if(friendDmMode){
      const _dm=parsed?.dm?.text?parsed.dm:(parsed?.reactions||[]).find((x:any)=>x?.name===peerName);
      if(!_dm||!String(_dm.text||"").trim())throw new Error(p.name+"_baddm");
      const __xt=crossTalk(String(_dm.text),String(peerInfo?.role||peerResident.role||""),(Array.isArray(body.history)?body.history.join("\n"):""));if(__xt)throw new Error(p.name+"_crosstalk:"+__xt);
      parsed.dm={name:peerName,text:String(_dm.text).slice(0,300)};
      parsed.reactions=[{name:peerName,text:parsed.dm.text,likes:0}];
    }
    if(crossMode){
      const names=new Set(residents.map((r:any)=>r.name));
      const cc=cleanCrossComments(parsed?.cross?.comments,names,String(crossPost.name));
      const cst=nestedStats(cc,String(crossPost.name));
      if(cc.length<2||cst.total<2||cst.authorReplies<1||cst.thirdReplies<1)throw new Error(p.name+"_badcross");
      parsed.cross={comments:cc};parsed.reactions=cc;
      parsed._provider=p.name;parsed._model=p.model;parsed._tier=modelTier(p.name,p.model);
      return parsed;
    }
    if(!Array.isArray(parsed.reactions)||!parsed.reactions.length)throw new Error(p.name+"_bad");
    /* v261 串话校验:私聊回复/群聊每条都查行当串话,私聊串了打回换模型,群聊串的那条直接剔掉 */
    if(chatMode&&peerName){
      const __r=(parsed.reactions||[]).find((x:any)=>x?.name===peerName)||parsed.reactions[0];
      const __ctx2=post+"\n"+(Array.isArray(body.history)?body.history.join("\n"):"")+"\n"+String(peerInfo?.bio||"")+" "+String(peerInfo?.story||"")+" "+String(peerInfo?.role||"")+" "+(Array.isArray(body.publicPosts)?body.publicPosts.map((x:any)=>String(x?.text||"")).join(" "):"");
      const __xt=crossTalk(String(__r?.text||""),String(peerInfo?.role||peerResident.role||""),__ctx2)||ungroundedSpecifics(String(__r?.text||""),__ctx2);
      if(__xt)throw new Error(p.name+"_crosstalk:"+__xt);
    }else if(chatMode){
      const __ctx=post+"\n"+(Array.isArray(body.history)?body.history.join("\n"):"");
      parsed.reactions=parsed.reactions.filter((x:any)=>{const __rr=residents.find((r:any)=>r.name===x?.name);return !crossTalk(String(x?.text||""),String(__rr?.role||""),__ctx);});
      if(!parsed.reactions.length)throw new Error(p.name+"_crosstalk_group");
    }
    if(!chatMode&&!friendDmMode&&parsed.dm&&String(parsed.dm.text||"").trim()){
      const __dr=residents.find((r:any)=>r.name===parsed.dm.name);
      if(!__dr||crossTalk(String(parsed.dm.text),String(__dr.role||""),post))parsed.dm=null;
    }
    if(ambientMode&&!String(parsed.ambient?.text||"").trim())throw new Error(p.name+"_noambient");
    /* v225 状态下彼此回复:清洗留言+嵌套,ambient/邻居状态都要求>=2嵌套;ambient 还要求作者回1+另一居民回1 */
    if(!chatMode&&!friendDmMode){
      const names=new Set(residents.map((r:any)=>r.name));
      const authorName=ambientMode?String(body.poster?.name||parsed.ambient?.name||""):"";
      parsed.reactions=cleanCrossComments(parsed.reactions,names,authorName);
      /* v242 嵌套回复是质量分不是生死线:硬校验曾让 ambient 整轮被打回、居民停更。只要有真实留言就接受,嵌套不足由补聊轮次慢慢补。 */
      if(!parsed.reactions.length)throw new Error(p.name+"_nonested");
      if(parsed.ambient&&String(parsed.ambient.text||"").trim()){
        const ac=cleanCrossComments(parsed.ambient.comments,names,String(parsed.ambient.name||""));
        const ast=nestedStats(ac,String(parsed.ambient.name||""));
        parsed.ambient.comments=(ac.length>=2&&ast.total>=1)?ac:[];
      }
    }
    if(ambientMode&&body.poster?.name&&parsed.ambient?.text&&parsed.ambient?.name!==body.poster.name)parsed.ambient.name=body.poster.name;
    {const __names=new Set(residents.map((r:any)=>r.name));if(parsed.ambient){const __so=cleanSocial(parsed.ambient,__names,String(parsed.ambient.name||""));parsed.ambient.repostsBy=__so.repostsBy;parsed.ambient.savesBy=__so.savesBy;}if(parsed.social){parsed.social=cleanSocial(parsed.social,__names,String(body.player?.name||""));}}
    if(ambientMode&&ambMention?.name&&outLang!=="en"){const mc=countMentions([parsed.ambient?.text,...(parsed.reactions||[]).flatMap((r:any)=>[r?.text,...(r?.replies||[]).map((x:any)=>x?.text)])],ambMention.name);/* v242 提及次数不对不再整轮打回 */}
    const seen=new Set<string>();
    parsed.reactions=parsed.reactions.filter((r:any)=>{const key=String(r?.text||"").replace(/[\s，。！？、,.!?~～…·:：;；"'“”‘’]/g,"").toLowerCase();if(!key||seen.has(key))return false;seen.add(key);return true;});
    if(!parsed.reactions.length)throw new Error(p.name+"_dup");
    parsed._provider=p.name;parsed._model=p.model;parsed._tier=modelTier(p.name,p.model);
    return parsed;
  }
  const finish=(parsed:any)=>{if(errs.length)parsed._errors=errs;const q=errs.find((e:string)=>isQuotaErr(e)||/_503\b/.test(e));if(q)parsed._switchedFrom=q.split("_")[0];if(ambientMode){parsed.topic=ambTopics.map((t:any)=>t.key);parsed._news=ambNews.map((n:any)=>n.title);}return json(origin,200,parsed);};
  // v201 单轮有序自动切换 Gemini->Groq->DeepSeek->Lightning->... 额度/503/坏JSON立刻切下一个并熔断,不再两轮重试耗光前端60秒超时(Groq排后面永远轮不到)
  const __chatRank=(n:string)=>({gemini:0,groq:1,cloudflare:2,zhipu:3,megaseek:4} as any)[n]??9;
  const ordered=(chatMode?[...providers].sort((a:any,b:any)=>__chatRank(a.name)-__chatRank(b.name)):orderProviders(providers)).filter((p:any)=>{if(cooled(p.name)){errs.push(p.name+"_cooled");return false;}return true;});
  if(chatMode){
    /* v263 私聊/群聊提速:竞速对冲——先发第一家,3.5秒没回来就并行发下一家,谁先成功用谁,
       不再一家堵车全排队等超时(慢的主因)。最多同时3家,省额度。 */
    const result=await new Promise<any>((resolve)=>{
      let idx=0,active=0,done=false;
      const launch=()=>{
        if(done)return;
        if(idx>=ordered.length){if(active===0)resolve(null);return;}
        const p=ordered[idx++];active++;
        const hedge=setTimeout(launch,2500);
        attempt(p).then(r=>{clearTimeout(hedge);active--;if(!done){done=true;resolve(r);}})
          .catch(e=>{clearTimeout(hedge);active--;const m=String(e).slice(0,200);errs.push(m);markCool(p.name,m);if(!done)launch();});
      };
      launch();
    });
    if(result)return finish(result);
    return json(origin,502,{error:errs.join("|")||"ai_fail"});
  }
  for(const p of ordered){
    try{return finish(await attempt(p));}
    catch(e){const m=String(e).slice(0,200);errs.push(m);markCool(p.name,m);}
  }
  return json(origin,502,{error:errs.join("|")||"ai_fail"});
});
