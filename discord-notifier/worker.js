/**
 * CHELSEA — Free Discord Matchday Notifier (Cloudflare Worker — 0 THB)
 * ใช้ ESPN Public API (ฟรี 100% ไม่ต้องใช้ API Key ฟุตบอล!)
 * แจ้งเตือนอัตโนมัติเข้า Discord Webhook สำหรับ:
 *  1. ก่อนแข่งล่วงหน้า 1 ชม. (Pre-match)
 *  2. รายชื่อ 11 ตัวจริง + ตัวสำรอง ทันทีที่ประกาศ (Starting XI & Subs — แบบข้อความอย่างเดียว)
 *  3. คิกออฟเริ่มการแข่งขัน (Kick-off)
 *  4. ตอนมีประตู (Goal — รองรับ Own Goal แสดง "(ทำเข้าประตูตัวเอง)" และป้องกันวงเล็บว่าง "()")
 *  5. ใบเหลือง / ใบแดง (Yellow / Red Card)
 *  6. พักครึ่ง (Half-time)
 *  7. จบเกมสกอร์เท่าไหร่ + ผู้ทำประตูทั้งหมด + Man of the Match จากสถิติจริง (Full-time)
 */

const CHELSEA_ESPN_ID = "363";
const CHELSEA_BLUE_HEX = 0x034694;
const GOLD_HEX = 0xe5b84b;
const YELLOW_HEX = 0xf59e0b;
const RED_HEX = 0xef4444;
const CHELSEA_AVATAR_URL = "https://a.espncdn.com/i/teamlogos/soccer/500/363.png";

async function sendDiscordEmbed(webhookUrl, embed) {
  if (!webhookUrl) return;
  await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "CHELSEA MATCHDAY",
      avatar_url: CHELSEA_AVATAR_URL,
      embeds: [embed]
    })
  });
}

export function buildPreMatchEmbed({ opponent, competition, stadium, kickoffThai }) {
  return {
    title: `⏰ แจ้งเตือนก่อนแข่ง! CHELSEA vs ${opponent}`,
    description: "การแข่งขันกำลังจะเริ่มในอีกไม่ถึง 1 ชั่วโมง เตรียมเชียร์สิงห์บลูส์ได้เลย!",
    color: CHELSEA_BLUE_HEX,
    fields: [
      { name: "รายการ", value: competition, inline: true },
      { name: "สนาม", value: stadium, inline: true },
      { name: "เวลาคิกออฟ", value: kickoffThai, inline: false }
    ],
    footer: { text: "CHELSEA • Matchday Notifier" },
    timestamp: new Date().toISOString()
  };
}

export function buildLineupEmbed({ opponent, competition, stadium, kickoffThai, starters, subs }) {
  const xiLines = starters
    .slice(0, 11)
    .map((p) => `\`#${String(p.jersey || "-").padStart(2, " ")}\` **${p.name}**${p.captain ? " *(C)*" : ""}`)
    .join("\n");
  const subLines = subs.length
    ? subs.map((p) => (p.jersey ? `#${p.jersey} ${p.name}` : p.name)).join(" • ")
    : "-";

  return {
    title: `📋 11 ตัวจริง CHELSEA พบ ${opponent}`,
    description: `**${competition}** • ${stadium}${kickoffThai ? `\n🕒 คิกออฟ: ${kickoffThai}` : ""}`,
    color: CHELSEA_BLUE_HEX,
    thumbnail: { url: CHELSEA_AVATAR_URL },
    fields: [
      { name: "⚽ Starting XI (11 ตัวจริง)", value: xiLines || "-", inline: false },
      { name: "🔄 ตัวสำรอง (Subs)", value: subLines, inline: false }
    ],
    footer: { text: "CHELSEA • Official Starting XI" },
    timestamp: new Date().toISOString()
  };
}

export function buildKickoffEmbed({ homeName, awayName, competition, stadium }) {
  return {
    title: `🟢 คิกออฟ! ${homeName} vs ${awayName}`,
    description: `เริ่มการแข่งขันแล้ว! • **${competition}**`,
    color: CHELSEA_BLUE_HEX,
    fields: [
      { name: "สนาม", value: stadium || "Stamford Bridge", inline: true }
    ],
    footer: { text: "CHELSEA • Kick-Off Alert" },
    timestamp: new Date().toISOString()
  };
}

export function buildGoalEmbed({ scorer, team, minute, homeName, homeScore, awayName, awayScore, detail, isOwnGoal }) {
  const tag = isOwnGoal ? " (ทำเข้าประตูตัวเอง)" : team ? ` (${team})` : "";
  return {
    title: `⚽ GOAL!! นาทีที่ ${minute} — ${scorer}${tag}`,
    description: detail || "ทำประตูได้สำเร็จ!",
    color: CHELSEA_BLUE_HEX,
    fields: [
      { name: "สกอร์ล่าสุด", value: `**${homeName} ${homeScore} - ${awayScore} ${awayName}**`, inline: false }
    ],
    footer: { text: "CHELSEA • Live Goal Alert" },
    timestamp: new Date().toISOString()
  };
}

export function buildCardEmbed({ cardType, player, team, minute }) {
  const isRed = cardType === "red";
  const teamTag = team ? ` (${team})` : "";
  return {
    title: `${isRed ? "🟥 ใบแดง!" : "🟨 ใบเหลือง"} นาทีที่ ${minute}`,
    description: `**${player}**${teamTag} ได้รับ${isRed ? "ใบแดงไล่ออกจากสนาม" : "ใบเหลือง"}`,
    color: isRed ? RED_HEX : YELLOW_HEX,
    footer: { text: "CHELSEA • Live Card Alert" },
    timestamp: new Date().toISOString()
  };
}

export function buildHalfTimeEmbed({ homeName, homeScore, awayName, awayScore, competition, scorersText }) {
  const fields = [
    { name: "สกอร์พักครึ่ง", value: `**${homeName} ${homeScore} - ${awayScore} ${awayName}**`, inline: false }
  ];
  if (scorersText) {
    fields.push({ name: "⚽ ผู้ทำประตูครึ่งแรก", value: scorersText, inline: false });
  }
  return {
    title: `⏸️ พักครึ่ง! ${homeName} ${homeScore} - ${awayScore} ${awayName}`,
    description: competition ? `จบครึ่งแรก • ${competition}` : "จบครึ่งแรก เตรียมลุ้นต่อในครึ่งหลัง!",
    color: CHELSEA_BLUE_HEX,
    fields,
    footer: { text: "CHELSEA • Half-Time Summary" },
    timestamp: new Date().toISOString()
  };
}

export function buildFullTimeEmbed({ homeName, homeScore, awayName, awayScore, competition, scorersText, motmName, motmRating, motmSummary }) {
  const fields = [];
  if (scorersText) {
    fields.push({ name: "⚽ ผู้ทำประตู", value: scorersText, inline: false });
  }
  const motmValue = motmName
    ? `**${motmName}** — คะแนน **${motmRating} / 10**${motmSummary ? `\n${motmSummary}` : ""}`
    : "คำนวณจากสถิติจริงในเกม";
  fields.push({
    name: "★ Man of the Match",
    value: motmValue,
    inline: false
  });
  return {
    title: `🏁 จบเกม! ${homeName} ${homeScore} - ${awayScore} ${awayName}`,
    description: competition ? `สรุปผลการแข่งขันเต็มเวลา • ${competition}` : "สรุปผลการแข่งขันเต็มเวลา",
    color: GOLD_HEX,
    fields,
    footer: { text: "CHELSEA • Full-Time Summary" },
    timestamp: new Date().toISOString()
  };
}

function getStatVal(statsArr, name, fallback = 0) {
  if (!Array.isArray(statsArr)) return fallback;
  const found = statsArr.find((s) => s.name === name);
  if (!found) return fallback;
  const num = Number(found.value);
  return Number.isFinite(num) ? num : fallback;
}

export function computeChelseaMotmFromSummary(sum) {
  const rosters = sum?.rosters || [];
  const chelseaRoster = rosters.find((r) => String(r.team?.id) === CHELSEA_ESPN_ID);
  if (!chelseaRoster || !Array.isArray(chelseaRoster.roster)) return null;

  const played = chelseaRoster.roster.filter((p) => p.starter || p.subbedIn);
  if (!played.length) return null;

  const evGoals = new Map();
  for (const ke of sum?.keyEvents || []) {
    const t = (ke.type?.text || "").toLowerCase();
    if (!t.includes("goal") || t.includes("own goal") || /own goal/i.test(ke.text || "")) continue;
    const tid = ke.team?.id ? String(ke.team.id) : "";
    if (tid && tid !== CHELSEA_ESPN_ID) continue;
    const aid = ke.participants?.[0]?.athlete?.id ? String(ke.participants[0].athlete.id) : "";
    if (aid) evGoals.set(aid, (evGoals.get(aid) || 0) + 1);
  }

  let best = null;
  for (const entry of played) {
    const athlete = entry.athlete || {};
    const name = athlete.displayName || athlete.shortName || "";
    if (!name) continue;
    const statsArr = entry.stats || [];

    const statGoals = getStatVal(statsArr, "totalGoals", 0);
    const goals = Math.max(statGoals, athlete.id ? (evGoals.get(String(athlete.id)) || 0) : 0);
    const assists = getStatVal(statsArr, "goalAssists", 0);
    const shotsOnTarget = getStatVal(statsArr, "shotsOnTarget", 0);
    const saves = getStatVal(statsArr, "saves", 0);
    const yellowCards = getStatVal(statsArr, "yellowCards", 0);
    const redCards = getStatVal(statsArr, "redCards", 0);

    let score = 6.6;
    score += goals * 1.15;
    score += assists * 0.75;
    score += Math.min(shotsOnTarget, 4) * 0.22;
    score += Math.min(saves, 6) * 0.25;
    score -= yellowCards * 0.35;
    score -= redCards * 1.8;
    if (entry.starter) score += 0.25;
    score = Math.max(4.5, Math.min(9.9, Number(score.toFixed(1))));

    const statParts = [];
    if (goals > 0) statParts.push(`ยิง ${goals} ประตู`);
    if (assists > 0) statParts.push(`แอสซิสต์ ${assists}`);
    if (shotsOnTarget > 0) statParts.push(`ยิงเข้ากรอบ ${shotsOnTarget}`);
    if (saves > 0) statParts.push(`เซฟ ${saves} ครั้ง`);

    if (!best || score > best.scoreNum || (score === best.scoreNum && goals > best.goals)) {
      best = {
        name,
        scoreNum: score,
        rating: score.toFixed(1),
        goals,
        assists,
        summary: statParts.join(" • ")
      };
    }
  }
  return best;
}

function resolveEventTeamName(ke, home, away) {
  const direct = ke?.team?.shortDisplayName || ke?.team?.displayName || ke?.team?.abbreviation || "";
  if (direct) return direct;
  const tid = ke?.team?.id ? String(ke.team.id) : "";
  if (tid && home?.team?.id && String(home.team.id) === tid) {
    return home.team.shortDisplayName || home.team.displayName || "";
  }
  if (tid && away?.team?.id && String(away.team.id) === tid) {
    return away.team.shortDisplayName || away.team.displayName || "";
  }
  return "";
}

function extractChelseaLineupFromSummary(sum) {
  const rosters = sum?.rosters || [];
  const chelseaRoster = rosters.find((r) => String(r.team?.id) === CHELSEA_ESPN_ID);
  if (!chelseaRoster || !Array.isArray(chelseaRoster.roster)) return null;
  const starters = [];
  const subs = [];
  for (const item of chelseaRoster.roster) {
    const entry = {
      name: item.athlete?.displayName || item.athlete?.shortName || "",
      jersey: item.jersey || item.athlete?.jersey || "",
      captain: Boolean(item.captain)
    };
    if (!entry.name) continue;
    if (item.starter) starters.push(entry);
    else subs.push(entry);
  }
  if (starters.length < 11) return null;
  return { starters, subs };
}

export default {
  async scheduled(event, env, ctx) {
    if (!env.DISCORD_WEBHOOK_URL) {
      console.log("ยังไม่ได้ตั้งค่า DISCORD_WEBHOOK_URL");
      return;
    }

    // รวมทั้ง schedule และ schedule?fixture=true เพื่อไม่ให้พลาดแมตช์ที่เพิ่งจบ
    const [pastRes, upRes] = await Promise.all([
      fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/${CHELSEA_ESPN_ID}/schedule`),
      fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/${CHELSEA_ESPN_ID}/schedule?fixture=true`)
    ]);
    const pastJson = pastRes.ok ? await pastRes.json() : { events: [] };
    const upJson = upRes.ok ? await upRes.json() : { events: [] };
    const evMap = new Map();
    [...(pastJson.events || []), ...(upJson.events || [])].forEach((ev) => {
      if (ev && ev.id) evMap.set(ev.id, ev);
    });
    const events = Array.from(evMap.values());

    const nowMs = Date.now();

    // 1) เช็กแจ้งเตือนก่อนแข่ง 60 นาที + รายชื่อ 11 ตัวจริง (เช็กตั้งแต่ 90 นาทีก่อนแข่งจนเริ่มเตะ)
    const upcoming = events.find((ev) => {
      const st = ev.competitions?.[0]?.status?.type?.state;
      const diffMin = (new Date(ev.date).getTime() - nowMs) / 60000;
      return (st === "pre" && diffMin > 0 && diffMin <= 90) || (st === "in" && diffMin >= -15);
    });

    if (upcoming && env.STATE_KV) {
      const comp = upcoming.competitions[0];
      const opp = comp.competitors.find((c) => String(c.team?.id) !== CHELSEA_ESPN_ID);
      const kickoffThai = new Date(upcoming.date).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" });
      const diffMin = (new Date(upcoming.date).getTime() - nowMs) / 60000;

      // 1a) แจ้งเตือนก่อนแข่ง 60 นาที
      const preKey = `pre_${upcoming.id}`;
      if (diffMin > 0 && diffMin <= 60 && !(await env.STATE_KV.get(preKey))) {
        await sendDiscordEmbed(
          env.DISCORD_WEBHOOK_URL,
          buildPreMatchEmbed({
            opponent: opp?.team?.shortDisplayName || "Opponent",
            competition: upcoming.league?.name || "Matchday",
            stadium: comp.venue?.fullName || "Stamford Bridge",
            kickoffThai
          })
        );
        await env.STATE_KV.put(preKey, "1", { expirationTtl: 86400 });
      }

      // 1b) เช็ก 11 ตัวจริง (Starting XI) — ทันทีที่ประกาศครบ 11 คน จะส่งการ์ดรายชื่อเข้า Discord
      const lineupKey = `lineup_${upcoming.id}`;
      if (!(await env.STATE_KV.get(lineupKey))) {
        const leagueSlug = upcoming.league?.slug || "eng.1";
        const sumRes = await fetch(
          `https://site.api.espn.com/apis/site/v2/sports/soccer/${leagueSlug}/summary?event=${upcoming.id}`
        );
        if (sumRes.ok) {
          const sum = await sumRes.json();
          const lineup = extractChelseaLineupFromSummary(sum);
          if (lineup) {
            await sendDiscordEmbed(
              env.DISCORD_WEBHOOK_URL,
              buildLineupEmbed({
                opponent: opp?.team?.shortDisplayName || "Opponent",
                competition: upcoming.league?.name || "Matchday",
                stadium: comp.venue?.fullName || "Stamford Bridge",
                kickoffThai,
                starters: lineup.starters,
                subs: lineup.subs
              })
            );
            await env.STATE_KV.put(lineupKey, "1", { expirationTtl: 86400 });
          }
        }
      }
    }

    // 2) เช็กแมตช์สด (คิกออฟ / ประตู / ใบเหลือง / ใบแดง / พักครึ่ง) หรือ เพิ่งจบเกม (FT)
    const liveOrRecent = events.find((ev) => {
      const st = ev.competitions?.[0]?.status?.type?.state;
      const ageHours = (nowMs - new Date(ev.date).getTime()) / 3600000;
      return st === "in" || (st === "post" && ageHours >= 0 && ageHours <= 3);
    });

    if (!liveOrRecent || !env.STATE_KV) return;
    const leagueSlug = liveOrRecent.league?.slug || "eng.1";
    const sumRes = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/${leagueSlug}/summary?event=${liveOrRecent.id}`
    );
    if (!sumRes.ok) return;
    const sum = await sumRes.json();

    const comp = liveOrRecent.competitions[0];
    const home = comp.competitors.find((c) => c.homeAway === "home");
    const away = comp.competitors.find((c) => c.homeAway === "away");
    const homeName = home?.team?.shortDisplayName || "HOME";
    const awayName = away?.team?.shortDisplayName || "AWAY";
    const homeScore = home?.score?.displayValue ?? "0";
    const awayScore = away?.score?.displayValue ?? "0";

    // 2a) แจ้งเตือนคิกออฟ (Kick-Off)
    if (comp.status?.type?.state === "in") {
      const koKey = `ko_${liveOrRecent.id}`;
      if (!(await env.STATE_KV.get(koKey))) {
        await sendDiscordEmbed(
          env.DISCORD_WEBHOOK_URL,
          buildKickoffEmbed({
            homeName,
            awayName,
            competition: liveOrRecent.league?.name || "Matchday",
            stadium: comp.venue?.fullName || "Stamford Bridge"
          })
        );
        await env.STATE_KV.put(koKey, "1", { expirationTtl: 86400 });
      }
    }

    // 2b) แจ้งเตือนเหตุการณ์สด (ประตู / ใบเหลือง / ใบแดง)
    for (const ke of sum?.keyEvents || []) {
      const t = (ke.type?.text || "").toLowerCase();
      const isGoal = t.includes("goal");
      const isYellow = t.includes("yellow");
      const isRed = t.includes("red");
      if (!isGoal && !isYellow && !isRed) continue;

      const evKey = `ev_${liveOrRecent.id}_${ke.id || ke.clock?.displayValue}_${t}`;
      if (await env.STATE_KV.get(evKey)) continue;

      const player = ke.participants?.[0]?.athlete?.displayName || ke.shortText || "Player";
      const team = resolveEventTeamName(ke, home, away);
      const minute = ke.clock?.displayValue || "";
      const isOwnGoal = t.includes("own goal") || /own goal/i.test(ke.text || "");

      if (isGoal) {
        await sendDiscordEmbed(
          env.DISCORD_WEBHOOK_URL,
          buildGoalEmbed({ scorer: player, team, minute, homeName, homeScore, awayName, awayScore, detail: ke.text, isOwnGoal })
        );
      } else {
        await sendDiscordEmbed(
          env.DISCORD_WEBHOOK_URL,
          buildCardEmbed({ cardType: isRed ? "red" : "yellow", player, team, minute })
        );
      }
      await env.STATE_KV.put(evKey, "1", { expirationTtl: 86400 });
    }

    // 2.5) แจ้งเตือนพักครึ่ง (Half-Time)
    const stTypeName = String(comp.status?.type?.name || "").toUpperCase();
    const stShort = String(comp.status?.type?.shortDetail || "").toUpperCase();
    const stDesc = String(comp.status?.type?.description || "").toLowerCase();
    const isHalfTime =
      stTypeName === "STATUS_HALFTIME" ||
      stShort === "HT" ||
      stDesc.includes("halftime") ||
      stDesc.includes("half time");

    if (isHalfTime) {
      const htKey = `ht_${liveOrRecent.id}`;
      if (!(await env.STATE_KV.get(htKey))) {
        const goalLines = (sum?.keyEvents || [])
          .filter((ke) => (ke.type?.text || "").toLowerCase().includes("goal"))
          .map((ke) => {
            const p = ke.participants?.[0]?.athlete?.displayName || ke.shortText || "Player";
            const tName = resolveEventTeamName(ke, home, away);
            const isOG = (ke.type?.text || "").toLowerCase().includes("own goal") || /own goal/i.test(ke.text || "");
            const tag = isOG ? " (ทำเข้าประตูตัวเอง)" : tName ? ` (${tName})` : "";
            const m = ke.clock?.displayValue || "";
            return `• ${m} **${p}**${tag}`;
          });
        await sendDiscordEmbed(
          env.DISCORD_WEBHOOK_URL,
          buildHalfTimeEmbed({
            homeName,
            homeScore,
            awayName,
            awayScore,
            competition: liveOrRecent.league?.name || "Matchday",
            scorersText: goalLines.join("\n")
          })
        );
        await env.STATE_KV.put(htKey, "1", { expirationTtl: 86400 });
      }
    }

    // 3) แจ้งเตือนจบเกม (Full-Time + ผู้ทำประตูทั้งหมด + Man of the Match จากสถิติจริง)
    if (comp.status?.type?.state === "post") {
      const ftKey = `ft_${liveOrRecent.id}`;
      if (!(await env.STATE_KV.get(ftKey))) {
        const goalLines = (sum?.keyEvents || [])
          .filter((ke) => (ke.type?.text || "").toLowerCase().includes("goal"))
          .map((ke) => {
            const p = ke.participants?.[0]?.athlete?.displayName || ke.shortText || "Player";
            const tName = resolveEventTeamName(ke, home, away);
            const isOG = (ke.type?.text || "").toLowerCase().includes("own goal") || /own goal/i.test(ke.text || "");
            const tag = isOG ? " (ทำเข้าประตูตัวเอง)" : tName ? ` (${tName})` : "";
            const m = ke.clock?.displayValue || "";
            return `• ${m} **${p}**${tag}`;
          });
        const motm = computeChelseaMotmFromSummary(sum);
        await sendDiscordEmbed(
          env.DISCORD_WEBHOOK_URL,
          buildFullTimeEmbed({
            homeName,
            homeScore,
            awayName,
            awayScore,
            competition: liveOrRecent.league?.name || "Matchday",
            scorersText: goalLines.join("\n"),
            motmName: motm?.name || "",
            motmRating: motm?.rating || "",
            motmSummary: motm?.summary || ""
          })
        );
        await env.STATE_KV.put(ftKey, "1", { expirationTtl: 86400 });
      }
    }
  }
};
