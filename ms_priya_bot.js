// MS PRIYA BOT — FIXED DEPLOYMENT VERSION
// This is the complete JavaScript source. Copy it into ms_priya_bot.js in GitHub.

// MS PRIYA BOT — standalone Points, Referral, Redeem and Help system
// Cloudflare Worker + KV binding: KV_BINDING
// Required secrets: BOT_TOKEN, ADMIN_ID, WEBHOOK_SECRET, SETUP_SECRET
// Make the bot an administrator of @FAN_GAMEXYT so getChatMember can verify joins.

const BOT_NAME = "MS PRIYA BOT";
const CHANNEL = "@FAN_GAMEXYT";
const CHANNEL_LINK = "https://t.me/FAN_GAMEXYT";
const HELP_BOT = "@GAMEXHELP_BOT";
const HELP_LINK = "https://t.me/GAMEXHELP_BOT";
const P = "mspriya:v1:"; // isolated keys: does not overwrite old FAN GAMEX records
const REFERRER_POINTS = 10;
const NEW_USER_POINTS = 10;
const SECOND_LEVEL_POINTS = 0.1;
const REDEEM_MIN_POINTS = 100;
const RUPEES_PER_100_POINTS = 10;
const UPDATE_TTL = 86400;

// Telegram slash-command menu shown when users tap the Menu button or type /.
const PRIVATE_COMMANDS = [
  { command: "start", description: "Bot start karein" },
  { command: "help", description: "Bot ke commands aur help" },
  { command: "groups", description: "Group settings panel (admin)" },
  { command: "support", description: "Owner support bot kholein" },
  { command: "points", description: "Apne points dekhein" },
  { command: "redeem", description: "Points redeem karein" },
  { command: "refer", description: "Referral link paayein" },
  { command: "top", description: "Leaderboard dekhein" },
  { command: "addpoints", description: "User ko points dein (admin)" },
  { command: "removepoints", description: "User ke points hatayein (admin)" },
  { command: "users", description: "Registered users dekhein (admin)" },
  { command: "addcodes", description: "Genuine redeem codes stock mein add karein (admin)" },
  { command: "codes", description: "Available redeem code stock dekhein (admin)" },
  { command: "myid", description: "Apna Telegram numeric ID dekhein" },
  { command: "version", description: "Active bot code version check karein" },
  { command: "bonusall", description: "Sabhi registered users ko bonus points dein (admin)" }
];
const GROUP_COMMANDS = [
  { command: "help", description: "Group commands ki help" },
  { command: "report", description: "Admin ko message report karein (reply)" },
  { command: "admin", description: "Admins ko report bhejein (reply)" },
  { command: "reports", description: "Reports on/off (admin)" },
  { command: "warn", description: "Member ko warning dein (reply)" },
  { command: "mute", description: "Reply ya @username se minute/hour/day mute" },
  { command: "tmute", description: "Member ko time ke liye mute karein" },
  { command: "dmute", description: "Mute aur replied message delete" },
  { command: "smute", description: "Silent mute karein" },
  { command: "unmute", description: "Member ka mute hatayein" },
  { command: "ban", description: "Member ko ban karein (reply)" },
  { command: "tban", description: "Member ko time ke liye ban karein" },
  { command: "dban", description: "Ban aur replied message delete" },
  { command: "sban", description: "Silent ban karein" },
  { command: "unban", description: "Reply, @username ya User ID se unban" },
  { command: "kick", description: "Member ko group se kick karein" },
  { command: "dkick", description: "Kick aur replied message delete" },
  { command: "skick", description: "Silent kick karein" },
  { command: "kickme", description: "Khud group se leave/kick karein" },
  { command: "antispam", description: "Antispam on/off (admin)" },
  { command: "filterlinks", description: "Link filter on/off (admin)" },
  { command: "welcome", description: "Welcome message on/off" },
  { command: "setwelcome", description: "Welcome message set karein" },
  { command: "goodbye", description: "Goodbye message on/off" },
  { command: "setgoodbye", description: "Goodbye message set karein" },
  { command: "rules", description: "Group rules dekhein" },
  { command: "setrules", description: "Group rules set karein" },
  { command: "forcejoin", description: "Channel join gate ON/OFF (admin)" },
  { command: "save", description: "Note save karein" },
  { command: "get", description: "Saved note dekhein" },
  { command: "notes", description: "Saved notes list" },
  { command: "clear", description: "Saved note delete karein" },
  { command: "filter", description: "Word filter add karein" },
  { command: "unfilter", description: "Word filter remove karein" },
  { command: "filters", description: "Word filters list" },
  { command: "del", description: "Replied message delete" },
  { command: "purge", description: "Messages purge karein" },
  { command: "pin", description: "Message pin karein" },
  { command: "unpin", description: "Pinned message unpin" },
  { command: "lock", description: "Group lock karein" },
  { command: "unlock", description: "Group unlock karein" },
  { command: "admins", description: "Group admins list" },
  { command: "info", description: "Member ki basic info (reply)" },
  { command: "warns", description: "Member ki warnings dekhein (reply)" },
  { command: "resetwarns", description: "Member ki warnings reset (reply)" },
  { command: "promote", description: "Member ko admin promote (reply)" },
  { command: "demote", description: "Member ka admin role hatayein (reply)" }
];
async function registerCommandMenus(env) {
  await tg(env, "setMyCommands", { commands: PRIVATE_COMMANDS, scope: { type: "all_private_chats" } });
  await tg(env, "setMyCommands", { commands: GROUP_COMMANDS, scope: { type: "all_group_chats" } });
  await tg(env, "setChatMenuButton", { menu_button: { type: "commands" } });
}

async function tg(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
  });
  const j = await r.json();
  if (!r.ok || !j.ok) throw new Error(j.description || `Telegram API ${r.status}`);
  return j.result;
}
const key = (s) => P + s;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const isAdmin = (env, id) => {
  const configuredAdminId = String(env.ADMIN_ID ?? "").trim();
  return configuredAdminId !== "" && String(id).trim() === configuredAdminId;
};
async function getJSON(kv, k, fallback = null) { const v = await kv.get(k); if (!v) return fallback; try { return JSON.parse(v); } catch { return fallback; } }
async function putJSON(kv, k, v) { await kv.put(k, JSON.stringify(v)); }
function professionalMessage(text) {
  const body = String(text ?? "").trim();
  // A consistent branded layout for every bot message, without changing buttons or message content.
  if (body.startsWith("<b>✦ MS PRIYA BOT ✦</b>")) return body;
  return `<b>✦ MS PRIYA BOT ✦</b>\n━━━━━━━━━━━━━━━━━━\n\n${body}\n\n<i>🤝 Rewards • Referrals • Community</i>`;
}
async function send(env, chat, text, markup) {
  return tg(env, "sendMessage", { chat_id: chat, text: professionalMessage(text), parse_mode: "HTML", disable_web_page_preview: true, ...(markup ? { reply_markup: markup } : {}) });
}
function menu() { return { keyboard: [[{text:"👤 My Points"},{text:"🎁 Redeem"}],[{text:"👥 Refer & Earn"},{text:"🏆 Leaderboard"}],[{text:"💳 Add/Update UPI"}],[{text:"⚙️ Group Settings"},{text:"📢 Join Channel"}],[{text:"📖 Help"},{text:"🆘 Support"}]], resize_keyboard:true }; }
async function joined(env, userId) {
  try { const m = await tg(env, "getChatMember", { chat_id: CHANNEL, user_id: userId }); return ["member","administrator","creator"].includes(m.status); }
  catch { return false; }
}
async function requireJoin(env, chatId, userId) {
  if (await joined(env, userId)) return true;
  await send(env, chatId, `🔒 <b>Channel join zaroori hai</b>\n\nPoints lene ke liye pehle hamara official channel join karein, phir Verify button dabayein.`, {
    inline_keyboard: [[{text:"📢 Join FAN GAMEXYT",url:CHANNEL_LINK}],[{text:"✅ Verify Join",callback_data:"verify_join"}]]
  });
  return false;
}
async function ensureUser(env, user) {
  const k = key(`user:${user.id}`); let u = await getJSON(env.KV_BINDING, k);
  if (!u) { u = {id:user.id, name:[user.first_name,user.last_name].filter(Boolean).join(" "), username:user.username || "", points:0, joined:false, created:Date.now()}; await putJSON(env.KV_BINDING,k,u); }
  else { u.name=[user.first_name,user.last_name].filter(Boolean).join(" "); u.username=user.username || u.username || ""; await putJSON(env.KV_BINDING,k,u); }
  return u;
}
async function creditOnce(env, userId, amount, reason, uniqueId) {
  const onceKey = key(`credit:${reason}:${uniqueId}`);
  if (await env.KV_BINDING.get(onceKey)) return false;
  const u = await getJSON(env.KV_BINDING, key(`user:${userId}`)); if (!u) return false;
  u.points = Number(u.points || 0) + amount;
  await putJSON(env.KV_BINDING, key(`user:${userId}`), u);
  await env.KV_BINDING.put(onceKey, String(Date.now()));
  return true;
}
async function completeJoin(env, user, chatId) {
  const u = await ensureUser(env,user);
  if (!(await joined(env,user.id))) {
    await send(env,chatId,"❌ Abhi channel join confirm nahi hua. Pehle channel join karein, phir Verify Join dabayein.",{
      inline_keyboard:[[{text:"📢 Join FAN GAMEXYT",url:CHANNEL_LINK}],[{text:"🔄 Verify Again",callback_data:"verify_join"}]]
    });
    return;
  }
  if (!u.joined) {
    u.joined = true; await putJSON(env.KV_BINDING,key(`user:${user.id}`),u);
    const welcomeCredited = await creditOnce(env,user.id,NEW_USER_POINTS,"welcome",String(user.id));
    // Reload after credit so referral metadata cannot overwrite the newly credited balance.
    const refreshedUser = await getJSON(env.KV_BINDING,key(`user:${user.id}`));
    if (refreshedUser) Object.assign(u,refreshedUser);
    const ref = await env.KV_BINDING.get(key(`pendingref:${user.id}`));
    if (ref && String(ref) !== String(user.id)) {
      const referrer = await getJSON(env.KV_BINDING,key(`user:${ref}`));
      if (referrer) {
        const parentId = referrer.referrerId;
        const ok = await creditOnce(env,ref,REFERRER_POINTS,"referral",String(user.id));
        if (ok) {
          // Reload after creditOnce so updating referral count does not overwrite the new points balance.
          const latestReferrer = await getJSON(env.KV_BINDING,key(`user:${ref}`));
          if (latestReferrer) {
            latestReferrer.referrals = Number(latestReferrer.referrals || 0) + 1;
            await putJSON(env.KV_BINDING,key(`user:${ref}`),latestReferrer);
          }
          await send(env,ref,`🎉 Aapke referral ne channel join kar liya! Aapko <b>+${REFERRER_POINTS} points</b> mile.`);
        }
        // Second level: when your invited friend invites someone else, you get 0.1 point.
        if (parentId && String(parentId) !== String(user.id) && String(parentId) !== String(ref)) {
          const parentOk = await creditOnce(env,parentId,SECOND_LEVEL_POINTS,"level2",String(user.id));
          if (parentOk) await send(env,parentId,`✨ Aapke referral ke referral ne join kiya! Aapko <b>+${SECOND_LEVEL_POINTS} point</b> mila.`);
        }
        u.referrerId = String(ref);
        await putJSON(env.KV_BINDING,key(`user:${user.id}`),u);
      }
      await env.KV_BINDING.delete(key(`pendingref:${user.id}`));
    }
    const finalUser = await getJSON(env.KV_BINDING,key(`user:${user.id}`),{points:0});
    let shareMarkup;
    try {
      const me = await tg(env,"getMe",{});
      const referralLink = `https://t.me/${me.username}?start=ref_${user.id}`;
      shareMarkup = { inline_keyboard: [[{ text:"📤 Share Referral Link", url:`https://t.me/share/url?url=${encodeURIComponent(referralLink)}&text=${encodeURIComponent("MS PRIYA BOT join karein aur points earn karein!")}` }]] };
    } catch (e) { console.error("Referral share link setup failed:",e.message); }
    await send(env,chatId,`🎉 <b>Channel Join Verified!</b>\n\n${welcomeCredited ? `🎁 Welcome Bonus: +${NEW_USER_POINTS} points\n` : "✅ Aapka account pehle se registered hai.\n"}⭐ <b>Total Points: ${Number(finalUser.points||0).toFixed(1)}</b>\n\n👥 Refer & Earn se apna referral link doston ko share karein.`,shareMarkup);
    await send(env,chatId,"👇 Main menu se My Points, Redeem ya Refer & Earn choose karein.",menu());
  } else await send(env,chatId,"✅ Aapka channel pehle se verify hai. Main menu se option choose karein.",menu());
}
async function myPoints(env, chatId, userId) {
  const u=await getJSON(env.KV_BINDING,key(`user:${userId}`),{id:userId,points:0});
  const name=esc(u.name || "Telegram User");
  const username=u.username ? `@${esc(u.username)}` : "Not set";
  const referrals=Number(u.referrals||0);
  const created=u.created ? new Date(u.created).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric",timeZone:"Asia/Kolkata"}) : "—";
  await send(env,chatId,`👤 <b>MY ACCOUNT</b>

🪪 Name: <b>${name}</b>
🔢 Telegram ID: <code>${userId}</code>
🔗 Username: <b>${username}</b>
⭐ Points Balance: <b>${Number(u.points||0).toFixed(1)}</b>
👥 Successful Referrals: <b>${referrals}</b>
📅 Joined: <b>${created}</b>

🎁 Redeem: 100 points = ₹10`,menu());
}

async function addGenuineCodes(env, lines) {
  let added = 0, duplicates = 0, invalid = 0;
  for (const rawLine of lines) {
    const line = String(rawLine || "").trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^(\d+)\s*\|\s*(.+)$/);
    if (!match) { invalid++; continue; }
    const rupees = Number(match[1]);
    const code = match[2].trim();
    if (!Number.isInteger(rupees) || rupees < 10 || rupees > 100000 || rupees % 10 !== 0 || !code || code.length > 160) { invalid++; continue; }
    const stockKey = key(`gpcode:${encodeURIComponent(code)}`);
    if (await env.KV_BINDING.get(stockKey)) { duplicates++; continue; }
    await putJSON(env.KV_BINDING, stockKey, { code, rupees, status: "AVAILABLE", added: Date.now() });
    added++;
  }
  return { added, duplicates, invalid };
}
async function importCodesFromTxtDocument(env, document) {
  const fileName = String(document.file_name || "").trim();
  if (!/\.txt$/i.test(fileName)) throw new Error("Sirf .txt file upload karein.");
  if (Number(document.file_size || 0) > 2 * 1024 * 1024) throw new Error("TXT file 2 MB se chhoti honi chahiye.");
  const fileInfo = await tg(env, "getFile", { file_id: document.file_id });
  if (!fileInfo?.file_path) throw new Error("Telegram se file path nahi mila.");
  const response = await fetch("https://api.telegram.org/file/bot" + env.BOT_TOKEN + "/" + fileInfo.file_path);
  if (!response.ok) throw new Error("TXT file download nahi ho payi.");
  const text = await response.text();
  if (!text.trim()) throw new Error("TXT file khaali hai.");
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith("#"));
  if (!lines.length) throw new Error("TXT file mein koi code nahi mila.");
  if (lines.length > 5000) throw new Error("Ek file mein maximum 5000 lines add kar sakte hain.");
  return addGenuineCodes(env, lines);
}
async function availableCodeKeys(env) {
  const prefix = key("gpcode:");
  let cursor, keys = [];
  do {
    const page = await env.KV_BINDING.list({ prefix, ...(cursor ? { cursor } : {}) });
    keys.push(...page.keys.map(x => x.name));
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return keys;
}
async function countAvailableCodes(env) {
  const keys = await availableCodeKeys(env);
  const counts = {};
  for (const stockKey of keys) {
    const item = await getJSON(env.KV_BINDING, stockKey);
    if (item?.status === "AVAILABLE" && Number.isFinite(Number(item.rupees))) {
      const value = String(Number(item.rupees));
      counts[value] = (counts[value] || 0) + 1;
    }
  }
  return counts;
}
async function createRedeemRequest(env, chatId, userId, points, method) {
  const u=await getJSON(env.KV_BINDING,key(`user:${userId}`),{points:0});
  const balance=Number(u.points||0);
  points=Number(points);
  if (!Number.isFinite(points) || !Number.isInteger(points) || points < REDEEM_MIN_POINTS || points > balance) {
    await send(env,chatId,`❌ Minimum 100 points chahiye aur aapke balance se zyada redeem nahi kar sakte. Balance: ${balance.toFixed(1)} points.`);
    return;
  }
  if (method === "upi" && (!u.upiId || !u.upiVerified)) {
    await putJSON(env.KV_BINDING,key(`redeemflow:${userId}`),{step:"upi",pendingPoints:points,pendingMethod:"upi"});
    await send(env,chatId,"💳 Cash Withdrawal ke liye apna UPI ID bhejein. Example: name@upi");
    return;
  }
  const rupees=Number((points * RUPEES_PER_100_POINTS / 100).toFixed(2));
  if (method === "code") {
    if (points % 100 !== 0 || !Number.isInteger(rupees)) {
      await send(env,chatId,"❌ Redeem Code ke liye points 100 ke multiple mein hone chahiye: 100, 200, 300...",menu());
      return;
    }
    const stockCounts = await countAvailableCodes(env);
    if (Number(stockCounts[String(rupees)] || 0) < 1) {
      await send(env,chatId,`⏳ <b>STOCK SOLD</b>\n\nAbhi ₹${rupees} ka redeem code available nahi hai.\nKripya 24 hours wait karein aur dobara try karein.`,menu());
      if (env.ADMIN_ID) {
        await send(env,env.ADMIN_ID,`⚠️ <b>REDEEM STOCK SOLD</b>\nUser ID: <code>${userId}</code>\nName: <b>${esc(u.name || "Telegram User")}</b>\nRequested: ₹${rupees}\nPoints: ${points}\nAvailable ₹${rupees} codes: 0\n\nUser ke points deduct nahi hue.`);
      }
      return;
    }
  }
  const requestId = method === "code" ? `GPREQ-${userId}-${Date.now()}` : `CASH-${userId}-${Date.now()}`;
  const item={requestId,user_id:userId,rupees,points,status:"PENDING_ADMIN",method,upiId:method==="upi"?u.upiId:null,created:Date.now(),pointsDeducted:false};
  if (method !== "code") {
    u.points=Number((balance-points).toFixed(2));
    await putJSON(env.KV_BINDING,key("user:"+userId),u);
    item.pointsDeducted = true;
  }
  await putJSON(env.KV_BINDING,key("redeem:"+requestId),item);
  await env.KV_BINDING.put(key(`redeemuser:${userId}:${Date.now()}`),JSON.stringify(item));
  const userText=method==="code"
    ? `🎁 <b>Redeem Request Received!</b>\n\n💰 Points: ${points}\n🎟️ Redeem Value: ₹${rupees}\n⏳ Status: <b>Processing</b>\n\n✨ Aapka Redeem Code taiyar kiya ja raha hai. Milte hi yahin bhej diya jayega.`
    : `💵 <b>Cash Withdrawal Request</b>\nPoints: ${points}\nAmount: ₹${rupees}\nUPI ID: <code>${esc(u.upiId)}</code>\nStatus: Admin approval pending. Admin UPI se payment karke Paid confirm karega.`;
  await send(env,chatId,userText,menu());
  if(env.ADMIN_ID) {
    const adminText=method==="code"
      ? `🧾 <b>New Redeem Code Request</b>\nUser: <code>${userId}</code>\nPoints: ${points}\nValue: ₹${rupees}\nRequest: <code>${requestId}</code>\nAvailable ₹${rupees} stock: ${Number((await countAvailableCodes(env))[String(rupees)] || 0)}`
      : `💵 <b>New Cash Withdrawal Request</b>\nUser: <code>${userId}</code>\nPoints: ${points}\nAmount: ₹${rupees}\nUPI ID: <code>${esc(u.upiId)}</code>\nRequest: <code>${requestId}</code>\nApprove karne ke baad UPI se manually payment karein.`;
    await send(env,env.ADMIN_ID,adminText,{inline_keyboard:[[{text:"✅ Approve",callback_data:`approve:${requestId}`},{text:"❌ Reject",callback_data:`reject:${requestId}`}]]});
  }
}

// Redeem menu: buttons connect to the callback handlers below.
async function redeem(env, chatId, userId) {
  const u = await getJSON(env.KV_BINDING, key(`user:${userId}`), { points: 0 });
  const balance = Number(u.points || 0);
  if (!Number.isFinite(balance) || balance < REDEEM_MIN_POINTS) {
    await send(env, chatId, `❌ Redeem ke liye minimum ${REDEEM_MIN_POINTS} points chahiye.\nAapka balance: ${balance.toFixed(1)} points.`, menu());
    return;
  }
  await send(
    env,
    chatId,
    `🎁 <b>REDEEM REWARDS</b>\n\n⭐ Available Balance: <b>${balance.toFixed(1)} points</b>\n💰 Rate: <b>100 points = ₹10</b>\n\nPoora balance redeem karein ya points ki quantity choose karein.\n\nNote: Redeem Code ke liye points 100 ke multiple mein hone chahiye (100, 200, 300...).`,
    {
      inline_keyboard: [
        [{ text: `🎁 Redeem All (${balance.toFixed(1)} pts)`, callback_data: "redeem_all" }],
        [{ text: "✍️ Custom Points", callback_data: "redeem_custom" }],
        [{ text: "💳 Add / Update UPI", callback_data: "upi_add" }]
      ]
    }
  );
}

// Group moderation helpers (separate KV namespace; points/referral data stays untouched).
async function groupSettings(env, chatId) {
  const defaults = { welcome: true, antispam: true, linkFilter: false, forceJoinChannel: "", welcomeText: "👋 Welcome {name}! Group mein rules follow karein.", goodbye: true, goodbyeText: "👋 {name} group se chale gaye.", reports: true, rules: "Group ke sabhi members ek dusre ka samman karein. Spam aur abuse mana hai.", filters: [] };
  return { ...defaults, ...(await getJSON(env.KV_BINDING, key(`group:${chatId}`), {})) };
}
async function saveGroupSettings(env, chatId, settings) {
  await putJSON(env.KV_BINDING, key(`group:${chatId}`), settings);
}
async function isGroupAdmin(env, chatId, userId) {
  try {
    const m = await tg(env, "getChatMember", { chat_id: chatId, user_id: userId });
    return ["creator", "administrator"].includes(m.status);
  } catch { return false; }
}
async function groupNotice(env, chatId, text) {
  return send(env, chatId, text);
}
async function resolveModerationTarget(env, chatId, msg, parts) {
  if (msg.reply_to_message?.from?.id) return msg.reply_to_message.from.id;
  const value = parts[1];
  if (!value) return null;
  if (/^\d+$/.test(value)) return Number(value);
  if (value.startsWith("@")) {
    // Telegram Bot API cannot look up an arbitrary person's ID from @username.
    // Resolve usernames previously observed in this group and saved in KV.
    const username = value.slice(1).toLowerCase();
    const savedId = await env.KV_BINDING.get(key(`groupuser:${chatId}:${username}`));
    return savedId ? Number(savedId) : null;
  }
  return null;
}
async function rememberGroupMember(env, chatId, member) {
  if (!member?.id) return;
  // Save username-to-ID mappings for members whose group messages the bot receives.
  if (member.username) {
    await env.KV_BINDING.put(
      key(`groupuser:${chatId}:${String(member.username).toLowerCase()}`),
      String(member.id)
    );
  }
}
function parseDuration(value, fallback = 600) {
  const input = String(value || "").toLowerCase().replace(/\s+/g, "");
  if (!input) return fallback;
  // Accept 10m, 2h, 1d, and combined durations such as 1d2h30m.
  const re = /(\d+)(w|d|h|m)/g;
  let match, total = 0, consumed = "";
  while ((match = re.exec(input)) !== null) {
    total += Number(match[1]) * ({m:60,h:3600,d:86400,w:604800}[match[2]]);
    consumed += match[0];
  }
  if (!total || consumed !== input) return fallback;
  return Math.max(60, Math.min(total, 366 * 86400));
}
function formatDuration(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return [days ? `${days} din` : "", hours ? `${hours} ghante` : "", minutes ? `${minutes} minute` : ""].filter(Boolean).join(" ") || "1 minute";
}
async function sendGroupsPanel(env, userId, chatId) {
  const listed = await env.KV_BINDING.list({ prefix: key("groupmeta:") });
  const rows = [];
  for (const item of listed.keys) {
    const meta = await getJSON(env.KV_BINDING, item.name, {});
    const groupId = String(meta.id || item.name.slice(key("groupmeta:").length));
    if (await isGroupAdmin(env, groupId, userId)) {
      rows.push([{ text: `⚙️ ${String(meta.title || "Telegram Group").slice(0, 45)}`, callback_data: `gsel:${groupId}` }]);
    }
  }
  if (!rows.length) {
    await send(env, chatId, "⚙️ <b>Group Settings</b>\n\nAbhi aapka koi group register nahi hua, ya aap us group ke admin nahi hain. Pehle bot ko group mein add karein, admin banayein aur group mein koi message/command bhejein. Phir /groups kholein.");
    return;
  }
  await send(env, chatId, "⚙️ <b>Group Settings Panel</b>\n\nJis group ki settings badalni hain, use select karein:", { inline_keyboard: rows });
}
async function sendOneGroupPanel(env, userId, chatId, groupId) {
  if (!(await isGroupAdmin(env, groupId, userId))) { await send(env, chatId, "⛔ Sirf us group ke admin settings badal sakte hain."); return; }
  const settings = await groupSettings(env, groupId);
  const meta = await getJSON(env.KV_BINDING, key(`groupmeta:${groupId}`), {});
  const yes = v => v ? "🟢 ON" : "🔴 OFF";
  await send(env, chatId, `⚙️ <b>${esc(meta.title || "Group Settings")}</b>\n<code>${groupId}</code>\n\nAnti-Spam: <b>${yes(settings.antispam)}</b>\nLink Filter: <b>${yes(settings.linkFilter)}</b>\nWelcome: <b>${yes(settings.welcome)}</b>\nGoodbye: <b>${yes(settings.goodbye)}</b>\nReports: <b>${yes(settings.reports)}</b>\nWord Filters: <b>${(settings.filters || []).length}</b>\n\nNeeche buttons se ON/OFF karein. Word filter aur text set karne ke commands bhi neeche hain.`, {
    inline_keyboard: [
      [{ text: `Anti-Spam ${yes(settings.antispam)}`, callback_data: `gtoggle:${groupId}:antispam` }],
      [{ text: `Link Filter ${yes(settings.linkFilter)}`, callback_data: `gtoggle:${groupId}:linkFilter` }],
      [{ text: `Welcome ${yes(settings.welcome)}`, callback_data: `gtoggle:${groupId}:welcome` }, { text: `Goodbye ${yes(settings.goodbye)}`, callback_data: `gtoggle:${groupId}:goodbye` }],
      [{ text: `Reports ${yes(settings.reports)}`, callback_data: `gtoggle:${groupId}:reports` }],
      [{ text: "🔄 Refresh", callback_data: `gsel:${groupId}` }, { text: "⬅️ My Groups", callback_data: "glist" }]
    ]
  });
  await send(env, chatId, `📝 <b>Private chat se group settings commands</b>\n<code>/gfilter ${groupId} WORD</code> — Word filter add\n<code>/gunfilter ${groupId} WORD</code> — Word filter remove\n<code>/gsetwelcome ${groupId} TEXT</code> — Welcome text set\n<code>/gsetgoodbye ${groupId} TEXT</code> — Goodbye text set\n<code>/gsetrules ${groupId} TEXT</code> — Rules set`);
}
async function handlePrivateGroupCommand(env, msg, raw) {
  const userId = msg.from.id, chatId = msg.chat.id;
  if (raw === "/groups" || raw === "⚙️ Group Settings") { await sendGroupsPanel(env, userId, chatId); return true; }
  const m = raw.match(/^\/(gfilter|gunfilter|gsetwelcome|gsetgoodbye|gsetrules)\s+(-?\d+)\s+([\s\S]+)$/i);
  if (!m) return false;
  const [, cmd, groupId, value] = m;
  if (!(await isGroupAdmin(env, groupId, userId))) { await send(env, chatId, "⛔ Is group ke admin hi settings badal sakte hain."); return true; }
  const settings = await groupSettings(env, groupId);
  if (cmd === "gfilter" || cmd === "gunfilter") {
    const word = value.trim().toLowerCase();
    settings.filters = Array.isArray(settings.filters) ? settings.filters : [];
    settings.filters = cmd === "gfilter" ? [...new Set([...settings.filters, word])] : settings.filters.filter(x => x !== word);
  } else {
    const field = cmd === "gsetwelcome" ? "welcomeText" : cmd === "gsetgoodbye" ? "goodbyeText" : "rules";
    settings[field] = value.slice(0, 1500);
  }
  await saveGroupSettings(env, groupId, settings);
  await send(env, chatId, "✅ Group settings update ho gayi. Ye change group mein bhi apply ho gaya.");
  return true;
}

function isAdvertisementMessage(msg, raw) {
  const text = String(raw || msg.caption || "").toLowerCase();
  const entities = [...(msg.entities || []), ...(msg.caption_entities || [])];
  const hasLink = entities.some(e => e.type === "url" || e.type === "text_link") ||
    /(https?:\/\/|www\.|t\.me\/|telegram\.me\/|bit\.ly\/|tinyurl\.com\/|discord\.gg\/|chat\.whatsapp\.com\/|wa\.me\/|tg:\/\/)/i.test(text);
  const hasUsername = /(^|\s)@[a-z][a-z0-9_]{4,}(?=$|\s|[.,!?])/i.test(text);
  const hasExplicitUserId = /\b(user\s*id|telegram\s*id|id)\s*[:#-]?\s*\d{6,}\b/i.test(text);
  const promoWords = /\b(join (my|our|this) (channel|group)|subscribe|follow (me|us)|promotion|promote|advertis(e|ement|ing)|dm me|contact me|refer (and|&) earn|earn money|paid promotion|business inquiry|telegram channel|whatsapp group|instagram page|youtube channel|buy now|limited offer|free followers|free likes)\b/i.test(text);
  return hasLink || hasUsername || hasExplicitUserId || promoWords;
}

async function handleGroupMessage(env, msg, raw) {
  const chatId = msg.chat.id, user = msg.from;
  const settings = await groupSettings(env, chatId);
  await putJSON(env.KV_BINDING, key(`groupmeta:${chatId}`), { id: chatId, title: msg.chat.title || "Telegram Group", type: msg.chat.type, seen: Date.now() });
  await rememberGroupMember(env, chatId, user);
  if (msg.reply_to_message?.from) await rememberGroupMember(env, chatId, msg.reply_to_message.from);
  for (const member of (msg.new_chat_members || [])) await rememberGroupMember(env, chatId, member);
  const senderIsAdmin = await isGroupAdmin(env, chatId, user.id);

  // Enforce Force Join before ordinary member commands too (/help, /rules, /notes, etc.).
  // Group admins remain exempt so they can manage the setting.
  if (settings.forceJoinChannel && !senderIsAdmin && (raw || msg.caption) && !msg.new_chat_members?.length) {
    let memberStatus = null;
    try {
      memberStatus = await tg(env, "getChatMember", { chat_id: settings.forceJoinChannel, user_id: user.id });
    } catch (e) {
      console.error("Force-join membership check failed:", e.message);
      await groupNotice(env, chatId, "⚠️ Channel join check abhi nahi ho pa raha. Admin se bot/channel settings check karwayein.");
      return true;
    }
    if (!["member", "administrator", "creator"].includes(memberStatus.status)) {
      try { await tg(env, "deleteMessage", { chat_id: chatId, message_id: msg.message_id }); }
      catch (e) { console.error("Force-join message delete failed:", e.message); }
      const reminderKey = key(`forcejoinremind:${chatId}:${user.id}`);
      const lastReminder = Number(await env.KV_BINDING.get(reminderKey) || 0);
      if (Date.now() - lastReminder > 30000) {
        await env.KV_BINDING.put(reminderKey, String(Date.now()), { expirationTtl: 60 });
        await send(env, chatId, `🔒 <a href="tg://user?id=${user.id}">${esc(user.first_name || "Member")}</a>, group mein chat karne ke liye pehle hamara channel join karein: <b>${esc(settings.forceJoinChannel)}</b>\\n\\nJoin karne ke baad Verify Join dabayein.`, {
          inline_keyboard: [
            [{ text: "📢 Join Channel", url: `https://t.me/${settings.forceJoinChannel.replace(/^@/, "")}` }],
            [{ text: "✅ Verify Join", callback_data: "forcejoin_verify" }]
          ]
        });
      }
      return true;
    }
  }

  if (raw === "/help" || raw.startsWith("/help@")) {
    await groupNotice(env, chatId, `🤖 <b>MS PRIYA BOT – Group Help</b>

👥 <b>Members</b>
/report (reply) — Admin ko report
/admin (reply) ya @admin — Admin alert
/rules — Group rules
/id — Chat aur user ID
/info (reply) — Member info
/warns (reply) — Warning count
/kickme — Khud group se leave
/get NAME, /notes — Saved notes

🛡 <b>Admins</b>
/warn (reply) — Warning; 3 warnings par 10-minute mute
/resetwarns (reply) — Warnings reset
/mute (reply) 10m, 2h, 1d — Mute (minute/hour/day)
/mute @username 30m — Username se mute (pehle group mein dekha ho)
/tmute (reply) 2h — Timed mute
/dmute (reply) — Mute aur replied message delete
/smute (reply) — Silent mute
/unmute (reply) — Unmute
/ban (reply), /tban (reply) 2d — Ban / temporary ban
/dban, /sban — Ban tools
/unban (reply), /unban @username, /unban USER_ID — Unban
/kick, /dkick, /skick — Kick tools
/promote (reply), /demote (reply) — Admin role manage
/del (reply), /purge (reply) 20 — Delete messages
/pin (reply), /unpin (reply) — Pin tools
/lock, /unlock, /lock media, /unlock media
/admins — Admin list

⚙️ <b>Settings</b>
/antispam on|off
/filterlinks on|off
/filter WORD, /unfilter WORD, /filters
/welcome on|off, /setwelcome TEXT
/goodbye on|off, /setgoodbye TEXT
/reports on|off, /setrules TEXT
/forcejoin @ChannelUsername — members ke liye channel join compulsory
/forcejoin off — Force Join band
/save NAME TEXT, /get NAME, /clear NAME`);
    return true;
  }
  const reportCommand = /^\/(report|admin)(?:@\w+)?(?:\s|$)/i.test(raw) || /^@admin(?:\s|$)/i.test(raw);
  if (reportCommand) {
    if (!msg.reply_to_message) { await groupNotice(env, chatId, "⚠️ Report karne ke liye us member ke message par reply karke /report ya @admin likhein."); return true; }
    if (!settings.reports) { await groupNotice(env, chatId, "ℹ️ Reports abhi OFF hain."); return true; }
    if (senderIsAdmin || await isGroupAdmin(env, chatId, msg.reply_to_message.from?.id)) { return true; }
    try {
      const admins = await tg(env, "getChatAdministrators", { chat_id: chatId });
      const tags = admins.filter(a => !a.user.is_bot).map(a => `<a href="tg://user?id=${a.user.id}">${esc(a.user.first_name || "Admin")}</a>`).join(" ");
      await send(env, chatId, `🚨 ${tags}\n<b>New report</b>\nReporter: <a href="tg://user?id=${user.id}">${esc(user.first_name || "Member")}</a>\nReported: <a href="tg://user?id=${msg.reply_to_message.from?.id}">${esc(msg.reply_to_message.from?.first_name || "Member")}</a>\nMessage ID: <code>${msg.reply_to_message.message_id}</code>`, {reply_to_message_id:msg.message_id});
    } catch (e) { await groupNotice(env, chatId, `❌ Report bhejne mein problem: ${esc(e.message)}`); }
    return true;
  }
  if (raw === "/id") {
    const targetUser = msg.reply_to_message?.from || user;
    await groupNotice(env, chatId, `🆔 Chat ID: <code>${chatId}</code>\nUser ID: <code>${targetUser.id}</code>`);
    return true;
  }
  if (raw === "/rules") { await groupNotice(env,chatId,`📜 <b>Group Rules</b>

${esc(settings.rules||"Abhi rules set nahi hain.")}`); return true; }
  if (raw === "/notes") {
    const list=await env.KV_BINDING.list({prefix:key(`note:${chatId}:`)});
    const names=list.keys.map(x=>x.name.slice(key(`note:${chatId}:`).length));
    await groupNotice(env,chatId,`📝 <b>Saved Notes</b>\n${names.length?names.map(n=>`• ${esc(n)}`).join("\n"):"Koi note nahi hai."}`); return true;
  }
  if (raw.startsWith("/get ")) {
    const name=raw.slice(5).trim().toLowerCase(), note=await getJSON(env.KV_BINDING,key(`note:${chatId}:${name}`));
    await groupNotice(env,chatId,note?`📝 <b>${esc(name)}</b>
${esc(note.text)}`:"Note nahi mila."); return true;
  }

  const earlyCommand = raw.split(/\s+/)[0].split("@")[0].toLowerCase();
  if (earlyCommand === "/info" || earlyCommand === "/warns") {
    const targetUser = msg.reply_to_message?.from || user;
    const warnCount = Number(await env.KV_BINDING.get(key(`warn:${chatId}:${targetUser.id}`)) || 0);
    if (earlyCommand === "/warns") {
      await groupNotice(env, chatId, `⚠️ <a href="tg://user?id=${targetUser.id}">${esc(targetUser.first_name || "Member")}</a> ki warnings: <b>${warnCount}</b>`);
    } else {
      const username = targetUser.username ? `@${esc(targetUser.username)}` : "Not set";
      await groupNotice(env, chatId, `👤 <b>Member Info</b>\nName: ${esc([targetUser.first_name,targetUser.last_name].filter(Boolean).join(" ") || "Member")}\nUsername: ${username}\nID: <code>${targetUser.id}</code>\nWarnings: <b>${warnCount}</b>`);
    }
    return true;
  }

  if (raw.split(/\s+/)[0].split("@")[0].toLowerCase() === "/kickme") {
    try {
      await tg(env, "banChatMember", {chat_id:chatId,user_id:user.id});
      await tg(env, "unbanChatMember", {chat_id:chatId,user_id:user.id,only_if_banned:true});
      await groupNotice(env, chatId, "👢 Aapne khud ko group se kick kar diya.");
    } catch (e) { await groupNotice(env, chatId, `❌ Kick nahi ho saka: ${esc(e.message)}`); }
    return true;
  }

  // Moderation commands are available only to Telegram group admins.
  if (raw.startsWith("/")) {
    const parts = raw.split(/\s+/), command = parts[0].split("@")[0].toLowerCase();
    if (command === "/forcejoin") {
      if (!senderIsAdmin) { await groupNotice(env, chatId, "⛔ Sirf group admin Force Join setting badal sakte hain."); return true; }
      const value = (parts[1] || "").trim();
      if (value.toLowerCase() === "off") { settings.forceJoinChannel = ""; await saveGroupSettings(env, chatId, settings); await groupNotice(env, chatId, "✅ Force Join OFF kar diya. Ab members bina channel join kiye chat kar sakte hain."); return true; }
      const channel = value.replace(/^https?:\/\/(www\.)?t\.me\//i, "").replace(/^@/, "").replace(/\/$/, "");
      if (!/^[A-Za-z0-9_]{5,}$/.test(channel)) { await groupNotice(env, chatId, "Use: /forcejoin @ChannelUsername  ya  /forcejoin off"); return true; }
      try { await tg(env, "getChat", { chat_id: "@" + channel }); } catch (e) { await groupNotice(env, chatId, "❌ Channel nahi mila. Public channel username check karein aur bot ko channel ka admin banayein."); return true; }
      settings.forceJoinChannel = "@" + channel; await saveGroupSettings(env, chatId, settings);
      await groupNotice(env, chatId, `✅ Force Join ON! Ab members ko chat karne se pehle <b>${esc(settings.forceJoinChannel)}</b> join karna hoga. Bot ko us channel ka admin bhi banayein.`); return true;
    }
    if (["/warn", "/mute", "/unmute", "/ban", "/dban", "/sban", "/tban", "/tmute", "/dmute", "/smute", "/dkick", "/skick", "/kick", "/tempban", "/unban", "/del", "/purge", "/pin", "/unpin", "/lock", "/unlock", "/admins", "/antispam", "/filterlinks", "/welcome", "/setwelcome", "/reports", "/setrules", "/save", "/clear", "/filter", "/unfilter", "/filters", "/goodbye", "/setgoodbye", "/resetwarns", "/promote", "/demote"].includes(command)) {
      if (!senderIsAdmin) { await groupNotice(env, chatId, "⛔ Ye command sirf group admins use kar sakte hain."); return true; }
      if (["/promote", "/demote"].includes(command)) {
        const targetMember = msg.reply_to_message?.from?.id || (parts[1] && /^\d+$/.test(parts[1]) ? Number(parts[1]) : null);
        if (!targetMember) { await groupNotice(env, chatId, `Member ke message par reply karke ${command} likhein.`); return true; }
        try {
          const permissions = command === "/promote"
            ? { can_change_info: false, can_post_messages: false, can_edit_messages: false, can_delete_messages: true, can_invite_users: true, can_restrict_members: false, can_pin_messages: true, can_promote_members: false, can_manage_chat: false, can_manage_video_chats: false, is_anonymous: false }
            : { can_change_info: false, can_post_messages: false, can_edit_messages: false, can_delete_messages: false, can_invite_users: false, can_restrict_members: false, can_pin_messages: false, can_promote_members: false, can_manage_chat: false, can_manage_video_chats: false, is_anonymous: false };
          await tg(env, "promoteChatMember", { chat_id: chatId, user_id: targetMember, ...permissions });
          await groupNotice(env, chatId, command === "/promote" ? `✅ <code>${targetMember}</code> ko limited admin rights diye.` : `✅ <code>${targetMember}</code> ka admin role hata diya.`);
        } catch (e) { await groupNotice(env, chatId, `❌ Admin role change nahi hua: ${esc(e.message)}`); }
        return true;
      }
      if (command === "/resetwarns") {
        const targetMember = msg.reply_to_message?.from?.id || (parts[1] && /^\d+$/.test(parts[1]) ? Number(parts[1]) : null);
        if (!targetMember) { await groupNotice(env, chatId, "Member ke message par reply karke /resetwarns likhein."); return true; }
        await env.KV_BINDING.delete(key(`warn:${chatId}:${targetMember}`));
        await groupNotice(env, chatId, `✅ <code>${targetMember}</code> ki warnings reset kar di gayi.`);
        return true;
      }
      if (command === "/admins") {
        try {
          const admins = await tg(env, "getChatAdministrators", { chat_id: chatId });
          const lines = admins.map(a => `• <a href="tg://user?id=${a.user.id}">${esc(a.user.first_name || "Admin")}</a> — <code>${a.user.id}</code>`).join("\n");
          await groupNotice(env, chatId, `👮 <b>Group Admins</b>\n${lines}`);
        } catch (e) { await groupNotice(env, chatId, `❌ Admin list nahi mil saki: ${esc(e.message)}`); }
        return true;
      }
      if (["/reports","/antispam","/filterlinks","/welcome","/goodbye"].includes(command)) {
        const value=(parts[1]||"").toLowerCase(); if (!["on","off"].includes(value)) { await groupNotice(env,chatId,`Use: ${command} on/off`); return true; }
        const field=command==="/filterlinks"?"linkFilter":command.slice(1); settings[field]=value==="on"; await saveGroupSettings(env,chatId,settings);
        await groupNotice(env,chatId,`✅ ${field} ${value.toUpperCase()} kar diya.`); return true;
      }
      if (["/setrules","/setwelcome","/setgoodbye"].includes(command)) {
        const value=raw.slice(command.length).trim(); if (!value) { await groupNotice(env,chatId,`Use: ${command} Apna text yahan likhein`); return true; }
        const field=command==="/setrules"?"rules":command==="/setwelcome"?"welcomeText":"goodbyeText"; settings[field]=value.slice(0,1500); await saveGroupSettings(env,chatId,settings); await groupNotice(env,chatId,"✅ Text save ho gaya."); return true;
      }
      if (command === "/save") {
        const m=raw.match(/^\/save\s+(\S+)\s+([\s\S]+)$/i); if (!m) { await groupNotice(env,chatId,"Use: /save NAME Note ka text"); return true; }
        await putJSON(env.KV_BINDING,key(`note:${chatId}:${m[1].toLowerCase()}`),{text:m[2].slice(0,3000),by:user.id}); await groupNotice(env,chatId,`✅ Note ${esc(m[1])} save ho gaya.`); return true;
      }
      if (command === "/clear") { if (!parts[1]) { await groupNotice(env,chatId,"Use: /clear NAME"); return true; } await env.KV_BINDING.delete(key(`note:${chatId}:${parts[1].toLowerCase()}`)); await groupNotice(env,chatId,"🗑️ Note delete kar diya."); return true; }
      if (["/filter","/unfilter"].includes(command)) {
        const word=parts.slice(1).join(" ").trim().toLowerCase(); if (!word) { await groupNotice(env,chatId,`Use: ${command} WORD`); return true; }
        settings.filters=Array.isArray(settings.filters)?settings.filters:[]; settings.filters=command==="/filter"?[...new Set([...settings.filters,word])]:settings.filters.filter(x=>x!==word); await saveGroupSettings(env,chatId,settings); await groupNotice(env,chatId,"✅ Filter list update ho gayi."); return true;
      }
      if (command === "/filters") { await groupNotice(env,chatId,"🚫 <b>Filters</b>\n"+((settings.filters||[]).map(esc).join("\n")||"Koi filter nahi hai.")); return true; }
      const target = command === "/kickme" ? user.id : await resolveModerationTarget(env, chatId, msg, parts);
      if (command === "/setwelcome") {
        const value = raw.slice(command.length).trim();
        if (!value) { await groupNotice(env, chatId, "Use: /setwelcome Welcome {name}! Group mein swagat hai."); return true; }
        settings.welcomeText = value.slice(0, 500); await saveGroupSettings(env, chatId, settings);
        await groupNotice(env, chatId, "✅ Welcome message update ho gaya. {name} naam ke liye use hoga."); return true;
      }
      if (command === "/del") {
        if (!msg.reply_to_message) { await groupNotice(env, chatId, "Delete karne wale message par reply karke /del likhein."); return true; }
        try { await tg(env, "deleteMessage", { chat_id: chatId, message_id: msg.reply_to_message.message_id }); await tg(env, "deleteMessage", { chat_id: chatId, message_id: msg.message_id }); }
        catch (e) { await groupNotice(env, chatId, `❌ Delete nahi hua: ${esc(e.message)}`); }
        return true;
      }
      if (command === "/purge") {
        if (!msg.reply_to_message) { await groupNotice(env, chatId, "Jis message se purge shuru karna hai us par reply karein: /purge 20"); return true; }
        const count = Math.max(1, Math.min(100, Number(parts[1]) || 20));
        const start = msg.reply_to_message.message_id, end = msg.message_id; let deleted = 0;
        for (let id = Math.max(start, end-count+1); id <= end; id++) { try { await tg(env, "deleteMessage", { chat_id: chatId, message_id: id }); deleted++; } catch {} }
        await groupNotice(env, chatId, `🧹 Purge complete. ${deleted} messages delete kiye.`); return true;
      }
      if (command === "/pin" || command === "/unpin") {
        if (!msg.reply_to_message) { await groupNotice(env, chatId, `${command} ke liye message par reply karein.`); return true; }
        try {
          if (command === "/pin") await tg(env, "pinChatMessage", { chat_id: chatId, message_id: msg.reply_to_message.message_id, disable_notification: true });
          else await tg(env, "unpinChatMessage", { chat_id: chatId, message_id: msg.reply_to_message.message_id });
          await groupNotice(env, chatId, command === "/pin" ? "📌 Message pin kar diya." : "📌 Message unpin kar diya.");
        } catch (e) { await groupNotice(env, chatId, `❌ Pin action fail: ${esc(e.message)}`); }
        return true;
      }
      if (command === "/lock" || command === "/unlock") {
        const mode = (parts[1] || "all").toLowerCase(), allow = command === "/unlock";
        let permissions;
        if (mode === "all") permissions = allow
          ? { can_send_messages:true, can_send_audios:true, can_send_documents:true, can_send_photos:true, can_send_videos:true, can_send_video_notes:true, can_send_voice_notes:true, can_send_polls:true, can_send_other_messages:true, can_add_web_page_previews:true }
          : { can_send_messages:false, can_send_audios:false, can_send_documents:false, can_send_photos:false, can_send_videos:false, can_send_video_notes:false, can_send_voice_notes:false, can_send_polls:false, can_send_other_messages:false, can_add_web_page_previews:false };
        else if (mode === "media") permissions = { can_send_messages:true, can_send_audios:allow, can_send_documents:allow, can_send_photos:allow, can_send_videos:allow, can_send_video_notes:allow, can_send_voice_notes:allow, can_send_polls:true, can_send_other_messages:true, can_add_web_page_previews:true };
        else { await groupNotice(env, chatId, "Use: /lock, /unlock, /lock media, /unlock media"); return true; }
        try { await tg(env, "setChatPermissions", { chat_id:chatId, permissions, use_independent_chat_permissions:true }); await groupNotice(env, chatId, mode === "all" ? (allow ? "🔓 Group unlock kar diya." : "🔒 Group lock kar diya.") : (allow ? "🔓 Media unlock kar diya." : "🔒 Media lock kar diya.")); }
        catch (e) { await groupNotice(env, chatId, `❌ Lock action fail: ${esc(e.message)}`); }
        return true;
      }
      if (!target) {
        const requested = parts[1] || "";
        const isUsername = requested.startsWith("@");
        await groupNotice(env, chatId, isUsername
          ? `❌ ${esc(requested)} ka User ID abhi bot ke paas nahi hai. Ye member pehle is group mein message kare, phir ${command} ${esc(requested)} use karein; ya uske message par reply karein.`
          : `Pehle member ke message par reply karein, ya ${command} @username / USER_ID use karein.`);
        return true;
      }
      if (String(target) === String(user.id) && command !== "/kickme") { await groupNotice(env, chatId, "Aap apne aap par ye action nahi kar sakte."); return true; }
      try {
        if (command === "/warn") {
          const wk = key(`warn:${chatId}:${target}`), count = Number(await env.KV_BINDING.get(wk) || 0) + 1;
          await env.KV_BINDING.put(wk, String(count), { expirationTtl: 30 * 86400 });
          await groupNotice(env, chatId, `⚠️ Member <code>${target}</code> ko warning di gayi. Total warnings: ${count}`);
          if (count >= 3) { await tg(env, "restrictChatMember", { chat_id: chatId, user_id: target, permissions: { can_send_messages: false }, use_independent_chat_permissions: true, until_date: Math.floor(Date.now()/1000) + 600 }); await env.KV_BINDING.delete(wk); await groupNotice(env, chatId, "🔇 3 warnings ke baad member 10 minute mute hua."); }
        } else if (["/mute", "/tmute", "/dmute", "/smute"].includes(command)) {
          const durationArg = msg.reply_to_message ? parts[1] : parts[2];
          const seconds = parseDuration(durationArg, command === "/mute" ? 600 : 600);
          await tg(env, "restrictChatMember", { chat_id: chatId, user_id: target, permissions: { can_send_messages:false, can_send_audios:false, can_send_documents:false, can_send_photos:false, can_send_videos:false, can_send_video_notes:false, can_send_voice_notes:false, can_send_polls:false, can_send_other_messages:false, can_add_web_page_previews:false }, use_independent_chat_permissions:true, until_date:Math.floor(Date.now()/1000)+seconds });
          if (command === "/dmute" && msg.reply_to_message) await tg(env, "deleteMessage", {chat_id:chatId,message_id:msg.reply_to_message.message_id});
          if (command === "/smute") await tg(env, "deleteMessage", {chat_id:chatId,message_id:msg.message_id});
          else if (command !== "/dmute") await groupNotice(env, chatId, `🔇 Member <code>${target}</code> ${esc(formatDuration(seconds))} ke liye mute hua.`);
        } else if (command === "/unmute") {
          await tg(env, "restrictChatMember", { chat_id: chatId, user_id: target, permissions: { can_send_messages: true, can_send_audios: true, can_send_documents: true, can_send_photos: true, can_send_videos: true, can_send_video_notes: true, can_send_voice_notes: true, can_send_polls: true, can_send_other_messages: true, can_add_web_page_previews: true }, use_independent_chat_permissions: true });
          await groupNotice(env, chatId, `🔊 Member <code>${target}</code> unmute ho gaya.`);
        } else if (["/ban", "/dban", "/sban", "/tban", "/tempban"].includes(command)) {
          const durationArg = msg.reply_to_message ? parts[1] : parts[2];
          const temporary = ["/tban", "/tempban"].includes(command) || ((command === "/sban") && !!durationArg);
          const payload = {chat_id:chatId,user_id:target};
          if (temporary) payload.until_date = Math.floor(Date.now()/1000) + parseDuration(durationArg, 86400);
          await tg(env, "banChatMember", payload);
          if (command === "/dban" && msg.reply_to_message) await tg(env, "deleteMessage", {chat_id:chatId,message_id:msg.reply_to_message.message_id});
          if (command === "/sban") await tg(env, "deleteMessage", {chat_id:chatId,message_id:msg.message_id});
          else if (command !== "/dban") await groupNotice(env, chatId, `🚫 Member <code>${target}</code> ${temporary ? "temporary ban" : "ban"} ho gaya.`);
        } else if (["/kick", "/dkick", "/skick", "/kickme"].includes(command)) {
          await tg(env, "banChatMember", {chat_id:chatId,user_id:target});
          await tg(env, "unbanChatMember", {chat_id:chatId,user_id:target,only_if_banned:true});
          if (command === "/dkick" && msg.reply_to_message) await tg(env, "deleteMessage", {chat_id:chatId,message_id:msg.reply_to_message.message_id});
          if (command === "/skick") await tg(env, "deleteMessage", {chat_id:chatId,message_id:msg.message_id});
          else if (command !== "/dkick") await groupNotice(env, chatId, `👢 Member <code>${target}</code> ko group se kick kiya.`);
        } else if (command === "/unban") {
          await tg(env, "unbanChatMember", { chat_id: chatId, user_id: target, only_if_banned: true }); await groupNotice(env, chatId, `✅ Member <code>${target}</code> unban ho gaya.`);
        }
      } catch (e) { await groupNotice(env, chatId, `❌ Action nahi ho saka. Bot ko Delete Messages, Restrict Members aur Ban Users permissions ke saath admin banayein. (${esc(e.message)})`); }
      return true;
    }
  }

  // Welcome new group members.
  if (msg.new_chat_members?.length && settings.welcome) {
    for (const member of msg.new_chat_members) {
      const fullName = [member.first_name, member.last_name].filter(Boolean).join(" ") || "friend";
      const safeName = esc(fullName);
      const firstName = esc(member.first_name || fullName);
      const userName = member.username ? "@" + esc(member.username) : "Username nahi hai";
      const mention = `<a href="tg://user?id=${member.id}">${safeName}</a>`;
      const welcomeText = (settings.welcomeText || "🎉 Welcome {first}! ❤️")
        .replaceAll("{name}", safeName)
        .replaceAll("{first}", firstName)
        .replaceAll("{username}", userName)
        .replaceAll("{mention}", mention);
      await groupNotice(env, chatId, welcomeText);
    }
  }

  if (msg.left_chat_member && settings.goodbye) {
    const member = msg.left_chat_member;
    const fullName = [member.first_name, member.last_name].filter(Boolean).join(" ") || "Member";
    const safeName = esc(fullName);
    const firstName = esc(member.first_name || fullName);
    const userName = member.username ? "@" + esc(member.username) : "Username nahi hai";
    const mention = `<a href="tg://user?id=${member.id}">${safeName}</a>`;
    const goodbyeText = (settings.goodbyeText || "👋 {first} group se chale gaye.")
      .replaceAll("{name}", safeName)
      .replaceAll("{first}", firstName)
      .replaceAll("{username}", userName)
      .replaceAll("{mention}", mention);
    await groupNotice(env, chatId, goodbyeText);
  }
  if (!senderIsAdmin && (raw || msg.caption) && isAdvertisementMessage(msg, raw)) {
    const strikeKey = key(`adstrike:${chatId}:${user.id}`);
    const strikes = Number(await env.KV_BINDING.get(strikeKey) || 0) + 1;
    await env.KV_BINDING.put(strikeKey, String(strikes), { expirationTtl: 30 * 24 * 60 * 60 });

    // Member's ad/link/username message is deleted immediately.
    try {
      await tg(env, "deleteMessage", { chat_id: chatId, message_id: msg.message_id });
    } catch (e) {
      console.error("Ad message deletion failed:", e.message);
    }

    // Exact warning requested; only this warning is scheduled for deletion after 2 minutes.
    try {
      const warning = await groupNotice(env, chatId, `Please Group Mein Ads Share Na Karein. ${Math.min(strikes, 3)}/3`);
      if (warning?.message_id) {
        const deleteKey = key(`addelete:${chatId}:${warning.message_id}`);
        await putJSON(env.KV_BINDING, deleteKey, {
          chatId,
          messageId: warning.message_id,
          deleteAt: Date.now() + 120000
        });
      }
    } catch (e) {
      console.error("Ad warning send failed:", e.message);
    }

    if (strikes >= 3) {
      try {
        await tg(env, "banChatMember", { chat_id: chatId, user_id: user.id });
      } catch (e) {
        await groupNotice(env, chatId, `⛔ 3/3 warnings ho gayi hain, lekin member ko ban nahi kar saka. Bot ko Ban Users permission dein. ${esc(e.message)}`);
      }
    }
    return true;
  }

  if (!senderIsAdmin && (raw || msg.caption)) {
    const matched=(settings.filters||[]).find(w=>w && String(raw || msg.caption).toLowerCase().includes(w));
    if (matched) { try { await tg(env,"deleteMessage",{chat_id:chatId,message_id:msg.message_id}); } catch {} return true; }
    // Optional link filter.
    const hasLinkEntity = [...(msg.entities || []), ...(msg.caption_entities || [])].some(e => e.type === "url" || e.type === "text_link");
    const hasLinkText = /(https?:\/\/|www\.|t\.me\/|telegram\.me\/|bit\.ly\/|tinyurl\.com\/|discord\.gg\/)/i.test(raw);
    if (settings.linkFilter && (hasLinkEntity || hasLinkText)) {
      try { await tg(env, "deleteMessage", { chat_id: chatId, message_id: msg.message_id }); } catch (e) { console.error("Link filter delete failed:", e.message); }
      return true;
    }
    // More than 5 messages in 8 seconds triggers a 1-minute mute.
    if (settings.antispam) {
      const sk = key(`spam:${chatId}:${user.id}`), now = Date.now();
      const old = await getJSON(env.KV_BINDING, sk, []);
      const recent = [...old.filter(t => now - t < 8000), now];
      await putJSON(env.KV_BINDING, sk, recent);
      if (recent.length > 5) {
        try {
          await tg(env, "restrictChatMember", { chat_id: chatId, user_id: user.id, permissions: { can_send_messages: false }, use_independent_chat_permissions: true, until_date: Math.floor(now/1000) + 60 });
          await tg(env, "deleteMessage", { chat_id: chatId, message_id: msg.message_id });
          await groupNotice(env, chatId, `🚫 <a href="tg://user?id=${user.id}">${esc(user.first_name)}</a> ko spam ke karan 1 minute mute kiya gaya.`);
        } catch {}
        await env.KV_BINDING.delete(sk);
      }
    }
  }
  return false;
}

async function leaderboard(env,chatId) {
  const listed=await env.KV_BINDING.list({prefix:key("user:")}); const users=[];
  for(const x of listed.keys){const u=await getJSON(env.KV_BINDING,x.name); if(u && u.joined) users.push(u);}
  users.sort((a,b)=>(b.points||0)-(a.points||0));
  const lines=users.slice(0,10).map((u,i)=>`${i+1}. ${esc(u.name||u.username||u.id)} — ${u.points||0} pts`);
  await send(env,chatId,"🏆 <b>Top Points Leaderboard</b>\n\n"+(lines.join("\n")||"Abhi leaderboard khaali hai."),menu());
}
async function handleUpdate(env, update) {
  if(update.callback_query){
    const q=update.callback_query; const data=q.data||""; if(data !== "forcejoin_verify") await tg(env,"answerCallbackQuery",{callback_query_id:q.id}); const chat=q.message.chat.id; const uid=q.from.id;
    if(data==="verify_join"){await completeJoin(env,q.from,chat);return;}
    if(data==="upi_add"){
      await putJSON(env.KV_BINDING,key(`redeemflow:${uid}`),{step:"upi"});
      await send(env,chat,"💳 Apna UPI ID bhejein. Example: name@upi\nAap baad mein bhi Add/Update UPI se ise badal sakte hain.");
      return;
    }
    if(data==="redeem_all" || data==="redeem_custom"){
      const u=await getJSON(env.KV_BINDING,key(`user:${uid}`),{points:0});
      const balance=Number(u.points||0);
      if(balance<REDEEM_MIN_POINTS){await send(env,chat,"❌ Minimum 100 points chahiye.");return;}
      await putJSON(env.KV_BINDING,key(`redeemflow:${uid}`),{step:data==="redeem_all"?"method":"custom"});
      if(data==="redeem_all"){
        await send(env,chat,`⭐ Aap ${balance.toFixed(1)} points redeem kar rahe hain. Reward: ₹${(balance/10).toFixed(2)}\nAb reward ka type choose karein.`,{inline_keyboard:[[{text:"🎁 Redeem Code",callback_data:"method_code"},{text:"💵 Cash Withdrawal (UPI)",callback_data:"method_upi"}]]});
      } else {
        await send(env,chat,`✍️ Kitne points redeem karne hain? Minimum 100, maximum ${balance.toFixed(1)}. Sirf points ki sankhya bhejein.`);
      }
      return;
    }
    if(data==="method_code" || data==="method_upi"){
      const flow=await getJSON(env.KV_BINDING,key(`redeemflow:${uid}`));
      if(!flow || !["method","custom_method"].includes(flow.step)){await send(env,chat,"Redeem process dobara /redeem se shuru karein.");return;}
      const u=await getJSON(env.KV_BINDING,key(`user:${uid}`),{points:0});
      const points=flow.points ?? Number(u.points||0);
      await env.KV_BINDING.delete(key(`redeemflow:${uid}`));
      await createRedeemRequest(env,chat,uid,points,data==="method_code"?"code":"upi");
      return;
    }
    if(data === "forcejoin_verify") {
      if (!q.message || !["group", "supergroup"].includes(q.message.chat.type)) { await tg(env, "answerCallbackQuery", { callback_query_id:q.id, text:"Is button ko group mein use karein.", show_alert:true }); return; }
      const groupId = q.message.chat.id, settings = await groupSettings(env, groupId);
      if (!settings.forceJoinChannel) { await tg(env, "answerCallbackQuery", { callback_query_id:q.id, text:"Force Join ab OFF hai." }); return; }
      try {
        const status = await tg(env, "getChatMember", { chat_id:settings.forceJoinChannel, user_id:uid });
        if (["member", "administrator", "creator"].includes(status.status)) {
          await tg(env, "answerCallbackQuery", { callback_query_id:q.id, text:"Join verify ho gaya! Ab group mein chat kar sakte hain." });
          await send(env, groupId, `✅ <a href="tg://user?id=${uid}">${esc(q.from.first_name || "Member")}</a> ka channel join verify ho gaya. Ab aap chat kar sakte hain.`);
        } else {
          await tg(env, "answerCallbackQuery", { callback_query_id:q.id, text:"Aapne abhi channel join nahi kiya. Pehle join karein.", show_alert:true });
        }
      } catch (e) { await tg(env, "answerCallbackQuery", { callback_query_id:q.id, text:"Verify nahi ho saka. Admin se bot ko channel admin banwane ko kahein.", show_alert:true }); }
      return;
    }
    if(data === "glist") { await sendGroupsPanel(env, uid, chat); return; }
    if(data.startsWith("gsel:")) { const groupId=data.slice(5); await sendOneGroupPanel(env, uid, chat, groupId); return; }
    if(data.startsWith("gtoggle:")) {
      const bits=data.split(":"); const groupId=bits[1], field=bits[2];
      if (!["antispam","linkFilter","welcome","goodbye","reports"].includes(field)) return;
      if (!(await isGroupAdmin(env, groupId, uid))) { await send(env, chat, "⛔ Sirf group admin settings badal sakta hai."); return; }
      const settings=await groupSettings(env, groupId); settings[field]=!settings[field]; await saveGroupSettings(env, groupId, settings);
      await sendOneGroupPanel(env, uid, chat, groupId); return;
    }
    if(data.startsWith("upiapprove:") || data.startsWith("upireject:")) {
      if (!isAdmin(env, uid)) return;
      const [action, targetId] = data.split(":");
      const request = await getJSON(env.KV_BINDING, key(`upireq:${targetId}`));
      if (!request || request.status !== "PENDING_ADMIN") {
        await send(env, chat, "⚠️ Ye UPI request ab pending nahi hai.");
        return;
      }
      if (action === "upiapprove") {
        const profile = await getJSON(env.KV_BINDING, key(`user:${targetId}`), { id: targetId, points: 0 });
        profile.upiId = request.upiId;
        profile.upiVerified = true;
        profile.upiApprovedAt = Date.now();
        await putJSON(env.KV_BINDING, key(`user:${targetId}`), profile);
        request.status = "APPROVED";
        request.reviewed = Date.now();
        await putJSON(env.KV_BINDING, key(`upireq:${targetId}`), request);
        await send(env, chat, `✅ <b>UPI Approved</b>\nUser ID: <code>${targetId}</code>\nUPI ID: <code>${esc(request.upiId)}</code>`);
        await send(env, targetId, `✅ <b>Your UPI ID Has Been Approved</b>\n\nUPI ID: <code>${esc(request.upiId)}</code>\nAb aap Cash Withdrawal ke liye request kar sakte hain.`);
        if (request.pendingPoints && request.pendingMethod === "upi") {
          await createRedeemRequest(env, targetId, targetId, request.pendingPoints, "upi");
        }
      } else {
        request.status = "REJECTED";
        request.reviewed = Date.now();
        await putJSON(env.KV_BINDING, key(`upireq:${targetId}`), request);
        await send(env, chat, `❌ <b>UPI Request Rejected</b>\nUser ID: <code>${targetId}</code>\nUPI ID: <code>${esc(request.upiId)}</code>`);
        await send(env, targetId, `❌ <b>UPI Verification Rejected</b>\n\nAapki UPI ID approve nahi hui. Sahi UPI ID ke saath dobara Add/Update UPI karein.`);
      }
      return;
    }
    if(data.startsWith("approve:")||data.startsWith("reject:")||data.startsWith("paid:")){
      if(!isAdmin(env,uid)) return;
      const [action,requestId]=data.split(":");
      const item=await getJSON(env.KV_BINDING,key(`redeem:${requestId}`));
      if(!item){await send(env,chat,"⚠️ Redeem request nahi mili.");return;}
      if(action==="paid"){
        if(item.method!=="upi"||item.status!=="WAITING_PAYMENT"){await send(env,chat,"⚠️ Ye request Paid mark nahi ki ja sakti. Status: "+item.status);return;}
        item.status="PAID"; item.paidAt=Date.now(); await putJSON(env.KV_BINDING,key(`redeem:${requestId}`),item);
        await send(env,chat,`✅ Payment Paid mark ho gayi. Request: <code>${requestId}</code>`);
        await send(env,item.user_id,`🎉 <b>Cash Withdrawal Paid</b>\n\n₹${item.rupees} ka payment Admin ne Paid confirm kar diya hai.\nUPI ID: <code>${esc(item.upiId)}</code>\nRequest ID: <code>${requestId}</code>`);
        return;
      }
      if(action==="reject"){
        if(!["PENDING_ADMIN","WAITING_PAYMENT"].includes(item.status)){await send(env,chat,"⚠️ Request already processed hai. Status: "+item.status);return;}
        item.status="REJECTED"; item.reviewed=Date.now(); await putJSON(env.KV_BINDING,key(`redeem:${requestId}`),item);
        if(item.pointsDeducted){
          const u=await getJSON(env.KV_BINDING,key("user:"+item.user_id));
          if(u){u.points=Number((Number(u.points||0)+Number(item.points||0)).toFixed(2));await putJSON(env.KV_BINDING,key("user:"+item.user_id),u);}
        }
        const refundText=item.pointsDeducted ? `${item.points} points refunded.` : "Points deduct nahi hue the.";
        await send(env,chat,`❌ Request rejected. ${refundText} Request: <code>${requestId}</code>`);
        await send(env,item.user_id,`❌ Aapki redeem request reject hui. ${refundText}`); return;
      }
      if(item.status!=="PENDING_ADMIN"){await send(env,chat,"⚠️ Request already processed hai. Status: "+item.status);return;}
      if(item.method==="code"){
        const currentUser=await getJSON(env.KV_BINDING,key("user:"+item.user_id),{points:0});
        const currentBalance=Number(currentUser.points||0);
        if(currentBalance < Number(item.points||0)){
          await send(env,chat,"⚠️ User ke paas required points nahi hain. Required: "+item.points+"; Available: "+currentBalance.toFixed(1)+". Request pending rahegi.");
          return;
        }
        const expectedRupees=Number(item.points) * RUPEES_PER_100_POINTS / 100;
        if(!Number.isInteger(Number(item.points)) || Number(item.points)%100!==0 || Number(item.rupees)!==expectedRupees){
          await send(env,chat,"⚠️ Request ki points/value calculation sahi nahi hai. Is request ko approve na karein.");
          return;
        }
        // Mark the request as processing before selecting stock, so a second admin tap
        // does not normally start another delivery for the same request.
        item.status="PROCESSING";
        item.processingAt=Date.now();
        await putJSON(env.KV_BINDING,key(`redeem:${requestId}`),item);
        const stockKeys=await availableCodeKeys(env);
        let availableEntry=null;
        for(const stockKey of stockKeys){
          const candidate=await getJSON(env.KV_BINDING,stockKey);
          if(candidate?.status==="AVAILABLE" && Number(candidate.rupees)===Number(item.rupees)){
            availableEntry={stockKey,item:candidate};
            break;
          }
        }
        if(!availableEntry){
          await send(env,chat,`⏳ STOCK SOLD: ₹${item.rupees} ka code ab available nahi hai. User ke points deduct nahi hue.`);
          await send(env,item.user_id,`⏳ <b>STOCK SOLD</b>\n\nAbhi ₹${item.rupees} ka redeem code available nahi hai.\nKripya 24 hours wait karein aur dobara try karein.`);
          item.status="STOCK_SOLD"; item.reviewed=Date.now();
          await putJSON(env.KV_BINDING,key(`redeem:${requestId}`),item);
          return;
        }
        // Assign exactly one code of the requested denomination; deduct points only after Telegram delivery succeeds.
        availableEntry.item.status="ASSIGNED";
        availableEntry.item.assignedTo=item.user_id;
        availableEntry.item.assignedRequest=requestId;
        availableEntry.item.assignedAt=Date.now();
        await putJSON(env.KV_BINDING,availableEntry.stockKey,availableEntry.item);
        const deliveredCode=availableEntry.item.code;
        const deliveryText=`🎉 <b>Redeem Approved — Your Code</b>\n\n<code>${esc(deliveredCode)}</code>\n\nPoints used: ${item.points}\nValue: ₹${item.rupees}\nStatus: <b>Approved</b>\nRequest ID: <code>${requestId}</code>\n\nGoogle Play mein code redeem karein.`;
        try{
          await send(env,item.user_id,deliveryText);
        }catch(deliveryError){
          availableEntry.item.status="AVAILABLE";
          delete availableEntry.item.assignedTo; delete availableEntry.item.assignedRequest; delete availableEntry.item.assignedAt;
          await putJSON(env.KV_BINDING,availableEntry.stockKey,availableEntry.item);
          item.status="PENDING_ADMIN";
          delete item.processingAt;
          await putJSON(env.KV_BINDING,key(`redeem:${requestId}`),item);
          await send(env,chat,"⚠️ User ko code deliver nahi ho paya. Points deduct nahi hue aur stock release kar diya gaya. Request dobara approve kar sakte hain.");
          return;
        }
        currentUser.points=Number((currentBalance-Number(item.points||0)).toFixed(2));
        await putJSON(env.KV_BINDING,key("user:"+item.user_id),currentUser);
        item.pointsDeducted=true; item.status="APPROVED"; item.reviewed=Date.now();
        item.deliveredCodes=[deliveredCode]; item.deliveredCode=deliveredCode;
        await putJSON(env.KV_BINDING,key(`redeem:${requestId}`),item);
        await send(env,chat,`✅ Redeem approved. One ₹${item.rupees} code delivered; ${item.points} points deducted. Request: <code>${requestId}</code>`);
        return;
      }
      item.status="WAITING_PAYMENT"; item.reviewed=Date.now(); await putJSON(env.KV_BINDING,key(`redeem:${requestId}`),item);
      await send(env,chat,`✅ Cash request approved. Ab apne UPI app se ₹${item.rupees} transfer karein. Payment verify karne ke baad hi Paid dabayein.\nUser UPI: <code>${esc(item.upiId)}</code>\nUser ID: <code>${item.user_id}</code>\nRequest: <code>${requestId}</code>`,{inline_keyboard:[[{text:"✅ Paid",callback_data:`paid:${requestId}`},{text:"❌ Reject & Refund",callback_data:`reject:${requestId}`}]]});
      await send(env,item.user_id,`🕒 <b>Cash Withdrawal Approved</b>\n₹${item.rupees} ki request approve ho gayi hai. Admin UPI transfer process kar raha hai. Payment receive hone ke baad confirmation milega.`); return;
    }
    return;
  }
  const msg=update.message; if(!msg||!msg.from||!msg.chat)return;
  const user=msg.from, chat=msg.chat.id, raw=(msg.text||"").trim();
  if (msg.chat.type === "group" || msg.chat.type === "supergroup") {
    const handled = await handleGroupMessage(env, msg, raw);
    if (handled || raw.startsWith("/")) return;
    return; // Group messages are not processed as private points-menu commands.
  }

  // Run diagnostics and stock commands before user onboarding / join checks.
  // This makes the commands respond even if a user has not joined the channel yet.
  const commandToken = raw.split(/\s+/)[0].split("@")[0].toLowerCase();
  if (commandToken === "/version") {
    await send(env, chat, "🛠 <b>MS PRIYA BOT</b>\nActive code: <code>MSP-2026-12-02-R2</code>\nRedeem menu and admin diagnostics included.");
    return;
  }
  if (commandToken === "/myid") {
    await send(env, chat, `🆔 Telegram User ID: <code>${user.id}</code>\nAdmin access: <b>${isAdmin(env, user.id) ? "YES" : "NO"}</b>`);
    return;
  }
  if (commandToken === "/codes") {
    if (!isAdmin(env, user.id)) {
      await send(env, chat, `⛔ Admin access nahi mila.\nAapka Telegram ID: <code>${user.id}</code>\nCloudflare ADMIN_ID secret mein isi numeric ID ko save karein.`);
      return;
    }
    const stock = await countAvailableCodes(env);
    const stockText = Object.keys(stock).sort((a,b) => Number(a)-Number(b)).map(v => `₹${v}: ${stock[v]}`).join("\n") || "Abhi koi available code nahi hai.";
    await send(env, chat, `🎁 <b>Available Redeem Stock</b>\n\n${stockText}\n\nCodes add karne ke liye VALUE|REDEEM_CODE format wali TXT file upload karein.`);
    return;
  }
  if (commandToken === "/addcodes") {
    if (!isAdmin(env, user.id)) {
      await send(env, chat, `⛔ Admin access nahi mila.\nAapka Telegram ID: <code>${user.id}</code>\nCloudflare ADMIN_ID secret mein isi numeric ID ko save karein.`);
      return;
    }
    const payload = raw.replace(/^\/addcodes(?:@\w+)?/i, "").trim();
    if (!payload) {
      await send(env, chat, "📄 TXT file upload karein ya /addcodes ke baad har line mein VALUE|REDEEM_CODE likhein. Example: 10|CODE10");
      return;
    }
    const result = await addGenuineCodes(env, payload.split(/\r?\n/));
    const stock = await countAvailableCodes(env);
    const stockText = Object.keys(stock).sort((a,b) => Number(a)-Number(b)).map(v => `₹${v}: ${stock[v]}`).join("\n") || "Abhi stock khaali hai.";
    await send(env, chat, `✅ Code stock update ho gaya.\nAdded: ${result.added}\nDuplicate: ${result.duplicates}\nInvalid lines: ${result.invalid}\n\n<b>Available stock:</b>\n${stockText}`);
    return;
  }
  if (commandToken === "/bonusall") {
    if (!isAdmin(env, user.id)) {
      await send(env, chat, `⛔ Admin access nahi mila. Aapka Telegram ID: <code>${user.id}</code>`);
      return;
    }
    const amount = Number(raw.split(/\s+/)[1]);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000 || !/^\/bonusall(?:@\w+)?\s+\d+(?:\.\d{1,2})?$/i.test(raw)) {
      await send(env, chat, "⚙️ Use: <code>/bonusall 10</code> — sabhi registered users ko 10 bonus points milenge.");
      return;
    }
    let cursor, credited = 0, skipped = 0, notified = 0, failed = 0;
    const runId = `${user.id}:${msg.message_id}`;
    do {
      const page = await env.KV_BINDING.list({ prefix: key("user:"), ...(cursor ? { cursor } : {}) });
      for (const entry of page.keys) {
        const profile = await getJSON(env.KV_BINDING, entry.name);
        if (!profile?.id) { skipped++; continue; }
        const onceKey = key(`bonusall:${runId}:${profile.id}`);
        if (await env.KV_BINDING.get(onceKey)) { skipped++; continue; }
        profile.points = Number((Number(profile.points || 0) + amount).toFixed(2));
        await putJSON(env.KV_BINDING, entry.name, profile);
        await env.KV_BINDING.put(onceKey, String(Date.now()));
        credited++;
        try {
          await send(env, profile.id, `🎁 <b>Bonus Points Received</b>\n\nAapko <b>+${amount} points</b> mile hain!\nNew Balance: <b>${profile.points.toFixed(1)} points</b>`);
          notified++;
        } catch (e) {
          failed++;
          console.error("Bonus notification failed for user", profile.id, e.message);
        }
      }
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
    await send(env, chat, `✅ <b>All Users Bonus Complete</b>\n\nBonus per user: <b>+${amount} points</b>\nUsers credited: <b>${credited}</b>\nNotifications sent: <b>${notified}</b>\nNotification failed: <b>${failed}</b>\nSkipped/already credited: <b>${skipped}</b>`);
    return;
  }

  if (msg.document) {
    if (!isAdmin(env, user.id)) {
      await send(env, chat, "⛔ Redeem code stock mein sirf Admin TXT file upload kar sakta hai.");
      return;
    }
    try {
      const result = await importCodesFromTxtDocument(env, msg.document);
      const stock = await countAvailableCodes(env);
      const stockText = Object.keys(stock).sort((a,b)=>Number(a)-Number(b)).map(v=>`₹${v}: ${stock[v]}`).join("\n") || "Abhi stock khaali hai.";
      await send(env, chat, "✅ <b>Redeem Code TXT Uploaded</b>\n\nFile: <code>" + esc(msg.document.file_name || "codes.txt") + "</code>\nAdded: <b>" + result.added + "</b>\nDuplicate skipped: <b>" + result.duplicates + "</b>\nInvalid lines: <b>" + result.invalid + "</b>\n\n<b>Available stock:</b>\n" + stockText + "\n\nHar request par usi value ka ek code diya jayega.");
    } catch (e) {
      await send(env, chat, "❌ TXT upload fail: " + esc(e.message) + "\nHar line ka format: VALUE|REDEEM_CODE (jaise 20|ABCD-1234). File .txt aur 2 MB se chhoti honi chahiye.");
    }
    return;
  }
  await ensureUser(env,user);
  if(/^\/start(?:@\w+)?(?:\s|$)/i.test(raw)){
    const parts=raw.split(/\s+/); const payload=parts[1]||"";
    if(payload.startsWith("ref_")){const ref=payload.slice(4);if(ref&&ref!==String(user.id)&&!(await env.KV_BINDING.get(key(`refused:${user.id}`)))) await env.KV_BINDING.put(key(`pendingref:${user.id}`),ref);}
    const u=await getJSON(env.KV_BINDING,key(`user:${user.id}`));
    // Always check Telegram membership on /start; KV's old joined flag alone is not proof.
    const isCurrentlyMember = await joined(env, user.id);
    if(!isCurrentlyMember){
      await send(env,chat,`👋 <b>Welcome to ${BOT_NAME}!</b>\n\n🔐 Bot ke Points, Account aur Referral Menu ko unlock karne ke liye pehle hamara official channel join karein.\n\n1️⃣ Join FAN GAMEXYT par tap karein.\n2️⃣ Channel join karne ke baad Verify Join dabayein.\n\n✅ Join verify hone ke baad hi main menu khulega.`,{
        inline_keyboard:[
          [{text:"📢 Join FAN GAMEXYT",url:CHANNEL_LINK}],
          [{text:"✅ Verify Join",callback_data:"verify_join"}]
        ]
      });
    } else if(!u?.joined) {
      await completeJoin(env,user,chat);
    } else {
      await send(env,chat,`👋 Welcome back, ${esc(user.first_name)}!\n\nMain menu se My Points ya Refer & Earn choose karein.`,menu());
    }
    return;
  }
  if(/^\/help(?:@\w+)?$/i.test(raw) || raw === "📖 Help" || raw === "Help") {
    await send(env, chat, `📖 <b>MS PRIYA BOT — Help</b>\n\n/start — Bot start karein\n/points — Apne points aur account dekhein\n/redeem — 100 points = ₹10; Redeem Code ya UPI Cash Withdrawal\n/refer — Referral link paayein aur doston ko share karein\n/top — Leaderboard\n/groups — Apne group ki settings private chat se manage karein\n\n👑 <b>Admin Commands</b>\n/addpoints USER_ID POINTS — User ko points dein\n/removepoints USER_ID POINTS — User ke points hatayein\n/users — Registered users aur points dekhein\n/codes — Redeem stock check karein (admin)\n/addcodes — Redeem code TXT upload karein (admin)\n/bonusall POINTS — Sabhi registered users ko bonus dein (admin)\n/myid — Apna Telegram ID dekhein\n/version — Active code version check karein\n\n📢 <b>Access kaise milega?</b>\n1. /start dabayein.\n2. @FAN_GAMEXYT channel join karein.\n3. Verify Join dabayein.\n4. Join verify hone par welcome points aur main menu milega.\n5. Refer & Earn se referral link share kar sakte hain.\n\n🛡 <b>Group admin commands</b>\n/help — Group commands ki poori list\n/antispam on|off — Spam protection\n/filterlinks on|off — Link filter\n/welcome on|off — Welcome message\n/setwelcome TEXT — Welcome text\n/goodbye on|off — Goodbye message\n/setgoodbye TEXT — Goodbye text\n/filter WORD /unfilter WORD — Word filter\n/reports on|off — Reports\n/forcejoin @ChannelUsername — Group members ke liye channel join compulsory karein\n/forcejoin off — Force Join band karein\n/setrules TEXT — Group rules\n/warn, /mute, /unmute, /ban, /unban, /kick, /purge, /pin, /lock, /unlock\n\nGroup settings ko group mein commands se ya private chat mein /groups se manage karein.`);
    return;
  }
  if(raw === "/support" || raw === "🆘 Support" || raw === "Support") { await send(env, chat, `🆘 <b>Game Support</b>\n\nApni problem batane ke liye support bot kholein: ${HELP_BOT}`, { inline_keyboard: [[{ text: "💬 Open Game Support", url: HELP_LINK }]] }); return; }
  const redeemFlow=await getJSON(env.KV_BINDING,key(`redeemflow:${user.id}`));
  if(redeemFlow && raw && !raw.startsWith("/")){
    if(redeemFlow.step==="upi"){
      const upi=raw.trim();
      if(!/^[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}$/.test(upi)){
        await send(env,chat,"❌ UPI ID sahi format mein bhejein. Example: name@upi");
        return;
      }
      const upiRequest = {
        user_id: user.id,
        upiId: upi,
        status: "PENDING_ADMIN",
        created: Date.now(),
        pendingPoints: redeemFlow.pendingPoints || null,
        pendingMethod: redeemFlow.pendingMethod || null
      };
      await putJSON(env.KV_BINDING,key(`upireq:${user.id}`),upiRequest);
      await env.KV_BINDING.delete(key(`redeemflow:${user.id}`));
      await send(env,chat,`🕒 <b>UPI Verification Request Submitted</b>\n\nUPI ID: <code>${esc(upi)}</code>\nStatus: <b>Pending Admin Approval</b>\n\nAdmin ke approve karne ke baad hi UPI ID active hogi.`,menu());
      if (env.ADMIN_ID) {
        await send(env,env.ADMIN_ID,`💳 <b>New UPI Approval Request</b>\n\nUser ID: <code>${user.id}</code>\nName: <b>${esc([user.first_name,user.last_name].filter(Boolean).join(" ") || "Telegram User")}</b>\nUPI ID: <code>${esc(upi)}</code>\n\nPlease verify and choose an action.`,{inline_keyboard:[[{text:"✅ Approve UPI",callback_data:`upiapprove:${user.id}`},{text:"❌ Reject UPI",callback_data:`upireject:${user.id}`}]]});
      }
      return;
    }
    if(redeemFlow.step==="custom"){
      const points=Number(raw.trim());
      const profile=await getJSON(env.KV_BINDING,key(`user:${user.id}`),{points:0});
      const balance=Number(profile.points||0);
      if(!Number.isFinite(points)||!Number.isInteger(points)||points<REDEEM_MIN_POINTS||points>balance){
        await send(env,chat,`❌ 100 se lekar ${balance.toFixed(1)} tak valid points number bhejein. Decimal nahi chalega.`);
        return;
      }
      await putJSON(env.KV_BINDING,key(`redeemflow:${user.id}`),{step:"custom_method",points});
      await send(env,chat,`⭐ ${points} points = ₹${(points/10).toFixed(2)}\nAb reward ka type choose karein.`,{inline_keyboard:[[{text:"🎁 Redeem Code",callback_data:"method_code"},{text:"💵 Cash Withdrawal (UPI)",callback_data:"method_upi"}]]});
      return;
    }
  }
  if(raw==="💳 Add/Update UPI"){
    await putJSON(env.KV_BINDING,key(`redeemflow:${user.id}`),{step:"upi"});
    await send(env,chat,"💳 Apna UPI ID bhejein. Example: name@upi");
    return;
  }
  if(await handlePrivateGroupCommand(env, msg, raw)) return;
  if(raw==="📢 Join Channel") {
    if (await joined(env,user.id)) await send(env,chat,"✅ Aap FAN GAMEXYT channel join kar chuke hain. Main menu se My Points ya Refer & Earn choose karein.",menu());
    else await requireJoin(env,chat,user.id);
    return;
  }
  const accessUser=await getJSON(env.KV_BINDING,key(`user:${user.id}`));
  const currentlyJoined = await joined(env,user.id);
  if(!currentlyJoined) {
    if (accessUser?.joined) { accessUser.joined = false; await putJSON(env.KV_BINDING,key(`user:${user.id}`),accessUser); }
    await requireJoin(env,chat,user.id);
    return;
  }
  if(!accessUser?.joined) { await completeJoin(env,user,chat); return; }
  if (isAdmin(env, user.id) && raw.startsWith("/addpoints")) {
    const a = raw.split(/\s+/), target = a[1], amount = Number(a[2]);
    if (!target || !Number.isFinite(amount) || amount <= 0) { await send(env, chat, "⚙️ Usage: <code>/addpoints USER_ID POINTS</code>"); return; }
    const profile = await getJSON(env.KV_BINDING, key(`user:${target}`));
    if (!profile) { await send(env, chat, "❌ User record nahi mila. User ID check karein."); return; }
    profile.points = Number(profile.points || 0) + amount;
    await putJSON(env.KV_BINDING, key(`user:${target}`), profile);
    await send(env, chat, `✅ <b>Points Successfully Added</b>\nUser ID: <code>${target}</code>\nAdded: <b>+${amount}</b>\nNew Balance: <b>${Number(profile.points).toFixed(1)}</b>`);
    await send(env, target, `🎁 <b>Admin Bonus Received</b>\n\nAapke account mein <b>+${amount} points</b> add kiye gaye hain.\nCurrent Balance: <b>${Number(profile.points).toFixed(1)} points</b>`);
    return;
  }
  if (isAdmin(env, user.id) && raw.startsWith("/removepoints")) {
    const a = raw.split(/\s+/), target = a[1], amount = Number(a[2]);
    if (!target || !Number.isFinite(amount) || amount <= 0) { await send(env, chat, "⚙️ Usage: <code>/removepoints USER_ID POINTS</code>"); return; }
    const profile = await getJSON(env.KV_BINDING, key(`user:${target}`));
    if (!profile) { await send(env, chat, "❌ User record nahi mila. User ID check karein."); return; }
    const balance = Number(profile.points || 0);
    if (amount > balance) { await send(env, chat, `⚠️ User ke paas sirf ${balance.toFixed(1)} points hain. Isse zyada remove nahi kar sakte.`); return; }
    profile.points = Number((balance - amount).toFixed(2));
    await putJSON(env.KV_BINDING, key(`user:${target}`), profile);
    await send(env, chat, `✅ <b>Points Successfully Removed</b>\nUser ID: <code>${target}</code>\nRemoved: <b>${amount}</b>\nNew Balance: <b>${Number(profile.points).toFixed(1)}</b>`);
    await send(env, target, `ℹ️ <b>Points Balance Updated</b>\n\nAapke account se <b>${amount} points</b> adjust kiye gaye hain.\nCurrent Balance: <b>${Number(profile.points).toFixed(1)} points</b>`);
    return;
  }
  if (isAdmin(env, user.id) && raw === "/users") {
    const listed = await env.KV_BINDING.list({ prefix: key("user:") });
    const profiles = [];
    for (const entry of listed.keys) {
      const profile = await getJSON(env.KV_BINDING, entry.name);
      if (profile) profiles.push(profile);
    }
    profiles.sort((a,b) => Number(b.created || 0) - Number(a.created || 0));
    const rows = profiles.slice(0, 25).map((profile, i) => `${i + 1}. <b>${esc(profile.name || "Telegram User")}</b>\n   ID: <code>${profile.id}</code> | Points: <b>${Number(profile.points || 0).toFixed(1)}</b>`);
    await send(env, chat, `👥 <b>USER DIRECTORY</b>\n\nTotal Registered Users: <b>${profiles.length}</b>\nShowing latest ${Math.min(25, profiles.length)} users\n\n${rows.join("\n\n") || "Abhi koi user registered nahi hai."}`);
    return;
  }
  if(raw==="👤 My Points"||raw==="/points"){await myPoints(env,chat,user.id);return;}
  if(raw==="👥 Refer & Earn"||raw==="/refer"){
    const me=await tg(env,"getMe",{}); const link=`https://t.me/${me.username}?start=ref_${user.id}`;
    await send(env,chat,`👥 <b>Refer & Earn</b>\n\nApna referral link share karein:\n<code>${link}</code>\n\nDost ke channel join verify karne par aapko ${REFERRER_POINTS} points milenge.
Aapke dost ke invite par uske dost ke join karne se aapko ${SECOND_LEVEL_POINTS} point milega.
Naye user ko ${NEW_USER_POINTS} welcome points milenge.`,{inline_keyboard:[[{text:"📤 Share Referral Link",url:`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("Join karo aur points earn karo!")}`}]]});return;
  }
  if(raw==="🎁 Redeem"||raw==="/redeem"){await redeem(env,chat,user.id);return;}
  if(raw==="🏆 Leaderboard"||raw==="/top"){await leaderboard(env,chat);return;}
  const u=await getJSON(env.KV_BINDING,key(`user:${user.id}`));
  if(!u.joined){await requireJoin(env,chat,user.id);return;}
  await send(env,chat,"Menu se option choose karein ya /help likhein.",menu());
}
// Compatibility export for the Durable Object class already registered in Cloudflare.
// The current bot stores redeem stock in KV_BINDING and does not call REDEEM_STORE.
// Keep this class exported so Cloudflare can publish new Worker versions without
// removing the existing Durable Object class registration or its stored data.
export class RedeemCodeStore {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }
  async fetch(request) {
    return new Response("RedeemCodeStore is retained for deployment compatibility; this bot version uses KV_BINDING.", { status: 501 });
  }
}

export default {
  async fetch(request, env) {
    const url=new URL(request.url);
    if(request.method==="GET"&&url.pathname==="/") return new Response(`${BOT_NAME} is running`);
    if(request.method==="GET"&&url.pathname==="/setup"){
      if(!env.SETUP_SECRET||url.searchParams.get("secret")!==env.SETUP_SECRET)return new Response("Unauthorized",{status:401});
      const hook=`${url.origin}/webhook/${env.WEBHOOK_SECRET}`;
      const result=await tg(env,"setWebhook",{url:hook,allowed_updates:["message","callback_query","my_chat_member"]});
      let commandMenu;
      try { await registerCommandMenus(env); commandMenu = "registered"; }
      catch (e) { commandMenu = `failed: ${e.message}`; }
      return Response.json({ok:true,result,commandMenu});
    }
    if(request.method==="POST"&&url.pathname===`/webhook/${env.WEBHOOK_SECRET}`){
      let update;try{update=await request.json();}catch{return new Response("Bad JSON",{status:400});}
      const updateKey = update.update_id !== undefined ? key(`update:${update.update_id}`) : null;
      if (updateKey && await env.KV_BINDING.get(updateKey)) return new Response("OK");
      try {
        await handleUpdate(env, update);
        // Mark processed only after the handler succeeds, so Telegram can retry failed updates.
        if (updateKey) await env.KV_BINDING.put(updateKey, "1", { expirationTtl: UPDATE_TTL });
        return new Response("OK");
      } catch (e) {
        console.error("Update error", e);
        return new Response("Update handler failed", { status: 500 });
      }
    }
    return new Response("Not found",{status:404});
  },
  async scheduled(controller, env, ctx) {
    const now = Date.now();
    const pending = await env.KV_BINDING.list({ prefix: key("addelete:") });
    for (const item of pending.keys) {
      const job = await getJSON(env.KV_BINDING, item.name);
      if (!job || Number(job.deleteAt) > now) continue;
      try {
        await tg(env, "deleteMessage", { chat_id: job.chatId, message_id: job.messageId });
      } catch (e) {
        console.error("Scheduled ad-message deletion failed:", e.message);
      }
      await env.KV_BINDING.delete(item.name);
    }
  }
};
