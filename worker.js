/**
 * Quote (/q) + Kang Sticker Bot (Cloudflare Workers + KV)
 * Features:
 *  - /q [white|dark|blue|red|r] : Reply to any message to turn it into a Quote sticker (via QuotLy API)
 *  - /kang [emoji]              : Reply to any sticker (including /q stickers) to add it to your personal pack
 *  - Auto-creates separate packs for Static (WEBP), Animated (TGS), and Video (WEBM) stickers
 *  - Auto-rolls over to Pack #2, #3 when a pack hits Telegram's limit (120 static / 50 animated)
 *  - /mypacks                   : Shows all sticker packs you created with clickable buttons
 *  - /delsticker                : Reply to a sticker in your pack to remove it
 *  - /admin                     : Owner stats (optional OWNER_ID secret)
 *  - Official Telegram Bot API colored buttons (style: primary / success / danger)
 */

const QUOTLY_API_URLS = ["https://quote.yuri.ly/generate", "https://bot.lyo.su/quote/generate"];
const MAX_STATIC_PACK = 120;
const MAX_VIDEO_PACK = 120;
const MAX_ANIMATED_PACK = 50;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "GET" && path === "/health") {
      return json({
        ok: true,
        bot: "Quote + Kang Sticker Bot",
        hasToken: Boolean(env.BOT_TOKEN),
        hasKV: Boolean(env.BOT_KV),
        hasOwner: Boolean(env.OWNER_ID),
        time: new Date().toISOString(),
      });
    }

    if (request.method === "GET" && path === "/setup") {
      if (!env.BOT_TOKEN) return json({ ok: false, error: "BOT_TOKEN secret missing" }, 500);
      const webhookUrl = `${url.origin}/webhook`;
      const payload = {
        url: webhookUrl,
        allowed_updates: ["message", "callback_query"],
      };
      if (env.WEBHOOK_SECRET) payload.secret_token = env.WEBHOOK_SECRET;
      const res = await tg(env, "setWebhook", payload);

      // Register nice command menu automatically
      await tg(env, "setMyCommands", {
        commands: [
          { command: "start", description: "Start & help menu" },
          { command: "q", description: "Reply to a message to make a Quote sticker" },
          { command: "kang", description: "Reply to a sticker to add to your pack" },
          { command: "mypacks", description: "View your sticker packs" },
          { command: "delsticker", description: "Reply to a sticker to remove from pack" },
        ],
      });

      return json({ ok: Boolean(res.ok), webhookUrl, telegram: res });
    }

    if (request.method === "POST" && path === "/webhook") {
      if (env.WEBHOOK_SECRET) {
        const header = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
        if (header !== env.WEBHOOK_SECRET) return new Response("Forbidden", { status: 403 });
      }
      let update;
      try {
        update = await request.json();
      } catch {
        return new Response("Bad Request", { status: 400 });
      }
      ctx.waitUntil(
        handleUpdate(update, env).catch((err) => {
          console.error("Update error:", err?.stack || err);
        })
      );
      return new Response("OK", { status: 200 });
    }

    return new Response("Quote + Kang Sticker Bot is running. Visit /health or /setup.", {
      status: 200,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
};

/* ---------------- Update Router ---------------- */

async function handleUpdate(update, env) {
  if (!env.BOT_TOKEN || !env.BOT_KV) return;

  if (update.callback_query) {
    await handleCallback(update.callback_query, env);
    return;
  }

  const msg = update.message;
  if (!msg || !msg.chat || !msg.from) return;

  // Track unique user count lightly
  await trackUser(env, msg.from);

  const rawText = (msg.text || msg.caption || "").trim();
  if (!rawText.startsWith("/")) return;

  const firstToken = rawText.split(/\s+/)[0];
  const cmd = firstToken.split("@")[0].toLowerCase();
  const args = rawText.slice(firstToken.length).trim();

  if (cmd === "/start" || cmd === "/help") {
    await sendStartMenu(env, msg);
    return;
  }

  if (cmd === "/q") {
    await handleQuote(env, msg, args);
    return;
  }

  if (cmd === "/kang") {
    await handleKang(env, msg, args);
    return;
  }

  if (cmd === "/mypacks") {
    await handleMyPacks(env, msg);
    return;
  }

  if (cmd === "/delsticker") {
    await handleDeleteSticker(env, msg);
    return;
  }

  if (cmd === "/admin") {
    await handleAdmin(env, msg);
  }
}

/* ---------------- /start ---------------- */

async function sendStartMenu(env, msg) {
  const botInfo = await getBotInfo(env);
  const botName = botInfo?.first_name || "Quote & Kang Bot";
  const text =
    `🎨 <b>${esc(botName)}</b>\n\n` +
    `<b>কীভাবে ব্যবহার করবে:</b>\n` +
    `• <b>/q</b> — যেকোনো মেসেজে রিপ্লাই দিয়ে Quote স্টিকার বানাও\n` +
    `  <i>থিম:</i> <code>/q white</code> • <code>/q dark</code> • <code>/q blue</code> • <code>/q r</code> (রিপ্লাইসহ)\n` +
    `• <b>/kang</b> — যেকোনো স্টিকার (বা <code>/q</code> স্টিকার) রিপ্লাই দিয়ে নিজের প্যাকে যোগ করো\n` +
    `  <i>ইমোজিসহ:</i> <code>/kang 🔥</code>\n` +
    `• <b>/mypacks</b> — তোমার সব স্টিকার প্যাক দেখো\n` +
    `• <b>/delsticker</b> — প্যাকের কোনো স্টিকারে রিপ্লাই দিয়ে মুছে ফেলো`;

  await tg(env, "sendMessage", {
    chat_id: msg.chat.id,
    text,
    parse_mode: "HTML",
    reply_markup: inlineKb([
      [btn("📦 আমার স্টিকার প্যাক", "mypacks", "primary")],
      [btn("❓ থিম ও কমান্ড", "help_themes", "success")],
    ]),
  });
}

/* ---------------- /q (Quote Sticker) ---------------- */

async function handleQuote(env, msg, args) {
  const target = msg.reply_to_message;
  if (!target) {
    await tg(env, "sendMessage", {
      chat_id: msg.chat.id,
      reply_to_message_id: msg.message_id,
      text: "যেকোনো মেসেজে <b>Reply</b> দিয়ে <code>/q</code> লিখো!\nযেমন: <code>/q</code> বা <code>/q white</code> বা <code>/q r</code>",
      parse_mode: "HTML",
    });
    return;
  }

  const quoteText = target.text || target.caption || "";
  if (!quoteText.trim()) {
    await tg(env, "sendMessage", {
      chat_id: msg.chat.id,
      reply_to_message_id: msg.message_id,
      text: "এই মেসেজে কোনো টেক্সট বা ক্যাপশন নেই—টেক্সট আছে এমন মেসেজে <code>/q</code> দাও।",
      parse_mode: "HTML",
    });
    return;
  }

  // Parse theme & options
  const tokens = args.toLowerCase().split(/\s+/).filter(Boolean);
  let bgColor = "#1b1429"; // default dark Telegram-like
  let includeReply = false;

  for (const t of tokens) {
    if (t === "white" || t === "light") bgColor = "#ffffff";
    else if (t === "dark" || t === "black") bgColor = "#1b1429";
    else if (t === "blue") bgColor = "#1a3b5c";
    else if (t === "red") bgColor = "#4a1c24";
    else if (t === "green") bgColor = "#1b3b2b";
    else if (t === "r" || t === "reply") includeReply = true;
    else if (/^#[0-9a-f]{6}$/i.test(t)) bgColor = t;
  }

  const sender = target.from || target.sender_chat || { id: 0, first_name: "Unknown" };
  const senderId = Number(sender.id || target.chat.id || 1);
  const senderName = displayName(sender);

  const messageObj = {
    entities: [],
    avatar: true,
    from: {
      id: senderId,
      name: senderName,
    },
    text: quoteText.slice(0, 500),
    replyMessage: {},
  };

  if (includeReply && target.reply_to_message) {
    const rm = target.reply_to_message;
    const rmText = rm.text || rm.caption || "[Media]";
    messageObj.replyMessage = {
      name: displayName(rm.from || rm.sender_chat),
      text: rmText.slice(0, 120),
      entities: [],
    };
  }

  // Try to attach profile avatar URL safely (optional, never breaks quote)
  if (target.from?.id) {
    const avatarUrl = await getUserAvatarUrl(env, target.from.id);
    if (avatarUrl) {
      messageObj.from.photo = { url: avatarUrl };
    }
  }

  const payload = {
    type: "quote",
    format: "webp",
    backgroundColor: bgColor,
    width: 512,
    height: 768,
    scale: 2,
    messages: [messageObj],
  };

  let stickerBytes = null;
  let lastErr = "QuotLy unavailable";
  for (const apiUrl of QUOTLY_API_URLS) {
    try {
      const qRes = await fetch(apiUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!qRes.ok) {
        lastErr = `QuotLy HTTP ${qRes.status}`;
        continue;
      }
      const qJson = await qRes.json();
      const b64 = qJson?.result?.image;
      if (!qJson?.ok || !b64) {
        lastErr = "Empty quote image";
        continue;
      }
      stickerBytes = base64ToBytes(b64);
      break;
    } catch (err) {
      lastErr = err?.message || "Fetch error";
    }
  }

  if (!stickerBytes) {
    await tg(env, "sendMessage", {
      chat_id: msg.chat.id,
      reply_to_message_id: msg.message_id,
      text: `⚠️ Quote স্টিকার বানাতে একটু সমস্যা হয়েছে (${esc(lastErr)})। একটু পর আবার চেষ্টা করো।`,
      parse_mode: "HTML",
    });
    return;
  }

  const form = new FormData();
  form.append("chat_id", String(msg.chat.id));
  form.append("reply_to_message_id", String(msg.message_id));
  form.append(
    "sticker",
    new Blob([stickerBytes], { type: "image/webp" }),
    "quote.webp"
  );
  form.append(
    "reply_markup",
    JSON.stringify(
      inlineKb([[btn("🔥 এই স্টিকারে /kang রিপ্লাই দাও", "kang_tip", "primary")]])
    )
  );

  const sentRes = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendSticker`, {
    method: "POST",
    body: form,
  });
  const sentJson = await sentRes.json().catch(() => ({ ok: false }));

  if (sentJson.ok) {
    await incStat(env, "quotes");
  } else {
    await tg(env, "sendMessage", {
      chat_id: msg.chat.id,
      reply_to_message_id: msg.message_id,
      text: `❌ স্টিকার পাঠানো যায়নি: ${esc(sentJson.description || "Unknown error")}`,
      parse_mode: "HTML",
    });
  }
}

/* ---------------- /kang (Add Sticker to Personal Pack) ---------------- */

async function handleKang(env, msg, args) {
  const target = msg.reply_to_message;
  if (!target) {
    await tg(env, "sendMessage", {
      chat_id: msg.chat.id,
      reply_to_message_id: msg.message_id,
      text: "যেকোনো <b>স্টিকার</b> (বা <code>/q</code> দিয়ে বানানো স্টিকার) রিপ্লাই দিয়ে <code>/kang</code> লিখো!",
      parse_mode: "HTML",
    });
    return;
  }

  const st = target.sticker;
  if (!st) {
    await tg(env, "sendMessage", {
      chat_id: msg.chat.id,
      reply_to_message_id: msg.message_id,
      text: "⚠️ এখন <b>স্টিকার</b> ও <b><code>/q</code> কোট স্টিকার</b> সরাসরি <code>/kang</code> করা যায়। সাধারণ ছবি হলে আগে ওটাকে স্টিকার হিসেবে পাঠাও।",
      parse_mode: "HTML",
    });
    return;
  }

  const botInfo = await getBotInfo(env);
  if (!botInfo?.username) {
    await tg(env, "sendMessage", {
      chat_id: msg.chat.id,
      reply_to_message_id: msg.message_id,
      text: "❌ বটের username পাওয়া যায়নি।",
    });
    return;
  }

  const user = msg.from;
  const userId = user.id;
  const format = st.is_animated ? "animated" : st.is_video ? "video" : "static";
  const maxPerPack =
    format === "animated" ? MAX_ANIMATED_PACK : format === "video" ? MAX_VIDEO_PACK : MAX_STATIC_PACK;
  const emoji = extractEmoji(args) || extractEmoji(st.emoji) || "🔥";

  const statusMsg = await tg(env, "sendMessage", {
    chat_id: msg.chat.id,
    reply_to_message_id: msg.message_id,
    text: "⏳ স্টিকার তোমার প্যাকে যোগ করা হচ্ছে...",
  });

  const userPacks = await getUserPacks(env, userId);
  const botUsername = botInfo.username;

  // Find or create next pack slot for this format
  let packNum = userPacks.counts?.[format] || 1;
  let packName = buildPackName(format, userId, packNum, botUsername);
  let packTitle = buildPackTitle(user, format, packNum);

  const inputSticker = {
    sticker: st.file_id,
    format,
    emoji_list: [emoji],
  };

  let createdNew = false;
  let success = false;
  let lastError = "";

  // Loop up to 5 times in case current pack is full (120/50 limit)
  for (let attempt = 0; attempt < 5; attempt++) {
    packName = buildPackName(format, userId, packNum, botUsername);
    packTitle = buildPackTitle(user, format, packNum);

    const existing = await tg(env, "getStickerSet", { name: packName });

    if (existing.ok && existing.result) {
      if ((existing.result.stickers?.length || 0) >= maxPerPack) {
        packNum += 1;
        continue;
      }
      const addRes = await tg(env, "addStickerToSet", {
        user_id: userId,
        name: packName,
        sticker: inputSticker,
      });
      if (addRes.ok) {
        success = true;
        break;
      }
      lastError = addRes.description || "addStickerToSet failed";
      if (/STICKERSET_TOO_FULL|STICKERS_TOO_MUCH/i.test(lastError)) {
        packNum += 1;
        continue;
      }
      break;
    } else {
      const createRes = await tg(env, "createNewStickerSet", {
        user_id: userId,
        name: packName,
        title: packTitle,
        stickers: [inputSticker],
      });
      if (createRes.ok) {
        createdNew = true;
        success = true;
        break;
      }
      lastError = createRes.description || "createNewStickerSet failed";
      break;
    }
  }

  if (!success) {
    let hint = "";
    if (/bot was blocked|USER_ID_INVALID|Forbidden/i.test(lastError)) {
      hint = `\n\n<i>আগে বটের ইনবক্সে গিয়ে <b>/start</b> দাও, তারপর আবার চেষ্টা করো।</i>`;
    }
    await editMsg(
      env,
      msg.chat.id,
      statusMsg.result?.message_id,
      `❌ প্যাক এ যোগ করা যায়নি: <code>${esc(lastError)}</code>${hint}`
    );
    return;
  }

  // Save pack info in KV
  userPacks.counts = userPacks.counts || {};
  userPacks.counts[format] = packNum;
  userPacks.list = userPacks.list || [];
  if (!userPacks.list.some((p) => p.name === packName)) {
    userPacks.list.unshift({ name: packName, title: packTitle, format, num: packNum });
  }
  await setJSON(env, `packs:${userId}`, userPacks);
  await incStat(env, createdNew ? "packs" : "kangs");
  if (createdNew) await incStat(env, "kangs");

  const packUrl = `https://t.me/addstickers/${packName}`;
  const formatLabel = format === "animated" ? "Animated" : format === "video" ? "Video" : "Static";
  const text = createdNew
    ? `✅ <b>নতুন ${formatLabel} প্যাক তৈরি হয়েছে!</b>\n` +
      `📦 <b>${esc(packTitle)}</b>\n` +
      `ইমোজি: ${emoji}`
    : `✅ <b>স্টিকার তোমার প্যাকে যোগ হয়েছে!</b>\n` +
      `📦 <b>${esc(packTitle)}</b>\n` +
      `ইমোজি: ${emoji}`;

  await editMsg(env, msg.chat.id, statusMsg.result?.message_id, text, inlineKb([
    [{ text: "➕ প্যাক অ্যাড করো", url: packUrl, style: "success" }],
    [btn("📦 আমার সব প্যাক", "mypacks", "primary")],
  ]));
}

/* ---------------- /mypacks ---------------- */

async function handleMyPacks(env, msg) {
  await sendMyPacks(env, msg.chat.id, msg.from.id, msg.message_id);
}

async function sendMyPacks(env, chatId, userId, replyTo) {
  const userPacks = await getUserPacks(env, userId);
  const list = userPacks.list || [];

  if (!list.length) {
    await tg(env, "sendMessage", {
      chat_id: chatId,
      reply_to_message_id: replyTo || undefined,
      text: "তোমার এখনো কোনো স্টিকার প্যাক নেই! যেকোনো স্টিকারে রিপ্লাই দিয়ে <code>/kang</code> লিখলেই অটো প্যাক তৈরি হবে।",
      parse_mode: "HTML",
    });
    return;
  }

  const rows = list.slice(0, 10).map((p) => [
    {
      text: `📦 ${p.title} (${p.format})`,
      url: `https://t.me/addstickers/${p.name}`,
      style: "primary",
    },
  ]);

  await tg(env, "sendMessage", {
    chat_id: chatId,
    reply_to_message_id: replyTo || undefined,
    text: `<b>তোমার স্টিকার প্যাকসমূহ (${list.length}টি):</b>`,
    parse_mode: "HTML",
    reply_markup: inlineKb(rows),
  });
}

/* ---------------- /delsticker ---------------- */

async function handleDeleteSticker(env, msg) {
  const st = msg.reply_to_message?.sticker;
  if (!st) {
    await tg(env, "sendMessage", {
      chat_id: msg.chat.id,
      reply_to_message_id: msg.message_id,
      text: "তোমার প্যাক থেকে যে স্টিকারটা মুছতে চাও, সেটায় <b>Reply</b> দিয়ে <code>/delsticker</code> লিখো।",
      parse_mode: "HTML",
    });
    return;
  }

  const userPacks = await getUserPacks(env, msg.from.id);
  const ownsSet = (userPacks.list || []).some((p) => p.name === st.set_name);
  if (!ownsSet) {
    await tg(env, "sendMessage", {
      chat_id: msg.chat.id,
      reply_to_message_id: msg.message_id,
      text: "⚠️ এই স্টিকারটা তোমার তৈরি করা কোনো প্যাকের না।",
    });
    return;
  }

  const res = await tg(env, "deleteStickerFromSet", { sticker: st.file_id });
  await tg(env, "sendMessage", {
    chat_id: msg.chat.id,
    reply_to_message_id: msg.message_id,
    text: res.ok
      ? "🗑 স্টিকারটা তোমার প্যাক থেকে মুছে ফেলা হয়েছে!"
      : `❌ মোছা যায়নি: ${esc(res.description || "Error")}`,
    parse_mode: "HTML",
  });
}

/* ---------------- /admin ---------------- */

async function handleAdmin(env, msg) {
  const ownerId = String(env.OWNER_ID || "").trim();
  if (!ownerId || String(msg.from.id) !== ownerId) return;

  const stats = (await getJSON(env, "stats")) || {};
  await tg(env, "sendMessage", {
    chat_id: msg.chat.id,
    text:
      `📊 <b>Bot Stats</b>\n\n` +
      `👥 মোট ইউজার: <b>${stats.users || 0}</b>\n` +
      `💬 Quote স্টিকার: <b>${stats.quotes || 0}</b>\n` +
      `🔥 Kang স্টিকার: <b>${stats.kangs || 0}</b>\n` +
      `📦 তৈরি প্যাক: <b>${stats.packs || 0}</b>`,
    parse_mode: "HTML",
  });
}

/* ---------------- Callback Handler ---------------- */

async function handleCallback(cq, env) {
  const data = cq.data || "";
  const chatId = cq.message?.chat?.id || cq.from?.id;

  if (data === "kang_tip") {
    await tg(env, "answerCallbackQuery", {
      callback_query_id: cq.id,
      text: "এই স্টিকারে Reply দিয়ে /kang লিখো!",
      show_alert: true,
    });
    return;
  }

  await tg(env, "answerCallbackQuery", { callback_query_id: cq.id });

  if (data === "mypacks") {
    await sendMyPacks(env, chatId, cq.from.id);
    return;
  }

  if (data === "help_themes") {
    await tg(env, "sendMessage", {
      chat_id: chatId,
      text:
        `🎨 <b>Quote থিম ও অপশন:</b>\n` +
        `• <code>/q</code> — ডার্ক থিম (ডিফল্ট)\n` +
        `• <code>/q white</code> — সাদা থিম\n` +
        `• <code>/q blue</code> — নীল থিম\n` +
        `• <code>/q red</code> — লাল থিম\n` +
        `• <code>/q green</code> — সবুজ থিম\n` +
        `• <code>/q r</code> — রিপ্লাই প্রিভিউসহ Quote\n` +
        `• <code>/q #22223b</code> — নিজের Hex কালার কোড`,
      parse_mode: "HTML",
    });
  }
}

/* ---------------- Helpers ---------------- */

function buildPackName(format, userId, num, botUsername) {
  const prefix = format === "animated" ? "a" : format === "video" ? "v" : "s";
  const raw = `${prefix}${userId}_p${num}_by_${botUsername}`.replace(/[^a-zA-Z0-9_]/g, "");
  return raw.slice(0, 64);
}

function buildPackTitle(user, format, num) {
  const name = (user.first_name || "User").slice(0, 28);
  const tag = format === "animated" ? "Anim" : format === "video" ? "Video" : "Pack";
  return `${name}'s ${tag} #${num}`.slice(0, 64);
}

function extractEmoji(str) {
  if (!str) return "";
  const match = str.match(/(\p{Extended_Pictographic}|\p{Emoji_Presentation})/u);
  return match ? match[0] : "";
}

function displayName(u) {
  if (!u) return "Unknown";
  return [u.first_name, u.last_name].filter(Boolean).join(" ").trim() || u.title || u.username || "Unknown";
}

function base64ToBytes(b64) {
  const clean = b64.includes(",") ? b64.split(",")[1] : b64;
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function getUserAvatarUrl(env, userId) {
  try {
    const photos = await tg(env, "getUserProfilePhotos", { user_id: userId, limit: 1 });
    const fileId = photos?.result?.photos?.[0]?.[0]?.file_id;
    if (!fileId) return null;
    const file = await tg(env, "getFile", { file_id: fileId });
    if (!file?.ok || !file?.result?.file_path) return null;
    return `https://api.telegram.org/file/bot${env.BOT_TOKEN}/${file.result.file_path}`;
  } catch {
    return null;
  }
}

async function getBotInfo(env) {
  const cached = await getJSON(env, "bot_info");
  if (cached?.username) return cached;
  const res = await tg(env, "getMe");
  if (res.ok && res.result) {
    await setJSON(env, "bot_info", res.result, 60 * 60 * 24);
    return res.result;
  }
  return null;
}

async function getUserPacks(env, userId) {
  return (await getJSON(env, `packs:${userId}`)) || { counts: {}, list: [] };
}

async function trackUser(env, user) {
  const key = `u:${user.id}`;
  const seen = await env.BOT_KV.get(key);
  if (!seen) {
    await env.BOT_KV.put(key, "1");
    await incStat(env, "users");
  }
}

async function incStat(env, field) {
  const stats = (await getJSON(env, "stats")) || {};
  stats[field] = (stats[field] || 0) + 1;
  await setJSON(env, "stats", stats);
}

async function tg(env, method, payload = {}) {
  const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  try {
    return await res.json();
  } catch {
    return { ok: false, description: `HTTP ${res.status}` };
  }
}

async function editMsg(env, chatId, msgId, text, replyMarkup) {
  if (!msgId) return;
  await tg(env, "editMessageText", {
    chat_id: chatId,
    message_id: msgId,
    text,
    parse_mode: "HTML",
    reply_markup: replyMarkup || undefined,
  });
}

function btn(text, callback_data, style) {
  const b = { text, callback_data };
  if (style) b.style = style;
  return b;
}

function inlineKb(rows) {
  return { inline_keyboard: rows };
}

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

async function getJSON(env, key) {
  const v = await env.BOT_KV.get(key);
  if (!v) return null;
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
}

async function setJSON(env, key, value, ttl) {
  const opts = ttl ? { expirationTtl: ttl } : undefined;
  await env.BOT_KV.put(key, JSON.stringify(value), opts);
}
