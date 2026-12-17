import { EmailMessage } from "cloudflare:email";

// Kids who can log lessons come from the KIDS var in wrangler.jsonc ({ url: "Name" }). public/family.js holds their themes and topics.
const kids = (env) => env.KIDS || {};
const NOINDEX = { "X-Robots-Tag": "noindex, nofollow" };
const EMAILS_PER_DAY = 40; // per kid, so a stuck page can't flood the inbox

const json = (d, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store", ...NOINDEX } });
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const isDay = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
const shift = (day, n) => new Date(Date.parse(day + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
const str = (v, n) => String(v ?? "").slice(0, n);
const validTz = (tz) => { try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return tz; } catch { return "America/Chicago"; } };

function streakFrom(days, today) {
  const set = new Set(days);
  let d = set.has(today) ? today : shift(today, -1), n = 0;
  while (set.has(d)) { n++; d = shift(d, -1); }
  return n;
}

async function state(env, kid, today) {
  const DB = env.DB;
  const [tot, days, done, td] = await DB.batch([
    DB.prepare(`SELECT COALESCE(SUM(xp),0) xp, COUNT(*) lessons, COALESCE(SUM(wrong_n=0),0) perfects, COALESCE(MAX(best_combo),0) best
                FROM sessions WHERE kid=? AND outcome='complete'`).bind(kid),
    DB.prepare(`SELECT DISTINCT day FROM sessions WHERE kid=? AND outcome='complete' ORDER BY day DESC LIMIT 120`).bind(kid),
    DB.prepare(`SELECT DISTINCT topic||':'||unit||'-'||lesson k FROM sessions WHERE kid=? AND outcome='complete' AND mode='lesson'`).bind(kid),
    DB.prepare(`SELECT COALESCE(SUM(xp),0) xp FROM sessions WHERE kid=? AND outcome='complete' AND day=?`).bind(kid, today),
  ]);
  const t = tot.results[0], dl = days.results.map((r) => r.day);
  return {
    xp: t.xp, lessons: t.lessons, perfects: t.perfects, bestCombo: t.best,
    days: dl, streak: streakFrom(dl, today), todayXp: td.results[0].xp, done: done.results.map((r) => r.k),
  };
}

async function log(req, env) {
  let b;
  try { b = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  const kid = b && b.kid;
  if (!kids(env)[kid]) return json({ error: "unknown kid" }, 400);
  if (!["complete", "out", "quit"].includes(b.outcome)) return json({ error: "bad outcome" }, 400);
  const now = Date.now();
  const started = int(b.started, now - 864e5, now), ended = int(b.ended, started, now + 6e4);
  const day = isDay(b.day) ? b.day : new Date().toISOString().slice(0, 10);
  const misses = (Array.isArray(b.misses) ? b.misses : []).slice(0, 30).map((m) => ({ q: str(m && m.q, 40), gave: str(m && m.gave, 12), ans: str(m && m.ans, 12) }));
  const row = {
    kid, topic: str(b.topic, 30), unit: int(b.unit, -1, 99), unit_name: str(b.unitName, 40), lesson: int(b.lesson, 0, 99),
    mode: b.mode === "practice" ? "practice" : "lesson", outcome: b.outcome,
    right_n: int(b.right, 0, 99), wrong_n: int(b.wrong, 0, 99), xp: b.outcome === "complete" ? int(b.xp, 0, 40) : 0,
    best_combo: int(b.bestCombo, 0, 99), hearts: int(b.hearts, 0, 5),
    started_at: started, ended_at: ended, duration_s: Math.round((ended - started) / 1000), day, tz: validTz(str(b.tz, 60)),
  };
  const res = await env.DB.prepare(
    `INSERT INTO sessions (kid,topic,unit,unit_name,lesson,mode,outcome,right_n,wrong_n,xp,best_combo,hearts,started_at,ended_at,duration_s,day,tz,misses)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).bind(row.kid, row.topic, row.unit, row.unit_name, row.lesson, row.mode, row.outcome, row.right_n, row.wrong_n, row.xp,
    row.best_combo, row.hearts, row.started_at, row.ended_at, row.duration_s, row.day, row.tz, JSON.stringify(misses)).run();
  const st = await state(env, kid, day);
  if (row.outcome !== "quit") await mail(env, row, misses, st, res.meta.last_row_id).catch((e) => console.error("mail failed", e));
  return json(st);
}

// ---------- email ----------
function when(ms, tz, opts = { weekday: "short", hour: "numeric", minute: "2-digit" }) {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, ...opts }).format(new Date(ms));
}
const dur = (s) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`);
// Non-breaking spaces keep "lesson 3" and "Quick practice" from splitting across lines.
const lessonName = (r) => (r.mode === "practice" ? "Quick\u00a0practice" : `${r.unit_name} -\u00a0lesson\u00a0${r.lesson + 1}`);

async function mail(env, row, misses, st, id) {
  if (!env.MAIL) return;
  const sent = await env.DB.prepare(`SELECT COUNT(*) n FROM sessions WHERE kid=? AND emailed=1 AND ended_at>?`).bind(row.kid, Date.now() - 864e5).first();
  if (sent.n >= EMAILS_PER_DAY) return;
  const name = kids(env)[row.kid] || row.kid, total = row.right_n + row.wrong_n, acc = total ? Math.round((100 * row.right_n) / total) : 0;
  const done = row.outcome === "complete";
  const subject = done
    ? `${name} finished ${lessonName(row)}: ${acc}%${row.wrong_n === 0 ? " (perfect!)" : ""}`
    : `${name} ran out of hearts on ${lessonName(row)}`;
  const dash = `${env.SITE}/dad`;
  const lines = [
    `${name} ${done ? "finished" : "ran out of hearts on"} ${lessonName(row)}.`,
    ``,
    `When: ${when(row.ended_at, row.tz)} (${dur(row.duration_s)})`,
    `Score: ${row.right_n} right, ${row.wrong_n} missed (${acc}%)`,
    `XP: +${row.xp} (total ${st.xp}, today ${st.todayXp})`,
    `Streak: ${st.streak} day${st.streak === 1 ? "" : "s"}`,
    `Best combo: ${row.best_combo} in a row`,
  ];
  if (misses.length) {
    lines.push(``, `Missed:`);
    misses.forEach((m) => lines.push(`- ${m.q}: answered ${m.gave}, correct ${m.ans}`));
  }
  lines.push(``, `Dashboard: ${dash}`);
  const text = lines.join("\r\n");
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#222">
<p style="font-size:18px;margin:0 0 12px"><b>${esc(name)}</b> ${done ? "finished" : "ran out of hearts on"} <b>${esc(lessonName(row))}</b></p>
<table style="border-collapse:collapse">${[
    ["When", `${when(row.ended_at, row.tz)} (${dur(row.duration_s)})`],
    ["Score", `${row.right_n} right, ${row.wrong_n} missed (${acc}%)`],
    ["XP", `+${row.xp} (total ${st.xp}, today ${st.todayXp})`],
    ["Streak", `${st.streak} day${st.streak === 1 ? "" : "s"}`],
    ["Best combo", `${row.best_combo} in a row`],
  ].map(([k, v]) => `<tr><td style="padding:2px 14px 2px 0;color:#777">${k}</td><td style="padding:2px 0"><b>${esc(v)}</b></td></tr>`).join("")}</table>
${misses.length ? `<p style="margin:14px 0 4px"><b>Missed</b></p><ul style="margin:0;padding-left:20px">${misses.map((m) => `<li>${esc(m.q)}: answered ${esc(m.gave)}, correct <b>${esc(m.ans)}</b></li>`).join("")}</ul>` : ""}
<p style="margin-top:16px"><a href="${esc(dash)}">Open the DadLingo dashboard</a></p></div>`;
  const boundary = "dl" + crypto.randomUUID().replace(/-/g, "");
  const raw = [
    `From: DadLingo <${env.MAIL_FROM}>`,
    `To: ${env.MAIL_TO}`,
    `Subject: ${subject.replace(/\u00a0/g, " ").replace(/[^\x20-\x7e]/g, "")}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${env.MAIL_FROM.split("@")[1]}>`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ``,
    `--${boundary}`,
    `Content-Type: text/plain; charset=utf-8`,
    `Content-Transfer-Encoding: 8bit`,
    ``,
    text,
    `--${boundary}`,
    `Content-Type: text/html; charset=utf-8`,
    `Content-Transfer-Encoding: 8bit`,
    ``,
    html,
    `--${boundary}--`,
    ``,
  ].join("\r\n");
  await env.MAIL.send(new EmailMessage(env.MAIL_FROM, env.MAIL_TO, raw));
  await env.DB.prepare(`UPDATE sessions SET emailed=1 WHERE id=?`).bind(id).run();
}

// ---------- dad dashboard ----------
function cookieKey(req) {
  const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)dk=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : "";
}
function ago(ms) {
  const s = (Date.now() - ms) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}\u00a0min\u00a0ago`;
  if (s < 86400) return `${Math.round(s / 3600)}\u00a0hr\u00a0ago`;
  const d = Math.round(s / 86400);
  return `${d}\u00a0day${d === 1 ? "" : "s"}\u00a0ago`;
}

async function dashboard(req, env) {
  const url = new URL(req.url);
  const key = url.searchParams.get("key") || cookieKey(req);
  if (!env.DAD_KEY || key !== env.DAD_KEY) {
    return new Response(`<!DOCTYPE html><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>DadLingo</title>
<body style="font:17px system-ui;padding:40px 20px;text-align:center">This page needs the dad link from your DadLingo email.</body>`,
      { status: 401, headers: { "content-type": "text/html; charset=utf-8", ...NOINDEX } });
  }
  const headers = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...NOINDEX };
  if (url.searchParams.get("key")) {
    headers["set-cookie"] = `dk=${encodeURIComponent(key)}; Path=/dad; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`;
  }

  const cards = [];
  for (const [kid, name] of Object.entries(kids(env))) {
    const last = await env.DB.prepare(`SELECT * FROM sessions WHERE kid=? ORDER BY ended_at DESC LIMIT 1`).bind(kid).first();
    const tz = last ? last.tz : "America/Chicago";
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
    const st = await state(env, kid, today);
    const from = shift(today, -13);
    const { results: rows } = await env.DB.prepare(`SELECT * FROM sessions WHERE kid=? ORDER BY ended_at DESC LIMIT 40`).bind(kid).all();
    const { results: daily } = await env.DB.prepare(
      `SELECT day, SUM(CASE WHEN outcome='complete' THEN xp ELSE 0 END) xp, SUM(right_n) r, SUM(wrong_n) w, SUM(duration_s) secs, COUNT(*) n
       FROM sessions WHERE kid=? AND day>=? GROUP BY day`).bind(kid, from).all();
    const byDay = Object.fromEntries(daily.map((d) => [d.day, d]));
    const wk = daily.filter((d) => d.day >= shift(today, -6));
    const wr = wk.reduce((a, d) => a + d.r, 0), ww = wk.reduce((a, d) => a + d.w, 0), wsecs = wk.reduce((a, d) => a + d.secs, 0);
    const kinds = { Reduce: 0, GCF: 0, "Is it simplest?": 0 };
    const recentMisses = [];
    rows.forEach((r) => {
      let ms = [];
      try { ms = JSON.parse(r.misses || "[]"); } catch {}
      ms.forEach((m) => {
        const k = m.q.startsWith("GCF") ? "GCF" : m.q.startsWith("Is ") ? "Is it simplest?" : "Reduce";
        kinds[k]++;
        if (recentMisses.length < 10) recentMisses.push(m);
      });
    });
    const strip = Array.from({ length: 14 }, (_, i) => {
      const d = shift(from, i), x = byDay[d] ? byDay[d].xp : 0;
      const lvl = x === 0 ? 0 : x < 15 ? 1 : x < 30 ? 2 : 3;
      return `<div class="day l${lvl}" title="${d}: ${x} XP"><span>${x || ""}</span><small>${"SMTWTFS"[new Date(d + "T12:00:00Z").getUTCDay()]}</small></div>`;
    }).join("");
    const tbl = rows.slice(0, 25).map((r) => {
      const t = r.right_n + r.wrong_n, a = t ? Math.round((100 * r.right_n) / t) : 0;
      const tag = r.outcome === "complete" ? (r.wrong_n === 0 ? `<b class="ok">Perfect</b>` : `<b class="ok">Done</b>`) : r.outcome === "out" ? `<b class="bad">Out of hearts</b>` : `<b class="mut">Quit</b>`;
      return `<tr><td>${esc(when(r.ended_at, r.tz))}</td><td>${esc(lessonName(r))}</td><td>${tag}</td><td>${r.right_n}/${t} <span class="mut">${a}%</span></td><td>${r.xp ? "+" + r.xp : ""}</td><td>${dur(r.duration_s)}</td></tr>`;
    }).join("");
    const kindTotal = Object.values(kinds).reduce((a, b) => a + b, 0);
    cards.push(`<section>
<h2>${esc(name)} <a href="/${kid}">open game</a></h2>
<p class="mut">${last ? `Last played ${esc(ago(last.ended_at))}: ${esc(lessonName(last))}` : "Hasn't played yet."}</p>
<div class="kpis">
 <div><b>${st.streak}</b>day streak</div><div><b>${st.todayXp}</b>XP today</div><div><b>${st.xp}</b>total XP</div>
 <div><b>${st.lessons}</b>lessons done</div><div><b>${wr + ww ? Math.round((100 * wr) / (wr + ww)) + "%" : "–"}</b>accuracy, 7 days</div><div><b>${wsecs && wsecs < 60 ? "<1" : Math.round(wsecs / 60)}</b>minutes, 7 days</div>
</div>
<h3>Last 14 days</h3><div class="strip">${strip}</div>
${kindTotal ? `<h3>Where the misses are (last 40 sessions)</h3><div class="bars">${Object.entries(kinds).map(([k, v]) => `<div><span>${k}</span><i style="width:${Math.round((100 * v) / kindTotal)}%"></i><b>${v}</b></div>`).join("")}</div>` : ""}
${recentMisses.length ? `<h3>Recent misses</h3><ul class="miss">${recentMisses.map((m) => `<li>${esc(m.q)}: said <b class="bad">${esc(m.gave)}</b>, answer&nbsp;<b class="ok">${esc(m.ans)}</b></li>`).join("")}</ul>` : ""}
${tbl ? `<h3>Recent sessions</h3><div class="scroll"><table><thead><tr><th>When</th><th>Lesson</th><th>Result</th><th>Score</th><th>XP</th><th>Time</th></tr></thead><tbody>${tbl}</tbody></table></div>` : ""}
</section>`);
  }

  const page = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>DadLingo · Dad dashboard</title><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@700;800;900&display=swap" rel="stylesheet">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#131f24);--ink:light-dark(#3c3c3c,#eef4f7);--mut:light-dark(#7a7a7a,#9db0ba);--line:light-dark(#e5e5e5,#37464f);--g:#3cbf2e}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:700 16px/1.45 Nunito,system-ui,sans-serif}
header{background:var(--g);color:#fff;padding:18px 16px}header div,main{max-width:900px;margin:0 auto}header h1{margin:0;font-size:28px;font-weight:900}header p{margin:2px 0 0;opacity:.9}
main{padding:8px 16px 40px}section{border:2px solid var(--line);border-radius:18px;padding:16px 18px;margin-top:20px}
h2{margin:0;font-size:26px;font-weight:900;display:flex;align-items:baseline;gap:12px}h2 a{font-size:15px;color:#1899d6}
h3{margin:22px 0 8px;font-size:17px;font-weight:900}.mut{color:var(--mut)}.ok{color:#2b9420}.bad{color:#d03535}p{margin:4px 0}p,li,.kpis div{text-wrap:pretty}h1,h2,h3{text-wrap:balance}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-top:14px}
.kpis div{border:2px solid var(--line);border-radius:14px;padding:10px 12px;color:var(--mut);font-size:14px}.kpis b{display:block;font-size:28px;color:var(--ink);font-weight:900;line-height:1.1}
.strip{display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:4px}.day{text-align:center}.day span{display:grid;place-items:center;height:36px;border-radius:8px;background:var(--line);font-size:12px;color:#fff;font-weight:900}
.day small{font-size:11px;color:var(--mut)}.l1 span{background:#ffc46b}.l2 span{background:#ff9600}.l3 span{background:#e8590c}
.bars div{display:grid;grid-template-columns:8.5em minmax(0,1fr) 2.5em;align-items:center;gap:8px;margin:4px 0}.bars i{display:block;height:14px;background:#ff4b4b;border-radius:99px;min-width:4px}.bars b{text-align:right}
.miss{margin:0;padding-left:20px}.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px;white-space:nowrap}th{text-align:left;color:var(--mut);font-weight:800}td,th{padding:6px 10px 6px 0;border-bottom:1px solid var(--line)}
</style></head><body><header><div><h1>DadLingo</h1><p>How the kids are doing</p></div></header><main>${cards.join("")}</main></body></html>`;
  return new Response(page, { headers });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname === "/api/state" && req.method === "GET") {
        const kid = url.searchParams.get("kid"), day = url.searchParams.get("day");
        if (!kids(env)[kid] || !isDay(day)) return json({ error: "bad request" }, 400);
        return json(await state(env, kid, day));
      }
      if (url.pathname === "/api/log" && req.method === "POST") return await log(req, env);
      if (url.pathname === "/dad" || url.pathname.startsWith("/dad/")) return await dashboard(req, env);
      if (url.pathname.startsWith("/api/")) return json({ error: "not found" }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: "server error" }, 500);
    }
    return env.ASSETS.fetch(req);
  },
};
