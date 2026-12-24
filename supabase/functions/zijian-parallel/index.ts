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
Deno.serve(async(req)=>{
  const origin=req.headers.get("origin");
  if(req.method==="OPTIONS")return new Response(null,{headers:cors(origin)});
  if(req.method!=="POST")return json(origin,405,{error:"method"});
  const ip=req.headers.get("x-forwarded-for")||"unknown";
  const now=Date.now();const arr=(buckets.get(ip)||[]).filter(t=>now-t<3600_000);
  if(arr.length>=120)return json(origin,429,{error:"rate"});
  arr.push(now);buckets.set(ip,arr);
  const providers=[
    {name:"megaseek",key:(Deno.env.get("MEGASEEK_API_KEY")||"").trim(),url:"https://api.megaseek.dev/v1/chat/completions",model:Deno.env.get("MEGASEEK_MODEL")||"deepseek-v4.1-flash",timeout:22000},
    {name:"gemini",key:(Deno.env.get("GEMINI_API_KEY")||"").trim(),url:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",model:Deno.env.get("GEMINI_MODEL")||"gemini-3.5-flash-lite",timeout:8000},
    ...["z-ai/glm-5.3:free","google/gemma-4-26b-a4b-it:free"].map(m=>({name:"openrouter",key:(Deno.env.get("OPENROUTER_API_KEY")||"").trim(),url:"https://openrouter.ai/api/v1/chat/completions",model:m,timeout:8000})),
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
        if(!res.ok){terrs.push(p.name+"_"+res.status);continue;}
        const data=await res.json();
        const text=data?.choices?.[0]?.message?.content||"";
        const parsed=JSON.parse(text.replace(/```json|```/g,"").trim());
        const arr=Array.isArray(parsed)?parsed:(Array.isArray(parsed?.translations)?parsed.translations:null);
        if(!arr||arr.length!==texts.length){terrs.push(p.name+"_badlen");continue;}
        return json(origin,200,{translations:arr.map((t:any,i:number)=>String(t||texts[i])),_provider:p.name,_model:p.model,_tier:modelTier(p.name,p.model)});
      }catch(e){terrs.push(p.name+"_fail");}
    }
    return json(origin,502,{error:terrs.join("|")||"translate_fail"});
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
  for(const p of providers){
    try{
      const res=await fetch(p.url,{method:"POST",
        headers:{"Content-Type":"application/json","Authorization":"Bearer "+p.key,"User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"},
        body:JSON.stringify({model:p.model,messages:[{role:"user",content:prompt}],temperature:0.85,max_tokens:1400}),
        signal:AbortSignal.timeout(p.timeout)});
      if(!res.ok){errs.push(p.name+"_"+res.status);continue;}
      const data=await res.json();
      const text=data?.choices?.[0]?.message?.content||"";
      const parsed=JSON.parse(text.replace(/```json|```/g,"").trim());
      if(!Array.isArray(parsed.reactions)||!parsed.reactions.length){errs.push(p.name+"_bad");continue;}
      const seen=new Set<string>();
      parsed.reactions=parsed.reactions.filter((r:any)=>{
        const key=String(r?.text||"").replace(/[\s，。！？、,.!?~～…·:：;；"'“”‘’]/g,"").toLowerCase();
        if(!key||seen.has(key))return false;
        seen.add(key);return true;
      });
      if(!parsed.reactions.length){errs.push(p.name+"_dup");continue;}
      parsed._provider=p.name;parsed._model=p.model;parsed._tier=modelTier(p.name,p.model);
      return json(origin,200,parsed);
    }catch(e){errs.push(p.name+"_fail");}
  }
  return json(origin,502,{error:errs.join("|")||"ai_fail"});
});
