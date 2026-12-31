/* 字间 cloud layer v1. Public Supabase publishable key only. */
(() => {
  'use strict';
  const PROJECT_URL = 'https://qajucspmxnbitsfvnpzy.supabase.co';
  const PUBLISHABLE_KEY = 'sb_publishable_94eigiWWnZ0ss6lYA5vuPQ_o2Dmgsrf';
  const CACHE_KEY = 'zijiang.cloud-cache.v1';
  // 登录态双保险：localStorage + IndexedDB 镜像，iOS 清掉一处还能恢复
  const AUTH_KEY='sb-qajucspmxnbitsfvnpzy-auth-token';
  function idbAuth(mode,value){
    return new Promise(resolve=>{
      try{
        const req=indexedDB.open('zijian-auth-db',1);
        req.onupgradeneeded=()=>{req.result.createObjectStore('kv');};
        req.onerror=()=>resolve(null);
        req.onsuccess=()=>{
          const db=req.result;
          try{
            const tx=db.transaction('kv',mode==='get'?'readonly':'readwrite');
            const store=tx.objectStore('kv');
            let r;
            if(mode==='get')r=store.get(AUTH_KEY);
            else if(mode==='set')r=store.put(value,AUTH_KEY);
            else r=store.delete(AUTH_KEY);
            r.onsuccess=()=>resolve(mode==='get'?(r.result||null):true);
            r.onerror=()=>resolve(null);
          }catch(_){resolve(null);}
        };
      }catch(_){resolve(null);}
    });
  }
  const dualStorage={
    getItem:k=>{try{return localStorage.getItem(k);}catch(_){return null;}},
    setItem:(k,v)=>{try{localStorage.setItem(k,v);}catch(_){} if(k===AUTH_KEY)idbAuth('set',v);},
    removeItem:k=>{try{localStorage.removeItem(k);}catch(_){} /* 不删IndexedDB备份：刷新失败时supabase会清localStorage，备份留着恢复；主动退出走markSignedOut */}
  };
  let sb=null;
  async function initSb(){
    if(sb)return sb;
    try{
      if(localStorage.getItem('zijian-signed-out')){/* 主动退出过，不恢复 */}
      else if(!localStorage.getItem(AUTH_KEY)){
        const backup=await idbAuth('get');
        if(backup)localStorage.setItem(AUTH_KEY,backup);
      }else{
        idbAuth('set',localStorage.getItem(AUTH_KEY));
      }
    }catch(_){}
    try{navigator.storage?.persist?.().catch(()=>{});}catch(_){}
    for(let i=0;i<60&&!(window.supabase&&window.supabase.createClient);i++)await new Promise(r=>setTimeout(r,200)); /* v269 CDN async 加载,不挡缓存首屏,最多等12秒 */
    sb=window.supabase&&window.supabase.createClient
      ?window.supabase.createClient(PROJECT_URL,PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:AUTH_KEY,storage:dualStorage}})
      :null;
    return sb;
  }
  const $ = s => document.querySelector(s);
  const withTimeout=(p,ms,label)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error((label||'请求')+'超时')),ms))]); /* v269 海外请求无超时会让骨架屏永远转 */
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // v223 隐私:手机号/邮箱样式的 handle 绝不公开展示(注册曾把账号当用户名),只显示 display_name
  const isPrivateHandle = h => { const v=String(h||'').trim().replace(/^@+/,''); return !v || v.includes('@') || /^\+?\d[\d\s-]{6,}\d$/.test(v); };
  const publicHandle = h => isPrivateHandle(h) ? '' : '@'+String(h).trim().replace(/^@+/,'');
  const toast = msg => { const n=$('#toast'); if(!n) return; n.textContent=msg; n.classList.add('show'); clearTimeout(window.__zjToastTimer); window.__zjToastTimer=setTimeout(()=>n.classList.remove('show'),2600); };
  let hiddenPosts=new Set(JSON.parse(localStorage.getItem('zijian-hidden-posts')||'[]')), hiddenAuthors=new Set(JSON.parse(localStorage.getItem('zijian-hidden-authors')||'[]'));
  let clientUser=null, profile=(()=>{try{return JSON.parse(localStorage.getItem('zijian-profile-cache')||'null');}catch(_){return null;}})(), rows=[], feedMode='recommend', replyTarget=null, authBusy=false, dataReady=false, authMode='login';
  let followingSet=new Set(), followerSet=new Set(), dmUnread=0, chatPeer=null, chatTimer=null, chatMode='dm', chatGroup=null, groupMembersCache=new Map(), chatExpiry=0, mySearchQuery='', myTimeRange='all', bookmarkSet=new Set(), blockedSet=new Set(), notifications=[], socialReady=false, collapsedNoticeGroups=new Set(), expandedNoticeClusters=new Set(), profileTab='posts', viewingUser=null, editingPost=null, detailPostId=null, composerVisibility='public', composerExpiry=0, latestPostAt=null;
  const DEFAULT_SETTINGS={theme:'system',font:'m',compact:false,reduceMotion:false,defaultFeed:'recommend',interests:[]};
  let settings={...DEFAULT_SETTINGS};
  try{const saved=JSON.parse(localStorage.getItem('zijian-settings')||'null');if(saved&&typeof saved==='object')settings={...DEFAULT_SETTINGS,...saved};const zt=localStorage.getItem('zijian-theme');if(zt==='light'||zt==='dark')settings.theme=zt;}catch(_){}
  feedMode=settings.defaultFeed||'recommend';
  function saveSettings(){try{localStorage.setItem('zijian-settings',JSON.stringify(settings));}catch(_){}}
  function applySettings(){
    const root=document.documentElement;
    const dark=settings.theme==='dark'||(settings.theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);
    root.dataset.theme=dark?'dark':'';
    try{localStorage.setItem('zijian-theme',settings.theme==='system'?'':settings.theme);}catch(_){}
    root.dataset.font=settings.font;
    root.dataset.density=settings.compact?'compact':'';
    root.dataset.motion=settings.reduceMotion?'off':'';
    document.querySelectorAll('[data-setting]').forEach(group=>{
      const key=group.dataset.setting;
      group.querySelectorAll('[data-value]').forEach(b=>b.classList.toggle('active',b.dataset.value===settings[key]));
    });
    document.querySelectorAll('[data-setting-toggle]').forEach(b=>{
      const on=!!settings[b.dataset.settingToggle];
      b.classList.toggle('on',on);b.setAttribute('aria-checked',String(on));
    });
    renderInterests();
  }
  const SUGGESTED_INTERESTS=['读书','日常','思考','音乐','电影','旅行','美食','工作','运动','诗歌'];
  function renderInterests(){
    const box=$('#interest-chips');if(!box)return;
    const all=[...new Set([...SUGGESTED_INTERESTS,...settings.interests])];
    box.innerHTML=all.map(t=>`<button type="button" class="chip ${settings.interests.includes(t)?'active':''}" data-interest="${esc(t)}">#${esc(t)}</button>`).join('');
  }
  const COVERS={
    mint:'linear-gradient(120deg,#dcefe4,#cfe4da 45%,#f3e3d3 100%)',
    peach:'linear-gradient(120deg,#f9e2d0,#f5cdb4 50%,#eec9c9 100%)',
    lilac:'linear-gradient(120deg,#e6def5,#d3c6ee 50%,#c9d8f0 100%)',
    ocean:'linear-gradient(120deg,#d7e9f2,#b8d4e8 50%,#a8ccc4 100%)',
    sand:'linear-gradient(120deg,#f3ead6,#e8d9b8 50%,#dcc7a0 100%)',
    ink:'linear-gradient(120deg,#3a352e,#26221d 55%,#1f6f5c 130%)'
  };
  function applyCover(){
    const el=document.querySelector('#screen-profile .profile-cover');
    if(!el)return;
    if(profile?.cover&&/^https?:/.test(profile.cover)){
      el.style.background=`url("${profile.cover}") center/cover no-repeat`;
      el.classList.add('has-image');
    }else{
      el.classList.remove('has-image');
      el.style.background=(profile?.cover&&COVERS[profile.cover])?COVERS[profile.cover]:'';
    }
  }
  function renderCoverRow(){
    const box=$('#cover-row');if(!box)return;
    box.innerHTML=Object.entries(COVERS).map(([key,bg])=>`<button type="button" class="cover-swatch ${(profile?.cover||'mint')===key?'active':''}" data-cover="${key}" style="background:${bg}" aria-label="封面 ${key}"></button>`).join('')
      +`<button type="button" class="cover-upload" id="cover-upload-btn">📷 上传图片</button>`
      +(profile?.cover&&/^https?:/.test(profile.cover)?`<button type="button" class="cover-upload" id="cover-reset-btn">恢复默认「字」</button>`:'');
  }
  function syncSettingsAccount(){
    const name=$('#settings-account-name'),desc=$('#settings-account-desc'),btn=$('#settings-account-btn'),bioBlock=$('#settings-bio-block');
    if(!name)return;
    if(clientUser&&profile){name.textContent=profile.display_name;desc.textContent=[publicHandle(profile.handle),(clientUser.email&&!clientUser.email.endsWith('@users.zijian.app')?clientUser.email:'')].filter(Boolean).join(' · ');btn.textContent='已登录';btn.disabled=true;btn.style.opacity='.55';bioBlock.hidden=false;const so=$('#settings-signout-row');if(so)so.hidden=false;const del=$('#settings-delete-row');if(del)del.hidden=false;const arow=$('#settings-avatar-row');if(arow)arow.hidden=false;const sav=$('#settings-avatar');if(sav)sav.innerHTML=profile.avatar_url?`<img src="${esc(profile.avatar_url)}" alt="">`:esc(initials(profile.display_name));const bio=$('#settings-bio');if(bio&&document.activeElement!==bio)bio.value=profile.bio||'';}
    else if(clientUser){name.textContent='完善资料';desc.textContent=clientUser.email||'';btn.textContent='完善资料';bioBlock.hidden=true;}
    else{name.textContent='未登录';desc.textContent='登录后可以发帖、关注和收藏';btn.textContent='登录 / 注册';btn.disabled=false;btn.style.opacity='';bioBlock.hidden=true;const so=$('#settings-signout-row');if(so)so.hidden=true;const del=$('#settings-delete-row');if(del)del.hidden=true;}
  }

  const banner=$('.demo-banner');
  if (banner) {
    banner.innerHTML='<span class="demo-dot"></span><span id="cloud-status" style="flex:1">正在连接公开广场…</span><button id="cloud-account" type="button" style="border:0;border-radius:999px;background:var(--mint,#e7f0ea);color:var(--accent-dark,#185a4a);padding:7px 13px;font-weight:700;white-space:nowrap;cursor:pointer">登录 / 注册</button>';
  }
  const style=document.createElement('style');
  style.textContent='.auth-layer{position:fixed;inset:0;z-index:35;background:rgba(33,29,24,.42);backdrop-filter:blur(6px);display:none;align-items:flex-start;justify-content:center;padding:7vh 14px 24px;overflow:auto}.auth-layer.open{display:flex}.auth-panel{width:min(460px,100%);background:var(--paper,#fffdf9);border:1px solid var(--line,#eae3d6);border-radius:26px;padding:24px;box-shadow:0 28px 70px rgba(33,29,24,.28);animation:pop .18s ease-out}.auth-panel .modal-title{font-size:20px}.auth-panel label{display:block;margin:14px 0 6px;font-size:13px;font-weight:700;color:var(--ink,#211d18)}.auth-panel input{width:100%;border:1px solid var(--line,#eae3d6);border-radius:14px;padding:12px 14px;background:var(--soft,#f6f3ec);color:var(--ink,#211d18);transition:.16s}.auth-panel input:focus{outline:none;border-color:var(--accent,#1f6f5c);background:var(--paper,#fffdf9);box-shadow:0 0 0 4px rgba(31,111,92,.14)}.auth-help{font-size:12px;color:var(--muted,#8a8175);line-height:1.65;margin:8px 0}.auth-error{font-size:13px;color:#b04a5a;min-height:18px;margin:8px 0}.auth-full{width:100%;margin-top:10px;padding-top:12px;padding-bottom:12px;font-size:14px}.auth-panel .action.auth-full{justify-content:center;background:var(--soft,#f1ebdf);color:var(--ink,#211d18);font-weight:600}.auth-account{font-size:13px;color:var(--muted,#8a8175);overflow-wrap:anywhere}.auth-layer [hidden]{display:none!important}.auth-panel label.auth-agree{display:flex;font-weight:400;color:var(--muted,#8a8175);align-items:flex-start;gap:9px;margin:14px 2px 2px;font-size:12.5px;line-height:1.6;color:var(--muted,#8a8175);cursor:pointer}.auth-agree input{appearance:none;-webkit-appearance:none;width:20px;height:20px;flex:none;margin:1px 0 0;border:1.8px solid var(--line,#d8cfbe);border-radius:50%;background:var(--paper,#fffdf9);cursor:pointer;position:relative;padding:0}.auth-agree input:checked{background:var(--accent,#1f6f5c);border-color:var(--accent,#1f6f5c)}.auth-agree input:checked::after{content:\'✓\';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:13px;font-weight:800}.auth-agree.shake{animation:authshake .3s}@keyframes authshake{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}';
  document.head.appendChild(style);
  const layer=document.createElement('div');
  layer.className='auth-layer'; layer.id='cloud-auth-layer'; layer.setAttribute('role','dialog'); layer.setAttribute('aria-modal','true');
  layer.innerHTML='<section class="auth-panel"><div class="modal-top"><div class="modal-title">字间账号</div><button type="button" class="close-btn" id="cloud-auth-close" aria-label="关闭">×</button></div><p class="auth-help">帖子对所有人公开可读。输入账号和密码即可进入：老账号直接登录，新账号自动注册并登录。</p><form id="cloud-login-form"><label for="cloud-email">账号</label><input id="cloud-email" type="text" autocomplete="username" maxlength="254" required placeholder="邮箱，或字母/数字/下划线账号"><label for="cloud-password">密码</label><input id="cloud-password" type="password" autocomplete="current-password" required placeholder="至少 8 位"><p class="auth-help" id="cloud-auth-hint">没有账号不用先注册，填好账号密码点下面按钮，后台自动为你注册。</p><p class="auth-error" id="cloud-auth-error" aria-live="polite"></p><button class="primary auth-full" id="cloud-submit-auth" type="submit">登录 / 自动注册</button><label class="auth-agree" id="cloud-agree-wrap"><input type="checkbox" id="cloud-agree"><span>我已阅读并同意《用户协议》和《隐私政策》，登录即视为自动注册账号。</span></label><button class="action auth-full" id="cloud-google" type="button" style="display:flex;align-items:center;justify-content:center;gap:10px;background:#fff;border:1px solid var(--line,#eae3d6)"><span aria-hidden="true" style="font-weight:900;font-size:17px"><span style="color:#4285f4">G</span></span>使用 Google 登录</button><button class="action auth-full" id="cloud-forgot" type="button">忘记密码？发送重置邮件（邮箱账号）</button></form><form id="cloud-recovery-form" hidden><p class="auth-help">设置一个新密码（至少 8 位）。</p><label for="cloud-new-password">新密码</label><input id="cloud-new-password" type="password" autocomplete="new-password" required placeholder="至少 8 位"><p class="auth-error" id="cloud-recovery-error" aria-live="polite"></p><button class="primary auth-full" type="submit">保存新密码</button></form><div id="cloud-account-pane" hidden><p class="auth-account" id="cloud-account-copy"></p><form id="cloud-profile-form" hidden><p class="auth-help">首次登录请完善公开资料，邮箱不会显示在个人主页。</p><label for="cloud-profile-handle">用户名</label><input id="cloud-profile-handle" type="text" maxlength="32" required><p class="auth-error" id="cloud-profile-error" aria-live="polite"></p><button class="primary auth-full" type="submit">保存并进入字间</button></form><button class="action auth-full" id="cloud-signout" type="button">退出登录</button></div><p class="auth-contact">登录遇到问题？<a href="mailto:gugeyouxiang046@gmail.com?subject=Zijian%20feedback">联系我们 · 反馈问题</a> gugeyouxiang046@gmail.com</p></section>';

  document.body.appendChild(layer);
  const userScreen=document.createElement('section');
  userScreen.className='screen'; userScreen.id='screen-user'; userScreen.setAttribute('aria-label','用户主页');
  userScreen.innerHTML='<div class="page-heading"><button class="action" data-user-back type="button">← 返回</button><h1 style="font-size:18px">主页</h1><span></span></div><div class="panel" style="padding:0;overflow:hidden;margin-bottom:13px"><div class="profile-cover"></div><div class="profile-header"><div class="avatar" id="user-avatar">字</div><span><button class="msg-btn" id="user-msg-btn" type="button" hidden>发私信</button><button class="follow-btn" id="user-follow-btn" type="button" hidden>关注</button></span></div><div class="profile-meta"><div class="profile-name" id="user-name"></div><div class="handle" id="user-handle"></div><p class="profile-bio" id="user-bio"></p><div class="profile-stats"><span><strong id="user-post-count">0</strong> 条动态</span><button type="button" class="stat-link" data-follow-list="followers"><strong id="user-follower-count">0</strong> 关注者</button><button type="button" class="stat-link" data-follow-list="following"><strong id="user-following-count">0</strong> 正在关注</button></div></div><div class="posts" id="user-posts" style="padding:12px"></div></div>';
  const mainInner=document.querySelector('.main-inner'); if(mainInner)mainInner.appendChild(userScreen);
  const detailScreen=document.createElement('section');
  detailScreen.className='screen';detailScreen.id='screen-post';detailScreen.setAttribute('aria-label','动态详情');
  detailScreen.innerHTML='<div class="page-heading"><button class="action" data-detail-back type="button">← 返回</button><h1 style="font-size:18px">动态</h1><span></span></div><div id="detail-body"></div><div class="result-label" id="detail-reply-label">回复</div><div id="detail-comments"></div><div class="detail-reply-row"><div class="avatar you" id="detail-avatar">声</div><textarea id="detail-reply-input" maxlength="2800" rows="2" placeholder="写下你的回复…"></textarea><button class="primary" id="detail-reply-submit" type="button">回复</button></div>';
  if(mainInner)mainInner.appendChild(detailScreen);
  const sheetLayer=document.createElement('div');
  sheetLayer.className='sheet-layer';sheetLayer.id='sheet-layer';
  sheetLayer.innerHTML='<div class="sheet" role="dialog" aria-modal="true"><div class="sheet-grab"></div><div class="sheet-title" id="sheet-title"></div><div id="sheet-items"></div><button type="button" class="sheet-cancel" id="sheet-cancel">取消</button></div>';
  document.body.appendChild(sheetLayer);
  function closeSheet(){sheetLayer.classList.remove('open');}
  function openSheet(title,items){
    $('#sheet-title').textContent=title;
    let lastGroup=null;
    $('#sheet-items').innerHTML=items.map((it,i)=>{
      const gap=(it.group!==undefined&&lastGroup!==null&&it.group!==lastGroup)?'<div class="sheet-gap"></div>':'';
      lastGroup=it.group;
      return gap+`<button type="button" class="sheet-item ${it.danger?'danger':''}" data-sheet-item="${i}"><span>${esc(it.label)}</span>${it.icon?`<span class="sheet-icon">${it.icon}</span>`:''}</button>`;
    }).join('');
    sheetLayer.classList.add('open');
    sheetLayer.querySelectorAll('[data-sheet-item]').forEach(b=>b.addEventListener('click',async()=>{closeSheet();await items[Number(b.dataset.sheetItem)].run();}));
  }
  sheetLayer.addEventListener('click',e=>{if(e.target===sheetLayer)closeSheet();});
  $('#sheet-cancel').addEventListener('click',closeSheet);
  function openPostDetail(p){
    detailPostId=p.id;
    $('#detail-body').innerHTML=postMarkup(p);
    $('#detail-body .post-body')?.classList.add('expanded');$('#detail-body [data-expand]')?.remove();
    const comments=p.comments||[];
    $('#detail-reply-label').textContent=`回复 · ${comments.length}`;
    $('#detail-comments').innerHTML=comments.length?comments.map(cm=>`<div class="detail-comment"><div class="post-head"><button type="button" class="avatar avatar-btn ${esc(cm.avatarClass)}" data-author-id="${esc(cm.author_id||'')}" aria-label="查看主页">${avatarInner(cm)}</button><div class="post-author"><div class="author-line"><button type="button" class="author-link" data-author-id="${esc(cm.author_id||'')}"><span class="author-name">${esc(cm.name)}</span> <span class="handle">${esc(cm.handle)}</span></button><span class="time">· ${esc(cm.time)}</span></div><div class="post-body" style="margin:6px 0 0">${esc(cm.text)}</div></div></div></div>`).join(''):'<div class="empty"><strong>还没有回复</strong>来说第一句吧。</div>';
    const av=$('#detail-avatar');if(av)av.textContent=profile?initials(profile.display_name):'访';
    document.querySelectorAll('.screen').forEach(s=>{const on=s.id==='screen-post';s.classList.toggle('active',on);s.style.display=on?'block':'none';});
    window.scrollTo(0,0);
  }
  async function openFollowList(kind,userId){
    if(!sb||!userId)return;
    try{
      const col=kind==='followers'?'following_id':'follower_id';
      const pick=kind==='followers'?'follower_id':'following_id';
      const {data,error}=await sb.from('follows').select(pick).eq(col,userId).limit(100);
      if(error)throw error;
      const ids=(data||[]).map(x=>x[pick]);
      let users=[];
      if(ids.length){const p=await sb.from('profiles').select('id,handle,display_name,avatar_url').in('id',ids);users=p.data||[];}
      openSheet(kind==='followers'?'关注者':'正在关注', users.length?users.map(u=>({label:u.display_name+(publicHandle(u.handle)?'  '+publicHandle(u.handle):''),run:()=>openUserProfile(u.id)})):[{label:kind==='followers'?'还没有关注者':'还没有关注任何人',run:()=>{}}]);
    }catch(err){toast('加载失败：'+friendlyError(err));}
  }
  async function toggleBlock(p){
    if(!clientUser||!profile){openAuth();return;}
    try{
      let r;
      if(blockedSet.has(p.author_id))r=await sb.from('blocks').delete().eq('blocker_id',clientUser.id).eq('blocked_id',p.author_id);
      else r=await sb.from('blocks').insert({blocker_id:clientUser.id,blocked_id:p.author_id});
      if(r.error)throw r.error;
      await fetchSocial();render();
      toast(blockedSet.has(p.author_id)?`已屏蔽 ${p.name}，将不再看到他的动态`:`已取消屏蔽 ${p.name}`);
    }catch(err){toast('操作失败：'+friendlyError(err));}
  }
  const MENU_ICONS={
    link:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 14a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 10a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
    bookmark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 3.5h12V21l-6-4.2L6 21z"/></svg>',
    eye:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 4l16 16"/><path d="M9.9 5.2A9.8 9.8 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3.2 3.9M6 8A16.6 16.6 0 0 0 2.5 12S6 19 12 19c1.5 0 2.9-.4 4.1-1"/></svg>',
    mute:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="8" r="3.6"/><path d="M3.5 20.5c.8-3.6 3.4-5.4 6.5-5.4 1.4 0 2.7.4 3.8 1.2"/><path d="m16.5 16.5 5 5m0-5-5 5"/></svg>',
    restrict:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20 20 4"/><path d="M9 5.5A8 8 0 0 1 20 12a8 8 0 0 1-2 5.3M15 18.5A8 8 0 0 1 4 12a8 8 0 0 1 2-5.3"/></svg>',
    block:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8.6"/><path d="M5.8 5.8l12.4 12.4"/></svg>',
    report:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3.5 21 20H3z" stroke-linejoin="round"/><path d="M12 10v4.5"/><circle cx="12" cy="17.4" r=".6" fill="currentColor"/></svg>',
    edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 4.5 19.5 7.5 9 18l-4 1 1-4z"/></svg>',
    pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M9 4h6l-1 6 3.5 3.5H6.5L10 10z"/><path d="M12 13.5V21"/></svg>',
    lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"/></svg>',
    globe:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4a13 13 0 0 1 0 17.2 13 13 0 0 1 0-17.2Z"/></svg>',
    trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M9 7V4.5h6V7m-8 0 1 13h8l1-13"/></svg>'
  };
  function openPostMenu(p){
    const items=[];
    if(p.mine){
      items.push({label:'编辑动态',icon:MENU_ICONS.edit,group:1,run:()=>{
        editingPost=p;replyTarget=null;
        const title=$('#modal-title');if(title)title.textContent='编辑动态';
        const ctx=$('#reply-context');if(ctx)ctx.hidden=true;
        const input=$('#post-input');if(input){input.value=p.text;input.dispatchEvent(new Event('input',{bubbles:true}));}
        const submit=$('#submit-post');if(submit)submit.textContent='保存';
        $('#modal-backdrop')?.classList.add('open');
        setTimeout(()=>input?.focus(),60);
      }});
      items.push({label:p.pinned?'取消置顶':'置顶到主页',icon:MENU_ICONS.pin,group:1,run:async()=>{
        try{const {error}=await sb.from('posts').update({pinned:!p.pinned}).eq('id',p.id).eq('author_id',clientUser.id);if(error)throw error;await fetchCloud();toast(p.pinned?'已取消置顶':'已置顶到你的主页');}catch(err){toast('操作失败：'+friendlyError(err));}
      }});
      items.push({label:p.visibility==='private'?'设为公开':'仅自己可见',icon:p.visibility==='private'?MENU_ICONS.globe:MENU_ICONS.lock,group:1,run:async()=>{
        const next=p.visibility==='private'?'public':'private';
        try{const {error}=await sb.from('posts').update({visibility:next}).eq('id',p.id).eq('author_id',clientUser.id);if(error)throw error;await fetchCloud();toast(next==='private'?'已设为仅自己可见':'已设为公开');}
        catch(err){toast('操作失败：'+friendlyError(err));}
      }});
      items.push({label:'删除动态',icon:MENU_ICONS.trash,danger:true,group:2,run:()=>deletePost(p)});
    }else{
      items.push({label:bookmarkSet.has(p.id)?'取消收藏':'收藏',icon:MENU_ICONS.bookmark,group:1,run:()=>toggleBookmark(p)});
      items.push({label:'有兴趣',icon:MENU_ICONS.eye,group:1,run:()=>{
        const tags=[...p.text.matchAll(/#([\p{L}\p{N}_]+)/gu)].map(m=>m[1]);
        if(tags.length){settings.interests=[...new Set([...settings.interests,...tags])];saveSettings();applySettings();}
        toast(tags.length?'已记住你的兴趣，推荐会多推这类话题':'已收到，会多推这类内容');
      }});
      items.push({label:'不感兴趣',icon:MENU_ICONS.eyeOff,group:1,run:()=>{
        hiddenPosts.add(p.id);localStorage.setItem('zijian-hidden-posts',JSON.stringify([...hiddenPosts]));render();toast('已减少这类推荐');
      }});
          items.push({label:blockedSet.has(p.author_id)?'取消拉黑':'拉黑',icon:MENU_ICONS.block,danger:true,group:2,run:()=>toggleBlock(p)});
      items.push({label:'举报',icon:MENU_ICONS.report,danger:true,group:2,run:async()=>{
        if(!clientUser){openAuth();return;}
        try{const {error}=await sb.from('reports').insert({reporter_id:clientUser.id,post_id:p.id,reported_user_id:p.author_id,reason:'用户举报'});if(error)throw error;toast('举报已提交，感谢反馈');}
        catch(err){toast('举报失败：'+friendlyError(err));}
      }});
    }
    openSheet('',items);
  }

  function setStatus(text, good=true) { const n=$('#cloud-status'); if(n){n.textContent=text; n.style.color=good?'#426456':'#8a5b40';} }
  function openAuth() {
    layer.classList.add('open');
    $('#cloud-auth-error').textContent=''; $('#cloud-profile-error').textContent='';
    setAuthMode(authMode);
    $('#cloud-login-form').hidden=!!clientUser; $('#cloud-account-pane').hidden=!clientUser; $('#cloud-recovery-form').hidden=true;
    if(clientUser){
      $('#cloud-account-copy').textContent=clientUser.email&&!clientUser.email.endsWith('@users.zijian.app') ? `已登录：${clientUser.email}` : (profile?('已登录：'+(publicHandle(profile.handle)||profile.display_name||'')):'已登录');
      $('#cloud-profile-form').hidden=!!profile;
      if(!profile){const mh=clientUser.user_metadata?.handle||'';$('#cloud-profile-handle').value=isPrivateHandle(mh)?'':mh;}
    }
  }
  function setAuthMode(){const b=$('#cloud-submit-auth');if(b&&!authBusy)b.textContent='登录 / 自动注册';}
  function closeAuth(){layer.classList.remove('open');}
  function zijianLang(){try{return window.__zijianLang||localStorage.getItem('zijian-lang')||'zh';}catch(_){return 'zh';}}
  async function googleLogin(){
    const errBox=$('#cloud-auth-error'),en=zijianLang()==='en';
    if(!sb){errBox.textContent=en?'Sign-in is still loading. Check your connection and refresh.':'登录组件尚未加载，请检查网络后刷新。';return;}
    if(!requireAgree(errBox))return;const btn=$('#cloud-google');btn.disabled=true;
    try{
      const redirectTo=location.origin+location.pathname+'?lang='+(en?'en':'zh');
      const {error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo}});
      if(error)throw error;
    }catch(err){
      btn.disabled=false;
      const m=String(err?.message||err||'');
      errBox.textContent=/provider|not enabled|unsupported|disabled/i.test(m)
        ?(en?'Google sign-in is not enabled yet. Please use email for now.':'Google 登录还没开通，先用邮箱登录吧。')
        :(en?'Google sign-in failed. Please try again or use email.':'Google 登录失败，请重试或先用邮箱登录。');
    }
  }

  function currentBaseUrl(){const u=new URL('./',location.href);u.search='';u.hash='';return u.href;} /* v279 重置/注册回跳用干净地址,不带?v=和#parallel,避免回跳白名单对不上 */
  function normalizeHandle(v){return String(v||'').trim().replace(/^@+/,'').toLowerCase();}
  function isValidHandle(v){return /^[\p{Script=Han}a-z0-9_]+$/u.test(v);}
  function initials(name){return [...String(name||'字')][0]||'字';}
  function relativeTime(s){const ms=Date.now()-new Date(s).getTime();if(!Number.isFinite(ms)||ms<0)return '刚刚';const m=Math.floor(ms/60000);if(m<1)return '刚刚';if(m<60)return `${m} 分钟前`;const h=Math.floor(m/60);if(h<24)return `${h} 小时前`;const d=Math.floor(h/24);if(d<7)return `${d} 天前`;return new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric'}).format(new Date(s));}
  function avatarClass(id,mine){if(mine)return 'you';const a=['a2','a3','a4','a5',''];let n=0;for(const c of String(id))n=(n*31+c.charCodeAt(0))>>>0;return a[n%a.length];}
  function mapPost(row, profiles, likes, reposts){const who=profiles.get(row.author_id)||{};const name=who.display_name||'字间用户';return {id:row.id,author_id:row.author_id,parent_id:row.parent_id,name,handle:publicHandle(who.handle),avatar:initials(name),avatar_url:who.avatar_url||null,avatarClass:avatarClass(row.author_id,clientUser?.id===row.author_id),time:relativeTime(row.created_at),created_at:row.created_at,text:row.content,image_url:row.image_url||null,visibility:row.visibility||'public',pinned:!!row.pinned,expires_at:row.expires_at||null,likes:row.likes_count||0,replies:row.replies_count||0,reposts:row.reposts_count||0,liked:likes.has(row.id),reposted:reposts.has(row.id),mine:clientUser?.id===row.author_id,comments:[]};}
  function expiryLabel(t){const ms=new Date(t)-new Date();if(ms<=0)return '即将消失';const m=Math.ceil(ms/60000);if(m<60)return m+'分钟后消失';const hr=Math.ceil(m/60);if(hr<24)return hr+'小时后消失';return Math.ceil(hr/24)+'天后消失';}
  /* v246 图片完整显示:真实宽高比缓存,占位高度精确,contain 不裁剪 */
  const IMG_AR_KEY='zijian-img-ar-v1';let imgArCache={};try{imgArCache=JSON.parse(localStorage.getItem(IMG_AR_KEY)||'{}')||{};}catch(_){}
  function imgAr(url){const r=imgArCache[url];return r?Math.max(.45,Math.min(3,r)):4/3;}
  window.__zjImgLoad=function(img){try{if(!img.naturalWidth)return;const r=img.naturalWidth/img.naturalHeight;const url=img.getAttribute('src');if(imgArCache[url]!==r){imgArCache[url]=r;const keys=Object.keys(imgArCache);if(keys.length>300)delete imgArCache[keys[0]];try{localStorage.setItem(IMG_AR_KEY,JSON.stringify(imgArCache));}catch(_){}}const fig=img.closest('.post-media');if(fig)fig.style.aspectRatio=String(Math.max(.45,Math.min(3,r)));}catch(_){}};
  function avatarInner(p){return p.avatar_url?`<img src="${esc(p.avatar_url)}" alt="" decoding="async">`:esc(p.avatar);}
  function postMarkup(p){return `<article class="post" data-post-id="${esc(p.id)}"><div class="post-head"><button type="button" class="avatar avatar-btn ${esc(p.avatarClass)}" data-author-id="${esc(p.author_id||'')}" aria-label="查看 ${esc(p.name)} 的主页">${avatarInner(p)}</button><div class="post-author"><div class="author-line"><button type="button" class="author-link" data-author-id="${esc(p.author_id||'')}"><span class="author-name">${esc(p.name)}</span> <span class="handle">${esc(p.handle)}</span></button><span class="time">· ${esc(p.time)}</span>${p.pinned?'<span class="post-badge pinned">📌 置顶</span>':''}${p.visibility==='private'?'<span class="post-badge private">🔒 仅自己</span>':''}${p.expires_at?`<span class="post-badge expiry">⏳ ${expiryLabel(p.expires_at)}</span>`:''}</div></div><button class="post-menu" data-post-menu aria-label="更多选项" title="更多选项"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2.3"/><circle cx="12" cy="12" r="2.3"/><circle cx="19" cy="12" r="2.3"/></svg></button></div><div class="post-body ${p.text.length>220?'collapsible':''}" ${p.text?'':'style="display:none"'}>${esc(p.text).replace(/(^|\s)#([\p{L}\p{N}_]+)/gu,'$1<button type="button" class="topic-link" data-topic="$2">#$2</button>').replace(/(^|\s)@([\p{L}\p{N}_]{1,32})/gu,'$1<button type="button" class="mention-link" data-mention="$2">@$2</button>')}</div>${p.image_url?`<figure class="post-media" style="aspect-ratio:${imgAr(p.image_url)}"><img class="post-media-img" src="${esc(p.image_url)}" alt="帖子配图" loading="lazy" decoding="async" onload="window.__zjImgLoad&&window.__zjImgLoad(this)" onclick="window.open(this.src,'_blank')"></figure>`:''}${p.text.length>220?'<button type="button" class="expand-btn" data-expand>查看更多</button>':''}<div class="post-actions"><button class="action ${p.liked?'liked':''}" data-action="like" aria-label="${p.liked?'取消赞':'点赞'}"><span class="action-icon">${p.liked?'<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.4C7.2 16.6 3.6 13.4 3.6 9.7 3.6 7.1 5.6 5.1 8 5.1c1.6 0 3.1.8 4 2.1.9-1.3 2.4-2.1 4-2.1 2.4 0 4.4 2 4.4 4.6 0 3.7-3.6 6.9-8.4 10.7Z"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.4C7.2 16.6 3.6 13.4 3.6 9.7 3.6 7.1 5.6 5.1 8 5.1c1.6 0 3.1.8 4 2.1.9-1.3 2.4-2.1 4-2.1 2.4 0 4.4 2 4.4 4.6 0 3.7-3.6 6.9-8.4 10.7Z"/></svg>'}</span><span>${p.likes||''}</span></button><button class="action" data-action="reply" aria-label="回复"><span class="action-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.8a7.8 7.8 0 0 1-7.8 7.8c-1.4 0-2.8-.4-4-1.1L4 20l1.6-4.4a7.8 7.8 0 1 1 14.9-3.8Z"/></svg></span><span>${p.replies||''}</span></button><button class="action ${p.reposted?'reposted':''}" data-action="repost" aria-label="转发"><span class="action-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16.8 3.6 3.4 3.4-3.4 3.4"/><path d="M20.2 7H8.4a4.4 4.4 0 0 0-4.4 4.4v.8"/><path d="m7.2 20.4-3.4-3.4 3.4-3.4"/><path d="M3.8 17h11.8a4.4 4.4 0 0 0 4.4-4.4v-.8"/></svg></span><span>${p.reposts||''}</span></button><button class="action ${bookmarkSet.has(p.id)?'bookmarked':''}" data-action="bookmark" aria-label="${bookmarkSet.has(p.id)?'取消收藏':'收藏'}"><span class="action-icon">${bookmarkSet.has(p.id)?'<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3.8h11a.7.7 0 0 1 .7.7v15.2a.5.5 0 0 1-.8.4L12 15.9l-5.4 4.2a.5.5 0 0 1-.8-.4V4.5a.7.7 0 0 1 .7-.7Z"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3.8h11a.7.7 0 0 1 .7.7v15.2a.5.5 0 0 1-.8.4L12 15.9l-5.4 4.2a.5.5 0 0 1-.8-.4V4.5a.7.7 0 0 1 .7-.7Z"/></svg>'}</span></button><button class="action" data-action="share" aria-label="分享"><span class="action-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 14.5v-11"/><path d="m7.2 7.8 4.8-4.8 4.8 4.8"/><path d="M5 13.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-5.5"/></svg></span></button></div><div class="reply-thread">${(p.comments||[]).map(c=>`<div class="reply-item"><div class="reply-head"><strong>${esc(c.name)}</strong><span>${esc(c.handle)}</span><time>${esc(c.time)}</time></div><div class="reply-text">${esc(c.text)}</div></div>`).join('')}</div></article>`;}
  function cacheRows(){try{localStorage.setItem(CACHE_KEY,JSON.stringify(rows));}catch(_){}}
  function loadCache(){try{const c=JSON.parse(localStorage.getItem(CACHE_KEY)||'null');if(Array.isArray(c)){rows=c.map(p=>({...p,handle:publicHandle(p.handle),comments:(p.comments||[]).map(x=>({...x,handle:publicHandle(x.handle)}))}));return true;}}catch(_){}return false;}
  /* v244 广场防闪:按帖子id增量更新,未变化的行不重画(图片不重载/不跳),只增删改变化行 */
  function zjHash(str){let h=5381;for(let i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))>>>0;return str.length+':'+h;}
  function zjNode(html){const t=document.createElement('template');t.innerHTML=html.trim();return t.content.firstElementChild;}
  function renderKeyed(container,posts,footerHtml,emptyHtml){
    if(!container)return;
    if(!posts.length){if(container.__zjEmpty!==emptyHtml){container.innerHTML=emptyHtml;container.__zjEmpty=emptyHtml;}return;}
    container.__zjEmpty=null;
    const existing=new Map();let footer=null;
    for(const el of [...container.children]){if(el.dataset&&el.dataset.postId)existing.set(el.dataset.postId,el);else if(el.dataset&&el.dataset.feedFooter)footer=el;else el.remove();}
    const seen=new Set();
    /* v245: 已在正确位置的节点绝不移动(appendChild挪节点会重播动画/重绘图片=闪),只在顺序不对时insertBefore */
    let cursor=container.firstElementChild;
    const place=(node)=>{if(node===cursor){cursor=cursor.nextElementSibling;}else{container.insertBefore(node,cursor);}};
    for(const post of posts){
      const html=postMarkup(post),sig=zjHash(html);seen.add(String(post.id));
      let el=existing.get(String(post.id));
      if(el&&el.__zjSig===sig){place(el);continue;}
      const node=zjNode(html);node.__zjSig=sig;
      if(el){/* v246: 把已加载的图片/头像节点移植进新行,不重载不重解码=不闪;保留展开状态 */
        const oldImgs=[...el.querySelectorAll('img')],newImgs=[...node.querySelectorAll('img')];
        newImgs.forEach((ni,i)=>{const oi=oldImgs.find(o=>o.getAttribute('src')===ni.getAttribute('src'));if(oi&&oi.complete)ni.replaceWith(oi);});
        const ob=el.querySelector('.post-body'),nb=node.querySelector('.post-body');
        if(ob&&nb&&ob.classList.contains('expanded'))nb.classList.add('expanded');
        if(el===cursor)cursor=cursor.nextElementSibling;el.replaceWith(node);place(node);}
      else place(node);
    }
    for(const [id,el] of existing)if(!seen.has(id))el.remove();
    if(footerHtml){const sig=zjHash(footerHtml);if(footer&&footer.__zjSig===sig)place(footer);else{const node=zjNode(footerHtml);node.dataset.feedFooter='1';node.__zjSig=sig;if(footer){if(footer===cursor)cursor=cursor.nextElementSibling;footer.replaceWith(node);}place(node);}}
    else if(footer)footer.remove();
  }
  let feedShown=20; window.__zjMoreFeed=()=>{feedShown+=20;render();};
  function render(){
    const feed=$('#feed-posts'), mine=$('#my-posts'); if(!feed||!mine)return;
    let list=rows.filter(p=>p.mine||(p.visibility!=='private'&&!blockedSet.has(p.author_id)&&!hiddenPosts.has(p.id)&&!hiddenAuthors.has(p.author_id))); if(feedMode==='following')list=list.filter(p=>p.mine||followingSet.has(p.author_id)); if(feedMode==='recommend'){const boost=p=>settings.interests.some(t=>p.text.includes('#'+t))?1000:0;list.sort((a,b)=>(boost(b)+b.likes+b.replies+b.reposts*2)-(boost(a)+a.likes+a.replies+a.reposts*2)||new Date(b.created_at)-new Date(a.created_at));}else list.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    renderKeyed(feed,list.slice(0,feedShown),list.length>feedShown?`<button type="button" onclick="window.__zjMoreFeed()" style="display:block;margin:14px auto;padding:10px 22px;border-radius:999px;border:1px solid var(--line);background:var(--paper,#fffdf9);color:var(--ink);font:inherit;font-weight:700;cursor:pointer">加载更多</button>`:'',feedMode==='following'?'<div class="empty"><strong>关注流暂时安静</strong>关注一些人，他们的动态会出现在这里。</div>':'<div class="empty"><strong>广场暂时安静</strong>写下第一句话，让这里有一点回声。</div>');
    const own=rows.filter(p=>p.mine).sort((a,b)=>(b.pinned-a.pinned)||new Date(b.created_at)-new Date(a.created_at));
    if(profileTab==='friends'){renderFriends(mine);}
    else if(profileTab==='bookmarks'){const saved=rows.filter(p=>bookmarkSet.has(p.id));renderKeyed(mine,saved,'','<div class="empty"><strong>还没有收藏</strong>在帖子 ··· 菜单里点「收藏」就能存到这里。</div>');}
    else if(!own.length)mine.innerHTML='<div class="empty"><strong>还没有动态</strong>写下你的第一条文字吧。</div>';
    else{
      let filtered=own;
      if(mySearchQuery)filtered=filtered.filter(p=>p.text.toLowerCase().includes(mySearchQuery.toLowerCase()));
      if(myTimeRange!=='all'){
        const now=new Date();
        const start=myTimeRange==='month'?new Date(now.getFullYear(),now.getMonth(),1)
          :myTimeRange==='quarter'?new Date(now.getFullYear(),now.getMonth()-2,1)
          :new Date(now.getFullYear(),0,1);
        filtered=filtered.filter(p=>new Date(p.created_at)>=start);
      }
      if(!filtered.length){mine.innerHTML='<div class="empty"><strong>没有找到</strong>换个关键词或时间范围试试。</div>';}
      else{
      const sorted=[...filtered].sort((a,b)=>(b.pinned-a.pinned)||new Date(b.created_at)-new Date(a.created_at));
      const groups=new Map();
      for(const p of sorted){
        const d=new Date(p.created_at);
        const key=p.pinned?'pinned':`${d.getFullYear()}-${d.getMonth()}`;
        if(!groups.has(key))groups.set(key,{label:p.pinned?'📌 置顶':`${d.getFullYear()} 年 ${d.getMonth()+1} 月`,posts:[]});
        groups.get(key).posts.push(p);
      }
      const now=new Date();const currentKey=`${now.getFullYear()}-${now.getMonth()}`;
      mine.innerHTML=[...groups.entries()].map(([key,g])=>`
        <div class="month-group ${key==='pinned'||key===currentKey||mySearchQuery?'open':''}">
          <button type="button" class="month-head" data-month-toggle><strong>${g.label}</strong><span>${g.posts.length} 条 <span class="month-chevron">⌄</span></span></button>
          <div class="month-body">${g.posts.map(postMarkup).join('')}</div>
        </div>`).join('');
      }
    }
    document.querySelectorAll('[data-profile-tab]').forEach(b=>b.classList.toggle('active',b.dataset.profileTab===profileTab));
    const count=$('#my-post-count');if(count)count.textContent=String(own.filter(p=>!p.parent_id).length);
    const lc=$('#my-like-count');if(lc)lc.textContent=String(own.reduce((s,p)=>s+(p.likes||0),0));
    const rc=$('#my-reply-count');if(rc)rc.textContent=String(own.reduce((s,p)=>s+(p.comments||[]).filter(x=>!x.mine).length,0));
    renderNotices(own);renderTrends();syncSettingsAccount();applyCover();renderCoverRow();
    const n=$('#screen-profile .profile-name'),h=$('#screen-profile .handle'),bio=$('#screen-profile .profile-bio'),av=$('#screen-profile .avatar');if(n)n.textContent=profile?.display_name||(clientUser?'完善资料后开始':'浏览者');if(h){h.textContent=profile?publicHandle(profile.handle):(clientUser?'':'@访客');h.style.display=h.textContent?'':'none';}if(bio)bio.textContent=profile?.bio||'登录后发布你的想法，与大家交流。';const tav=$('#top-avatar');if(tav){const th=profile?.avatar_url?`<img src="${esc(profile.avatar_url)}" alt="">`:(profile?esc(initials(profile.display_name)):'访');if(tav.__zjH!==th){tav.__zjH=th;tav.innerHTML=th;}}
    if(av){const ah=profile?.avatar_url?`<img src="${esc(profile.avatar_url)}" alt="">`:(profile?esc(initials(profile.display_name)):(clientUser?'字':'访'));if(av.__zjH!==ah){av.__zjH=ah;av.innerHTML=ah;}}
  }
  const NOTICE_ICONS={
    like:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.4C7.2 16.6 3.6 13.4 3.6 9.7 3.6 7.1 5.6 5.1 8 5.1c1.6 0 3.1.8 4 2.1.9-1.3 2.4-2.1 4-2.1 2.4 0 4.4 2 4.4 4.6 0 3.7-3.6 6.9-8.4 10.7Z"/></svg>',
    reply:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h9a7 7 0 0 1 7 7v3"/></svg>',
    repost:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m16.8 3.6 3.4 3.4-3.4 3.4"/><path d="M20.2 7H8.4a4.4 4.4 0 0 0-4.4 4.4v.8"/><path d="m7.2 20.4-3.4-3.4 3.4-3.4"/><path d="M3.8 17h11.8a4.4 4.4 0 0 0 4.4-4.4v-.8"/></svg>',
    follow:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    mention:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="3.6"/><path d="M15.6 12v2.2a2.8 2.8 0 0 0 5.6 0V12a9.2 9.2 0 1 0-3.4 7.2"/></svg>',
    dm:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.5 11.8a7.8 7.8 0 0 1-7.8 7.8c-1.4 0-2.8-.4-4-1.1L4 20l1.6-4.4a7.8 7.8 0 1 1 14.9-3.8Z"/></svg>',
    group:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5"/><circle cx="16.8" cy="9.5" r="2.6"/><path d="M16 15.2c2.3.2 4 1.6 4.5 4.3"/></svg>'
  };
  async function renderFriends(box){
    if(!clientUser){box.innerHTML='<div class="empty"><strong>登录后查看好友</strong></div>';return;}
    const mutual=[...followingSet].filter(id=>followerSet.has(id));
    if(!mutual.length){box.innerHTML='<div class="empty"><strong>还没有好友</strong>和朋友互相关注后，会出现在这里，还能直接私信聊天。</div>';return;}
    box.innerHTML='<div class="empty">加载中…</div>';
    try{
      const {data}=await sb.from('profiles').select('id,display_name,handle,avatar_url,bio').in('id',mutual);
      const list=data||[];
      box.innerHTML='<button type="button" class="primary" id="create-group-btn" style="width:100%;padding:13px;border-radius:999px;font-weight:800;margin:6px 0 10px">＋ 发起群聊</button>'+list.map(u=>`<div class="friend-row">
        <button type="button" class="avatar avatar-btn" data-author-id="${esc(u.id)}">${u.avatar_url?`<img src="${esc(u.avatar_url)}" alt="">`:esc(initials(u.display_name))}</button>
        <button type="button" class="friend-main" data-author-id="${esc(u.id)}"><span class="friend-name">${esc(u.display_name)}</span><div class="friend-handle">${esc([publicHandle(u.handle),u.bio||''].filter(Boolean).join(' · '))}</div></button>
        <button type="button" class="msg-btn" data-friend-chat="${esc(u.id)}">发私信</button>
      </div>`).join('');
      box.querySelector('#create-group-btn')?.addEventListener('click',createGroupFlow);
      box.querySelectorAll('[data-friend-chat]').forEach(b=>b.addEventListener('click',()=>{
        const u=list.find(x=>x.id===b.dataset.friendChat);openChat(b.dataset.friendChat,u);
      }));
    }catch(err){box.innerHTML='<div class="empty"><strong>加载失败</strong>'+esc(friendlyError(err))+'</div>';}
  }
  async function renderNotices(own){
    const box=$('#notice-list');if(!box)return;
    if(!clientUser){box.innerHTML='<div class="empty"><strong>登录后查看通知</strong>私信、回复和关注都会出现在这里。</div>';updateNoticeBadge();return;}
    const words={like:'赞了你的动态',repost:'转发了你的动态',reply:'回复了你',follow:'开始关注你',mention:'在动态中提到了你'};
    const items=notifications.map(n=>({
      kind:n.type,at:n.created_at,unread:!n.read_at,
      name:n.actor_name||'字间用户',avatar:n.actor_avatar,
      text:words[n.type]||'与你互动',preview:n.post_text||'',
      postId:n.post_id,actorId:n.actor_id
    }));
    try{
      const {data}=await sb.from('direct_messages').select('id,sender_id,recipient_id,content,image_url,read_at,created_at,recalled').or(`sender_id.eq.${clientUser.id},recipient_id.eq.${clientUser.id}`).order('created_at',{ascending:false}).limit(100);
      const convs=new Map();
      for(const m of data||[]){
        const peer=m.sender_id===clientUser.id?m.recipient_id:m.sender_id;
        if(!convs.has(peer))convs.set(peer,{last:m,unread:0});
        if(m.recipient_id===clientUser.id&&!m.read_at)convs.get(peer).unread++;
      }
      const mutual=[...followingSet].filter(id=>followerSet.has(id));
      for(const id of mutual)if(!convs.has(id))convs.set(id,{last:null,unread:0});
      if(convs.size){
        const {data:profs}=await sb.from('profiles').select('id,display_name,avatar_url').in('id',[...convs.keys()]);
        const pm=new Map((profs||[]).map(x=>[x.id,x]));
        for(const [peer,cv] of convs){
          const who=pm.get(peer)||{display_name:'字间用户'};
          items.push({
            kind:'dm',at:cv.last?.created_at||new Date(0).toISOString(),unread:cv.unread>0,unreadCount:cv.unread,
            name:who.display_name,avatar:who.avatar_url,
            text:'',peer,who,
            preview:cv.last?(cv.last.recalled?'撤回了一条消息':(cv.last.sender_id===clientUser.id?'我：':'')+(cv.last.content||(cv.last.image_url?'[图片]':''))):'互相关注，打个招呼吧'
          });
        }
      }
      const myGroups=await fetchMyGroups();
      for(const g of myGroups){
        items.push({
          kind:'group',at:g.last?.created_at||g.created_at,unread:false,
          name:g.name,avatar:null,text:'',groupId:g.id,groupName:g.name,
          preview:g.last?(g.last.sender_id===clientUser.id?'我：':'')+(g.last.content||(g.last.image_url?'[图片]':'')):'群聊已创建，打个招呼吧'
        });
      }
    }catch(_){}
    if(!items.length){box.innerHTML='<div class="empty"><strong>暂时没有新通知</strong>私信、点赞、回复和关注都会出现在这里。</div>';updateNoticeBadge();return;}
    items.sort((a,b)=>new Date(b.at)-new Date(a.at));
    const now=new Date();const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    const weekAgo=new Date(today.getTime()-6*86400000);
    const groupOf=t=>{const d=new Date(t);return d>=today?'今天':d>=weekAgo?'本周':'更早';};
    const rowHtml=(it,extra='')=>`<button type="button" class="notice-row ${it.unread?'unread':''}" data-notice-kind="${it.kind}" data-notice-peer="${esc(it.peer||'')}" data-notice-post="${esc(it.postId||'')}" data-notice-actor="${esc(it.actorId||'')}" data-notice-group="${esc(it.groupId||'')}" data-notice-group-name="${esc(it.groupName||'')}">
        <span class="notice-ava"><span class="avatar">${it.avatar?`<img src="${esc(it.avatar)}" alt="">`:esc(initials(it.name))}</span><span class="notice-type ${it.kind}">${NOTICE_ICONS[it.kind]||NOTICE_ICONS.dm}</span></span>
        <span class="notice-main"><strong>${esc(it.name)}</strong>${it.text?' '+esc(it.text):''}${extra}${it.preview?`<div class="notice-preview">${esc(it.preview)}</div>`:''}</span>
        <span class="notice-side"><span>${it.at&&new Date(it.at).getFullYear()>1970?esc(relativeTime(it.at)):''}</span>${it.unreadCount?`<span class="dm-unread">${it.unreadCount}</span>`:it.unread?'<span class="notice-dot"></span>':''}</span>
      </button>`;
    // 按时间分组;组内同人同类(如连赞)合并成可折叠的一条
    const groups=['今天','本周','更早'].map(g=>({name:g,items:items.filter(it=>groupOf(it.at)===g)})).filter(g=>g.items.length);
    let html='';
    for(const g of groups){
      const gUnread=g.items.reduce((n,it)=>n+(it.unreadCount||(it.unread?1:0)),0);
      const gCollapsed=collapsedNoticeGroups.has(g.name);
      html+=`<div class="notice-group ${gCollapsed?'collapsed':''}"><button type="button" class="notice-group-head" data-notice-group-toggle="${g.name}" aria-expanded="${!gCollapsed}"><span>${g.name}</span><span class="notice-group-count">${g.items.length} 条</span>${gUnread?`<span class="notice-group-unread">${gUnread>99?'99+':gUnread}</span>`:''}<span class="notice-chevron">⌄</span></button><div class="notice-group-body">`;
      const seenClusters=new Set();
      for(const it of g.items){
        const clusterable=it.actorId&&['like','repost','reply','mention','follow'].includes(it.kind);
        const key=clusterable?`${g.name}|${it.actorId}|${it.kind}`:null;
        const siblings=key?g.items.filter(x=>x.actorId===it.actorId&&x.kind===it.kind):[it];
        if(key&&siblings.length>=2){
          if(seenClusters.has(key))continue;
          seenClusters.add(key);
          const cUnread=siblings.filter(x=>x.unread).length;
          const expanded=expandedNoticeClusters.has(key);
          html+=`<div class="notice-cluster ${expanded?'':'collapsed'}"><button type="button" class="notice-row notice-cluster-head ${cUnread?'unread':''}" data-notice-cluster-toggle="${esc(key)}" aria-expanded="${expanded}">
            <span class="notice-ava"><span class="avatar">${it.avatar?`<img src="${esc(it.avatar)}" alt="">`:esc(initials(it.name))}</span><span class="notice-type ${it.kind}">${NOTICE_ICONS[it.kind]||NOTICE_ICONS.dm}</span></span>
            <span class="notice-main"><strong>${esc(it.name)}</strong>${it.text?' '+esc(it.text):''} <span class="notice-cluster-count">· ${siblings.length} 条</span>${it.preview?`<div class="notice-preview">${esc(it.preview)}</div>`:''}</span>
            <span class="notice-side"><span>${it.at&&new Date(it.at).getFullYear()>1970?esc(relativeTime(it.at)):''}</span>${cUnread?`<span class="notice-unread-num">${cUnread>99?'99+':cUnread}</span>`:''}<span class="notice-chevron">⌄</span></span>
          </button><div class="notice-cluster-body">${siblings.map(x=>rowHtml(x)).join('')}</div></div>`;
        }else{
          html+=rowHtml(it);
        }
      }
      html+='</div></div>';
    }
    box.innerHTML=html;
    box.querySelectorAll('[data-notice-group-toggle]').forEach(head=>head.addEventListener('click',()=>{
      const name=head.dataset.noticeGroupToggle;
      const wrap=head.closest('.notice-group');
      const collapsed=wrap.classList.toggle('collapsed');
      head.setAttribute('aria-expanded',String(!collapsed));
      if(collapsed)collapsedNoticeGroups.add(name);else collapsedNoticeGroups.delete(name);
    }));
    box.querySelectorAll('[data-notice-cluster-toggle]').forEach(head=>head.addEventListener('click',()=>{
      const key=head.dataset.noticeClusterToggle;
      const wrap=head.closest('.notice-cluster');
      const collapsed=wrap.classList.toggle('collapsed');
      head.setAttribute('aria-expanded',String(!collapsed));
      if(collapsed)expandedNoticeClusters.delete(key);else expandedNoticeClusters.add(key);
    }));
    box.querySelectorAll('[data-notice-kind]').forEach(row=>row.addEventListener('click',async()=>{
      const kind=row.dataset.noticeKind;
      if(kind==='dm'){const {data:who}=await sb.from('profiles').select('id,display_name,avatar_url').eq('id',row.dataset.noticePeer).maybeSingle();openChat(row.dataset.noticePeer,who);return;}
      if(kind==='group'){openGroupChat({id:row.dataset.noticeGroup,name:row.dataset.noticeGroupName});return;}
      if(row.dataset.noticePost){const p=rows.find(x=>x.id===row.dataset.noticePost);if(p){openPostDetail(p);return;}}
      if(row.dataset.noticeActor)openUserProfile(row.dataset.noticeActor);
    }));
    updateNoticeBadge();
  }
  function renderTrends(){
    const counts=new Map();
    for(const p of rows){const tags=p.text.match(/#[\p{L}\p{N}_]+/gu)||[];for(const t of new Set(tags))counts.set(t,(counts.get(t)||0)+1);}
    const top=[...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5);
    const tl=$('#trend-list');if(tl){const h=top.length?top.map(([t,n])=>`<div class="trend" data-topic="${esc(t.slice(1))}" style="cursor:pointer"><div><div class="trend-name">${esc(t)}</div></div><span class="trend-count">${n} 条</span></div>`).join(''):'<p class="about-copy">还没有话题。发帖时带上 #话题，这里就会热闹起来。</p>';if(tl.__zjH!==h){tl.__zjH=h;tl.innerHTML=h;}}
    const tp=$('#topic-list');if(tp){const h2=top.length?top.map(([t,n])=>`<div class="topic-card" data-topic="${esc(t.slice(1))}"><span class="topic-tag">${esc(t)}</span><p>${n} 条动态正在聊这个话题</p></div>`).join(''):'<div class="empty"><strong>还没有话题</strong>发帖时带上 #话题，成为第一个开启话题的人。</div>';if(tp.__zjH!==h2){tp.__zjH=h2;tp.innerHTML=h2;}}
  }
  async function fetchSocial(){
    if(!sb){socialReady=false;return;}
    try{
      if(clientUser){
        const [f,b,n]=await Promise.all([
          sb.from('follows').select('following_id').eq('follower_id',clientUser.id),
          sb.from('bookmarks').select('post_id').eq('user_id',clientUser.id),
          sb.from('notifications').select('id,actor_id,type,post_id,created_at,read_at').eq('user_id',clientUser.id).order('created_at',{ascending:false}).limit(50)
        ]);
        if(f.error||b.error||n.error)throw (f.error||b.error||n.error);
        followingSet=new Set((f.data||[]).map(x=>x.following_id));
        try{const fr=await sb.from('follows').select('follower_id').eq('following_id',clientUser.id);if(!fr.error)followerSet=new Set((fr.data||[]).map(x=>x.follower_id));}catch(_){}
        try{const dm=await sb.from('direct_messages').select('id',{count:'exact',head:true}).eq('recipient_id',clientUser.id).is('read_at',null);dmUnread=dm.count||0;updateDmBadge();}catch(_){}
        try{const bl=await sb.from('blocks').select('blocked_id').eq('blocker_id',clientUser.id);if(!bl.error)blockedSet=new Set((bl.data||[]).map(x=>x.blocked_id));}catch(_){}
        bookmarkSet=new Set((b.data||[]).map(x=>x.post_id));
        notifications=n.data||[];
        const actorIds=[...new Set(notifications.map(x=>x.actor_id))];
        if(actorIds.length){const p=await sb.from('profiles').select('id,display_name,handle,avatar_url').in('id',actorIds);const m=new Map((p.data||[]).map(x=>[x.id,x]));for(const x of notifications){x.actor_name=m.get(x.actor_id)?.display_name;x.actor_avatar=m.get(x.actor_id)?.avatar_url;}}
        const postIds=[...new Set(notifications.map(x=>x.post_id).filter(Boolean))];
        if(postIds.length){const p=await sb.from('posts').select('id,content').in('id',postIds);const m=new Map((p.data||[]).map(x=>[x.id,x.content]));for(const x of notifications)if(x.post_id)x.post_text=(m.get(x.post_id)||'').slice(0,60);}
        const [fc,gc]=await Promise.all([
          sb.from('follows').select('follower_id',{count:'exact',head:true}).eq('following_id',clientUser.id),
          sb.from('follows').select('following_id',{count:'exact',head:true}).eq('follower_id',clientUser.id)
        ]);
        const fe=$('#my-follower-count');if(fe)fe.textContent=String(fc.count||0);
        const ge=$('#my-following-count');if(ge)ge.textContent=String(gc.count||0);
      }else{followingSet=new Set();bookmarkSet=new Set();blockedSet=new Set();notifications=[];}
      socialReady=true;
    }catch(_){socialReady=false;}
    updateNoticeBadge();
  }
  function updateDmBadge(){const b=$('#dm-badge');if(!b)return;b.hidden=!dmUnread;b.textContent=dmUnread>99?'99+':String(dmUnread);}
  function unreadNoticeCount(){return notifications.filter(n=>!n.read_at).length+dmUnread;}
  function updateNoticeBadge(){
    const unread=unreadNoticeCount();
    document.querySelectorAll('button[data-page="notifications"] .nav-icon').forEach(icon=>{
      let b=icon.querySelector('.nav-badge');
      if(!b){b=document.createElement('span');b.className='nav-badge';icon.classList.add('nav-icon-badge');icon.appendChild(b);}
      b.hidden=!unread;
      b.textContent=unread>99?'99+':String(unread);
      b.setAttribute('aria-label',unread?`未读通知 ${unread}`:'');
    });
    const readAll=$('#notice-read-all');
    if(readAll){readAll.hidden=!unread||!clientUser;readAll.disabled=false;}
  }
  async function markNoticesRead(){
    if(!clientUser||!unreadNoticeCount())return;
    const btn=$('#notice-read-all');if(btn)btn.disabled=true;
    const nowIso=new Date().toISOString();
    let failed=false;
    if(notifications.some(n=>!n.read_at)){
      const {error}=await sb.from('notifications').update({read_at:nowIso}).eq('user_id',clientUser.id).is('read_at',null);
      if(error)failed=true;else notifications.forEach(n=>{n.read_at=n.read_at||nowIso;});
    }
    if(dmUnread>0){
      const {error}=await sb.from('direct_messages').update({read_at:nowIso}).eq('recipient_id',clientUser.id).is('read_at',null);
      if(error)failed=true;else{dmUnread=0;updateDmBadge();}
    }
    updateNoticeBadge();
    if(failed){toast('标记已读失败，检查一下网络再试');if(btn)btn.disabled=false;return;}
    toast('已全部标为已读');
    renderNotices();
  }
  async function toggleFollow(userId){
    if(!clientUser||!profile){openAuth();return;}
    if(!socialReady){toast('关注功能需要先完成数据库升级');return;}
    try{
      let r;
      if(followingSet.has(userId))r=await sb.from('follows').delete().eq('follower_id',clientUser.id).eq('following_id',userId);
      else r=await sb.from('follows').insert({follower_id:clientUser.id,following_id:userId});
      if(r.error)throw r.error;
      await fetchSocial();render();if(viewingUser)await openUserProfile(viewingUser,true);
      toast(followingSet.has(userId)?'已关注':'已取消关注');
    }catch(e){toast('操作失败：'+friendlyError(e));}
  }
  async function toggleBookmark(p){
    if(!clientUser||!profile){openAuth();return;}
    if(!socialReady){toast('收藏功能需要先完成数据库升级');return;}
    try{
      let r;
      if(bookmarkSet.has(p.id))r=await sb.from('bookmarks').delete().eq('user_id',clientUser.id).eq('post_id',p.id);
      else r=await sb.from('bookmarks').insert({user_id:clientUser.id,post_id:p.id});
      if(r.error)throw r.error;
      if(bookmarkSet.has(p.id))bookmarkSet.delete(p.id);else bookmarkSet.add(p.id);
      paintAction(p,'bookmark');if(profileTab==='bookmarks'&&$('#screen-profile')?.classList.contains('active'))render(); /* v267 原地更新,不重画列表不跳页 */
      toast(bookmarkSet.has(p.id)?'已收藏':'已取消收藏');
    }catch(e){toast('操作失败：'+friendlyError(e));}
  }
  async function openUserProfile(userId,keep){
    if(!userId)return;
    viewingUser=userId;
    let who=null;
    try{const {data}=await sb.from('profiles').select('id,handle,display_name,bio,cover,avatar_url').eq('id',userId).maybeSingle();who=data;}catch(_){}
    if(!who){const p=rows.find(x=>x.author_id===userId);who={id:userId,display_name:p?.name||'字间用户',handle:(p?.handle||'').replace(/^@+/,''),bio:''};}
    $('#user-avatar').innerHTML=who.avatar_url?`<img src="${esc(who.avatar_url)}" alt="">`:esc(initials(who.display_name));
    const ucover=document.querySelector('#screen-user .profile-cover');if(ucover)ucover.style.background=(who.cover&&/^https?:/.test(who.cover))?`url("${who.cover}") center/cover no-repeat`:((who.cover&&COVERS[who.cover])?COVERS[who.cover]:'');
    $('#user-name').textContent=who.display_name||'字间用户';
    const uh=$('#user-handle');uh.textContent=publicHandle(who.handle);uh.style.display=uh.textContent?'':'none';
    $('#user-bio').textContent=who.bio||'这个人还没有写简介。';
    const own=rows.filter(p=>p.author_id===userId).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    $('#user-post-count').textContent=String(own.length);
    $('#user-posts').innerHTML=own.length?own.map(postMarkup).join(''):'<div class="empty"><strong>还没有动态</strong></div>';
    const btn=$('#user-follow-btn');
    const isMe=clientUser&&clientUser.id===userId;
    btn.hidden=!!isMe;
    btn.textContent=followingSet.has(userId)?'已关注':'关注';
    btn.classList.toggle('following',followingSet.has(userId));
    btn.onclick=()=>toggleFollow(userId);
    const msgBtn=$('#user-msg-btn');
    const mutual=followingSet.has(userId)&&followerSet.has(userId);
    msgBtn.hidden=!!isMe;
    msgBtn.textContent=mutual?'发私信':'互相关注后可私信';
    msgBtn.style.opacity=mutual?'1':'.55';
    msgBtn.onclick=()=>{if(mutual)openChat(userId,who);else toast('双方互相关注后才能私信聊天');};
    if(socialReady){
      try{
        const [fc,gc]=await Promise.all([
          sb.from('follows').select('follower_id',{count:'exact',head:true}).eq('following_id',userId),
          sb.from('follows').select('following_id',{count:'exact',head:true}).eq('follower_id',userId)
        ]);
        $('#user-follower-count').textContent=String(fc.count||0);
        $('#user-following-count').textContent=String(gc.count||0);
      }catch(_){}
    }
    if(!keep){
      document.querySelectorAll('.screen').forEach(s=>{const on=s.id==='screen-user';s.classList.toggle('active',on);s.style.display=on?'block':'none';});
      window.scrollTo(0,0);
    }
  }
  const dmScreen=document.createElement('section');
  dmScreen.className='screen';dmScreen.id='screen-dm';dmScreen.setAttribute('aria-label','私信');
  dmScreen.innerHTML='<div class="page-heading"><button class="action" data-dm-back type="button">← 返回</button><h1 style="font-size:18px">私信</h1><span></span></div><div class="panel" style="padding:4px 12px"><div id="dm-list"></div></div>';
  if(mainInner)mainInner.appendChild(dmScreen);
  const chatScreen=document.createElement('section');
  chatScreen.className='screen';chatScreen.id='screen-chat';chatScreen.setAttribute('aria-label','聊天');
  chatScreen.innerHTML='<div class="page-heading"><button class="action" data-chat-back type="button">← 返回</button><h1 style="font-size:18px" id="chat-title">聊天</h1><span></span></div><div class="chat-thread" id="chat-thread"></div><div class="chat-input-row" id="chat-input-row" hidden><button type="button" id="chat-image-btn" aria-label="发送图片" title="发送图片" style="background:var(--soft);color:var(--muted);padding:9px 12px"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10" r="1.6"/><path d="m5 17 4.5-4.5 3 3L16 12l3 3"/></svg></button><button type="button" id="chat-expiry" aria-label="选择消息停留时间" style="background:var(--soft);color:var(--muted);padding:9px 12px">♾</button><input id="chat-input" maxlength="2000" placeholder="写点什么…" aria-label="私信内容"><button type="button" id="chat-send">发送</button></div>';
  if(mainInner)mainInner.appendChild(chatScreen);
  function showScreen(id){document.querySelectorAll('.screen').forEach(s=>{const on=s.id===id;s.classList.toggle('active',on);s.style.display=on?'block':'none';});window.scrollTo(0,0);}
  async function openDmList(){
    if(!clientUser){openAuth();return;}
    showScreen('screen-dm');
    const list=$('#dm-list');list.innerHTML='<div class="empty">加载中…</div>';
    try{
      const {data,error}=await sb.from('direct_messages').select('id,sender_id,recipient_id,content,image_url,read_at,created_at').or(`sender_id.eq.${clientUser.id},recipient_id.eq.${clientUser.id}`).order('created_at',{ascending:false}).limit(200);
      if(error)throw error;
      const convs=new Map();
      for(const m of data||[]){
        const peer=m.sender_id===clientUser.id?m.recipient_id:m.sender_id;
        if(!convs.has(peer))convs.set(peer,{peer,last:m,unread:0});
        if(m.recipient_id===clientUser.id&&!m.read_at)convs.get(peer).unread++;
      }
      const mutual=[...followingSet].filter(id=>followerSet.has(id));
      for(const id of mutual)if(!convs.has(id))convs.set(id,{peer:id,last:null,unread:0});
      if(!convs.size){list.innerHTML='<div class="empty"><strong>还没有私信</strong>和朋友互相关注后，就能在这里聊天了。</div>';return;}
      const ids=[...convs.keys()];
      const {data:profs}=await sb.from('profiles').select('id,display_name,handle,avatar_url').in('id',ids);
      const pm=new Map((profs||[]).map(x=>[x.id,x]));
      list.innerHTML=[...convs.values()].map(cv=>{
        const who=pm.get(cv.peer)||{display_name:'字间用户'};
        const preview=cv.last?(cv.last.sender_id===clientUser.id?'我：':'')+(cv.last.content||(cv.last.image_url?'[图片]':'')):'互相关注，打个招呼吧';
        return `<button type="button" class="dm-row" data-dm-peer="${esc(cv.peer)}"><span class="avatar">${who.avatar_url?`<img src="${esc(who.avatar_url)}" alt="">`:esc(initials(who.display_name))}</span><span class="dm-row-main"><span class="dm-row-name">${esc(who.display_name)}</span><div class="dm-row-preview">${esc(preview)}</div></span>${cv.unread?`<span class="dm-unread">${cv.unread}</span>`:''}</button>`;
      }).join('');
      list.querySelectorAll('[data-dm-peer]').forEach(b=>b.addEventListener('click',()=>openChat(b.dataset.dmPeer,pm.get(b.dataset.dmPeer))));
    }catch(err){list.innerHTML='<div class="empty"><strong>加载失败</strong>'+esc(friendlyError(err))+'</div>';}
  }
  async function renderChat(){
    if(chatMode==='group')return renderGroupChat();
    if(!chatPeer)return;
    try{
      const {data,error}=await sb.from('direct_messages').select('id,sender_id,content,image_url,created_at,expires_at,recalled').or(`and(sender_id.eq.${clientUser.id},recipient_id.eq.${chatPeer}),and(sender_id.eq.${chatPeer},recipient_id.eq.${clientUser.id})`).order('created_at',{ascending:true}).limit(200);
      if(error)throw error;
      const thread=$('#chat-thread');
      thread.innerHTML=(data||[]).length?(data||[]).map(m=>m.recalled?`<div class="chat-time">${m.sender_id===clientUser.id?'你撤回了一条消息':'对方撤回了一条消息'}</div>`:`<div class="chat-bubble ${m.sender_id===clientUser.id?'me':'them'}" ${m.sender_id===clientUser.id?`data-own-msg="${m.id}" data-msg-at="${m.created_at}"`:''}>${m.image_url?`<img src="${esc(m.image_url)}" alt="图片消息" loading="lazy" class="chat-msg-img" onclick="window.open(this.src,'_blank')">`:''}${m.content?esc(m.content):''}${m.expires_at?`<div style="font-size:11px;opacity:.75;margin-top:4px">⏳ ${expiryLabel(m.expires_at)}</div>`:''}</div>`).join(''):'<div class="chat-time">互相关注成功，来说第一句话吧</div>';
      thread.scrollTop=thread.scrollHeight;
      await sb.from('direct_messages').update({read_at:new Date().toISOString()}).eq('recipient_id',clientUser.id).eq('sender_id',chatPeer).is('read_at',null);
      dmUnread=Math.max(0,dmUnread-((data||[]).filter(m=>m.sender_id===chatPeer).length?0:0));
      fetchSocial();
    }catch(err){toast('加载失败：'+friendlyError(err));}
  }
  function openChat(peerId,who){
    if(!clientUser){openAuth();return;}
    chatMode='dm';chatGroup=null;
    chatPeer=peerId;
    $('#chat-title').textContent=who?.display_name||'聊天';
    showScreen('screen-chat');document.body.classList.add('chat-open');window.scrollTo(0,0);
    $('#chat-input-row').hidden=false;
    renderChat();
    clearInterval(chatTimer);
    chatTimer=setInterval(()=>{if($('#screen-chat')?.classList.contains('active'))renderChat();else{clearInterval(chatTimer);$('#chat-input-row').hidden=true;}},5000);
  }
  async function sendChat(){
    const input=$('#chat-input');const text=input.value.trim();
    if(!text)return;
    if(chatMode==='group'){
      if(!chatGroup)return;
      input.value='';
      try{
        const {error}=await sb.from('group_messages').insert({group_id:chatGroup.id,sender_id:clientUser.id,content:text,expires_at:chatExpiry?new Date(Date.now()+chatExpiry*60000).toISOString():null});
        if(error)throw error;
        await renderGroupChat();
      }catch(err){input.value=text;toast('发送失败：'+friendlyError(err));}
      return;
    }
    if(!chatPeer)return;
    input.value='';
    try{
      const {error}=await sb.from('direct_messages').insert({sender_id:clientUser.id,recipient_id:chatPeer,content:text,expires_at:chatExpiry?new Date(Date.now()+chatExpiry*60000).toISOString():null});
      if(error)throw error;
      await renderChat();
    }catch(err){input.value=text;toast('发送失败：'+friendlyError(err));}
  }

  /* v232 私信/群聊发图片:压缩后传 post-images 桶,image_url 落消息表,纯图片 content 为空 */
  async function sendChatImage(file){
    if(!file||!clientUser)return;
    if(!file.type.startsWith('image/')){toast('请选择图片文件');return;}
    if(file.size>20*1024*1024){toast('图片太大了，请选 20MB 以内的');return;}
    if(chatMode==='group'?!chatGroup:!chatPeer)return;
    const btn=$('#chat-image-btn');if(btn){btn.disabled=true;btn.textContent='…';}
    try{
      let img;try{img=await createImageBitmap(file);}catch(_){img=await new Promise((res,rej)=>{const i=new Image();const u=URL.createObjectURL(file);i.onload=()=>{URL.revokeObjectURL(u);res(i);};i.onerror=rej;i.src=u;});}
      const scale=Math.min(1,1600/Math.max(img.width,img.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',0.85));if(!blob)throw new Error('blob');
      const path=`${clientUser.id}/dm-${Date.now()}.jpg`;
      const up=await sb.storage.from('post-images').upload(path,blob,{contentType:'image/jpeg',upsert:true});
      if(up.error)throw up.error;
      const image_url=sb.storage.from('post-images').getPublicUrl(path).data.publicUrl;
      const expires_at=chatExpiry?new Date(Date.now()+chatExpiry*60000).toISOString():null;
      const {error}=chatMode==='group'
        ?await sb.from('group_messages').insert({group_id:chatGroup.id,sender_id:clientUser.id,content:'',image_url,expires_at})
        :await sb.from('direct_messages').insert({sender_id:clientUser.id,recipient_id:chatPeer,content:'',image_url,expires_at});
      if(error)throw error;
      if(chatMode==='group')await renderGroupChat();else await renderChat();
    }catch(err){toast('发送失败：'+friendlyError(err));}
    finally{if(btn){btn.disabled=false;btn.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10" r="1.6"/><path d="m5 17 4.5-4.5 3 3L16 12l3 3"/></svg>';}}
  }
  async function openGroupChat(group){
    if(!clientUser){openAuth();return;}
    chatMode='group';chatGroup=group;chatPeer=null;
    $('#chat-title').textContent=group.name;
    showScreen('screen-chat');document.body.classList.add('chat-open');window.scrollTo(0,0);
    $('#chat-input-row').hidden=false;
    renderGroupChat();
    clearInterval(chatTimer);
    chatTimer=setInterval(()=>{if($('#screen-chat')?.classList.contains('active'))renderGroupChat();else{clearInterval(chatTimer);$('#chat-input-row').hidden=true;}},5000);
  }
  async function renderGroupChat(){
    if(!chatGroup)return;
    try{
      const [{data:msgs,error},{data:members}]=await Promise.all([
        sb.from('group_messages').select('id,sender_id,content,image_url,created_at,expires_at').eq('group_id',chatGroup.id).order('created_at',{ascending:true}).limit(200),
        sb.from('group_members').select('user_id').eq('group_id',chatGroup.id)
      ]);
      if(error)throw error;
      const memberIds=(members||[]).map(x=>x.user_id);
      $('#chat-title').textContent=chatGroup.name+(memberIds.length?'（'+memberIds.length+'）':'');
      const missing=memberIds.filter(id=>!groupMembersCache.has(id));
      if(missing.length){
        const {data:profs}=await sb.from('profiles').select('id,display_name,avatar_url').in('id',missing);
        for(const p of profs||[])groupMembersCache.set(p.id,p);
      }
      const thread=$('#chat-thread');
      thread.innerHTML=(msgs||[]).length?(msgs||[]).map(m=>{
        const mine=m.sender_id===clientUser.id;
        const who=groupMembersCache.get(m.sender_id);
        if(m.content==='已撤回')return `<div class="chat-time">${mine?'你撤回了一条消息':esc(who?.display_name||'成员')+'撤回了一条消息'}</div>`;
        return `${mine?'':`<div class="group-sender">${esc(who?.display_name||'字间用户')}</div>`}<div class="chat-bubble ${mine?'me':'them'}" ${mine?`data-own-gmsg="${m.id}" data-msg-at="${m.created_at}"`:''}>${m.image_url?`<img src="${esc(m.image_url)}" alt="图片消息" loading="lazy" class="chat-msg-img" onclick="window.open(this.src,'_blank')">`:''}${m.content?esc(m.content):''}${m.expires_at?`<div style="font-size:11px;opacity:.75;margin-top:4px">⏳ ${expiryLabel(m.expires_at)}</div>`:''}</div>`;
      }).join(''):'<div class="chat-time">群建好了，来说第一句话吧</div>';
      thread.scrollTop=thread.scrollHeight;
    }catch(err){toast('加载失败：'+friendlyError(err));}
  }
  async function fetchMyGroups(){
    if(!clientUser)return [];
    try{
      const {data:memberships}=await sb.from('group_members').select('group_id').eq('user_id',clientUser.id);
      const ids=(memberships||[]).map(x=>x.group_id);
      if(!ids.length)return [];
      const {data:groups}=await sb.from('chat_groups').select('id,name,owner_id,created_at').in('id',ids);
      const {data:msgs}=await sb.from('group_messages').select('group_id,sender_id,content,image_url,created_at').in('group_id',ids).order('created_at',{ascending:false}).limit(100);
      const lastBy=new Map();
      for(const m of msgs||[])if(!lastBy.has(m.group_id))lastBy.set(m.group_id,m);
      return (groups||[]).map(g=>({...g,last:lastBy.get(g.id)||null}));
    }catch(_){return [];}
  }
  async function createGroupFlow(){
    if(!clientUser){openAuth();return;}
    const mutual=[...followingSet].filter(id=>followerSet.has(id));
    if(!mutual.length){toast('先和朋友互相关注，才能拉他们进群');return;}
    const {data:profs}=await sb.from('profiles').select('id,display_name,handle,avatar_url').in('id',mutual);
    const list=profs||[];
    openSheet('发起群聊',[]);
    $('#sheet-items').innerHTML=`
      <input id="group-name-input" maxlength="40" placeholder="群名称，如：读书小分队" style="width:100%;border:1px solid var(--line);border-radius:12px;padding:11px 14px;font:inherit;background:var(--soft);color:var(--ink);margin-bottom:12px">
      <div style="max-height:46vh;overflow:auto;text-align:left">${list.map(u=>`
        <label class="friend-row" style="cursor:pointer">
          <span class="avatar">${u.avatar_url?`<img src="${esc(u.avatar_url)}" alt="">`:esc(initials(u.display_name))}</span>
          <span class="friend-main"><span class="friend-name">${esc(u.display_name)}</span>${publicHandle(u.handle)?`<div class="friend-handle">${esc(publicHandle(u.handle))}</div>`:''}</span>
          <input type="checkbox" data-group-pick="${esc(u.id)}" style="width:22px;height:22px;accent-color:var(--accent)">
        </label>`).join('')}</div>
      <button type="button" class="primary" id="group-create-btn" style="width:100%;margin-top:14px;padding:13px;border-radius:999px;font-weight:800">创建群聊</button>`;
    document.querySelector('#group-create-btn')?.addEventListener('click',async()=>{
      const name=document.querySelector('#group-name-input').value.trim()||'字间群聊';
      const picked=[...document.querySelectorAll('[data-group-pick]:checked')].map(x=>x.dataset.groupPick);
      if(!picked.length){toast('至少选一位好友');return;}
      try{
        const {data:g,error}=await sb.from('chat_groups').insert({name,owner_id:clientUser.id}).select('id,name,owner_id,created_at').single();
        if(error)throw error;
        const rows=[clientUser.id,...picked].map(uid=>({group_id:g.id,user_id:uid}));
        const {error:e2}=await sb.from('group_members').insert(rows);
        if(e2)throw e2;
        closeSheet();
        toast('群聊「'+name+'」建好了');
        openGroupChat(g);
      }catch(err){toast('建群失败：'+friendlyError(err));}
    });
  }

  /* v228 广场实时同步:Realtime推送+轮询兜底,所有人时刻看到新状态 */
  let liveChannel=null,liveTimer=null,fetchingCloud=false;
  async function fetchCloudLive(){
    if(fetchingCloud||document.hidden)return;
    fetchingCloud=true;
    const y=window.scrollY;
    let anchor=null,anchorTop=0;
    if(y>140){for(const el of document.querySelectorAll('#feed-posts .post')){const r=el.getBoundingClientRect();if(r.bottom>90){anchor=el.dataset.postId;anchorTop=r.top;break;}}}
    try{await fetchCloud();const pill=$('#new-posts-pill');if(pill)pill.classList.remove('show');
      if(anchor){const el=document.querySelector(`#feed-posts .post[data-post-id="${anchor}"]`);if(el)window.scrollBy(0,el.getBoundingClientRect().top-anchorTop);}
    }catch(_){}finally{fetchingCloud=false;}
  }
  function startPlazaLive(){
    if(!sb||liveChannel||!sb.channel)return;
    try{
      liveChannel=sb.channel('plaza-live-v228')
        .on('postgres_changes',{event:'*',schema:'public',table:'posts'},()=>{clearTimeout(liveTimer);liveTimer=setTimeout(fetchCloudLive,500);})
        .subscribe();
    }catch(_){liveChannel=null;}
  }
  async function fetchCloud(){
    if(!sb)return false;
    const {data:main,error}=await withTimeout(sb.from('posts').select('id,author_id,parent_id,content,image_url,created_at,likes_count,replies_count,reposts_count,visibility,pinned,expires_at').is('parent_id',null).order('created_at',{ascending:false}).limit(100),12000,'广场加载');
    if(error)throw error;
    const top=main||[], ids=top.map(p=>p.id);
    /* v218 广场提速:回复/作者/点赞并行拉,不再串行等四轮海外请求 */
    const mainAuthorIds=[...new Set(top.map(p=>p.author_id))];
    const [repR,profR,likeR,repostR]=await withTimeout(Promise.all([
      ids.length?sb.from('posts').select('id,author_id,parent_id,content,image_url,created_at,likes_count,replies_count,reposts_count,visibility,pinned,expires_at').in('parent_id',ids).order('created_at',{ascending:true}):Promise.resolve({data:[]}),
      mainAuthorIds.length?sb.from('profiles').select('id,handle,display_name,bio,cover,avatar_url').in('id',mainAuthorIds):Promise.resolve({data:[]}),
      (clientUser&&ids.length)?sb.from('post_likes').select('post_id').eq('user_id',clientUser.id).in('post_id',ids):Promise.resolve({data:[]}),
      (clientUser&&ids.length)?sb.from('post_reposts').select('post_id').eq('user_id',clientUser.id).in('post_id',ids):Promise.resolve({data:[]})
    ]),12000,'广场加载');
    if(repR.error)throw repR.error; if(profR.error)throw profR.error; if(likeR.error)throw likeR.error; if(repostR.error)throw repostR.error;
    const replies=repR.data||[]; let profRows=profR.data||[];
    const extraAuthorIds=[...new Set(replies.map(p=>p.author_id))].filter(id=>!profRows.some(p=>p.id===id));
    if(extraAuthorIds.length){const p=await sb.from('profiles').select('id,handle,display_name,bio,cover,avatar_url').in('id',extraAuthorIds);if(!p.error)profRows=profRows.concat(p.data||[]);}
    const profMap=new Map(profRows.map(p=>[p.id,p])); profile=clientUser?(profMap.get(clientUser.id)||profile):null;try{if(profile)localStorage.setItem('zijian-profile-cache',JSON.stringify(profile));else localStorage.removeItem('zijian-profile-cache');}catch(_){}
    const likeSet=new Set((likeR.data||[]).map(x=>x.post_id)),repostSet=new Set((repostR.data||[]).map(x=>x.post_id));
    const mappedTop=top.map(p=>mapPost(p,profMap,likeSet,repostSet)), byId=new Map(mappedTop.map(p=>[p.id,p]));
    for(const r of replies){const par=byId.get(r.parent_id);if(par)par.comments.push(mapPost(r,profMap,new Set(),new Set()));}
    rows=mappedTop.filter(p=>!p.expires_at||new Date(p.expires_at)>new Date());dataReady=true;latestPostAt=mappedTop.length?mappedTop[0].created_at:null;cacheRows();render();fetchSocial().then(()=>render()).catch(()=>{}); /* 关注/通知后台补,不挡广场首屏 */
    setStatus('云端已连接 · 所有人可阅读，登录后参与互动');
    return true;
  }
  async function ensureProfile(){
    if(!clientUser||!sb)return false;
    const {data,error}=await sb.from('profiles').select('id,handle,display_name,bio,cover,avatar_url').eq('id',clientUser.id).maybeSingle();
    if(error)throw error;
    if(data){profile=data;try{localStorage.setItem('zijian-profile-cache',JSON.stringify(profile));}catch(_){}return true;}
    // 新用户自动建主页，不再多一步填资料；用户名被占就自动加后缀
    const meta=clientUser.user_metadata||{};
    let base=normalizeHandle(meta.handle||'').replace(/[^\p{Script=Han}a-z0-9_]/gu,'').slice(0,24);
    if(!base||!isValidHandle(base)||isPrivateHandle(base))base='zijian'+Math.floor(1000+Math.random()*9000);
    for(let i=0;i<6;i++){
      const handle=i===0?base:(base+Math.floor(100+Math.random()*900)).slice(0,32);
      const ins=await sb.from('profiles').insert({id:clientUser.id,handle,display_name:(meta.display_name&&!isPrivateHandle(meta.display_name))?meta.display_name:handle,bio:''}).select('id,handle,display_name,bio,cover,avatar_url').single();
      if(!ins.error&&ins.data){profile=ins.data;try{localStorage.setItem('zijian-profile-cache',JSON.stringify(profile));}catch(_){}return true;}
      if(!/duplicate|unique/i.test(String(ins.error?.message||'')))break;
    }
    profile=null;openAuth();$('#cloud-profile-form').hidden=false;
    $('#cloud-profile-handle').value=base;
    $('#cloud-profile-error').textContent='首次登录请设置用户名。';
    return false;
  }
  let syncInFlight=null;
  function syncAuth(){ if(syncInFlight)return syncInFlight; syncInFlight=syncAuthInner().finally(()=>{syncInFlight=null;}); return syncInFlight; }
  async function syncAuthInner(){
    if(!sb)return;
    if(clientUser){
      try{const [ok]=await Promise.all([ensureProfile(),fetchCloud()]);if(!ok)setStatus('已登录 · 完善资料后即可发帖');}
      catch(e){if(loadCache())render();setStatus('云端读取失败 · 显示本机缓存，稍后重试',false);}
    }else{
      profile=null;
      try{await fetchCloud();}catch(e){if(loadCache()){render();setStatus('网络暂时不可用 · 显示本机云端缓存',false);}else{setStatus('云端暂时无法连接 · 请检查网络后刷新',false);}}
    }
    updateAccountButton();startPlazaLive();
  }
  function updateAccountButton(){const b=$('#cloud-account');if(!b)return;b.textContent=clientUser?(profile?(publicHandle(profile.handle)||profile.display_name||'我的账号'):'完善资料'):'登录 / 注册';}
  function friendlyError(e){const m=String(e?.message||e||'操作失败');if(/redirect|allow.list|not allowed/i.test(m))return 'Supabase 尚未允许字间的登录回跳网址，请完成 Auth URL 配置后重试。';if(/already registered|already exists/i.test(m))return '这个账号已经注册过了，密码不对，请检查后重试。';
    if(/invalid login credentials/i.test(m))return '邮箱或密码不正确，请检查后重试。';
    if(/email not confirmed/i.test(m))return '邮箱还没验证，请先到邮箱里点击确认链接。';
    if(/duplicate|unique/i.test(m))return '这个用户名已经被使用，请换一个。';
    if(/permission denied/i.test(m))return '没有权限执行这个操作，请重新登录后再试。';
    if(/row-level security/i.test(m))return '这个操作被安全规则拦下了，只能操作自己的内容。';
    if(/failed to fetch|network/i.test(m))return '网络连接失败，请检查网络后重试。';
    if(/jwt|token.*expired|session/i.test(m))return '登录状态已过期，请重新登录。';
    if(/rate limit|too many/i.test(m))return '操作太频繁了，稍等一会儿再试。';
    if(/expired|otp_expired|invalid.*token|token.*invalid/i.test(m))return '重置链接已过期或已用过，请重新发送重置邮件，再点最新那封。';
    if(/same.*password|different from the old/i.test(m))return '新密码不能和旧密码一样，换一个。';
    if(/weak|at least/i.test(m))return '新密码太弱，至少 8 位，混上字母和数字。';
    if(/sending.*email|error sending/i.test(m))return '重置邮件发送失败，稍等一分钟再点一次。';
    return '操作失败，请稍后再试。';}
  function accountToEmail(account){
    const a=String(account||'').trim();
    if(a.includes('@'))return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a)?a.toLowerCase():null;
    return /^[A-Za-z0-9_]{2,32}$/.test(a)?a.toLowerCase()+'@users.zijian.app':null;
  }
  function requireAgree(box){
    if($('#cloud-agree')?.checked)return true;
    box.style.color='';box.textContent='请先勾选下方圆圈，同意用户协议和隐私政策。';
    const w=$('#cloud-agree-wrap');if(w){w.classList.remove('shake');void w.offsetWidth;w.classList.add('shake');}
    return false;
  }
  async function submitLogin(e){
    e.preventDefault();if(!sb){$('#cloud-auth-error').textContent='登录组件尚未加载，请检查网络后刷新。';return;}if(authBusy)return;
    const btn=$('#cloud-submit-auth'),account=$('#cloud-email').value.trim(),password=$('#cloud-password').value,box=$('#cloud-auth-error');
    box.textContent='';box.style.color='';
    if(!account||!password){box.textContent='请填写账号和密码。';return;}
    const email=accountToEmail(account);
    if(!email){box.textContent='账号请填邮箱，或 2–32 位字母、数字、下划线。';return;}
    if(!requireAgree(box))return;
    authBusy=true;btn.disabled=true;btn.textContent='正在进入…';
    try{
      // 先按老账号登录
      const login=await sb.auth.signInWithPassword({email,password});
      if(!login.error&&login.data.user){clientUser=login.data.user;try{localStorage.removeItem('zijian-signed-out');}catch(_){}closeAuth();await syncAuth();toast('登录成功');return;}
      if(!/invalid login credentials/i.test(String(login.error?.message||'')))throw login.error;
      // 登录不上 = 新账号，后台自动注册并登录
      if(password.length<8){box.textContent='新账号密码至少需要 8 位；老账号请检查密码是否正确。';return;}
      btn.textContent='新账号，正在自动注册…';
      let handle=normalizeHandle(account.includes('@')?account.split('@')[0]:account).replace(/[^\p{Script=Han}a-z0-9_]/gu,'').slice(0,24);
      if(!handle||isPrivateHandle(handle))handle='zijian'+Math.floor(1000+Math.random()*9000);
      const sign=await sb.auth.signUp({email,password,options:{emailRedirectTo:currentBaseUrl(),data:{display_name:handle,handle}}});
      if(sign.error){
        if(/already registered|already exists/i.test(String(sign.error.message||''))){box.textContent='这个账号已经注册过了，密码不对，请检查后重试。';return;}
        throw sign.error;
      }
      // 已注册但密码错时，Supabase 会返回无 identities 的假用户
      if(sign.data.user&&Array.isArray(sign.data.user.identities)&&sign.data.user.identities.length===0){box.textContent='这个账号已经注册过了，密码不对，请检查后重试。';return;}
      let user=sign.data.user;
      if(!sign.data.session){const again=await sb.auth.signInWithPassword({email,password});if(again.error)throw again.error;user=again.data.user;}
      clientUser=user;try{localStorage.removeItem('zijian-signed-out');}catch(_){}
      closeAuth();await syncAuth();toast('已自动注册并登录，欢迎来到字间');
    }catch(err){box.style.color='';box.textContent=friendlyError(err);}
    finally{authBusy=false;btn.disabled=false;btn.textContent='登录 / 自动注册';}
  }

  async function saveProfile(e){e.preventDefault();if(!sb||!clientUser)return;const handle=normalizeHandle($('#cloud-profile-handle').value),name=handle,errBox=$('#cloud-profile-error');errBox.textContent='';if(isPrivateHandle(handle)){errBox.textContent='用户名不能用手机号或邮箱，请换一个名字（用户名会公开显示）。';return;}if(!name||name.length>40||!handle||handle.length>32||!isValidHandle(handle)){errBox.textContent='用户名需 1–32 位中文、英文字母、数字或下划线。';return;}try{const {data,error}=await sb.from('profiles').insert({id:clientUser.id,handle,display_name:name,bio:''}).select('id,handle,display_name,bio,cover,avatar_url').single();if(error)throw error;profile=data;closeAuth();toast('资料已保存，欢迎来到字间');await fetchCloud();}catch(err){errBox.textContent=friendlyError(err);}}

  let postImageBlob=null,postImagePreview='';
  function clearPostImage(){postImageBlob=null;window.__zjHasPostImage=false;if(postImagePreview)URL.revokeObjectURL(postImagePreview);postImagePreview='';const w=document.querySelector('#post-image-wrap');if(w)w.remove();const b=document.querySelector('#submit-post');const t=document.querySelector('#post-input');if(b&&t)b.disabled=!t.value.trim();}
  async function pickPostImage(file){
    if(!file)return;
    if(!file.type.startsWith('image/')){toast('请选择图片文件');return;}
    if(file.size>20*1024*1024){toast('图片太大了，请选 20MB 以内的');return;}
    try{
      let img;try{img=await createImageBitmap(file);}catch(_){img=await new Promise((res,rej)=>{const i=new Image();const u=URL.createObjectURL(file);i.onload=()=>{URL.revokeObjectURL(u);res(i);};i.onerror=rej;i.src=u;});}
      const scale=Math.min(1,1600/Math.max(img.width,img.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
      canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
      postImageBlob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',0.85));if(!postImageBlob)throw new Error('blob');
      if(postImagePreview)URL.revokeObjectURL(postImagePreview);
      postImagePreview=URL.createObjectURL(postImageBlob);
      let w=document.querySelector('#post-image-wrap');
      if(!w){w=document.createElement('div');w.id='post-image-wrap';w.style.cssText='position:relative;margin:10px 0 2px';document.querySelector('.modal-compose')?.after(w);}
      w.innerHTML=`<img src="${postImagePreview}" alt="配图预览" style="width:100%;max-height:300px;object-fit:cover;border-radius:16px;display:block"><button type="button" id="post-image-remove" aria-label="移除配图" style="position:absolute;top:8px;right:8px;border:0;background:rgba(20,25,22,.65);color:#fff;width:34px;height:34px;border-radius:50%;font-size:16px;cursor:pointer">✕</button><span style="position:absolute;left:10px;bottom:10px;background:rgba(20,25,22,.6);color:#fff;font-size:11px;padding:3px 9px;border-radius:999px">已压缩 ${canvas.width}×${canvas.height}</span>`;
      w.querySelector('#post-image-remove').onclick=clearPostImage;
      window.__zjHasPostImage=true;const b=document.querySelector('#submit-post');if(b)b.disabled=false;
    }catch(_){toast('图片读取失败，换一张试试');}
  }
  document.addEventListener('click',e=>{
    if(e.target.closest&&e.target.closest('#post-image-btn')){
      e.preventDefault();e.stopImmediatePropagation();
      if(!clientUser||!profile){openAuth();return;}
      const input=document.createElement('input');input.type='file';input.accept='image/*';
      input.onchange=()=>pickPostImage(input.files?.[0]);input.click();
    }
  },true);
  async function createPost(){if(!clientUser||!profile){openAuth();return;}const input=$('#post-input'),btn=$('#submit-post');let text=input.value.trim();if(document.querySelector('#post-image-wrap')&&!postImageBlob){toast('配图没选好，请重新选一张图再发布');return;}if(!text&&!postImageBlob){toast('写一句话或加张图片');return;}
    if(editingPost){btn.disabled=true;try{const {error}=await sb.from('posts').update({content:text}).eq('id',editingPost.id).eq('author_id',clientUser.id);if(error)throw error;editingPost=null;btn.textContent='发布';document.querySelector('#close-modal')?.click();await fetchCloud();toast('动态已更新');}catch(e){toast('保存失败：'+friendlyError(e));}finally{btn.disabled=false;}return;}
    const parent=replyTarget;btn.disabled=true;try{let image_url=null;if(postImageBlob){btn.textContent='上传图片…';const path=`${clientUser.id}/post-${Date.now()}.jpg`;const up=await sb.storage.from('post-images').upload(path,postImageBlob,{contentType:'image/jpeg',upsert:true});if(up.error)throw up.error;image_url=sb.storage.from('post-images').getPublicUrl(path).data.publicUrl;btn.textContent='发布';}const {error}=await sb.from('posts').insert({author_id:clientUser.id,parent_id:parent?.id||null,content:text,image_url,visibility:parent?'public':composerVisibility,expires_at:(!parent&&composerExpiry)?new Date(Date.now()+composerExpiry*60000).toISOString():null});if(error)throw error;try{localStorage.removeItem('zijian-draft');}catch(_){}clearPostImage();document.querySelector('#close-modal')?.click();replyTarget=null;await fetchCloud();if(!parent&&composerVisibility!=='private'){try{document.querySelector('.mobile-nav [data-page="home"]')?.click();if(typeof showPage==='function')showPage('home');window.scrollTo(0,0);}catch(_){}}toast(parent?'回复已发布':(composerVisibility==='private'?'已保存为仅自己可见':'动态已发布到云端'));}catch(e){toast('发布失败：'+friendlyError(e));}finally{btn.disabled=false;}}
  /* v267 点赞原地更新:只改被点按钮的图标/计数,不重拉不重画列表,页面不跳,弹跳滚动看得见 */
  function paintAction(p,kind){
    const on=kind==='like'?p.liked:kind==='repost'?p.reposted:bookmarkSet.has(p.id);
    const count=kind==='like'?p.likes:kind==='repost'?p.reposts:null;
    document.querySelectorAll(`.post[data-post-id="${CSS.escape(String(p.id))}"] [data-action="${kind}"]`).forEach(btn=>{
      btn.classList.toggle(kind==='like'?'liked':kind==='repost'?'reposted':'bookmarked',!!on);
      btn.setAttribute('aria-label',kind==='like'?(on?'取消赞':'点赞'):kind==='bookmark'?(on?'取消收藏':'收藏'):'转发');
      const svg=btn.querySelector('svg');if(svg&&kind!=='repost')svg.setAttribute('fill',on?'currentColor':'none');
      if(count!==null){const spans=btn.querySelectorAll(':scope > span');const num=spans[spans.length-1];if(num&&!num.classList.contains('action-icon'))num.textContent=count||'';}
    });
  }
  async function toggleInteraction(p,kind){if(!clientUser||!profile){openAuth();return;}const table=kind==='like'?'post_likes':'post_reposts',field=kind==='like'?'liked':'reposted',countField=kind==='like'?'likes':'reposts';const was=p[field];p[field]=!was;p[countField]=Math.max(0,(p[countField]||0)+(p[field]?1:-1));paintAction(p,kind);try{let result;if(was)result=await sb.from(table).delete().eq('post_id',p.id).eq('user_id',clientUser.id);else result=await sb.from(table).insert({post_id:p.id,user_id:clientUser.id});if(result.error)throw result.error;cacheRows();}catch(e){p[field]=was;p[countField]=Math.max(0,(p[countField]||0)+(was?1:-1));paintAction(p,kind);toast('互动失败：'+friendlyError(e));}}
  async function deletePost(p){if(!clientUser||p.author_id!==clientUser.id)return;if(!confirm('确定删除这条自己的动态吗？'))return;const {error}=await sb.from('posts').delete().eq('id',p.id).eq('author_id',clientUser.id);if(error){toast('删除失败：'+friendlyError(error));return;}await fetchCloud();toast('动态已删除');}
  async function searchCloud(query){
    const out=$('#discover-results');if(!out)return;
    const q=query.trim().toLowerCase();if(!q){out.innerHTML='';return;}
    const matches=rows.filter(p=>`${p.text} ${p.name} ${publicHandle(p.handle)}`.toLowerCase().includes(q));
    let users=[];
    if(sb){try{const {data}=await sb.from('profiles').select('id,handle,display_name,bio,cover,avatar_url').ilike('display_name',`%${q}%`).limit(10);users=data||[];}catch(_){}}
    const userHtml=users.length?`<div class="result-label">用户 · ${users.length} 人</div><div class="panel" style="padding:8px 12px;margin-bottom:6px">${users.map(u=>`<button type="button" class="search-user" data-author-id="${esc(u.id)}"><span class="avatar">${u.avatar_url?`<img src="${esc(u.avatar_url)}" alt="">`:esc(initials(u.display_name))}</span><span><strong>${esc(u.display_name)}</strong>${publicHandle(u.handle)?`<span class="handle" style="display:block">${esc(publicHandle(u.handle))}</span>`:''}</span></button>`).join('')}</div>`:'';
    out.innerHTML=userHtml+`<div class="result-label">动态 · ${matches.length} 条</div>`+(matches.length?`<div class="posts">${matches.map(postMarkup).join('')}</div>`:'<div class="empty"><strong>暂时没有找到</strong>试试别的词语或话题。</div>');
  }

  $('#cloud-login-form').addEventListener('submit',submitLogin);
  $('#cloud-google').addEventListener('click',googleLogin);
  $('#cloud-forgot').addEventListener('click',async()=>{
    const account=$('#cloud-email').value.trim().toLowerCase(),box=$('#cloud-auth-error'),btn=$('#cloud-forgot');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account)){box.style.color='';box.textContent='请在上面填写注册用的完整邮箱（比如你的 163 邮箱），再点忘记密码。';return;}
    if(btn.disabled)return;btn.disabled=true;btn.textContent='正在发送重置邮件…';
    try{const {error}=await sb.auth.resetPasswordForEmail(account,{redirectTo:currentBaseUrl()});if(error)throw error;
      box.style.color='#267b68';box.textContent='重置邮件已发送到 '+account+'，请打开最新那封点链接设置新密码（可能在垃圾邮件里，链接 1 小时内有效）。';
    }catch(err){box.style.color='';box.textContent=friendlyError(err);}
    finally{btn.disabled=false;btn.textContent='忘记密码？发送重置邮件（邮箱账号）';}
  });
  $('#cloud-recovery-form').addEventListener('submit',async(e)=>{
    e.preventDefault();const pw=$('#cloud-new-password').value,box=$('#cloud-recovery-error');
    if(pw.length<8){box.textContent='新密码至少需要 8 位。';return;}
    try{const {error}=await sb.auth.updateUser({password:pw});if(error)throw error;
      $('#cloud-recovery-form').hidden=true;$('#cloud-login-form').hidden=false;closeAuth();toast('新密码已保存，你已登录');await syncAuth();
    }catch(err){box.textContent=friendlyError(err);}
  });
  $('#cloud-profile-form').addEventListener('submit',saveProfile);
  layer.addEventListener('click',e=>{if(e.target===layer)closeAuth();});
  document.addEventListener('input',e=>{
    if(e.target?.id==='my-search-input'){mySearchQuery=e.target.value.trim();render();}
  });
  document.addEventListener('visibilitychange',()=>{document.body.classList.toggle('chat-blurred',document.hidden&&chatExpiry>0);});
  window.addEventListener('blur',()=>{if(chatExpiry>0)document.body.classList.add('chat-blurred');});
  window.addEventListener('focus',()=>document.body.classList.remove('chat-blurred'));
  document.addEventListener('copy',e=>{if(chatExpiry>0&&$('#screen-chat')?.classList.contains('active'))e.preventDefault();});
  document.addEventListener('contextmenu',e=>{if(chatExpiry>0&&e.target.closest?.('#screen-chat'))e.preventDefault();});
  document.addEventListener('keydown',e=>{
    if(e.target?.id==='chat-input'&&e.key==='Enter'){e.preventDefault();sendChat();}
  });
  document.addEventListener('click',async e=>{
    const target=e.target instanceof Element?e.target:null;if(!target)return;
    if(target.closest('#cloud-account')){e.preventDefault();e.stopImmediatePropagation();openAuth();return;}
    if(target.closest('#cloud-auth-close')){e.preventDefault();e.stopImmediatePropagation();closeAuth();return;}
    if(target.closest('#cloud-signout')){e.preventDefault();e.stopImmediatePropagation();if(sb){try{localStorage.setItem('zijian-signed-out','1');}catch(_){}idbAuth('del');await sb.auth.signOut();}closeAuth();return;}
    if(target.closest('#edit-profile')){e.preventDefault();e.stopImmediatePropagation();if(!clientUser){openAuth();return;}const dn=$('#edit-display-name');if(dn)dn.value=profile?.display_name||'';showScreen('screen-edit');return;}
    if(target.closest('[data-open-search]')){e.preventDefault();e.stopImmediatePropagation();document.querySelector('.side-nav [data-page="discover"]')?.click()||document.querySelector('[data-page="discover"]')?.click();setTimeout(()=>$('#search-input')?.focus(),80);return;}
    const seg=target.closest('[data-setting] [data-value]');
    if(seg){e.preventDefault();e.stopImmediatePropagation();settings[seg.closest('[data-setting]').dataset.setting]=seg.dataset.value;saveSettings();applySettings();if(seg.closest('[data-setting]').dataset.setting==='defaultFeed')toast('下次打开将默认看「'+seg.textContent+'」');return;}
    const tog=target.closest('[data-setting-toggle]');
    if(tog){e.preventDefault();e.stopImmediatePropagation();const key=tog.dataset.settingToggle;settings[key]=!settings[key];saveSettings();applySettings();return;}
    const chip=target.closest('[data-interest]');
    if(chip){e.preventDefault();e.stopImmediatePropagation();const t=chip.dataset.interest;settings.interests=settings.interests.includes(t)?settings.interests.filter(x=>x!==t):[...settings.interests,t];saveSettings();applySettings();render();return;}
    if(target.closest('#interest-add-btn')){e.preventDefault();e.stopImmediatePropagation();const input=$('#interest-input');const t=input.value.trim().replace(/^#/,'');if(t&&!settings.interests.includes(t)){settings.interests=[...settings.interests,t];saveSettings();applySettings();render();}input.value='';return;}
    if(target.closest('#settings-account-btn')){e.preventDefault();e.stopImmediatePropagation();if(!clientUser)openAuth();return;}
    if(target.closest('#settings-signout-btn')){e.preventDefault();e.stopImmediatePropagation();if(sb){try{localStorage.setItem('zijian-signed-out','1');}catch(_){}idbAuth('del');await sb.auth.signOut();}toast('已退出登录');return;}
    if(target.closest('#settings-delete-btn')){e.preventDefault();e.stopImmediatePropagation();
      openSheet('注销账号',[{label:'确认注销，永久删除全部数据',danger:true,run:async()=>{
        try{const {error}=await sb.rpc('delete_my_account');if(error)throw error;try{localStorage.setItem('zijian-signed-out','1');}catch(_){}idbAuth('del');await sb.auth.signOut();toast('账号已注销');showPage('home');}
        catch(err){toast('注销失败：'+friendlyError(err));}
      }}]);
      return;}
    if(target.closest('#settings-bio-save')){e.preventDefault();e.stopImmediatePropagation();if(!clientUser||!profile){openAuth();return;}const bio=$('#settings-bio').value.trim();try{const {error}=await sb.from('profiles').update({bio}).eq('id',clientUser.id);if(error)throw error;profile.bio=bio;render();toast('简介已保存');}catch(err){toast('保存失败：'+friendlyError(err));}return;}
    if(target.closest('#expiry-toggle')){e.preventDefault();e.stopImmediatePropagation();
      const options=[[0,'♾ 永久'],[60,'⏳ 1小时'],[1440,'⏳ 24小时'],[10080,'⏳ 7天']];
      const idx=options.findIndex(o=>o[0]===composerExpiry);
      const next=options[(idx+1)%options.length];
      composerExpiry=next[0];
      const et=$('#expiry-toggle');et.textContent=next[1];et.classList.toggle('private',composerExpiry>0);
      return;}
    if(target.closest('#visibility-toggle')){e.preventDefault();e.stopImmediatePropagation();
      composerVisibility=composerVisibility==='public'?'private':'public';
      const vt=$('#visibility-toggle');vt.innerHTML=composerVisibility==='public'?'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.9 5.7 3.9 9S14.5 18.4 12 21c-2.5-2.6-3.9-5.7-3.9-9S9.5 5.6 12 3z"/></svg> 公开':'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg> 仅自己';vt.classList.toggle('private',composerVisibility==='private');
      return;}
    const mention=target.closest('[data-mention]');
    if(mention){e.preventDefault();e.stopImmediatePropagation();
      try{const {data}=await sb.from('profiles').select('id').or(`handle.eq.${mention.dataset.mention},display_name.eq.${mention.dataset.mention}`).limit(1).maybeSingle();
        if(data)await openUserProfile(data.id);else toast('没有找到这个用户');}catch(_){toast('没有找到这个用户');}
      return;}
    if(target.closest('#cover-upload-btn')){e.preventDefault();e.stopImmediatePropagation();
      if(!clientUser){openAuth();return;}
      const input=document.createElement('input');input.type='file';input.accept='image/*';
      input.onchange=async()=>{
        const file=input.files?.[0];if(!file)return;
        toast('正在上传背景…');
        try{
          const img=await createImageBitmap(file);
          const scale=Math.min(1,1600/img.width);
          const canvas=document.createElement('canvas');
          canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
          canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
          const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',0.85));
          const path=`${clientUser.id}/cover-${Date.now()}.jpg`;
          const up=await sb.storage.from('covers').upload(path,blob,{contentType:'image/jpeg',upsert:true});
          if(up.error)throw up.error;
          const url=sb.storage.from('covers').getPublicUrl(path).data.publicUrl;
          const {error}=await sb.from('profiles').update({cover:url}).eq('id',clientUser.id);
          if(error)throw error;
          profile.cover=url;applyCover();renderCoverRow();toast('主页背景已更新');
        }catch(err){toast('上传失败：'+friendlyError(err));}
      };
      input.click();return;}
    if(target.closest('#cover-reset-btn')){e.preventDefault();e.stopImmediatePropagation();
      try{const {error}=await sb.from('profiles').update({cover:'mint'}).eq('id',clientUser.id);if(error)throw error;profile.cover='mint';applyCover();renderCoverRow();toast('已恢复默认背景');}
      catch(err){toast('操作失败：'+friendlyError(err));}
      return;}
    const swatch=target.closest('[data-cover]');
    if(swatch){e.preventDefault();e.stopImmediatePropagation();
      if(!clientUser||!profile){openAuth();return;}
      const cover=swatch.dataset.cover;
      try{const {error}=await sb.from('profiles').update({cover}).eq('id',clientUser.id);if(error)throw error;profile.cover=cover;applyCover();renderCoverRow();toast('封面已更新');}catch(err){toast('保存失败：'+friendlyError(err));}
      return;}
    if(target.closest('#export-posts')){e.preventDefault();e.stopImmediatePropagation();
      if(!clientUser||!profile){openAuth();return;}
      try{
        const {data,error}=await sb.from('posts').select('content,created_at,visibility,parent_id').eq('author_id',clientUser.id).order('created_at',{ascending:true});
        if(error)throw error;
        const lines=[`# ${profile.display_name} 的字间动态`,'',`导出于 ${new Date().toLocaleString('zh-CN')}`,''];
        for(const p of data||[]){lines.push(`## ${new Date(p.created_at).toLocaleString('zh-CN')}${p.parent_id?'（回复）':''}${p.visibility==='private'?'（仅自己）':''}`,'',p.content,'');}
        const blob=new Blob([lines.join('\n')],{type:'text/markdown;charset=utf-8'});
        const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='zijian-export.md';a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),4000);
        toast(`已导出 ${(data||[]).length} 条动态`);
      }catch(err){toast('导出失败：'+friendlyError(err));}
      return;}
    if(target.closest('#new-posts-pill')){e.preventDefault();e.stopImmediatePropagation();
      $('#new-posts-pill').classList.remove('show');
      await fetchCloud();window.scrollTo(0,0);
      return;}
    if(target.closest('#brand-menu-btn')){e.preventDefault();e.stopImmediatePropagation();
      const menu=$('#brand-menu'),btn=$('#brand-menu-btn');
      const opening=menu.hidden;
      menu.hidden=!opening;btn.classList.toggle('open',opening);
      menu.querySelectorAll('[data-feed-choice]').forEach(b=>b.classList.toggle('active',b.dataset.feedChoice===feedMode));
      return;}
    const feedChoice=target.closest('[data-feed-choice]');
    if(feedChoice){e.preventDefault();e.stopImmediatePropagation();
      feedMode=feedChoice.dataset.feedChoice;
      $('#brand-menu').hidden=true;$('#brand-menu-btn')?.classList.remove('open');
      document.querySelectorAll('[data-feed-tab]').forEach(b=>b.classList.toggle('active',b.dataset.feed===feedMode));
      document.querySelector('.mobile-nav [data-page="home"]')?.click();
      if(typeof showPage==='function')showPage('home');
      const titles={recommend:'广场',latest:'最新动态',following:'我关注的'};
      const ft=document.querySelector('.feed-title');if(ft)ft.textContent=titles[feedMode]||'广场';
      render();window.scrollTo(0,0);
      toast('已切换到'+(titles[feedMode]||'广场'));
      return;}
    if(!target.closest('#brand-menu')){const menu=$('#brand-menu');if(menu&&!menu.hidden){menu.hidden=true;$('#brand-menu-btn')?.classList.remove('open');}}
    if(target.closest('[data-settings-back]')){e.preventDefault();e.stopImmediatePropagation();showPage('profile');render();return;}
    if(target.closest('[data-edit-back]')){e.preventDefault();e.stopImmediatePropagation();showPage('profile');render();return;}
    if(target.closest('#edit-name-save')){e.preventDefault();e.stopImmediatePropagation();
      const name=$('#edit-display-name')?.value.trim();
      if(!name){toast('名字不能为空');return;}
      try{const {error}=await sb.from('profiles').update({display_name:name}).eq('id',clientUser.id);if(error)throw error;profile.display_name=name;render();toast('名字已更新');}
      catch(err){toast('保存失败：'+friendlyError(err));}
      return;}
    const timeChip=target.closest('[data-time-range]');
    if(timeChip){e.preventDefault();e.stopImmediatePropagation();myTimeRange=timeChip.dataset.timeRange;document.querySelectorAll('[data-time-range]').forEach(b=>b.classList.toggle('active',b===timeChip));render();return;}
    const monthHead=target.closest('[data-month-toggle]');
    if(monthHead){e.preventDefault();e.stopImmediatePropagation();monthHead.closest('.month-group')?.classList.toggle('open');return;}
    if(target.closest('#dm-entry')){e.preventDefault();e.stopImmediatePropagation();showPage('notifications');render();return;}
    if(target.closest('[data-dm-back]')){e.preventDefault();e.stopImmediatePropagation();showPage('notifications');render();return;}
    if(target.closest('[data-chat-back]')){e.preventDefault();e.stopImmediatePropagation();clearInterval(chatTimer);$('#chat-input-row').hidden=true;document.body.classList.remove('chat-open');showPage('notifications');await fetchSocial();render();return;}
    if(target.closest('#chat-expiry')){e.preventDefault();e.stopImmediatePropagation();
      const options=[[0,'♾'],[10,'⏳10分'],[30,'⏳30分'],[60,'⏳1小时']];
      const idx=options.findIndex(o=>o[0]===chatExpiry);
      const next=options[(idx+1)%options.length];
      chatExpiry=next[0];
      const b=$('#chat-expiry');b.textContent=next[1];
      b.style.background=chatExpiry?'#fdf0e2':'var(--soft)';
      b.style.color=chatExpiry?'#a05c1c':'var(--muted)';
      $('#screen-chat')?.classList.toggle('protected',chatExpiry>0);
      toast(chatExpiry?`接下来发的消息将在 ${next[1].replace('⏳','')} 后自动删除`:'消息将永久保留');
      return;}
    const ownGmsg=target.closest('[data-own-gmsg]');
    if(ownGmsg){e.preventDefault();e.stopImmediatePropagation();
      const age=Date.now()-new Date(ownGmsg.dataset.msgAt).getTime();
      if(age>5*60000){toast('发送超过 5 分钟，不能撤回了');return;}
      openSheet('',[{label:'撤回这条消息',danger:true,run:async()=>{
        try{const {error}=await sb.from('group_messages').update({content:'已撤回',image_url:null}).eq('id',ownGmsg.dataset.ownGmsg).eq('sender_id',clientUser.id);if(error)throw error;await renderGroupChat();toast('已撤回');}
        catch(err){toast('撤回失败：'+friendlyError(err));}
      }}]);
      return;}
    const ownMsg=target.closest('[data-own-msg]');
    if(ownMsg){e.preventDefault();e.stopImmediatePropagation();
      const age=Date.now()-new Date(ownMsg.dataset.msgAt).getTime();
      if(age>5*60000){toast('发送超过 5 分钟，不能撤回了');return;}
      openSheet('',[{label:'撤回这条消息',danger:true,run:async()=>{
        try{const {error}=await sb.from('direct_messages').update({recalled:true,content:'已撤回',image_url:null}).eq('id',ownMsg.dataset.ownMsg).eq('sender_id',clientUser.id);if(error)throw error;await renderChat();toast('已撤回');}
        catch(err){toast('撤回失败：'+friendlyError(err));}
      }}]);
      return;}
    if(target.closest('#chat-image-btn')){e.preventDefault();e.stopImmediatePropagation();const fi=document.createElement('input');fi.type='file';fi.accept='image/*';fi.onchange=()=>sendChatImage(fi.files?.[0]);fi.click();return;}
    if(target.closest('#chat-send')){e.preventDefault();e.stopImmediatePropagation();await sendChat();return;}
    const authorBtn=target.closest('[data-author-id]');
    if(authorBtn&&authorBtn.dataset.authorId){e.preventDefault();e.stopImmediatePropagation();await openUserProfile(authorBtn.dataset.authorId);return;}
    if(target.closest('[data-user-back]')){e.preventDefault();e.stopImmediatePropagation();viewingUser=null;document.querySelector('[data-page="home"]')?.click();return;}
    const ptab=target.closest('[data-profile-tab]');
    if(ptab){e.preventDefault();e.stopImmediatePropagation();profileTab=ptab.dataset.profileTab;render();return;}
    if(target.closest('#notice-read-all')){e.preventDefault();e.stopImmediatePropagation();await markNoticesRead();return;}
    const compose=target.closest('[data-compose]');if(compose&&!clientUser){e.preventDefault();e.stopImmediatePropagation();if(window.__zijianLang==='en')toast('Sign in to post — posts are public, your password stays private.');openAuth();return;}if(compose){replyTarget=null;editingPost=null;const s=$('#submit-post');if(s)s.textContent='发布';}
    const tab=target.closest('[data-feed]');if(tab){e.preventDefault();e.stopImmediatePropagation();feedMode=tab.dataset.feed;document.querySelectorAll('.feed-tab').forEach(b=>{const on=b===tab;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});render();return;}
    const action=target.closest('[data-action]');if(action){const p=rows.find(x=>x.id===action.closest('[data-post-id]')?.dataset.postId);if(!p)return;const kind=action.dataset.action;if(kind==='bookmark'){e.preventDefault();e.stopImmediatePropagation();await toggleBookmark(p);return;}if(kind==='share'){e.preventDefault();e.stopImmediatePropagation();const shareText=`${p.name}：${p.text}`;if(navigator.share)navigator.share({title:'字间',text:shareText,url:location.href}).catch(()=>{});else if(navigator.clipboard?.writeText)navigator.clipboard.writeText(shareText).then(()=>toast('文字已复制'));return;}if(kind==='like'||kind==='repost'){e.preventDefault();e.stopImmediatePropagation();await toggleInteraction(p,kind);return;}if(kind==='reply'&&!clientUser){e.preventDefault();e.stopImmediatePropagation();openAuth();return;}if(kind==='reply'){e.preventDefault();e.stopImmediatePropagation();replyTarget=p;
      const title=$('#modal-title');if(title)title.textContent='回复这条动态';
      const ctx=$('#reply-context');if(ctx){ctx.hidden=false;ctx.textContent=`${p.name}：${p.text}`;}
      const input=$('#post-input');if(input){input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));}
      $('#modal-backdrop')?.classList.add('open');
      setTimeout(()=>input?.focus(),60);
      return;}}
    const expandBtn=target.closest('[data-expand]');
    if(expandBtn){e.preventDefault();e.stopImmediatePropagation();
      const body=expandBtn.closest('.post')?.querySelector('.post-body');
      const expanded=body?.classList.toggle('expanded');
      expandBtn.textContent=expanded?'收起':'查看更多';
      return;}
    const menu=target.closest('[data-post-menu]');if(menu){e.preventDefault();e.stopImmediatePropagation();const p=rows.find(x=>x.id===menu.closest('[data-post-id]')?.dataset.postId);if(p)openPostMenu(p);return;}
    if(target.closest('[data-detail-back]')){e.preventDefault();e.stopImmediatePropagation();detailPostId=null;goBackPage();return;}
    if(target.closest('#detail-reply-submit')){e.preventDefault();e.stopImmediatePropagation();
      if(!clientUser||!profile){openAuth();return;}
      const input=$('#detail-reply-input'),text=input.value.trim();if(!text||!detailPostId)return;
      try{const {error}=await sb.from('posts').insert({author_id:clientUser.id,parent_id:detailPostId,content:text});if(error)throw error;input.value='';await fetchCloud();const p=rows.find(x=>x.id===detailPostId);if(p)openPostDetail(p);toast('回复已发布');}catch(err){toast('回复失败：'+friendlyError(err));}
      return;}
    const fl=target.closest('[data-follow-list]');
    if(fl){e.preventDefault();e.stopImmediatePropagation();const uid=fl.closest('#screen-user')?viewingUser:clientUser?.id;if(!uid){openAuth();return;}await openFollowList(fl.dataset.followList,uid);return;}
    const postEl=target.closest('.post[data-post-id]');
    if(postEl&&!target.closest('button')&&!$('#screen-post')?.classList.contains('active')){
      const p=rows.find(x=>x.id===postEl.dataset.postId);
      if(p){e.preventDefault();e.stopImmediatePropagation();openPostDetail(p);return;}
    }
    if(target.closest('#submit-post')){e.preventDefault();e.stopImmediatePropagation();await createPost();}
  },true);
  // ---------- avatar cropper (WeChat-style) ----------
  const cropLayer=document.createElement('div');
  cropLayer.className='cropper-layer';cropLayer.hidden=true;
  cropLayer.innerHTML='<div class="cropper-stage" id="crop-stage"><img id="crop-img" alt=""><div class="cropper-mask"></div><div class="cropper-ring"></div><div class="cropper-tip">拖动调整位置，双指或滑杆缩放</div></div><div class="cropper-bar"><button type="button" id="crop-cancel">取消</button><input type="range" id="crop-zoom" min="100" max="400" value="100" aria-label="缩放"><button type="button" class="crop-done" id="crop-done">使用</button></div>';
  document.body.appendChild(cropLayer);
  const CROP_R=138;
  let crop={img:null,url:null,scale:1,minScale:1,x:0,y:0,pointers:new Map(),lastDist:0};
  function cropApply(){
    const stage=$('#crop-stage'),img=$('#crop-img');
    const w=crop.img.naturalWidth*crop.scale,h=crop.img.naturalHeight*crop.scale;
    const cx=stage.clientWidth/2,cy=stage.clientHeight/2;
    crop.x=Math.min(cx-CROP_R,Math.max(cx+CROP_R-w,crop.x));
    crop.y=Math.min(cy-CROP_R,Math.max(cy+CROP_R-h,crop.y));
    img.style.width=w+'px';img.style.height=h+'px';
    img.style.transform=`translate(${crop.x}px,${crop.y}px)`;
  }
  function openCropper(file){
    if(crop.url)URL.revokeObjectURL(crop.url);
    crop.url=URL.createObjectURL(file);
    const img=$('#crop-img');
    img.onload=()=>{
      crop.img=img;
      cropLayer.hidden=false;
      const stage=$('#crop-stage');
      crop.minScale=Math.max((CROP_R*2)/img.naturalWidth,(CROP_R*2)/img.naturalHeight);
      crop.scale=crop.minScale*1.18;
      crop.x=stage.clientWidth/2-img.naturalWidth*crop.scale/2;
      crop.y=stage.clientHeight/2-img.naturalHeight*crop.scale/2;
      $('#crop-zoom').value=118;
      cropApply();
    };
    img.onerror=()=>toast('图片读取失败，请换一张');
    img.src=crop.url;
  }
  function closeCropper(){cropLayer.hidden=true;crop.pointers.clear();}
  const cropStage=cropLayer.querySelector('#crop-stage');
  cropStage.addEventListener('pointerdown',e=>{cropStage.setPointerCapture(e.pointerId);crop.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});crop.lastDist=0;});
  cropStage.addEventListener('pointermove',e=>{
    if(!crop.pointers.has(e.pointerId))return;
    const prev=crop.pointers.get(e.pointerId);
    crop.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(crop.pointers.size===1){crop.x+=e.clientX-prev.x;crop.y+=e.clientY-prev.y;cropApply();}
    else if(crop.pointers.size===2){
      const [a,b]=[...crop.pointers.values()];
      const dist=Math.hypot(a.x-b.x,a.y-b.y);
      if(crop.lastDist>0){
        const stage=$('#crop-stage'),cx=stage.clientWidth/2,cy=stage.clientHeight/2;
        const next=Math.min(crop.minScale*4,Math.max(crop.minScale,crop.scale*dist/crop.lastDist));
        const ratio=next/crop.scale;
        crop.x=cx-(cx-crop.x)*ratio;crop.y=cy-(cy-crop.y)*ratio;crop.scale=next;
        $('#crop-zoom').value=Math.round(crop.scale/crop.minScale*100);
        cropApply();
      }
      crop.lastDist=dist;
    }
  });
  const cropEnd=e=>{crop.pointers.delete(e.pointerId);crop.lastDist=0;};
  cropStage.addEventListener('pointerup',cropEnd);
  cropStage.addEventListener('pointercancel',cropEnd);
  cropLayer.querySelector('#crop-zoom').addEventListener('input',e=>{
    const stage=$('#crop-stage'),cx=stage.clientWidth/2,cy=stage.clientHeight/2;
    const next=crop.minScale*Number(e.target.value)/100;
    const ratio=next/crop.scale;
    crop.x=cx-(cx-crop.x)*ratio;crop.y=cy-(cy-crop.y)*ratio;crop.scale=next;
    cropApply();
  });
  cropLayer.querySelector('#crop-cancel').addEventListener('click',closeCropper);
  cropLayer.querySelector('#crop-done').addEventListener('click',async()=>{
    const stage=$('#crop-stage'),cx=stage.clientWidth/2,cy=stage.clientHeight/2;
    const size=512,canvas=document.createElement('canvas');
    canvas.width=size;canvas.height=size;
    const sx=(cx-CROP_R-crop.x)/crop.scale,sy=(cy-CROP_R-crop.y)/crop.scale,ss=(CROP_R*2)/crop.scale;
    canvas.getContext('2d').drawImage(crop.img,sx,sy,ss,ss,0,0,size,size);
    closeCropper();
    toast('正在上传头像…');
    try{
      const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',0.9));
      const path=`${clientUser.id}/avatar-${Date.now()}.jpg`;
      const up=await sb.storage.from('avatars').upload(path,blob,{upsert:true,contentType:'image/jpeg'});
      if(up.error)throw up.error;
      const {data:pub}=sb.storage.from('avatars').getPublicUrl(path);
      const {error}=await sb.from('profiles').update({avatar_url:pub.publicUrl}).eq('id',clientUser.id);
      if(error)throw error;
      profile.avatar_url=pub.publicUrl;
      await fetchCloud();
      toast('头像已更新');
    }catch(err){toast('上传失败：'+friendlyError(err));}
  });
  document.addEventListener('change',async e=>{
    if(e.target?.id!=='avatar-file')return;
    const file=e.target.files?.[0];e.target.value='';
    if(!file)return;
    if(!clientUser||!profile){openAuth();return;}
    if(!file.type.startsWith('image/')){toast('请选择图片文件');return;}
    if(file.size>15*1024*1024){toast('图片太大了，请选 15MB 以内的');return;}
    openCropper(file);
  });
  document.addEventListener('input',e=>{if(e.target?.id==='search-input'){e.stopImmediatePropagation();searchCloud(e.target.value);}},true);

  async function start(){
    if(loadCache())render(); /* v218 先亮本机缓存广场,再后台刷新云端 */
    setTimeout(()=>{if(dataReady)return;if(loadCache()){render();setStatus('网络较慢 · 先显示本机缓存',false);return;}const feed=$('#feed-posts');if(feed&&feed.querySelector('.skeleton-card'))feed.innerHTML='<div class="empty"><strong>广场加载较慢</strong>网络到云端有点堵，点下面重试。<br><button type="button" onclick="location.reload()" style="margin-top:12px;padding:10px 24px;border-radius:999px;border:0;background:var(--accent,#1f6f5c);color:#fff;font:inherit;font-weight:700;cursor:pointer">重新加载</button></div>';},9000); /* v269 骨架屏看门狗:9秒没数据给重试,不无限转 */
    await initSb();
    let recoveryMode=false;
    if(sb&&(location.hash.includes('access_token=')||location.hash.includes('error='))){
      try{const hp=new URLSearchParams(location.hash.slice(1));
        const at=hp.get('access_token'),rt=hp.get('refresh_token'),type=hp.get('type'),errDesc=hp.get('error_description')||hp.get('error');
        history.replaceState(null,'',location.pathname);
        if(errDesc&&!at){openAuth();$('#cloud-auth-error').textContent='重置链接已过期或已用过，请在上面填邮箱，重新发送重置邮件，再点最新那封。';}
        else if(at&&rt){const {data,error}=await sb.auth.setSession({access_token:at,refresh_token:rt});
          if(error)throw error;
          clientUser=data?.session?.user||clientUser;
          if(type==='recovery'){recoveryMode=true;try{localStorage.removeItem('zijian-signed-out');}catch(_){}
            openAuth();$('#cloud-login-form').hidden=true;$('#cloud-account-pane').hidden=true;$('#cloud-recovery-form').hidden=false;
            setTimeout(()=>$('#cloud-new-password')?.focus(),80);}
        }
      }catch(e){openAuth();$('#cloud-auth-error').textContent=friendlyError(e);}
    }
    if(sb&&location.search.includes('error=')){
      const en=zijianLang()==='en';openAuth();
      $('#cloud-auth-error').textContent=en?'Google sign-in is not enabled yet. Please use email for now.':'Google 登录还没开通，先用邮箱登录吧。';
      history.replaceState(null,'',location.pathname+'?lang='+(en?'en':'zh'));
    }
    if(!sb){if(loadCache()){render();setStatus('离线模式 · 显示本机云端缓存',false);}else setStatus('登录组件暂不可用，请连接网络刷新',false);return;}
    const {data:{subscription}}=sb.auth.onAuthStateChange((event,session)=>{clientUser=session?.user||null;
      if(event==='PASSWORD_RECOVERY'){openAuth();$('#cloud-login-form').hidden=true;$('#cloud-account-pane').hidden=true;$('#cloud-recovery-form').hidden=false;return;}
      setTimeout(()=>{syncAuth();updateAccountButton();},0);});
    try{const {data:{session},error}=await withTimeout(sb.auth.getSession(),8000,'登录状态读取');if(error)throw error;clientUser=session?.user||null;}catch(e){}
    if(!clientUser&&!localStorage.getItem('zijian-signed-out')){
      try{
        const backup=await idbAuth('get');
        if(backup){
          const parsed=JSON.parse(backup);
          const rt=parsed?.refresh_token||parsed?.currentSession?.refresh_token;
          const at=parsed?.access_token||parsed?.currentSession?.access_token;
          if(rt){
            const {data,error}=await sb.auth.setSession({access_token:at||'',refresh_token:rt});
            if(!error&&data?.session)clientUser=data.session.user;
          }
        }
      }catch(_){}
    }
    await syncAuth();updateAccountButton();
  }
  // 右滑返回上一页
  let pageStack=['home'];
  document.addEventListener('click',e=>{
    const nav=e.target instanceof Element?e.target.closest('[data-page]'):null;
    if(nav&&pageStack[pageStack.length-1]!==nav.dataset.page){pageStack.push(nav.dataset.page);if(pageStack.length>20)pageStack.shift();}
  },true);
  function goBackPage(){
    const activeId=document.querySelector('.screen.active')?.id;
    if(activeId==='screen-edit'||activeId==='screen-settings'){showPage('profile');render();return true;}
    if(activeId==='screen-chat'){clearInterval(chatTimer);$('#chat-input-row').hidden=true;document.body.classList.remove('chat-open');showPage('notifications');render();return true;}
    if(activeId==='screen-dm'){showPage('notifications');render();return true;}
    const detailScreenEl=$('#screen-post');
    if(detailScreenEl&&detailScreenEl.classList.contains('active')){
      detailPostId=null;
      const prev=pageStack[pageStack.length-1]||'home';
      document.querySelector(`[data-page="${prev}"]`)?.click();
      return true;
    }
    const userScreen=$('#screen-user');
    if(userScreen&&userScreen.classList.contains('active')){
      viewingUser=null;
      const prev=pageStack[pageStack.length-1]||'home';
      document.querySelector(`[data-page="${prev}"]`)?.click();
      return true;
    }
    if(pageStack.length<2)return false;
    pageStack.pop();
    const prev=pageStack[pageStack.length-1];
    document.querySelector(`.mobile-nav [data-page="${prev}"]`)?.click()||document.querySelector(`[data-page="${prev}"]`)?.click();
    return true;
  }
  let swipeStart=null,swipeArmed=false;
  function swipeInner(){return document.querySelector('.main-inner');}
  function canSwipeBack(){const a=document.querySelector('.screen.active')?.id;return ['screen-user','screen-post','screen-edit','screen-settings','screen-chat','screen-dm'].includes(a);}
  document.addEventListener('touchstart',e=>{
    if(e.target instanceof Element&&e.target.closest('.mobile-nav')){swipeStart=null;return;}
    if(document.querySelector('.modal-backdrop.open,.auth-layer.open')||!canSwipeBack()){swipeStart=null;return;}
    const t=e.touches[0];
    if(t.clientX>28){swipeStart=null;return;}
    swipeStart={x:t.clientX,y:t.clientY,time:Date.now()};
    swipeArmed=false;
  },{passive:true});
  document.addEventListener('touchmove',e=>{
    if(!swipeStart)return;
    const t=e.touches[0],dx=t.clientX-swipeStart.x,dy=t.clientY-swipeStart.y;
    const inner=swipeInner();
    if(!inner||dx<=0||Math.abs(dy)>Math.max(70,dx))return;
    const resisted=dx<140?dx:140+(dx-140)*0.35;
    inner.style.transition='none';
    inner.style.transform=`translateX(${resisted}px) scale(${1-Math.min(dx,240)/6000})`;
    inner.style.opacity=String(1-Math.min(dx,260)/1400);
    inner.style.boxShadow='-18px 0 36px rgba(64,52,32,.14)';
    inner.style.borderRadius='18px';
    const armed=dx>80;
    if(armed&&!swipeArmed&&navigator.vibrate)navigator.vibrate(8);
    swipeArmed=armed;
  },{passive:true});
  document.addEventListener('touchend',e=>{
    if(!swipeStart)return;
    const t=e.changedTouches[0],dx=t.clientX-swipeStart.x,dy=t.clientY-swipeStart.y,dt=Date.now()-swipeStart.time;
    swipeStart=null;
    const inner=swipeInner();
    const shouldBack=dx>80&&Math.abs(dy)<90&&dt<900;
    if(!inner){if(shouldBack)goBackPage();return;}
    if(shouldBack){
      inner.style.transition='transform .2s cubic-bezier(.3,.7,.3,1),opacity .2s ease';
      inner.style.transform='translateX(105%)';
      inner.style.opacity='0.25';
      setTimeout(()=>{
        goBackPage();
        inner.style.transition='none';
        inner.style.transform='translateX(-46px)';
        inner.style.opacity='0.35';
        inner.style.boxShadow='';inner.style.borderRadius='';
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          inner.style.transition='transform .26s cubic-bezier(.25,.8,.3,1),opacity .26s ease';
          inner.style.transform='';inner.style.opacity='';
          setTimeout(()=>{inner.style.transition='';},280);
        }));
      },205);
    }else{
      inner.style.transition='transform .28s cubic-bezier(.25,.9,.3,1.15),opacity .24s ease';
      inner.style.transform='';inner.style.opacity='';inner.style.boxShadow='';inner.style.borderRadius='';
      setTimeout(()=>{inner.style.transition='';},300);
    }
  },{passive:true});
  document.addEventListener('touchcancel',()=>{
    swipeStart=null;
    const inner=swipeInner();
    if(inner){inner.style.transition='transform .28s cubic-bezier(.25,.9,.3,1.15),opacity .24s ease';inner.style.transform='';inner.style.opacity='';inner.style.boxShadow='';inner.style.borderRadius='';setTimeout(()=>{inner.style.transition='';},300);}
  },{passive:true});
  // 下拉刷新
  const ptr=document.createElement('div');
  ptr.className='ptr-indicator';ptr.setAttribute('aria-hidden','true');
  ptr.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 3v4h-4"/></svg>';
  document.body.appendChild(ptr);
  let ptrStartY=null,ptrPull=0,ptrRefreshing=false;
  const PTR_THRESHOLD=72;
  function ptrRender(){
    const y=Math.min(ptrPull,110);
    ptr.style.transform=`translate(-50%,${-56+y}px) rotate(${y*2.4}deg)`;
    ptr.style.opacity=String(Math.min(1,ptrPull/40));
  }
  function ptrReset(){
    ptrPull=0;ptrStartY=null;
    ptr.style.transition='transform .25s ease,opacity .25s ease';
    ptrRender();
    setTimeout(()=>{ptr.style.transition='';},260);
  }
  document.addEventListener('touchstart',e=>{
    if(ptrRefreshing||window.scrollY>0||document.querySelector('.modal-backdrop.open,.auth-layer.open')){ptrStartY=null;return;}
    ptrStartY=e.touches[0].clientY;ptrPull=0;
  },{passive:true});
  document.addEventListener('touchmove',e=>{
    if(ptrStartY===null||ptrRefreshing)return;
    const dy=e.touches[0].clientY-ptrStartY;
    if(dy<=0||window.scrollY>0){ptrPull=0;ptrRender();return;}
    ptrPull=dy*0.55;
    ptrRender();
    if(ptrPull>8)e.preventDefault();
  },{passive:false});
  document.addEventListener('touchend',async()=>{
    if(ptrStartY===null||ptrRefreshing)return;
    if(ptrPull<PTR_THRESHOLD){ptrReset();return;}
    ptrRefreshing=true;ptrStartY=null;ptrPull=64;
    ptr.classList.add('refreshing');
    ptr.style.transition='transform .2s ease,opacity .2s ease';
    ptrRender();
    try{await fetchCloud();toast('已刷新');}catch(_){toast('刷新失败，检查一下网络');}
    ptr.classList.remove('refreshing');
    ptrRefreshing=false;
    ptrReset();
  },{passive:true});
  setInterval(async()=>{
    if(!sb||document.hidden||!latestPostAt||fetchingCloud)return;
    try{
      const {count,error}=await sb.from('posts').select('id',{count:'exact',head:true}).is('parent_id',null).gt('created_at',latestPostAt).neq('author_id',clientUser?.id||'00000000-0000-0000-0000-000000000000');
      if(!error&&count>0){
        if(window.scrollY<140&&document.querySelector('#screen-home')?.classList.contains('active'))fetchCloudLive();
        else{const pill=$('#new-posts-pill');if(pill){pill.textContent=`↑ ${count} 条新动态`;pill.classList.add('show');}}
      }
    }catch(_){}
  },15000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)fetchCloudLive();});
  window.addEventListener('focus',()=>fetchCloudLive());
  // v229 底栏有时不居中:iOS 缩放/输入框自动放大/键盘收起后,visualViewport 会偏移,
  // fixed 底栏按布局视口定位就会一边大一边小。按可见区域中心校准,恢复正常则清掉内联值回 CSS 居中。
  function centerMobileNav(){
    const nav=document.querySelector('.mobile-nav');
    if(!nav)return;
    if(window.innerWidth>640||document.body.classList.contains('landscape-lock')){
      nav.style.left='';nav.style.width='';return;
    }
    const vv=window.visualViewport;
    if(vv&&(Math.abs(vv.offsetLeft)>0.5||vv.width<window.innerWidth-1)){
      nav.style.left=(vv.offsetLeft+vv.width/2)+'px';
      nav.style.width=Math.min(560,Math.max(240,vv.width-40))+'px';
    }else{
      nav.style.left='';nav.style.width='';
    }
  }
  window.centerMobileNav=centerMobileNav;
  if(window.visualViewport){
    window.visualViewport.addEventListener('resize',()=>{centerMobileNav();moveNavIndicator();});
    window.visualViewport.addEventListener('scroll',()=>{centerMobileNav();moveNavIndicator();});
  }
  window.addEventListener('orientationchange',()=>[60,300,800].forEach(ms=>setTimeout(()=>{centerMobileNav();moveNavIndicator();},ms)));
  window.addEventListener('pageshow',()=>{centerMobileNav();moveNavIndicator();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){centerMobileNav();moveNavIndicator();}});
  function moveNavIndicator(){
    const nav=document.querySelector('.mobile-nav'),ind=$('#nav-indicator');
    if(!nav||!ind)return;
    const active=nav.querySelector('button.active:not(.compose-nav)');
    if(!active){ind.style.opacity='0';return;}
    const nr=nav.getBoundingClientRect(),br=active.getBoundingClientRect();
    ind.style.opacity='1';
    ind.style.width=Math.min(72,br.width-4)+'px';ind.style.transform=`translate(${br.left-nr.left+br.width/2-Math.min(72,br.width-4)/2}px,-50%)`;
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('.mobile-nav [data-page]'))setTimeout(moveNavIndicator,30);
  });
  window.addEventListener('resize',()=>{centerMobileNav();moveNavIndicator();});
  // v231 发帖/私信键盘弹起时底栏会被 iOS 顶到输入框和键盘之间露出来:
  // 输入框聚焦或 visualViewport 被键盘压小就给 body 加 kb-open 隐藏底栏,失焦/键盘收起恢复。
  (function hideNavOnKeyboard(){
    const isEditable=el=>!!(el&&el.closest&&el.closest('input,textarea,select,[contenteditable="true"]')&&!['checkbox','radio','file','button','submit','hidden'].includes((el.type||'').toLowerCase()));
    function kbOpen(){
      const vv=window.visualViewport;
      const shrunk=vv?Math.max(0,window.innerHeight-vv.height-(vv.offsetTop||0))>80:false;
      return shrunk||isEditable(document.activeElement);
    }
    function upd(){const vv2=window.visualViewport;if(vv2)document.documentElement.style.setProperty('--zijian-vv-h',Math.round(vv2.height)+'px');const kb=kbOpen();document.body.classList.toggle('kb-open',kb);const nav=document.querySelector('.mobile-nav');const chatOn=document.body.classList.contains('chat-open')||document.body.classList.contains('p-panel-open')||!!document.querySelector('#screen-chat.active');if(nav){if(kb||chatOn)nav.style.setProperty('display','none','important');else nav.style.removeProperty('display');}if(!kb&&!chatOn){centerMobileNav();moveNavIndicator();}}
    document.addEventListener('focusin',e=>{if(isEditable(e.target)){document.body.classList.add('kb-open');[150,400,800].forEach(ms=>setTimeout(upd,ms));}},true);
    document.addEventListener('focusout',()=>{[0,150,400,800].forEach(ms=>setTimeout(upd,ms));},true);
    if(window.visualViewport){window.visualViewport.addEventListener('resize',upd);window.visualViewport.addEventListener('scroll',upd);}
    window.addEventListener('resize',upd);
    setInterval(upd,600);
    upd();
  })();
  // 底栏液态玻璃：手指拖动胶囊左右滑动切换
  (function navDrag(){
    const nav=document.querySelector('.mobile-nav'),ind=$('#nav-indicator');
    if(!nav||!ind)return;
    let dragging=false,moved=false,startX=0,lastX=0,lastT=0;
    function buttons(){return [...nav.querySelectorAll('button')];}
    function nearest(x){
      let best=null,bd=1e9;
      for(const b of buttons()){const r=b.getBoundingClientRect();const d=Math.abs(x-(r.left+r.width/2));if(d<bd){bd=d;best=b;}}
      return best;
    }
    function place(x,scale){
      const nr=nav.getBoundingClientRect();
      const w=ind.offsetWidth||64;
      const cx=Math.max(nr.left+w/2+2,Math.min(nr.right-w/2-2,x));
      ind.style.opacity='1';
      ind.style.transform=`translate(${cx-nr.left-w/2}px,-50%) scale(${scale})`;
    }
    nav.addEventListener('touchstart',e=>{
      e.stopPropagation();
      const t=e.touches[0];startX=t.clientX;lastX=t.clientX;lastT=Date.now();dragging=true;moved=false;
    },{passive:true});
    nav.addEventListener('touchmove',e=>{
      if(!dragging)return;
      const t=e.touches[0];
      if(Math.abs(t.clientX-startX)>8)moved=true;
      if(!moved)return;
      e.preventDefault();e.stopPropagation();
      ind.style.transition='none';
      const now=Date.now(),vel=Math.abs(t.clientX-lastX)/Math.max(1,now-lastT);
      lastX=t.clientX;lastT=now;
      const stretch=1+Math.min(.38,vel*.55);
      const nr=nav.getBoundingClientRect(),w=ind.offsetWidth||64;
      const cx=Math.max(nr.left+w/2+2,Math.min(nr.right-w/2-2,t.clientX));
      ind.style.opacity='1';
      ind.style.transform=`translate(${cx-nr.left-w/2}px,-50%) scale(${stretch},${2-stretch>0.82?2-stretch:0.82})`;
      const b=nearest(t.clientX);
      buttons().forEach(x=>x.classList.toggle('drag-over',x===b));
    },{passive:false});
    nav.addEventListener('touchend',e=>{
      if(!dragging)return;dragging=false;
      buttons().forEach(x=>x.classList.remove('drag-over'));
      ind.style.transition='transform .5s cubic-bezier(.2,1.6,.3,1),opacity .2s';
      if(!moved){setTimeout(moveNavIndicator,10);return;}
      const t=e.changedTouches[0];
      const b=nearest(t.clientX);
      if(b)b.click();
      setTimeout(moveNavIndicator,40);
    },{passive:true});
  })();

  centerMobileNav();
  setTimeout(()=>{centerMobileNav();moveNavIndicator();},300);setTimeout(()=>{centerMobileNav();moveNavIndicator();},1200);
  /* v280 底栏滚动隐藏:位移从锚点累计(慢滑每帧只有几px,旧逻辑每帧重置永远攒不够6px,
     上滑不消失;方向一变就重置锚点,下滑立刻回来,不卡在半路) */
  let navAnchorY=window.scrollY,navTicking=false;
  window.addEventListener('scroll',()=>{
    if(navTicking)return;navTicking=true;
    requestAnimationFrame(()=>{
      navTicking=false;
      const nav=document.querySelector('.mobile-nav');if(!nav)return;
      const y=Math.max(0,window.scrollY);
      const onHome=document.querySelector('#screen-home')?.classList.contains('active');
      if(!onHome||y<80){nav.classList.remove('nav-hidden');navAnchorY=y;return;}
      const delta=y-navAnchorY;
      if(delta>24){nav.classList.add('nav-hidden');navAnchorY=y;}
      else if(delta<-12){nav.classList.remove('nav-hidden');navAnchorY=y;}
    });
  },{passive:true});
  (function ensureFriendsTab(){
    const tabs=document.querySelector('.profile-tabs');
    if(tabs&&!tabs.querySelector('[data-profile-tab="friends"]')){
      const b=document.createElement('button');b.type='button';b.dataset.profileTab='friends';b.textContent='好友';tabs.appendChild(b);
    }
  })();
  try{screen.orientation?.lock?.('portrait').catch(()=>{});}catch(_){}
  (function portraitLock(){
    function apply(){
      const landscape=window.innerWidth>window.innerHeight&&window.innerHeight<540;
      const angle=(typeof window.orientation==='number'?window.orientation:((screen.orientation&&screen.orientation.angle)||0));
      document.body.classList.toggle('landscape-lock',landscape);
      document.body.classList.toggle('rot90',landscape&&angle!==270);
      document.body.classList.toggle('rot270',landscape&&(angle===270||angle===-90));
    }
    window.addEventListener('resize',apply);
    window.addEventListener('orientationchange',()=>setTimeout(apply,60));
    try{screen.orientation?.addEventListener?.('change',apply);}catch(_){}
    apply();
  })();
  applySettings();
  document.querySelectorAll('[data-feed]').forEach(b=>{const on=b.dataset.feed===feedMode;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));});
  try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(settings.theme==='system')applySettings();});}catch(_){}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){try{const v=localStorage.getItem(AUTH_KEY);if(v)idbAuth('set',v);}catch(_){}}else if(sb)sb.auth.getSession().catch(()=>{});});
  window.addEventListener('online',()=>{if(sb)sb.auth.getSession().catch(()=>{});});
  /* v228 发状态 @用户/好友:打@或点按钮选人,好友优先,可搜所有用户 */
  (function mentionPicker(){
    const input=$('#post-input');if(!input)return;
    const box=document.createElement('div');box.id='mention-picker';box.hidden=true;
    box.style.cssText='margin:8px 0 2px;border:1px solid var(--line);border-radius:16px;background:var(--paper,#fffdf9);overflow:hidden;max-height:260px;overflow-y:auto;box-shadow:0 10px 28px rgba(33,29,24,.12)';
    const compose=document.querySelector('.modal-compose');compose?.after(box);
    let atStart=-1,query='',seq=0;
    const tagOf=u=>isPrivateHandle(u.handle)?u.display_name:String(u.handle).replace(/^@+/,'');
    function hide(){box.hidden=true;atStart=-1;}
    function renderList(list,label){
      if(!list.length){box.innerHTML='<div style="padding:13px 15px;color:var(--muted);font-size:13px">没有找到这个用户</div>';box.hidden=false;return;}
      box.innerHTML=`<div style="padding:9px 15px 3px;font-size:11px;color:var(--muted);font-weight:700">${esc(label)}</div>`+list.map(u=>`
        <button type="button" data-mention-pick="${esc(tagOf(u))}" style="display:flex;align-items:center;gap:11px;width:100%;border:0;background:none;padding:9px 15px;cursor:pointer;text-align:left;font:inherit;color:var(--ink)">
          <span class="avatar" style="width:36px;height:36px;font-size:13px">${u.avatar_url?`<img src="${esc(u.avatar_url)}" alt="">`:esc(initials(u.display_name))}</span>
          <span style="min-width:0"><strong style="display:block;font-size:14px">${esc(u.display_name)}</strong>${publicHandle(u.handle)?`<span style="font-size:12px;color:var(--muted)">${esc(publicHandle(u.handle))}</span>`:''}</span>
          ${followingSet.has(u.id)&&followerSet.has(u.id)?'<span style="margin-left:auto;font-size:11px;color:var(--accent);font-weight:700">好友</span>':followingSet.has(u.id)?'<span style="margin-left:auto;font-size:11px;color:var(--muted)">已关注</span>':''}
        </button>`).join('');
      box.hidden=false;
    }
    async function show(q){
      const my=++seq;query=q;
      if(!sb){hide();return;}
      try{
        let list=[];
        if(!q){
          const ids=[...new Set([...followingSet,...followerSet])].filter(id=>id!==clientUser?.id);
          if(ids.length){const {data}=await sb.from('profiles').select('id,handle,display_name,avatar_url').in('id',ids.slice(0,30));list=data||[];
            list.sort((a,b)=>((followingSet.has(b.id)&&followerSet.has(b.id))-(followingSet.has(a.id)&&followerSet.has(a.id))));}
          if(!list.length){const {data}=await sb.from('profiles').select('id,handle,display_name,avatar_url').neq('id',clientUser?.id||'00000000-0000-0000-0000-000000000000').limit(10);list=data||[];}
          if(my===seq)renderList(list,'@ 谁？好友和关注的人在前面');
        }else{
          const safe=q.replace(/[%_,()]/g,'');
          const [a,b]=await Promise.all([
            sb.from('profiles').select('id,handle,display_name,avatar_url').ilike('display_name',`%${safe}%`).limit(10),
            sb.from('profiles').select('id,handle,display_name,avatar_url').ilike('handle',`%${safe}%`).limit(10)]);
          const seen=new Set();list=[...(a.data||[]),...(b.data||[])].filter(u=>u.id!==clientUser?.id&&!seen.has(u.id)&&seen.add(u.id));
          list.sort((x,y)=>((followingSet.has(y.id)&&followerSet.has(y.id))-(followingSet.has(x.id)&&followerSet.has(x.id))));
          if(my===seq)renderList(list,'选择要 @ 的用户');
        }
      }catch(_){if(my===seq)hide();}
    }
    function detect(){
      const pos=input.selectionStart??input.value.length;
      const before=input.value.slice(0,pos);
      const m=before.match(/(^|\s)@([A-Za-z0-9_一-鿿]{0,32})$/);
      if(!m){hide();return;}
      atStart=pos-m[2].length-1;show(m[2]);
    }
    input.addEventListener('input',detect);
    input.addEventListener('click',detect);
    box.addEventListener('mousedown',e=>{
      const b=e.target.closest('[data-mention-pick]');if(!b)return;
      e.preventDefault();
      const tag=b.dataset.mentionPick;
      const pos=input.selectionStart??input.value.length;
      const start=atStart>=0?atStart:pos;
      input.value=input.value.slice(0,start)+'@'+tag+' '+input.value.slice(pos);
      const np=start+tag.length+2;input.focus();input.setSelectionRange(np,np);
      input.dispatchEvent(new Event('input',{bubbles:true}));hide();
    });
    document.addEventListener('click',e=>{
      if(e.target.closest('#mention-btn')){
        e.preventDefault();e.stopImmediatePropagation();
        if(!clientUser||!profile){openAuth();return;}
        const pos=input.selectionStart??input.value.length;
        const needSpace=pos>0&&!/\s/.test(input.value[pos-1]);
        input.value=input.value.slice(0,pos)+(needSpace?' @':'@')+input.value.slice(pos);
        input.focus();input.setSelectionRange(pos+(needSpace?2:1),pos+(needSpace?2:1));
        input.dispatchEvent(new Event('input',{bubbles:true}));
        return;
      }
      if(!e.target.closest('#mention-picker')&&e.target!==input)hide();
      if(e.target.closest('#close-modal,#submit-post'))hide();
    },true);
  })();

  start();
})();
