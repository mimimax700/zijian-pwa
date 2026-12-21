// zijian-parallel: 平行字间 AI 居民（Lightning AI Model APIs，OpenAI 兼容）
const ALLOWED=new Set(["https://zijian.duckdns.org","https://mimimax700.github.io","http://localhost:8000"]);
function cors(o:string|null){return{"Access-Control-Allow-Origin":o&&ALLOWED.has(o)?o:"https://zijian.duckdns.org","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS",Vary:"Origin"};}
function json(o:string|null,s:number,b:unknown){return new Response(JSON.stringify(b),{status:s,headers:{...cors(o),"Content-Type":"application/json"}});}
const buckets=new Map<string,number[]>();
Deno.serve(async(req)=>{
  const origin=req.headers.get("origin");
  if(req.method==="OPTIONS")return new Response(null,{headers:cors(origin)});
  if(req.method!=="POST")return json(origin,405,{error:"method"});
  const ip=req.headers.get("x-forwarded-for")||"unknown";
  const now=Date.now();const arr=(buckets.get(ip)||[]).filter(t=>now-t<3600_000);
  if(arr.length>=120)return json(origin,429,{error:"rate"});
  arr.push(now);buckets.set(ip,arr);
  const key=(Deno.env.get("LIGHTNING_API_KEY")||"").trim();
  if(!key)return json(origin,503,{error:"not_configured"});
  let body:any;try{body=await req.json();}catch{return json(origin,400,{error:"bad_json"});}
  const post=String(body.post||"").slice(0,500);
  if(!post)return json(origin,400,{error:"empty"});
  const residents=Array.isArray(body.residents)?body.residents.slice(0,6):[];
  const prompt=`你是一个中文社交模拟游戏「平行字间」的导演。世界：${String(body.world||"小镇").slice(0,30)}。
玩家：${String(body.player?.name||"玩家").slice(0,20)}，身份：${String(body.player?.persona||"居民").slice(0,40)}。当前声望 ${Number(body.rep)||50}/100，关注者 ${Number(body.fans)||0}。
居民名单（只能用这些名字回应）：${residents.map((r:any)=>`${r.name}（${r.role}，${r.trait}${r.news?"，小报/爆料号":""}）`).join("；")}
最近对话：${(Array.isArray(body.history)?body.history.slice(-6):[]).join("\n").slice(0,1200)}
玩家刚发了一条帖子：「${post}」
请生成 3-5 条居民回应，要像真实中文社交媒体评论：有捧场、有抬杠、有玩梗、有认真讨论，性格鲜明，每条 15-60 字，不要重复，不要说教，不要提及你是AI。其中小报/爆料号必须发一条带标题感的报道帖，放在最后。
同时根据帖子质量和话题性给出声望变化 repDelta（-8到+8整数）和关注者变化 fansDelta（-50到+300整数）。
只输出 JSON，不要代码块：{"reactions":[{"name":"居民名","text":"回应","likes":数字}],"repDelta":数字,"fansDelta":数字,"event":"一句话事件提示或空字符串"}`;
  const model=Deno.env.get("LIGHTNING_MODEL")||"deepseek-v4.1-flash";
  try{
    const res=await fetch("https://lightning.ai/api/v1/chat/completions",{
      method:"POST",
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+key},
      body:JSON.stringify({model,messages:[{role:"user",content:prompt}],temperature:1.0,max_tokens:900})
    });
    if(!res.ok)return json(origin,502,{error:"lightning_"+res.status});
    const data=await res.json();
    const text=data?.choices?.[0]?.message?.content||"";
    const parsed=JSON.parse(text.replace(/```json|```/g,"").trim());
    if(!Array.isArray(parsed.reactions)||!parsed.reactions.length)return json(origin,502,{error:"bad_ai"});
    return json(origin,200,parsed);
  }catch(e){return json(origin,502,{error:"ai_fail"});}
});
