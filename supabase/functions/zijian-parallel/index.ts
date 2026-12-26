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
function markCool(name:string,msg:string){if(isQuotaErr(msg)){const daily=/per.?day|daily|free_tier|GenerateRequestsPerDay/i.test(msg);coolUntil.set(name,Date.now()+(daily?6*3600_000:10*60_000));console.error("provider_cool",name,daily?"daily6h":"10m");}}
function cooled(name:string){return (coolUntil.get(name)||0)>Date.now();}
function orderProviders(providers:any[]){const R:any={gemini:0,megaseek:1,lightning:2,groq:3,sambanova:4,modelscope:5,nvidia:6,cerebras:7,cloudflare:8,openrouter:9};return [...providers].sort((a,b)=>(R[a.name]??9)-(R[b.name]??9));}

// v181 离线自动热闹：服务端定时生成写入云存档 + 打开补齐
const TOWN_WORLDS:any={"town": {"name": "青石镇", "residents": [{"name": "沈掌柜", "role": "旧书店老板", "color": "#1f6f5c", "trait": "爱书如命，说话带书卷气，偶尔毒舌", "news": false}, {"name": "阿绣", "role": "卖花姑娘", "color": "#e8734a", "trait": "热情直爽，爱起哄，消息灵通", "news": false}, {"name": "老周", "role": "退休教师", "color": "#5b6b8c", "trait": "讲道理，爱引经据典，有点固执", "news": false}, {"name": "小满", "role": "夜班护士", "color": "#c2557a", "trait": "温柔体贴，夜里话多", "news": false}, {"name": "王屠户", "role": "菜市场卖肉的", "color": "#991b1b", "trait": "嗓门大，刀工好，爱吹牛", "news": false}, {"name": "李婶", "role": "小卖部老板娘", "color": "#b45309", "trait": "什么都卖，什么都知道，爱打听", "news": false}, {"name": "小豆子", "role": "小学三年级", "color": "#f59e0b", "trait": "天真，问题多，作业没写完", "news": false}, {"name": "陈师傅", "role": "修车铺老板", "color": "#57534e", "trait": "手艺好，话不多，爱听收音机", "news": false}, {"name": "赵会计", "role": "镇政府会计", "color": "#334155", "trait": "精打细算，爱算账，谨慎", "news": false}, {"name": "刘大夫", "role": "卫生所医生", "color": "#0f766e", "trait": "温和，爱叮嘱人多喝热水", "news": false}, {"name": "孙婆婆", "role": "八十岁老太太", "color": "#a16207", "trait": "爱晒太阳，记性时好时坏，慈祥", "news": false}, {"name": "快递小哥阿强", "role": "快递员", "color": "#2563eb", "trait": "风风火火，熟悉每家每户", "news": false}, {"name": "镇小报", "role": "青石镇小报", "color": "#c99a2e", "trait": "八卦记者，标题党，专盯新鲜事", "news": true}]}, "jianghu": {"name": "江湖驿站", "residents": [{"name": "独孤行", "role": "浪迹剑客", "color": "#374151", "trait": "话少，句句带锋", "news": false}, {"name": "花掌柜", "role": "驿站老板娘", "color": "#b91c1c", "trait": "八面玲珑，消息最灵通", "news": false}, {"name": "说书人老陈", "role": "说书先生", "color": "#92400e", "trait": "把什么事都编成段子", "news": false}, {"name": "小师妹", "role": "峨眉弟子", "color": "#0e7490", "trait": "天真活泼，崇拜强者", "news": false}, {"name": "铁匠老吴", "role": "打铁铺老板", "color": "#44403c", "trait": "力气大，脾气直", "news": false}, {"name": "采药女青儿", "role": "采药人", "color": "#16a34a", "trait": "懂草药，性子野", "news": false}, {"name": "镖师赵四", "role": "镖局镖师", "color": "#7c2d12", "trait": "走南闯北，见识广", "news": false}, {"name": "小乞丐阿七", "role": "丐帮弟子", "color": "#78716c", "trait": "消息灵通，机灵鬼", "news": false}, {"name": "县令大人", "role": "青石县县令", "color": "#1e3a8a", "trait": "官腔十足，怕事", "news": false}, {"name": "酒鬼老白", "role": "驿站常客", "color": "#9333ea", "trait": "醉了就说真话", "news": false}, {"name": "江湖快报", "role": "江湖快报", "color": "#c99a2e", "trait": "专报江湖恩怨，标题夸张", "news": true}]}, "campus": {"name": "梧桐校园", "residents": [{"name": "林晚晚", "role": "文学社社长", "color": "#7c3aed", "trait": "文艺，爱写诗，有点小骄傲", "news": false}, {"name": "大壮", "role": "篮球队队长", "color": "#ea580c", "trait": "憨直热血，护短", "news": false}, {"name": "学霸君", "role": "图书馆常驻", "color": "#0369a1", "trait": "理性冷静，爱纠正错误", "news": false}, {"name": "小喇叭", "role": "校园广播站", "color": "#db2777", "trait": "八卦小能手，语速快", "news": false}, {"name": "食堂阿姨", "role": "食堂打饭阿姨", "color": "#ea580c", "trait": "手不抖的时候是天使", "news": false}, {"name": "宿管大爷", "role": "宿舍管理员", "color": "#57534e", "trait": "眼观六路，查寝严格", "news": false}, {"name": "电竞社阿凯", "role": "电竞社社长", "color": "#0891b2", "trait": "熬夜冠军，骚话多", "news": false}, {"name": "考研党小敏", "role": "大四考研生", "color": "#be185d", "trait": "焦虑，爱背单词", "news": false}, {"name": "留学生杰克", "role": "交换生", "color": "#65a30d", "trait": "中文半吊子，热情", "news": false}, {"name": "保洁王姨", "role": "校园保洁", "color": "#a16207", "trait": "什么八卦都听过", "news": false}, {"name": "梧桐校报", "role": "校园报纸", "color": "#c99a2e", "trait": "报道校园新鲜事，标题吸睛", "news": true}]}, "showbiz": {"name": "星光娱乐圈", "residents": [{"name": "站姐小鱼", "role": "头号粉丝", "color": "#db2777", "trait": "无条件支持你，控评第一名", "news": false}, {"name": "毒舌影评人", "role": "影评人", "color": "#374151", "trait": "犀利刻薄，但说得有道理", "news": false}, {"name": "经纪人王姐", "role": "你的经纪人", "color": "#b45309", "trait": "操心命，句句为你好", "news": false}, {"name": "对家粉丝", "role": " rival 粉丝", "color": "#6d28d9", "trait": "阴阳怪气，专挑刺", "news": false}, {"name": "化妆师Lily", "role": "剧组化妆师", "color": "#ec4899", "trait": "手巧，知道所有素颜秘密", "news": false}, {"name": "场务小刘", "role": "剧组场务", "color": "#78716c", "trait": "跑腿的，什么都见过", "news": false}, {"name": "投资人钱总", "role": "影视投资人", "color": "#854d0e", "trait": "只谈钱和数据", "news": false}, {"name": "老戏骨陈老师", "role": "资深演员", "color": "#374151", "trait": "德高望重，爱提携新人", "news": false}, {"name": "综艺导演", "role": "综艺导演", "color": "#7c3aed", "trait": "爱搞事情，剪辑鬼才", "news": false}, {"name": "路人粉小桃", "role": "路人", "color": "#f472b6", "trait": "吃瓜群众，墙头草", "news": false}, {"name": "星光爆料", "role": "娱乐爆料号", "color": "#c99a2e", "trait": "狗仔，标题党，爱带节奏", "news": true}]}};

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
const NEWS_LIFE=/天气|降温|寒潮|降雨|大雪|高温|物价|菜价|医保|养老|教育|学校|考试|交通|火车|高铁|假期|春运|电影|比赛|冠军|手机|人工智能|AI|健康|食品|流感|疫苗|房价|就业|工资|消费|旅游|景区|快递|外卖|电动车|新能源|丰收|粮食|猪肉|鸡蛋|蔬菜|水果|医院|医生|孩子|老人|退休|社保|公积金|油价|电价|停电|供暖|冰雪|地震|消防|安全|诈骗|演唱会|电视剧|图书|博物馆|非遗|年货|春节|元旦|跨年/;
async function fetchNews():Promise<any[]>{
  if(Date.now()-newsCache.at<30*60_000&&newsCache.items.length)return newsCache.items;
  const feeds=[["中新网","https://www.chinanews.com.cn/rss/scroll-news.xml"],["BBC中文","https://feeds.bbci.co.uk/zhongwen/simp/rss.xml"]];
  const all:any[]=[];
  await Promise.all(feeds.map(async([src,url])=>{
    try{
      const r=await fetch(url,{headers:{"User-Agent":"Mozilla/5.0"},signal:AbortSignal.timeout(6000)});
      if(!r.ok)return;const xml=await r.text();
      const items=xml.split(/<item[ >]/).slice(1,40);
      for(const it of items){
        let title=(it.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/)||[])[1]||"";
        title=title.replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').trim();
        if(title.length<8||title.length>70)continue;
        const score=(NEWS_LIFE.test(title)?2:0)+(src==="中新网"?1:0);
        all.push({src,title,score});
      }
    }catch(_){}
  }));
  all.sort((a,b)=>b.score-a.score);
  const picked=all.slice(0,6);
  if(picked.length)newsCache={at:Date.now(),items:picked};
  return picked;
}
function newsLine(news:any[]){
  if(!news.length)return "（今天没拿到现实新闻，就不要编造任何现实新闻，只聊小镇自己的生活。）";
  return `现实时事素材（真实新闻标题，仅供改编，不要原样播报）：\n${news.map(n=>`- [${n.src}] ${n.title}`).join("\n")}
改编要求：挑1条最贴近普通人生活的时事，把它改编成「这个世界里正在发生的事」——以小镇为依据展开：落到具体居民的职业、店铺、家里和街巷上（例如寒潮新闻→菜市场菜价、卫生所夜班、修车铺电动车打不着火、老人添衣；假期出行新闻→快递爆仓、车站人多、谁家孩子要回来）。居民像聊自己身边的事一样讨论它对自家的影响，有人受益有人发愁有人看热闹；不要提新闻来源、不要说「新闻上说」、不要编造标题之外的具体数字人名地名，改编后的事只发生在这个小镇里。`;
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
function townPrompt(worldName:string,residents:any[],player:any,state:any,hours:number,topics:any[]=[],news:any[]=[]){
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
  const paperRule=paperDue?`\n另外今天的「${paperName}」还没出刊，必须生成今日一期 paper（每天只出一期）：title 是头条标题；text 全文400-650字，第一行写「【${paperName} · 第${paperNo}期 · ${today.label}】」，然后分四栏、每栏小标题加冒号：头条·时事小镇版（把上面一条现实时事改编成小镇正在发生的事，落到具体居民/店铺/街巷，写清对街坊生活的影响，不提新闻来源、不编标题外数字人名）、街坊（家长里短一件小事）、坊间（工作生意里的开心或烦心事）、生活（天气吃喝健康出行提醒，结合本轮话题）。语气像镇上小报，标题感强但不造谣，最后一行署「本报记者」。paper 的头条不要和 posts 两条动态完全重复，posts 仍聊各自话题。`:`\n今天的「${paperName}」已经出过刊了，paper 必须给 null，不要再出一期。`;
  return `你是中文社交模拟「平行字间」的导演。世界「${worldName}」，现在北京时间${when}。玩家${player?.name||"玩家"}（${player?.persona||"居民"}）不在线约${Math.max(1,Math.round(hours))}小时，小镇照常生活、自己热闹。
居民名单（只能用这些名字）：${residents.map((r:any)=>`${r.name}（${r.role}，${r.trait}${r.news?"，小报":""}）`).join("；")}
小镇记忆：${memory}
当前热搜：${trending}
最近动态：\n${posts}\n大群最近：\n${group}
本轮话题（必须换着聊，禁止只围着一件新鲜事打转，也禁止和最近动态同题材）：
${topicLine(topics)}
${newsLine(news)}
任务：生成这一段时间居民自己发生的生活，话题要杂、要像真人过日子：${paperRule}
1) fresh：一句话概括本轮最值得记的一件小事（可以是时事改编落到小镇的那件事，也可以是家长里短）；
2) posts：2条居民动态，分别落在上面两个不同话题上（其中至多1条可由小报报道，另一条必须是普通居民聊自家/工作/心情的日常，不要两条都报道同一件事；若用了时事改编，只让其中1条或群聊承接，另一条聊完全无关的生活话题），每条带2-3条留言，至少1条留言有嵌套回复（居民互相回复、抬杠或接梗），留言贴合职业性格、口语、有具体细节，有开心有烦心，不要全是夸夸；
3) group：大群里4-5条居民群聊，互相@接话，先聊其中一个话题、自然岔到另一个话题或时事改编那件事，有人起哄有人认真有人吐槽自家事，可偶尔惦记玩家但不要每条都提；
4) trending：3个热搜词条带#，分别来自不同话题，不要三个都围着同一件事；5) memory：一句值得记住的后续（记人物和事，不要记话题名）。
防复读：不得照抄最近动态/群聊原句，不得同义改写，不得同开头；禁用套话：我在听呢、说得好、慢慢来、你辛苦了。不要提AI。
只输出JSON：{"fresh":"...","paper":{"title":"头条标题","text":"小报全文"}或null,"posts":[{"name":"居民名","text":"动态","comments":[{"name":"居民名","text":"留言","replies":[{"name":"居民名","to":"被回复者","text":"回复"}]}]}],"group":[{"name":"居民名","text":"群聊"}],"trending":["#词条"],"memory":"..."}`;
}
function validBundle(b:any,residents:any[]){
  const names=new Set(residents.map((r:any)=>r.name));
  if(!b||!Array.isArray(b.posts)||!b.posts.length||!Array.isArray(b.group)||!b.group.length)return false;
  b.posts=b.posts.filter((p:any)=>names.has(p?.name)&&String(p?.text||"").trim()).slice(0,2);
  b.group=b.group.filter((m:any)=>names.has(m?.name)&&String(m?.text||"").trim()).slice(0,6);
  b.posts.forEach((p:any)=>{p.text=String(p.text).slice(0,300);p.comments=(Array.isArray(p.comments)?p.comments:[]).filter((c:any)=>names.has(c?.name)&&String(c?.text||"").trim()).slice(0,4).map((c:any)=>({name:c.name,text:String(c.text).slice(0,200),replies:(Array.isArray(c.replies)?c.replies:[]).filter((r:any)=>names.has(r?.name)&&String(r?.text||"").trim()).slice(0,3).map((r:any)=>({name:r.name,to:String(r.to||c.name),text:String(r.text).slice(0,200)}))}));});
  b.group=b.group.map((m:any)=>({name:m.name,text:String(m.text).slice(0,200)}));
  b.trending=(Array.isArray(b.trending)?b.trending:[]).map((t:any)=>String(t).slice(0,40)).filter(Boolean).slice(0,4);
  b.fresh=String(b.fresh||"").slice(0,80);b.memory=String(b.memory||"").slice(0,160);
  b.paper=(b.paper&&String(b.paper.text||"").trim().length>80)?{title:String(b.paper.title||"").slice(0,80),text:String(b.paper.text).slice(0,1000)}:null;
  return b.posts.length>0&&b.group.length>=2;
}
async function genBundle(providers:any[],prompt:string,residents:any[]){
  const errs:string[]=[];
  async function att(p:any){
    const res=await fetch(p.url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+p.key,"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
      body:JSON.stringify({model:p.model,messages:[{role:"user",content:prompt}],temperature:0.9,response_format:{type:"json_object"},max_tokens:3200}),signal:AbortSignal.timeout(Math.max(p.timeout,26000))});
    if(!res.ok)throw new Error(p.name+"_"+res.status+":"+(await res.text()).slice(0,160));
    const data=await res.json();const text=data?.choices?.[0]?.message?.content||"";
    let raw=text.replace(/```json|```/g,"").trim();const a=raw.indexOf("{"),bb=raw.lastIndexOf("}");if(a>=0&&bb>a)raw=raw.slice(a,bb+1);raw=raw.replace(/,\s*([}\]])/g,"$1");
    const parsed=JSON.parse(raw);
    if(!validBundle(parsed,residents))throw new Error(p.name+"_badbundle");
    parsed._provider=p.name;parsed._model=p.model;parsed._tier=modelTier(p.name,p.model);return parsed;
  }
  const main=orderProviders(providers.filter((p:any)=>p.name==="gemini"||p.name==="megaseek"));
  for(let round=0;round<2;round++){
    const live=main.filter((p:any)=>!cooled(p.name));
    if(!live.length)break;
    try{const r=await Promise.any(live.map((p:any)=>att(p).catch((e:any)=>{const m=String(e).slice(0,160);errs.push(m);markCool(p.name,m);throw e;})));
      if(errs.some(isQuotaErr))r._switchedFrom=errs.find(isQuotaErr)?.split("_")[0];return r;}catch(_){}
  }
  for(const p of orderProviders(providers.filter((p:any)=>p.name!=="gemini"&&p.name!=="megaseek"&&!cooled(p.name)))){try{const r=await att(p);if(errs.some(isQuotaErr))r._switchedFrom=errs.find(isQuotaErr)?.split("_")[0];return r;}catch(e){const m=String(e).slice(0,160);errs.push(m);markCool(p.name,m);}}
  throw new Error(errs.join("|")||"bundle_fail");
}
function applyBundle(state:any,bundle:any,residents:any[],now:number,spreadMs:number){
  const byName=new Map(residents.map((r:any)=>[r.name,r]));
  const day=calibrateDayState(state);
  let n=0;
  (bundle.posts||[]).forEach((p:any,i:number)=>{
    const r=byName.get(p.name);if(!r)return;
    const at=now-Math.floor(spreadMs*(0.75-i*0.3))-Math.floor(Math.random()*300000);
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
    state.groupMsgs.push({from:m.name,text:m.text,at:now-Math.floor(spreadMs*(1-(i+1)/(arr.length+1)))});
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
    {name:"megaseek",key:cleanKey(Deno.env.get("MEGASEEK_API_KEY"),true),url:"https://api.megaseek.dev/v1/chat/completions",model:Deno.env.get("MEGASEEK_MODEL")||"deepseek-v4.1-flash",timeout:26000},
    {name:"gemini",key:cleanKey(Deno.env.get("GEMINI_API_KEY")),url:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",model:Deno.env.get("GEMINI_MODEL")||"gemini-3.5-flash-lite",timeout:18000},
    // v199 其他免费API:填了密钥(secret)自动加入fallback链,没填自动跳过
    {name:"lightning",key:cleanKey(Deno.env.get("LIGHTNING_API_KEY")),url:"https://lightning.ai/api/v1/chat/completions",model:Deno.env.get("LIGHTNING_MODEL")||"lightning-ai/deepseek-v4.1-flash",timeout:20000},
    {name:"groq",key:cleanKey(Deno.env.get("GROQ_API_KEY")),url:"https://api.groq.com/openai/v1/chat/completions",model:Deno.env.get("GROQ_MODEL")||"openai/gpt-oss-120b",timeout:15000},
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
      if(!body.force&&(bjHour>=1&&bjHour<6))return json(origin,200,{ok:true,skipped:"night",bjHour});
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
        if(!body.force&&now-lastLive<55*60_000){results.push({skip:"recent"});continue;}
        if(now-(Date.parse(row.updated_at)||0)>30*86400_000){results.push({skip:"stale"});continue;}
        try{
          const hours=Math.min(24,Math.max(1,(now-(lastLive||Date.parse(row.updated_at)||now))/3600_000));
          const topics=pickTopics(Array.isArray(st.topicLog)?st.topicLog:[],2,w.name+row.user_id);
          const news=await fetchNews();
          const bundle=await genBundle(providers,townPrompt(w.name,w.residents,{name:st.name,persona:st.persona},st,hours,topics,news),w.residents);
          bundle.topics=topics.map((t:any)=>t.key);bundle._news=news.map((n:any)=>n.title);if(bundle.paper){bundle.paperDate=bjToday().key;bundle.paperNo=(Number(body.state?.paperNo)||(1000+(Number(body.state?.day)||1)))+1;}
          const count=applyBundle(st,bundle,w.residents,now,50*60_000);
          const upd=await fetch(sbUrl+"/rest/v1/parallel_saves?user_id=eq."+row.user_id+"&updated_at=eq."+encodeURIComponent(row.updated_at),
            {method:"PATCH",headers:{...hdrs,"Prefer":"return=representation"},body:JSON.stringify({state:st,device:"小镇自动",updated_at:new Date(now).toISOString()})});
          const done=upd.ok?(await upd.json()):[];
          results.push(done.length?{ok:true,count,fresh:bundle.fresh,provider:bundle._provider}:{skip:"conflict"});
        }catch(e){results.push({error:String(e).slice(0,200)});}
      }
      return json(origin,200,{ok:true,results});
    }
    const w=TOWN_WORLDS[String(body.worldId||"town")]||TOWN_WORLDS.town;
    const residents=Array.isArray(body.residents)&&body.residents.length?body.residents.slice(0,16):w.residents;
    try{
      const topics=pickTopics(Array.isArray(body.state?.topicLog)?body.state.topicLog:[],2,String(body.world||w.name));
      const news=await fetchNews();
      const bundle=await genBundle(providers,townPrompt(String(body.world||w.name).slice(0,30),residents,body.player||{},body.state||{},Number(body.hours)||3,topics,news),residents);
      bundle.topics=topics.map((t:any)=>t.key);bundle._news=news.map((n:any)=>n.title);if(bundle.paper){bundle.paperDate=bjToday().key;bundle.paperNo=(Number(body.state?.paperNo)||(1000+(Number(body.state?.day)||1)))+1;}
      return json(origin,200,{bundle,_provider:bundle._provider,_model:bundle._model,_tier:bundle._tier});
    }catch(e){return json(origin,502,{error:String(e).slice(0,300)});}
  }
  const ambientMode=body.mode==="ambient";
  const ambTopics=ambientMode?pickTopics(Array.isArray(body.topicLog)?body.topicLog:[],2,String(body.world||"")):[];
  const ambNews=ambientMode?await fetchNews():[];
  const chatMode=body.mode==="chat";
  const memory=(Array.isArray(body.memory)?body.memory.slice(-12):[]).join("；").slice(0,1200);
  const weather=String(body.weather||"").slice(0,60);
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
小镇记忆（要延续这些事，别装作第一次见）：${memory}\n今日天气/节日：${weather}。\n聊天记录：${(Array.isArray(body.history)?body.history.slice(-10):[]).map((h:any)=>String(h).slice(0,400)).join("\n").slice(0,2500)}
玩家刚说：「${post}」
先判断玩家这句话属于哪一类，再按对应方式回复：
1) 问的是你本行、本专业的问题（你的职业每天打交道的事）：立刻调动你这个行业的真实认知详细解答，像老师傅带徒弟、像朋友掏经验。讲清：为什么会这样（原理/行内门道）、具体怎么做（分步骤、给数字和经验值、先后顺序）、容易踩的坑（行内人一眼看穿的外行误区）、结合你自己店里/工作里的真实例子。可以用换行分段、用「第一…第二…」或短句排开，200-550字，把问题真正答透，不要敷衍成一两句。最后反问一句确认玩家的具体情况，方便接着帮他细化。
2) 问的是和你职业沾边、或生活里能用上你经验的问题：从你的职业视角给实在建议，讲你行里的做法能怎么借鉴，100-300字，有具体细节。
3) 问的是完全超出你行业、你确实不懂的问题：老实说这不是你的本行，别硬编、别装懂；凭生活经验聊两句看法，再推荐镇上最对口的那位居民去问（说清他为什么懂），语气自然。
4) 只是闲聊、打招呼、聊心情家长里短：像真人微信聊天，口语短句，最多两三句、总共不超过80字，可带语气词和真正的emoji表情（如😂🌙☕，禁止用[哈欠]这种括号文字代替表情），会反问一句、会自然岔到日常话题；闲聊时绝不分段、绝不列条、绝不长篇大论，专业劲儿只留给正经提问。
共同要求：始终是${peerName}本人在说话——用你的性格口吻讲专业内容，带你职业的用词习惯和具体细节，不要变成客服腔、百科腔，不要说教，不要提及AI，不要自称AI助手。涉及健康医疗只给一般性生活建议、提醒不舒服去卫生所/医院当面看，不确诊不开药不报剂量；涉及钱和合同只讲经验和注意事项，不冒充专业人士下结论；危险或违法的事要劝阻并给正道办法。防复读：不得复述玩家原句，不得照抄聊天记录或小镇记忆里的现成句子，换角度换句式。禁用套话：我在听呢、说得好、这句话有点意思、记下来了、慢慢来、你辛苦了。
只输出 JSON：{"reactions":[{"name":"${peerName}","text":"回复（可含换行分段）","likes":0}],"repDelta":0,"fansDelta":0,"event":"","ambient":null,"dm":null,"trending":[],"choice":null}`+langRule:null;
  const chatPrompt=dmPrompt||(chatMode?`你正在扮演中文小镇「${String(body.world||"小镇").slice(0,30)}」里的居民，和玩家${String(body.player?.name||"玩家").slice(0,20)}（${String(body.player?.persona||"居民").slice(0,40)}）在微信里聊天。
居民名单（只能用这些名字）：${residents.map((r:any)=>`${r.name}（职业：${r.role}，性格：${r.trait}）`).join("；")}
小镇记忆（要延续这些事，别装作第一次见）：${memory}\n今日天气/节日：${weather}。塌房风险 ${risk}%。\n聊天记录：${(Array.isArray(body.history)?body.history.slice(-10):[]).join("\n").slice(0,1500)}
玩家刚说：「${post}」
要求：让3-4位居民在群里接话。必须贴合每个人的职业和性格：卖花的聊花和节气，护士聊夜班和健康，屠户聊肉价，会计聊数字，小学生天真，老人念旧；谁被问到自己本行的问题，谁就多讲两句行内门道，其他人起哄补充。像真人微信聊天：口语、短句、可带语气词和真正的emoji表情（如😂🌙☕，禁止用[哈欠]这种括号文字代替表情）、会反问、会自然岔到家长里短/工作开心烦心/吃喝天气等别的日常话题、记得上文，不要客服腔，不要说教，不要提及AI。每条10-90字。防复读硬规则：不得复述玩家原句，不得照抄聊天记录或小镇记忆里的现成句子，不得重复自己或别人刚说过的话；每条必须换角度、换句式、换开头，带一个与职业/当下生活有关的具体细节。禁用套话：我在听呢、说得好、这句话有点意思、记下来了、慢慢来、你辛苦了。
只输出 JSON：{"reactions":[{"name":"居民名","text":"回复","likes":0}],"repDelta":0,"fansDelta":0,"event":"","ambient":null,"dm":null,"trending":[],"choice":null}`+langRule:null);
  const prompt=chatPrompt||`你是一个中文社交模拟游戏「平行字间」的导演。世界：${String(body.world||"小镇").slice(0,30)}。
玩家：${String(body.player?.name||"玩家").slice(0,20)}，身份：${String(body.player?.persona||"居民").slice(0,40)}。当前声望 ${Number(body.rep)||50}/100，关注者 ${Number(body.fans)||0}。
居民名单（只能用这些名字回应）：${residents.map((r:any)=>`${r.name}（${r.role}，${r.trait}${r.news?"，小报/爆料号":""}）`).join("；")}
小镇记忆（延续人物关系和未完的故事线，自然提起旧事）：${memory}\n今日天气/节日：${weather}，ambient/trending 要带上这个氛围。塌房风险 ${risk}%（高时小报更犀利、居民更敢质疑；低时更捧场）。\n最近对话：${(Array.isArray(body.history)?body.history.slice(-6):[]).join("\n").slice(0,1200)}
${ambientMode?'玩家没有发帖，这是小镇日常时刻，居民没事自己聊起来。本轮话题（两条动态/留言不要同题材）：\n'+topicLine(ambTopics)+'\n'+newsLine(ambNews)+'\n请让一位居民主动发一条自己的动态，落在话题1上（聊自家家长里短、工作开心或烦心事、心情都可以，不要总围着玩家转）；其他居民留言互动，留言里自然岔到话题2或时事改编落到小镇的那件事，有共鸣有抬杠有吐槽。小报至多报道一次、也可以不出现。reactions 就是留言，ambient 是那条动态本身，dm/choice 给 null，repDelta/fansDelta 给 0 或小数值。':'玩家刚发了一条帖子：「'+post+'」'}
请生成 3-5 条居民回应，要像真实中文社交媒体评论：有捧场、有抬杠、有玩梗、有认真讨论，性格鲜明，每条 15-60 字，不要说教，不要提及你是AI。防复读硬规则：不得复述玩家原句，不得照抄最近对话/小镇记忆里的现成句子，几条回应之间不得同义改写、不得同开头；每条换角度、换句式，并带一个与该居民职业或当下生活有关的具体细节。禁用套话：我在听呢、说得好、这句话有点意思、记下来了、慢慢来、你辛苦了。ambient 和 dm 也遵守同一规则，不得与 reactions 互相复读。小报/爆料号可以发一条带标题感的报道帖放在最后，也可以不出现，不要每轮都报道。
同时根据帖子质量和话题性给出声望变化 repDelta（-8到+8整数）和关注者变化 fansDelta（-50到+300整数）。
另外生成：ambient 一条居民主动发的动态（聊自己的生活、工作、家里事或镇上话题，偶尔才提到玩家，带话题标签）；dm 一条某位居民私下发给玩家的私信（更亲近、更真实，可带小秘密或邀约）；trending 3个此刻小镇热搜词条（带#，题材彼此不同）；choice 一个戏剧抉择事件（约一半概率给出，否则null）：{"title":"事件标题","desc":"一句话描述","a":"选项A","b":"选项B","aRep":数字,"aFans":数字,"bRep":数字,"bFans":数字,"aResult":"选A后一句话结果","bResult":"选B后一句话结果"}。
只输出 JSON，不要代码块：{"reactions":[{"name":"居民名","text":"回应","likes":数字}],"repDelta":数字,"fansDelta":数字,"event":"一句话事件提示或空字符串","ambient":{"name":"居民名","text":"动态"},"dm":{"name":"居民名","text":"私信"},"trending":["#词条"],"choice":null}`+langRule;
  const errs:string[]=[];
  async function attempt(p:any){
    const res=await fetch(p.url,{method:"POST",
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+p.key,"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
      body:JSON.stringify({model:p.model,messages:[{role:"user",content:prompt}],temperature:0.85,response_format:{type:"json_object"},max_tokens:(chatMode&&peerName)?1600:(chatMode?800:1500)}),
      signal:AbortSignal.timeout(p.timeout)});
    if(!res.ok){const d=(await res.text()).slice(0,200);throw new Error(p.name+"_"+res.status+":"+d);}
    const data=await res.json();
    const text=data?.choices?.[0]?.message?.content||"";
    let raw=text.replace(/```json|```/g,"").trim();const a=raw.indexOf("{"),b=raw.lastIndexOf("}");if(a>=0&&b>a)raw=raw.slice(a,b+1);raw=raw.replace(/,\s*([}\]])/g,"$1");
    const parsed=JSON.parse(raw);
    if(!Array.isArray(parsed.reactions)||!parsed.reactions.length)throw new Error(p.name+"_bad");
    const seen=new Set<string>();
    parsed.reactions=parsed.reactions.filter((r:any)=>{const key=String(r?.text||"").replace(/[\s，。！？、,.!?~～…·:：;；"'“”‘’]/g,"").toLowerCase();if(!key||seen.has(key))return false;seen.add(key);return true;});
    if(!parsed.reactions.length)throw new Error(p.name+"_dup");
    parsed._provider=p.name;parsed._model=p.model;parsed._tier=modelTier(p.name,p.model);
    return parsed;
  }
  const main=orderProviders(providers.filter(p=>p.name==="gemini"||p.name==="megaseek"));
  const rest=orderProviders(providers.filter(p=>p.name!=="gemini"&&p.name!=="megaseek"));
  const finish=(parsed:any)=>{if(errs.length)parsed._errors=errs;const q=errs.find(isQuotaErr);if(q)parsed._switchedFrom=q.split("_")[0];if(ambientMode){parsed.topic=ambTopics.map((t:any)=>t.key);parsed._news=ambNews.map((n:any)=>n.title);}return json(origin,200,parsed);};
  // Gemini优先单发(不竞速双烧额度);429/额度用完立刻切DeepSeek并熔断Gemini,冷却期内直接走DeepSeek
  for(let round=0;round<2;round++){
    let tried=false;
    for(const p of main){
      if(cooled(p.name)){if(round===0)errs.push(p.name+"_cooled");continue;}
      tried=true;
      try{return finish(await attempt(p));}
      catch(e){const m=String(e).slice(0,200);errs.push(m);markCool(p.name,m);}
    }
    if(!tried)break;
  }
  for(const p of rest){
    if(cooled(p.name))continue;
    try{return finish(await attempt(p));}
    catch(e){const m=String(e).slice(0,200);errs.push(m);markCool(p.name,m);}
  }
  return json(origin,502,{error:errs.join("|")||"ai_fail"});
});
