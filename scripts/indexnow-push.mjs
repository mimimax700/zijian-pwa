// IndexNow 主动推送（必应/Yandex 等，免账号）：key 文件已在站点根目录。
// 用法（部署上线后运行）：node scripts/indexnow-push.mjs
// 从线上 sitemap.xml 读取全部 URL 一次推送；200/202 为成功。
const HOST = "zijian.duckdns.org";
const KEY = "bd3567264ed6b6169708657fdfebd0cc";
const sitemap = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
console.log(`推送 ${urlList.length} 条 URL 到 IndexNow…`);
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
});
console.log("IndexNow 响应:", res.status, (await res.text()).slice(0, 300));
if (res.status !== 200 && res.status !== 202) process.exit(1);
