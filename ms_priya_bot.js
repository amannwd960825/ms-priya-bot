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
const REDEEM_POINTS = 1000;
const REDEEM_RUPEES = 50;
const UPDATE_TTL = 86400;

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
const isAdmin = (env, id) => String(id) === String(env.ADMIN_ID || "");
async function getJSON(kv, k, fallback = null) { const v = await kv.get(k); if (!v) return fallback; try { return JSON.parse(v); } catch { return fallback; } }
async function putJSON(kv, k, v) { await kv.put(k, JSON.stringify(v)); }
async function send(env, chat, text, markup) {
  return tg(env, "sendMessage", { chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true, ...(markup ? { reply_markup: markup } : {}) });
}
function menu() { return { keyboard: [[{text:"👤 My Points"},{text:"🎁 Redeem"}],[{text:"👥 Refer & Earn"},{text:"🏆 Leaderboard"}],[{text:"📢 Join Channel"},{text:"🆘 Help & Support"}]], resize_keyboard:true }; }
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
    await creditOnce(env,user.id,NEW_USER_POINTS,"welcome",String(user.id));
    // Reload after credit so referral metadata cannot overwrite the newly credited balance.
    const refreshedUser = await getJSON(env.KV_BINDING,key(`user:${user.id}`));
    if (refreshedUser) Object.assign(u,refreshedUser);
    const ref = await env.KV_BINDING.get(key(`pendingref:${user.id}`));
    if (ref && String(ref) !== String(user.id)) {
      const referrer = await getJSON(env.KV_BINDING,key(`user:${ref}`));
      if (referrer) {
        const ok = await creditOnce(env,ref,REFERRER_POINTS,"referral",String(user.id));
        if (ok) {
          referrer.referrals = Number(referrer.referrals || 0) + 1;
          await putJSON(env.KV_BINDING,key(`user:${ref}`),referrer);
          await send(env,ref,`🎉 Aapke referral ne channel join kar liya! Aapko <b>+${REFERRER_POINTS} points</b> mile.`);
        }
        // Second level: when your invited friend invites someone else, you get 0.1 point.
        const parentId = referrer.referrerId;
        if (parentId && String(parentId) !== String(user.id) && String(parentId) !== String(ref)) {
          const parentOk = await creditOnce(env,parentId,SECOND_LEVEL_POINTS,"level2",String(user.id));
          if (parentOk) await send(env,parentId,`✨ Aapke referral ke referral ne join kiya! Aapko <b>+${SECOND_LEVEL_POINTS} point</b> mila.`);
        }
        u.referrerId = String(ref);
        await putJSON(env.KV_BINDING,key(`user:${user.id}`),u);
      }
      await env.KV_BINDING.delete(key(`pendingref:${user.id}`));
    }
    await send(env,chatId,`🎉 <b>Join verified!</b> Aapko ${NEW_USER_POINTS} welcome points mil gaye.`,menu());
  } else await send(env,chatId,"✅ Aapka channel pehle se verify hai.",menu());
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

🎁 Redeem: ${REDEEM_POINTS} points = ₹${REDEEM_RUPEES}`,menu());
}

function makeCode() { const chars="ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s="MSP-"; for(let i=0;i<10;i++) s+=chars[Math.floor(Math.random()*chars.length)]; return s; }
async function redeem(env, chatId, userId) {
  if (!(await requireJoin(env,chatId,userId))) return;
  const u=await getJSON(env.KV_BINDING,key(`user:${userId}`),{points:0});
  if (Number(u.points||0)<REDEEM_POINTS) { await send(env,chatId,`❌ Redeem ke liye ${REDEEM_POINTS} points chahiye.\nAapke paas: <b>${u.points||0}</b> points hain.`,menu()); return; }
  const code=makeCode();
  u.points=Number(u.points)-REDEEM_POINTS; await putJSON(env.KV_BINDING,key(`user:${userId}`),u);
  const item={code,user_id:userId,rupees:REDEEM_RUPEES,points:REDEEM_POINTS,status:"PENDING_ADMIN",created:Date.now()};
  await putJSON(env.KV_BINDING,key(`redeem:${code}`),item);
  await env.KV_BINDING.put(key(`redeemuser:${userId}:${Date.now()}`),JSON.stringify(item));
  await send(env,chatId,`🎁 <b>Redeem request created!</b>\n\nYour Code: <code>${code}</code>\nValue: <b>₹${REDEEM_RUPEES}</b>\nStatus: <b>Pending admin approval</b>\n\nAdmin approval ke baad hi code valid hoga.`,menu());
  if(env.ADMIN_ID) await send(env,env.ADMIN_ID,`🧾 <b>New redeem request</b>\nUser: <code>${userId}</code>\nCode: <code>${code}</code>\nValue: ₹${REDEEM_RUPEES}`,{inline_keyboard:[[{text:"✅ Approve",callback_data:`approve:${code}`},{text:"❌ Reject",callback_data:`reject:${code}`}]]});
}
// Group moderation helpers (separate KV namespace; points/referral data stays untouched).
async function groupSettings(env, chatId) {
  return await getJSON(env.KV_BINDING, key(`group:${chatId}`), { welcome: true, antispam: true, linkFilter: false, welcomeText: "👋 Welcome {name}! Group mein rules follow karein." });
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
async function handleGroupMessage(env, msg, raw) {
  const chatId = msg.chat.id, user = msg.from;
  const settings = await groupSettings(env, chatId);
  const senderIsAdmin = await isGroupAdmin(env, chatId, user.id);

  // Moderation commands are available only to Telegram group admins.
  if (raw.startsWith("/")) {
    const parts = raw.split(/\s+/), command = parts[0].split("@")[0].toLowerCase();
    if (["/warn", "/mute", "/unmute", "/ban", "/unban", "/antispam", "/filterlinks", "/welcome", "/setwelcome"].includes(command)) {
      if (!senderIsAdmin) { await groupNotice(env, chatId, "⛔ Ye command sirf group admins use kar sakte hain."); return true; }
      const target = msg.reply_to_message?.from?.id || (parts[1] && /^\d+$/.test(parts[1]) ? parts[1] : null);
      if (command === "/antispam" || command === "/filterlinks" || command === "/welcome") {
        const value = (parts[1] || "").toLowerCase();
        if (!["on", "off"].includes(value)) { await groupNotice(env, chatId, `Use: ${command} on/off`); return true; }
        const field = command === "/antispam" ? "antispam" : command === "/filterlinks" ? "linkFilter" : "welcome";
        settings[field] = value === "on"; await saveGroupSettings(env, chatId, settings);
        await groupNotice(env, chatId, `✅ ${field} ${value === "on" ? "ON" : "OFF"} kar diya.`); return true;
      }
      if (command === "/setwelcome") {
        const value = raw.slice(command.length).trim();
        if (!value) { await groupNotice(env, chatId, "Use: /setwelcome Welcome {name}! Group mein swagat hai."); return true; }
        settings.welcomeText = value.slice(0, 500); await saveGroupSettings(env, chatId, settings);
        await groupNotice(env, chatId, "✅ Welcome message update ho gaya. {name} naam ke liye use hoga."); return true;
      }
      if (!target) { await groupNotice(env, chatId, `Pehle member ke message par reply karein, phir ${command} use karein. /mute mein minutes bhi de sakte hain.`); return true; }
      if (String(target) === String(user.id)) { await groupNotice(env, chatId, "Aap apne aap par ye action nahi kar sakte."); return true; }
      try {
        if (command === "/warn") {
          const wk = key(`warn:${chatId}:${target}`), count = Number(await env.KV_BINDING.get(wk) || 0) + 1;
          await env.KV_BINDING.put(wk, String(count), { expirationTtl: 30 * 86400 });
          await groupNotice(env, chatId, `⚠️ Member <code>${target}</code> ko warning di gayi. Total warnings: ${count}`);
          if (count >= 3) { await tg(env, "restrictChatMember", { chat_id: chatId, user_id: target, permissions: { can_send_messages: false }, use_independent_chat_permissions: true, until_date: Math.floor(Date.now()/1000) + 600 }); await env.KV_BINDING.delete(wk); await groupNotice(env, chatId, "🔇 3 warnings ke baad member 10 minute mute hua."); }
        } else if (command === "/mute") {
          const minutes = Math.max(1, Math.min(10080, Number(parts[2] || parts[1] && !/^\d+$/.test(parts[1]) ? parts[2] : parts[1]) || 10));
          await tg(env, "restrictChatMember", { chat_id: chatId, user_id: target, permissions: { can_send_messages: false, can_send_audios: false, can_send_documents: false, can_send_photos: false, can_send_videos: false, can_send_video_notes: false, can_send_voice_notes: false, can_send_polls: false, can_send_other_messages: false, can_add_web_page_previews: false }, use_independent_chat_permissions: true, until_date: Math.floor(Date.now()/1000) + minutes*60 });
          await groupNotice(env, chatId, `🔇 Member <code>${target}</code> ${minutes} minute ke liye mute hua.`);
        } else if (command === "/unmute") {
          await tg(env, "restrictChatMember", { chat_id: chatId, user_id: target, permissions: { can_send_messages: true, can_send_audios: true, can_send_documents: true, can_send_photos: true, can_send_videos: true, can_send_video_notes: true, can_send_voice_notes: true, can_send_polls: true, can_send_other_messages: true, can_add_web_page_previews: true }, use_independent_chat_permissions: true });
          await groupNotice(env, chatId, `🔊 Member <code>${target}</code> unmute ho gaya.`);
        } else if (command === "/ban") {
          await tg(env, "banChatMember", { chat_id: chatId, user_id: target }); await groupNotice(env, chatId, `🚫 Member <code>${target}</code> ban ho gaya.`);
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
      const name = esc([member.first_name, member.last_name].filter(Boolean).join(" ") || "friend");
      await groupNotice(env, chatId, settings.welcomeText.replaceAll("{name}", name));
    }
  }

  if (!senderIsAdmin && raw) {
    // Optional link filter.
    if (settings.linkFilter && /(https?:\/\/|www\.|t\.me\/|telegram\.me\/)/i.test(raw)) {
      try { await tg(env, "deleteMessage", { chat_id: chatId, message_id: msg.message_id }); } catch {}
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
    const q=update.callback_query; await tg(env,"answerCallbackQuery",{callback_query_id:q.id});
    const data=q.data||""; const chat=q.message.chat.id; const uid=q.from.id;
    if(data==="verify_join"){await completeJoin(env,q.from,chat);return;}
    if(data.startsWith("approve:")||data.startsWith("reject:")){
      if(!isAdmin(env,uid)) return;
      const [action,code]=data.split(":"); const item=await getJSON(env.KV_BINDING,key(`redeem:${code}`));
      if(!item||item.status!=="PENDING_ADMIN"){await send(env,chat,"Ye redeem request pending nahi hai.");return;}
      item.status=action==="approve"?"APPROVED":"REJECTED"; item.reviewed=Date.now(); await putJSON(env.KV_BINDING,key(`redeem:${code}`),item);
      if(action==="reject"){const u=await getJSON(env.KV_BINDING,key(`user:${item.user_id}`));if(u){u.points=(u.points||0)+REDEEM_POINTS;await putJSON(env.KV_BINDING,key(`user:${item.user_id}`),u);}}
      await send(env,chat,`${action==="approve"?"✅ Approved":"❌ Rejected"}: <code>${code}</code>`);
      await send(env,item.user_id,action==="approve"?`✅ Aapka redeem code <code>${code}</code> approve ho gaya. ₹${REDEEM_RUPEES} ka reward admin alag se provide karega.`:`❌ Redeem request reject hui. ${REDEEM_POINTS} points aapke account mein wapas add kar diye gaye.`); return;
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
  await ensureUser(env,user);
  if(raw.startsWith("/start")){
    const parts=raw.split(/\s+/); const payload=parts[1]||"";
    if(payload.startsWith("ref_")){const ref=payload.slice(4);if(ref&&ref!==String(user.id)&&!(await env.KV_BINDING.get(key(`refused:${user.id}`)))) await env.KV_BINDING.put(key(`pendingref:${user.id}`),ref);}
    const u=await getJSON(env.KV_BINDING,key(`user:${user.id}`));
    if(!u.joined){
      await send(env,chat,`👋 <b>Welcome to ${BOT_NAME}!</b>\n\n🔐 Bot ke Points, Account aur Referral Menu ko unlock karne ke liye pehle hamara official channel join karein.\n\n1️⃣ Join FAN GAMEXYT par tap karein.\n2️⃣ Channel join karne ke baad Verify Join dabayein.\n\n✅ Join verify hone ke baad hi main menu khulega.`,{
        inline_keyboard:[
          [{text:"📢 Join FAN GAMEXYT",url:CHANNEL_LINK}],
          [{text:"✅ Verify Join",callback_data:"verify_join"}]
        ]
      });
    } else await send(env,chat,`👋 Welcome back, ${esc(user.first_name)}!\n\nMain menu se apna option choose karein.`,menu()); return;
  }
  if(raw==="/help"||raw==="🆘 Help & Support"||raw==="Help") {await send(env,chat,`🆘 <b>Help & Support</b>\n\nPoints, referral ya redeem mein problem hai? Hamare support bot par message karein: ${HELP_BOT}`,{inline_keyboard:[[{text:"💬 Open Help Bot",url:HELP_LINK}]]});return;}
  if(raw==="📢 Join Channel"){await requireJoin(env,chat,user.id);return;}
  const accessUser=await getJSON(env.KV_BINDING,key(`user:${user.id}`));
  if(!accessUser?.joined){await requireJoin(env,chat,user.id);return;}
  if(raw==="👤 My Points"||raw==="/points"){await myPoints(env,chat,user.id);return;}
  if(raw==="👥 Refer & Earn"||raw==="/refer"){
    const me=await tg(env,"getMe",{}); const link=`https://t.me/${me.username}?start=ref_${user.id}`;
    await send(env,chat,`👥 <b>Refer & Earn</b>\n\nApna referral link share karein:\n<code>${link}</code>\n\nDost ke channel join verify karne par aapko ${REFERRER_POINTS} points milenge.
Aapke dost ke invite par uske dost ke join karne se aapko ${SECOND_LEVEL_POINTS} point milega.
Naye user ko ${NEW_USER_POINTS} welcome points milenge.`,{inline_keyboard:[[{text:"📤 Share Referral Link",url:`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("Join karo aur points earn karo!")}`}]]});return;
  }
  if(raw==="🎁 Redeem"||raw==="/redeem"){await redeem(env,chat,user.id);return;}
  if(raw==="🏆 Leaderboard"||raw==="/top"){await leaderboard(env,chat);return;}
  if(isAdmin(env,user.id)&&raw.startsWith("/addpoints ")){const a=raw.split(/\s+/);const target=a[1],amount=Number(a[2]);if(target&&Number.isFinite(amount)&&amount>0){const u=await getJSON(env.KV_BINDING,key(`user:${target}`));if(u){u.points=(u.points||0)+amount;await putJSON(env.KV_BINDING,key(`user:${target}`),u);await send(env,chat,"✅ Points added.");}else await send(env,chat,"User not found.");}else await send(env,chat,"Use: /addpoints USER_ID AMOUNT");return;}
  const u=await getJSON(env.KV_BINDING,key(`user:${user.id}`));
  if(!u.joined){await requireJoin(env,chat,user.id);return;}
  await send(env,chat,"Menu se option choose karein ya /help likhein.",menu());
}
export default {
  async fetch(request, env) {
    const url=new URL(request.url);
    if(request.method==="GET"&&url.pathname==="/") return new Response(`${BOT_NAME} is running`);
    if(request.method==="GET"&&url.pathname==="/setup"){
      if(!env.SETUP_SECRET||url.searchParams.get("secret")!==env.SETUP_SECRET)return new Response("Unauthorized",{status:401});
      const hook=`${url.origin}/webhook/${env.WEBHOOK_SECRET}`;
      const result=await tg(env,"setWebhook",{url:hook,allowed_updates:["message","callback_query","my_chat_member"]});
      return Response.json({ok:true,result});
    }
    if(request.method==="POST"&&url.pathname===`/webhook/${env.WEBHOOK_SECRET}`){
      let update;try{update=await request.json();}catch{return new Response("Bad JSON",{status:400});}
      if(update.update_id!==undefined){const k=key(`update:${update.update_id}`);if(await env.KV_BINDING.get(k))return new Response("OK");await env.KV_BINDING.put(k,"1",{expirationTtl:UPDATE_TTL});}
      try{await handleUpdate(env,update);}catch(e){console.error("Update error",e);}
      return new Response("OK");
    }
    return new Response("Not found",{status:404});
  }
};
