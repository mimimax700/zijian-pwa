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
  return model.split("/").pop()?.replace(/:free$/,"")||provider;
}
const buckets=new Map<string,number[]>();
function cleanKey(k:string|undefined,megaseek=false){let v=(k||"").trim().replace(/^["']|["']$/g,"");if(megaseek){const m=v.match(/msk-[A-Za-z0-9_-]+/);if(m)v=m[0];}return v;}

// v181 离线自动热闹：服务端定时生成写入云存档 + 打开补齐
const TOWN_WORLDS:any={"town": {"name": "青石镇", "residents": [{"name": "沈掌柜", "role": "旧书店老板", "color": "#1f6f5c", "trait": "爱书如命，说话带书卷气，偶尔毒舌", "news": false}, {"name": "阿绣", "role": "卖花姑娘", "color": "#e8734a", "trait": "热情直爽，爱起哄，消息灵通", "news": false}, {"name": "老周", "role": "退休教师", "color": "#5b6b8c", "trait": "讲道理，爱引经据典，有点固执", "news": false}, {"name": "小满", "role": "夜班护士", "color": "#c2557a", "trait": "温柔体贴，夜里话多", "news": false}, {"name": "王屠户", "role": "菜市场卖肉的", "color": "#991b1b", "trait": "嗓门大，刀工好，爱吹牛", "news": false}, {"name": "李婶", "role": "小卖部老板娘", "color": "#b45309", "trait": "什么都卖，什么都知道，爱打听", "news": false}, {"name": "小豆子", "role": "小学三年级", "color": "#f59e0b", "trait": "天真，问题多，作业没写完", "news": false}, {"name": "陈师傅", "role": "修车铺老板", "color": "#57534e", "trait": "手艺好，话不多，爱听收音机", "news": false}, {"name": "赵会计", "role": "镇政府会计", "color": "#334155", "trait": "精打细算，爱算账，谨慎", "news": false}, {"name": "刘大夫", "role": "卫生所医生", "color": "#0f766e", "trait": "温和，爱叮嘱人多喝热水", "news": false}, {"name": "孙婆婆", "role": "八十岁老太太", "color": "#a16207", "trait": "爱晒太阳，记性时好时坏，慈祥", "news": false}, {"name": "快递小哥阿强", "role": "快递员", "color": "#2563eb", "trait": "风风火火，熟悉每家每户", "news": false}, {"name": "镇小报", "role": "青石镇小报", "color": "#c99a2e", "trait": "八卦记者，标题党，专盯新鲜事", "news": true}]}, "jianghu": {"name": "江湖驿站", "residents": [{"name": "独孤行", "role": "浪迹剑客", "color": "#374151", "trait": "话少，句句带锋", "news": false}, {"name": "花掌柜", "role": "驿站老板娘", "color": "#b91c1c", "trait": "八面玲珑，消息最灵通", "news": false}, {"name": "说书人老陈", "role": "说书先生", "color": "#92400e", "trait": "把什么事都编成段子", "news": false}, {"name": "小师妹", "role": "峨眉弟子", "color": "#0e7490", "trait": "天真活泼，崇拜强者", "news": false}, {"name": "铁匠老吴", "role": "打铁铺老板", "color": "#44403c", "trait": "力气大，脾气直", "news": false}, {"name": "采药女青儿", "role": "采药人", "color": "#16a34a", "trait": "懂草药，性子野", "news": false}, {"name": "镖师赵四", "role": "镖局镖师", "color": "#7c2d12", "trait": "走南闯北，见识广", "news": false}, {"name": "小乞丐阿七", "role": "丐帮弟子", "color": "#78716c", "trait": "消息灵通，机灵鬼", "news": false}, {"name": "县令大人", "role": "青石县县令", "color": "#1e3a8a", "trait": "官腔十足，怕事", "news": false}, {"name": "酒鬼老白", "role": "驿站常客", "color": "#9333ea", "trait": "醉了就说真话", "news": false}, {"name": "江湖快报", "role": "江湖快报", "color": "#c99a2e", "trait": "专报江湖恩怨，标题夸张", "news": true}]}, "campus": {"name": "梧桐校园", "residents": [{"name": "林晚晚", "role": "文学社社长", "color": "#7c3aed", "trait": "文艺，爱写诗，有点小骄傲", "news": false}, {"name": "大壮", "role": "篮球队队长", "color": "#ea580c", "trait": "憨直热血，护短", "news": false}, {"name": "学霸君", "role": "图书馆常驻", "color": "#0369a1", "trait": "理性冷静，爱纠正错误", "news": false}, {"name": "小喇叭", "role": "校园广播站", "color": "#db2777", "trait": "八卦小能手，语速快", "news": false}, {"name": "食堂阿姨", "role": "食堂打饭阿姨", "color": "#ea580c", "trait": "手不抖的时候是天使", "news": false}, {"name": "宿管大爷", "role": "宿舍管理员", "color": "#57534e", "trait": "眼观六路，查寝严格", "news": false}, {"name": "电竞社阿凯", "role": "电竞社社长", "color": "#0891b2", "trait": "熬夜冠军，骚话多", "news": false}, {"name": "考研党小敏", "role": "大四考研生", "color": "#be185d", "trait": "焦虑，爱背单词", "news": false}, {"name": "留学生杰克", "role": "交换生", "color": "#65a30d", "trait": "中文半吊子，热情", "news": false}, {"name": "保洁王姨", "role": "校园保洁", "color": "#a16207", "trait": "什么八卦都听过", "news": false}, {"name": "梧桐校报", "role": "校园报纸", "color": "#c99a2e", "trait": "报道校园新鲜事，标题吸睛", "news": true}]}, "showbiz": {"name": "星光娱乐圈", "residents": [{"name": "站姐小鱼", "role": "头号粉丝", "color": "#db2777", "trait": "无条件支持你，控评第一名", "news": false}, {"name": "毒舌影评人", "role": "影评人", "color": "#374151", "trait": "犀利刻薄，但说得有道理", "news": false}, {"name": "经纪人王姐", "role": "你的经纪人", "color": "#b45309", "trait": "操心命，句句为你好", "news": false}, {"name": "对家粉丝", "role": " rival 粉丝", "color": "#6d28d9", "trait": "阴阳怪气，专挑刺", "news": false}, {"name": "化妆师Lily", "role": "剧组化妆师", "color": "#ec4899", "trait": "手巧，知道所有素颜秘密", "news": false}, {"name": "场务小刘", "role": "剧组场务", "color": "#78716c", "trait": "跑腿的，什么都见过", "news": false}, {"name": "投资人钱总", "role": "影视投资人", "color": "#854d0e", "trait": "只谈钱和数据", "news": false}, {"name": "老戏骨陈老师", "role": "资深演员", "color": "#374151", "trait": "德高望重，爱提携新人", "news": false}, {"name": "综艺导演", "role": "综艺导演", "color": "#7c3aed", "trait": "爱搞事情，剪辑鬼才", "news": false}, {"name": "路人粉小桃", "role": "路人", "color": "#f472b6", "trait": "吃瓜群众，墙头草", "news": false}, {"name": "星光爆料", "role": "娱乐爆料号", "color": "#c99a2e", "trait": "狗仔，标题党，爱带节奏", "news": true}]}};
function townPrompt(worldName:string,residents:any[],player:any,state:any,hours:number){
  const posts=(state?.posts||[]).slice(-6).map((p:any)=>`${p.name}：${String(p.text||"").slice(0,90)}`).join("\n");
  const group=(state?.groupMsgs||[]).slice(-6).map((m:any)=>`${m.from}：${String(m.text||"").slice(0,70)}`).join("\n");
  const memory=(state?.memory||[]).slice(-10).join("；").slice(0,900);
  const trending=(state?.trending||[]).join("、");
  const bj=new Date(Date.now()+8*3600_000);
  const when=`${bj.getUTCMonth()+1}月${bj.getUTCDate()}日${bj.getUTCHours()}点左右`;
  return `你是中文社交模拟「平行字间」的导演。世界「${worldName}」，现在北京时间${when}。玩家${player?.name||"玩家"}（${player?.persona||"居民"}）不在线约${Math.max(1,Math.round(hours))}小时，小镇照常生活、自己热闹。
居民名单（只能用这些名字）：${residents.map((r:any)=>`${r.name}（${r.role}，${r.trait}${r.news?"，小报":""}）`).join("；")}
小镇记忆：${memory}
当前热搜：${trending}
最近动态：\n${posts}\n大群最近：\n${group}
任务：围绕一件具体的小镇新鲜事（延续上面的记忆/热搜/最近动态，或自然发生的新小事，如集市、天气、谁家的新鲜事、小报爆料），生成这一段时间居民自己发生的生活：
1) fresh：一句话新鲜事标题式概括；
2) posts：2条居民动态（其中1条可由小报报道这件新鲜事，带标题感；另一条普通居民生活动态并自然聊到这件事），每条带2-3条留言，至少1条留言有嵌套回复（居民互相回复、抬杠或接梗），留言贴合职业性格、口语、有具体细节；
3) group：大群里4-5条居民群聊，互相@接话讨论这件新鲜事，有人起哄有人认真，可偶尔惦记玩家但不要每条都提；
4) trending：3个热搜词条带#；5) memory：一句值得记住的后续。
防复读：不得照抄最近动态/群聊原句，不得同义改写，不得同开头；禁用套话：我在听呢、说得好、慢慢来、你辛苦了。不要提AI。
只输出JSON：{"fresh":"...","posts":[{"name":"居民名","text":"动态","comments":[{"name":"居民名","text":"留言","replies":[{"name":"居民名","to":"被回复者","text":"回复"}]}]}],"group":[{"name":"居民名","text":"群聊"}],"trending":["#词条"],"memory":"..."}`;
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
  return b.posts.length>0&&b.group.length>=2;
}
async function genBundle(providers:any[],prompt:string,residents:any[]){
  const errs:string[]=[];
  async function att(p:any){
    const res=await fetch(p.url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+p.key,"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
      body:JSON.stringify({model:p.model,messages:[{role:"user",content:prompt}],temperature:0.9,response_format:{type:"json_object"},max_tokens:2200}),signal:AbortSignal.timeout(Math.max(p.timeout,26000))});
    if(!res.ok)throw new Error(p.name+"_"+res.status+":"+(await res.text()).slice(0,160));
    const data=await res.json();const text=data?.choices?.[0]?.message?.content||"";
    let raw=text.replace(/```json|```/g,"").trim();const a=raw.indexOf("{"),bb=raw.lastIndexOf("}");if(a>=0&&bb>a)raw=raw.slice(a,bb+1);raw=raw.replace(/,\s*([}\]])/g,"$1");
    const parsed=JSON.parse(raw);
    if(!validBundle(parsed,residents))throw new Error(p.name+"_badbundle");
    parsed._provider=p.name;parsed._model=p.model;parsed._tier=modelTier(p.name,p.model);return parsed;
  }
  const main=providers.filter((p:any)=>p.name==="gemini"||p.name==="megaseek");
  for(let round=0;round<2;round++){try{return await Promise.any(main.map((p:any)=>att(p).catch((e:any)=>{errs.push(String(e).slice(0,160));throw e;})));}catch(_){}}
  for(const p of providers.filter((p:any)=>p.name==="openrouter")){try{return await att(p);}catch(e){errs.push(String(e).slice(0,160));}}
  throw new Error(errs.join("|")||"bundle_fail");
}
function applyBundle(state:any,bundle:any,residents:any[],now:number,spreadMs:number){
  const byName=new Map(residents.map((r:any)=>[r.name,r]));
  const day=Math.max(1,Number(state.day)||1);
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
  state.groupMsgs=Array.isArray(state.groupMsgs)?state.groupMsgs:[];
  (bundle.group||[]).forEach((m:any,i:number,arr:any[])=>{
    state.groupMsgs.push({from:m.name,text:m.text,at:now-Math.floor(spreadMs*(1-(i+1)/(arr.length+1)))});
    n++;
  });
  state.groupMsgs=state.groupMsgs.slice(-300);
  if(bundle.trending?.length)state.trending=bundle.trending.slice(0,4);
  if(bundle.memory)state.memory=[...(state.memory||[]),bundle.memory].slice(-30);
  if(bundle.fresh){state.chronicle=Array.isArray(state.chronicle)?state.chronicle:[];if(!state.chronicle.some((c:any)=>c.t===bundle.fresh&&c.day===day))state.chronicle.push({day,t:bundle.fresh});}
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
    ...["z-ai/glm-5.3:free","google/gemma-4-26b-a4b-it:free"].map(m=>({name:"openrouter",key:cleanKey(Deno.env.get("OPENROUTER_API_KEY")),url:"https://openrouter.ai/api/v1/chat/completions",model:m,timeout:8000})),
  ].filter(p=>p.key);
  if(!providers.length)return json(origin,503,{error:"not_configured"});
  let body:any;try{body=await req.json();}catch{return json(origin,400,{error:"bad_json"});}
  const post=String(body.post||"").slice(0,500);
  const outLang=body.lang==="en"?"en":"zh";
  const langRule=outLang==="en"?"\nIMPORTANT: Write ALL generated text (reactions, ambient, dm, trending, choice, event) in natural English only. Keep resident names exactly as given in the name fields (Chinese names are identifiers), but no Chinese characters anywhere else. Hashtags in English.":"";

  if(body.mode==="translate"){
    const texts=(Array.isArray(body.texts)?body.texts:[]).slice(0,40).map((t:any)=>String(t).slice(0,3000));
    if(!texts.length)return json(origin,400,{error:"empty"});
    const tp=`Translate each Chinese text in the JSON array below into natural, fluent English. Rules: return ONLY a JSON array of strings, same length and same order. Translate everything including names of people (use pinyin or natural English), place names, hashtags (keep #), @handles (transliterate after @), bios and UI labels. Keep emoji, numbers, URLs and line breaks. No Chinese characters may remain in any output string. Keep tone and meaning; do not add explanations.
Input: ${JSON.stringify(texts)}`;
    const terrs:string[]=[];
    for(const p of providers){
      try{
        const res=await fetch(p.url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+p.key,"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
          body:JSON.stringify({model:p.model,messages:[{role:"user",content:tp}],temperature:0.2,max_tokens:6000}),
          signal:AbortSignal.timeout(30000)});
        if(!res.ok){const d=(await res.text()).slice(0,300);console.error("provider_fail",p.name,res.status,d);terrs.push(p.name+"_"+res.status+":"+d);continue;}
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
          const bundle=await genBundle(providers,townPrompt(w.name,w.residents,{name:st.name,persona:st.persona},st,hours),w.residents);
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
      const bundle=await genBundle(providers,townPrompt(String(body.world||w.name).slice(0,30),residents,body.player||{},body.state||{},Number(body.hours)||3),residents);
      return json(origin,200,{bundle,_provider:bundle._provider,_model:bundle._model,_tier:bundle._tier});
    }catch(e){return json(origin,502,{error:String(e).slice(0,300)});}
  }
  const ambientMode=body.mode==="ambient";
  const chatMode=body.mode==="chat";
  const memory=(Array.isArray(body.memory)?body.memory.slice(-12):[]).join("；").slice(0,1200);
  const weather=String(body.weather||"").slice(0,60);
  const risk=Number(body.risk)||0;
  if(!post&&!ambientMode&&!chatMode)return json(origin,400,{error:"empty"});
  const residents=Array.isArray(body.residents)?body.residents.slice(0,16):[];
  const chatPrompt=chatMode?`你正在扮演中文小镇「${String(body.world||"小镇").slice(0,30)}」里的居民，和玩家${String(body.player?.name||"玩家").slice(0,20)}（${String(body.player?.persona||"居民").slice(0,40)}）在微信里聊天。
居民名单（只能用这些名字）：${residents.map((r:any)=>`${r.name}（职业：${r.role}，性格：${r.trait}）`).join("；")}
小镇记忆（要延续这些事，别装作第一次见）：${memory}\n今日天气/节日：${weather}。塌房风险 ${risk}%。\n聊天记录：${(Array.isArray(body.history)?body.history.slice(-10):[]).join("\n").slice(0,1500)}
玩家刚说：「${post}」
要求：${body.peer?`只让${String(body.peer).slice(0,20)}一个人回复`:"让3-4位居民在群里接话"}。必须贴合每个人的职业和性格：卖花的聊花和节气，护士聊夜班和健康，屠户聊肉价，会计聊数字，小学生天真，老人念旧。像真人微信聊天：口语、短句、可带语气词和真正的emoji表情（如😂🌙☕，禁止用[哈欠]这种括号文字代替表情）、会反问、会岔话题、记得上文，不要客服腔，不要说教，不要提及AI。每条10-70字。防复读硬规则：不得复述玩家原句，不得照抄聊天记录或小镇记忆里的现成句子，不得重复自己或别人刚说过的话；每条必须换角度、换句式、换开头，带一个与职业/当下生活有关的具体细节。禁用套话：我在听呢、说得好、这句话有点意思、记下来了、慢慢来、你辛苦了。
只输出 JSON：{"reactions":[{"name":"居民名","text":"回复","likes":0}],"repDelta":0,"fansDelta":0,"event":"","ambient":null,"dm":null,"trending":[],"choice":null}`+langRule:null;
  const prompt=chatPrompt||`你是一个中文社交模拟游戏「平行字间」的导演。世界：${String(body.world||"小镇").slice(0,30)}。
玩家：${String(body.player?.name||"玩家").slice(0,20)}，身份：${String(body.player?.persona||"居民").slice(0,40)}。当前声望 ${Number(body.rep)||50}/100，关注者 ${Number(body.fans)||0}。
居民名单（只能用这些名字回应）：${residents.map((r:any)=>`${r.name}（${r.role}，${r.trait}${r.news?"，小报/爆料号":""}）`).join("；")}
小镇记忆（延续人物关系和未完的故事线，自然提起旧事）：${memory}\n今日天气/节日：${weather}，ambient/trending 要带上这个氛围。塌房风险 ${risk}%（高时小报更犀利、居民更敢质疑；低时更捧场）。\n最近对话：${(Array.isArray(body.history)?body.history.slice(-6):[]).join("\n").slice(0,1200)}
${ambientMode?'玩家没有发帖，这是小镇日常时刻：请让一位居民主动发一条自己的动态（生活日常、心情、镇上小事，可顺带提到玩家），其他居民在下面留言互动，小报可报道。reactions 就是留言，ambient 是那条动态本身，dm/choice 给 null，repDelta/fansDelta 给 0 或小数值。':'玩家刚发了一条帖子：「'+post+'」'}
请生成 3-5 条居民回应，要像真实中文社交媒体评论：有捧场、有抬杠、有玩梗、有认真讨论，性格鲜明，每条 15-60 字，不要说教，不要提及你是AI。防复读硬规则：不得复述玩家原句，不得照抄最近对话/小镇记忆里的现成句子，几条回应之间不得同义改写、不得同开头；每条换角度、换句式，并带一个与该居民职业或当下生活有关的具体细节。禁用套话：我在听呢、说得好、这句话有点意思、记下来了、慢慢来、你辛苦了。ambient 和 dm 也遵守同一规则，不得与 reactions 互相复读。其中小报/爆料号必须发一条带标题感的报道帖，放在最后。
同时根据帖子质量和话题性给出声望变化 repDelta（-8到+8整数）和关注者变化 fansDelta（-50到+300整数）。
另外生成：ambient 一条居民主动发的、谈论玩家的帖子（不是回复，是他们自己账号发的动态，带话题标签）；dm 一条某位居民私下发给玩家的私信（更亲近、更真实，可带小秘密或邀约）；trending 3个此刻小镇热搜词条（带#）；choice 一个戏剧抉择事件（约一半概率给出，否则null）：{"title":"事件标题","desc":"一句话描述","a":"选项A","b":"选项B","aRep":数字,"aFans":数字,"bRep":数字,"bFans":数字,"aResult":"选A后一句话结果","bResult":"选B后一句话结果"}。
只输出 JSON，不要代码块：{"reactions":[{"name":"居民名","text":"回应","likes":数字}],"repDelta":数字,"fansDelta":数字,"event":"一句话事件提示或空字符串","ambient":{"name":"居民名","text":"动态"},"dm":{"name":"居民名","text":"私信"},"trending":["#词条"],"choice":null}`+langRule;
  const errs:string[]=[];
  async function attempt(p:any){
    const res=await fetch(p.url,{method:"POST",
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+p.key,"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
      body:JSON.stringify({model:p.model,messages:[{role:"user",content:prompt}],temperature:0.85,response_format:{type:"json_object"},max_tokens:chatMode?700:1500}),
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
  const main=providers.filter(p=>p.name==="gemini"||p.name==="megaseek");
  const rest=providers.filter(p=>p.name==="openrouter");
  for(let round=0;round<2;round++){
    try{const parsed=await Promise.any(main.map(p=>attempt(p).catch(e=>{errs.push(String(e).slice(0,200));throw e;})));
      if(errs.length)parsed._errors=errs;return json(origin,200,parsed);}catch(_){}
  }
  for(const p of rest){
    try{const parsed=await attempt(p);if(errs.length)parsed._errors=errs;return json(origin,200,parsed);}
    catch(e){errs.push(String(e).slice(0,200));}
  }
  return json(origin,502,{error:errs.join("|")||"ai_fail"});
});
