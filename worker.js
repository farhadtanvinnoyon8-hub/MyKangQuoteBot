/**
 * Kang QuoteXBot — Public PRO v3.0 (Cloudflare Workers + KV)
 *
 * Public-Ready Features:
 *  - Auto Language Detect (language_code → bn, en, hi, ar, es, ru; override via /lang)
 *  - Anti-Spam Rate Limit (3s cooldown on /q & /kang; owner exempt)
 *  - BEAST /q Engine: /q [theme] [r] [2-5] [random] [#hex] + /theme + dual API fallback
 *  - BEAST /kang Engine: multi-emoji, live X/120 (or X/50) count, auto-rollover on full/STICKERSET_INVALID
 *  - /newpack   : Start a brand-new fresh sticker pack anytime
 *  - /checkpack : Check live server sticker count in your active pack
 *  - /settitle  : Rename your active sticker pack
 *  - /packinfo  : Inspect any sticker's pack, format, size & add link
 *  - /mypacks   : List all your created sticker packs
 *  - /delsticker: Remove a sticker from your pack
 *  - Owner Panel (/admin): stats, /ban, /unban, /setforce, /setpromo
 *  - Official Telegram Bot API colored buttons (style: primary / success / danger)
 */

const QUOTLY_API_URLS = [
  "https://quote.yuri.ly/generate",
  "https://bot.lyo.su/quote/generate",
];

const MAX_STATIC_PACK = 120;
const MAX_VIDEO_PACK = 120;
const MAX_ANIMATED_PACK = 50;
const RECENT_CHAT_MSGS = 12;
const COOLDOWN_MS = 3000;

const THEMES = {
  dark: "#1b1429",
  black: "#0f0f14",
  white: "#ffffff",
  light: "#f2f4f8",
  blue: "#1a3b5c",
  red: "#4a1c24",
  green: "#1b3b2b",
  purple: "#311b4f",
  pink: "#4a1c3a",
  gold: "#3d2f14",
  cyber: "#0b2533",
};

const LANGS = {
  bn: {
    label: "🇧🇩 বাংলা",
    startTitle: "Kang QuoteXBot PRO",
    startBody:
      "• <b>/q</b> — যেকোনো মেসেজে রিপ্লাই দিয়ে Quote স্টিকার বানাও\n" +
      "  <i>অপশন:</i> <code>/q white</code> • <code>/q blue</code> • <code>/q random</code> • <code>/q r</code> • <code>/q 3</code>\n" +
      "• <b>/kang [ইমোজি]</b> — স্টিকার নিজের প্যাকে যোগ করো\n" +
      "• <b>/newpack</b> — নতুন ফ্রেশ স্টিকার প্যাক শুরু করো\n" +
      "• <b>/checkpack</b> — প্যাকে মোট স্টিকার সংখ্যা চেক করো\n" +
      "• <b>/packinfo</b> — যেকোনো স্টিকারের তথ্য ও লিংক দেখো\n" +
      "• <b>/settitle নাম</b> — প্যাকের নাম বদলাও\n" +
      "• <b>/theme</b> — ডিফল্ট কোট কালার সেট করো\n" +
      "• <b>/mypacks</b> — তোমার সব স্টিকার প্যাক দেখো\n" +
      "• <b>/delsticker</b> — প্যাক থেকে স্টিকার মুছে ফেলো\n" +
      "• <b>/lang</b> — ভাষা পরিবর্তন করো",
    btnPacks: "📦 আমার প্যাক",
    btnTheme: "🎨 থিম",
    btnLang: "🌐 ভাষা",
    btnHelp: "❓ থিম লিস্ট",
    btnAddPack: "➕ প্যাক অ্যাড করো",
    needReplyQ: "যেকোনো মেসেজে <b>Reply</b> দিয়ে <code>/q</code> লিখো!\nযেমন: <code>/q</code> • <code>/q white</code> • <code>/q r</code> • <code>/q 2</code>",
    noTextQ: "এই মেসেজে কোনো টেক্সট বা ক্যাপশন নেই।",
    qFailed: "Quote স্টিকার বানাতে একটু সমস্যা হয়েছে",
    qTip: "এই স্টিকারে Reply দিয়ে /kang লিখো!",
    qTipBtn: "🔥 Reply /kang",
    needReplyKang: "যেকোনো <b>স্টিকার</b> (বা <code>/q</code> স্টিকার) রিপ্লাই দিয়ে <code>/kang</code> লিখো!",
    needStickerKang: "এখন <b>স্টিকার</b> ও <b><code>/q</code> কোট স্টিকার</b> সরাসরি <code>/kang</code> করা যায়।",
    kanging: "⏳ স্টিকার তোমার প্যাকে যোগ করা হচ্ছে...",
    kangCreated: "✅ <b>নতুন {format} প্যাক তৈরি হয়েছে!</b>",
    kangAdded: "✅ <b>স্টিকার তোমার প্যাকে যোগ হয়েছে!</b>",
    totalLabel: "মোট স্টিকার",
    emojiLabel: "ইমোজি",
    kangFail: "❌ প্যাকে যোগ করা যায়নি",
    startFirst: "আগে বটের ইনবক্সে গিয়ে <b>/start</b> দাও, তারপর আবার চেষ্টা করো।",
    noPacks: "তোমার এখনো কোনো স্টিকার প্যাক নেই! যেকোনো স্টিকারে রিপ্লাই দিয়ে <code>/kang</code> দাও।",
    myPacksTitle: "তোমার স্টিকার প্যাকসমূহ ({n}টি):",
    needReplyDel: "তোমার প্যাকের যে স্টিকারটা মুছতে চাও, সেটায় <b>Reply</b> দিয়ে <code>/delsticker</code> লিখো।",
    notYourPack: "⚠️ এই স্টিকারটা তোমার তৈরি করা কোনো প্যাকের না।",
    delOk: "🗑 স্টিকারটা তোমার প্যাক থেকে মুছে ফেলা হয়েছে!",
    delFail: "❌ মোছা যায়নি",
    langSaved: "✅ ভাষা পরিবর্তন হয়েছে:",
    langTitle: "🌐 <b>তোমার ভাষা বেছে নাও:</b>",
    themeTitle: "🎨 <b>তোমার ডিফল্ট /q থিম বেছে নাও:</b>\nবর্তমান: <b>{t}</b>",
    themeSaved: "✅ ডিফল্ট থিম সেট হয়েছে:",
    needForceJoin: "⚠️ বটটি ব্যবহার করতে আগে আমাদের চ্যানেলে জয়েন করো:",
    joinBtn: "📢 চ্যানেলে জয়েন করো",
    joinedBtn: "✅ জয়েন করেছি",
    notJoinedAlert: "আগে চ্যানেলে জয়েন করে আবার চাপো!",
    needReplyInfo: "যেকোনো স্টিকারে <b>Reply</b> দিয়ে <code>/packinfo</code> লিখো!",
    setTitleUsage: "ব্যবহার: <code>/settitle তোমার প্যাকের নাম</code>",
    setTitleOk: "✅ প্যাকের নাম আপডেট হয়েছে:",
    cooldown: "⏳ একটু ধীরে! {s} সেকেন্ড পর আবার চেষ্টা করো।",
    banned: "🚫 তোমাকে এই বট ব্যবহার থেকে ব্লক করা হয়েছে।",
    newPackReady: "🆕 <b>নতুন ফ্রেশ প্যাক রেডি!</b>\nএবার যেকোনো স্টিকারে <code>/kang</code> দিলে নতুন <b>Pack #{n}</b> তৈরি হবে।",
    checkPackText: "📦 <b>{title}</b>\n• সার্ভারে মোট স্টিকার: <b>{count}/{max}</b>\n• ফরম্যাট: <b>{format}</b>\n\n<i>অ্যাপে কম দেখালে Clear Cache দিয়ে আবার খোলো।</i>",
  },
  en: {
    label: "🇬🇧 English",
    startTitle: "Kang QuoteXBot PRO",
    startBody:
      "• <b>/q</b> — Reply to any message to create a Quote sticker\n" +
      "  <i>Options:</i> <code>/q white</code> • <code>/q blue</code> • <code>/q random</code> • <code>/q r</code> • <code>/q 3</code>\n" +
      "• <b>/kang [emoji]</b> — Add any sticker to your personal pack\n" +
      "• <b>/newpack</b> — Start a fresh new sticker pack\n" +
      "• <b>/checkpack</b> — Check live sticker count on Telegram servers\n" +
      "• <b>/packinfo</b> — Inspect any sticker's pack, format & link\n" +
      "• <b>/settitle Name</b> — Rename your active sticker pack\n" +
      "• <b>/theme</b> — Save your default quote theme\n" +
      "• <b>/mypacks</b> — View all your created packs\n" +
      "• <b>/delsticker</b> — Remove a sticker from your pack\n" +
      "• <b>/lang</b> — Change bot language",
    btnPacks: "📦 My Packs",
    btnTheme: "🎨 Theme",
    btnLang: "🌐 Language",
    btnHelp: "❓ Themes",
    btnAddPack: "➕ Add Pack",
    needReplyQ: "<b>Reply</b> to any message with <code>/q</code>!\nExamples: <code>/q</code> • <code>/q white</code> • <code>/q r</code> • <code>/q 2</code>",
    noTextQ: "This message has no text or caption to quote.",
    qFailed: "Failed to generate Quote sticker",
    qTip: "Reply to this sticker with /kang!",
    qTipBtn: "🔥 Reply /kang",
    needReplyKang: "<b>Reply</b> to any sticker (or <code>/q</code> sticker) with <code>/kang</code>!",
    needStickerKang: "Only <b>stickers</b> and <b><code>/q</code> quote stickers</b> can be kanged directly.",
    kanging: "⏳ Adding sticker to your pack...",
    kangCreated: "✅ <b>New {format} pack created!</b>",
    kangAdded: "✅ <b>Sticker added to your pack!</b>",
    totalLabel: "Total",
    emojiLabel: "Emoji",
    kangFail: "❌ Failed to add sticker",
    startFirst: "Please send <b>/start</b> to me in DM first, then try again.",
    noPacks: "You have no sticker packs yet! Reply to any sticker with <code>/kang</code>.",
    myPacksTitle: "Your Sticker Packs ({n}):",
    needReplyDel: "<b>Reply</b> to a sticker from your pack with <code>/delsticker</code>.",
    notYourPack: "⚠️ This sticker does not belong to your pack.",
    delOk: "🗑 Sticker removed from your pack!",
    delFail: "❌ Could not delete",
    langSaved: "✅ Language updated:",
    langTitle: "🌐 <b>Choose your language:</b>",
    themeTitle: "🎨 <b>Choose your default /q theme:</b>\nCurrent: <b>{t}</b>",
    themeSaved: "✅ Default theme saved:",
    needForceJoin: "⚠️ Please join our channel first to use the bot:",
    joinBtn: "📢 Join Channel",
    joinedBtn: "✅ I Joined",
    notJoinedAlert: "Please join the channel first!",
    needReplyInfo: "<b>Reply</b> to any sticker with <code>/packinfo</code>!",
    setTitleUsage: "Usage: <code>/settitle My Cool Pack</code>",
    setTitleOk: "✅ Pack title updated to:",
    cooldown: "⏳ Slow down! Try again in {s}s.",
    banned: "🚫 You are banned from using this bot.",
    newPackReady: "🆕 <b>Fresh pack ready!</b>\nYour next <code>/kang</code> will create <b>Pack #{n}</b>.",
    checkPackText: "📦 <b>{title}</b>\n• Live server count: <b>{count}/{max}</b>\n• Format: <b>{format}</b>\n\n<i>If your app shows fewer, Clear Cache in Telegram settings.</i>",
  },
  hi: {
    label: "🇮🇳 हिन्दी",
    startTitle: "Kang QuoteXBot PRO",
    startBody:
      "• <b>/q</b> — किसी भी मैसेज पर Reply देकर Quote स्टिकर बनाएं\n" +
      "  <i>थीम:</i> <code>/q white</code> • <code>/q blue</code> • <code>/q random</code> • <code>/q r</code> • <code>/q 3</code>\n" +
      "• <b>/kang [इमोजी]</b> — स्टिकर अपने पैक में जोड़ें\n" +
      "• <b>/newpack</b> — नया पैक शुरू करें\n" +
      "• <b>/checkpack</b> — पैक के स्टिकर की संख्या देखें\n" +
      "• <b>/packinfo</b> — स्टिकर पैक की जानकारी देखें\n" +
      "• <b>/settitle नाम</b> — पैक का नाम बदलें\n" +
      "• <b>/theme</b> — डिफ़ॉल्ट थीम सेट करें\n" +
      "• <b>/mypacks</b> — अपने सभी पैक देखें\n" +
      "• <b>/delsticker</b> — पैक से स्टिकर हटाएं\n" +
      "• <b>/lang</b> — भाषा बदलें",
    btnPacks: "📦 मेरे पैक",
    btnTheme: "🎨 थीम",
    btnLang: "🌐 भाषा",
    btnHelp: "❓ थीम लिस्ट",
    btnAddPack: "➕ पैक जोड़ें",
    needReplyQ: "किसी भी मैसेज पर <b>Reply</b> देकर <code>/q</code> लिखें!",
    noTextQ: "इस मैसेज में कोई टेक्स्ट नहीं है।",
    qFailed: "Quote स्टिकर बनाने में समस्या आई",
    qTip: "इस स्टिकर पर /kang Reply दें!",
    qTipBtn: "🔥 Reply /kang",
    needReplyKang: "किसी स्टिकर पर <b>Reply</b> देकर <code>/kang</code> लिखें!",
    needStickerKang: "केवल <b>स्टिकर</b> और <b>/q स्टिकर</b> <code>/kang</code> किए जा सकते हैं।",
    kanging: "⏳ स्टिकर जोड़ा जा रहा है...",
    kangCreated: "✅ <b>नया {format} पैक बन गया!</b>",
    kangAdded: "✅ <b>स्टिकर पैक में जुड़ गया!</b>",
    totalLabel: "कुल स्टिकर",
    emojiLabel: "इमोजी",
    kangFail: "❌ जोड़ा नहीं जा सका",
    startFirst: "पहले बॉट के DM में <b>/start</b> भेजें।",
    noPacks: "अभी आपका कोई पैक नहीं है!",
    myPacksTitle: "आपके स्टिकर पैक ({n}):",
    needReplyDel: "अपने पैक के स्टिकर पर <b>Reply</b> देकर <code>/delsticker</code> लिखें।",
    notYourPack: "⚠️ यह स्टिकर आपके पैक का नहीं है।",
    delOk: "🗑 स्टिकर हटा दिया गया!",
    delFail: "❌ हटाया नहीं जा सका",
    langSaved: "✅ भाषा बदल गई:",
    langTitle: "🌐 <b>अपनी भाषा चुनें:</b>",
    themeTitle: "🎨 <b>अपनी डिफ़ॉल्ट थीम चुनें:</b>\nवर्तमान: <b>{t}</b>",
    themeSaved: "✅ थीम सेट हो गई:",
    needForceJoin: "⚠️ पहले चैनल जॉइन करें:",
    joinBtn: "📢 चैनल जॉइन करें",
    joinedBtn: "✅ जॉइन कर लिया",
    notJoinedAlert: "पहले चैनल जॉइन करें!",
    needReplyInfo: "किसी स्टिकर पर <b>Reply</b> देकर <code>/packinfo</code> लिखें!",
    setTitleUsage: "उपयोग: <code>/settitle नया नाम</code>",
    setTitleOk: "✅ नाम बदल गया:",
    cooldown: "⏳ {s} सेकंड रुककर फिर कोशिश करें।",
    banned: "🚫 आप इस बॉट से बैन हैं।",
    newPackReady: "🆕 <b>नया पैक तैयार है!</b>\nअगले <code>/kang</code> पर <b>Pack #{n}</b> बनेगा।",
    checkPackText: "📦 <b>{title}</b>\n• कुल स्टिकर: <b>{count}/{max}</b>\n• फॉर्मेट: <b>{format}</b>",
  },
  ar: {
    label: "🇸🇦 العربية",
    startTitle: "Kang QuoteXBot PRO",
    startBody:
      "• <b>/q</b> — رد على أي رسالة لصنع ملصق اقتباس\n" +
      "  <i>الألوان:</i> <code>/q white</code> • <code>/q blue</code> • <code>/q random</code> • <code>/q r</code> • <code>/q 3</code>\n" +
      "• <b>/kang [إيموجي]</b> — أضف أي ملصق لحزمتك\n" +
      "• <b>/newpack</b> — إنشاء حزمة جديدة\n" +
      "• <b>/checkpack</b> — فحص عدد الملصقات الفعلي\n" +
      "• <b>/packinfo</b> — معلومات الملصق\n" +
      "• <b>/settitle الاسم</b> — تغيير اسم الحزمة\n" +
      "• <b>/theme</b> — اللون الافتراضي\n" +
      "• <b>/mypacks</b> — عرض كل حزمك\n" +
      "• <b>/delsticker</b> — حذف ملصق\n" +
      "• <b>/lang</b> — تغيير اللغة",
    btnPacks: "📦 حزمي",
    btnTheme: "🎨 اللون",
    btnLang: "🌐 اللغة",
    btnHelp: "❓ الألوان",
    btnAddPack: "➕ إضافة الحزمة",
    needReplyQ: "رد على أي رسالة بـ <code>/q</code>!",
    noTextQ: "لا يوجد نص في هذه الرسالة.",
    qFailed: "فشل إنشاء الاقتباس",
    qTip: "رد على هذا الملصق بـ /kang!",
    qTipBtn: "🔥 Reply /kang",
    needReplyKang: "رد على أي ملصق بـ <code>/kang</code>!",
    needStickerKang: "يمكن إضافة <b>الملصقات</b> وملصقات <b>/q</b> فقط.",
    kanging: "⏳ جاري الإضافة...",
    kangCreated: "✅ <b>تم إنشاء حزمة {format} جديدة!</b>",
    kangAdded: "✅ <b>تمت إضافة الملصق!</b>",
    totalLabel: "الإجمالي",
    emojiLabel: "إيموجي",
    kangFail: "❌ تعذرت الإضافة",
    startFirst: "أرسل <b>/start</b> للبوت في الخاص أولاً.",
    noPacks: "لا توجد لديك حزم بعد!",
    myPacksTitle: "حزمك ({n}):",
    needReplyDel: "رد على ملصق من حزمتك بـ <code>/delsticker</code>.",
    notYourPack: "⚠️ هذا الملصق ليس من حزمتك.",
    delOk: "🗑 تم الحذف!",
    delFail: "❌ تعذر الحذف",
    langSaved: "✅ تم تغيير اللغة:",
    langTitle: "🌐 <b>اختر لغتك:</b>",
    themeTitle: "🎨 <b>اختر اللون الافتراضي:</b>\nالحالي: <b>{t}</b>",
    themeSaved: "✅ تم حفظ اللون:",
    needForceJoin: "⚠️ يرجى الانضمام للقناة أولاً:",
    joinBtn: "📢 انضم للقناة",
    joinedBtn: "✅ انضممت",
    notJoinedAlert: "يرجى الانضمام أولاً!",
    needReplyInfo: "رد على ملصق بـ <code>/packinfo</code>!",
    setTitleUsage: "الاستخدام: <code>/settitle الاسم</code>",
    setTitleOk: "✅ تم التحديث:",
    cooldown: "⏳ انتظر {s} ثانية.",
    banned: "🚫 تم حظرك من استخدام البوت.",
    newPackReady: "🆕 <b>حزمة جديدة جاهزة!</b>\nسيتم إنشاء <b>Pack #{n}</b>.",
    checkPackText: "📦 <b>{title}</b>\n• العدد الفعلي: <b>{count}/{max}</b>\n• الصيغة: <b>{format}</b>",
  },
  es: {
    label: "🇪🇸 Español",
    startTitle: "Kang QuoteXBot PRO",
    startBody:
      "• <b>/q</b> — Responde a un mensaje para crear un sticker\n" +
      "  <i>Temas:</i> <code>/q white</code> • <code>/q blue</code> • <code>/q random</code> • <code>/q r</code> • <code>/q 3</code>\n" +
      "• <b>/kang [emoji]</b> — Añade un sticker a tu pack\n" +
      "• <b>/newpack</b> — Crear un nuevo pack\n" +
      "• <b>/checkpack</b> — Ver cantidad real en el servidor\n" +
      "• <b>/packinfo</b> — Info de cualquier sticker\n" +
      "• <b>/settitle Nombre</b> — Renombrar pack\n" +
      "• <b>/theme</b> — Tema por defecto\n" +
      "• <b>/mypacks</b> — Ver tus packs\n" +
      "• <b>/delsticker</b> — Borrar sticker\n" +
      "• <b>/lang</b> — Cambiar idioma",
    btnPacks: "📦 Mis Packs",
    btnTheme: "🎨 Tema",
    btnLang: "🌐 Idioma",
    btnHelp: "❓ Temas",
    btnAddPack: "➕ Añadir Pack",
    needReplyQ: "¡Responde a un mensaje con <code>/q</code>!",
    noTextQ: "Este mensaje no tiene texto.",
    qFailed: "Error al crear la cita",
    qTip: "¡Responde con /kang!",
    qTipBtn: "🔥 Reply /kang",
    needReplyKang: "¡Responde a un sticker con <code>/kang</code>!",
    needStickerKang: "Solo <b>stickers</b> y citas <b>/q</b>.",
    kanging: "⏳ Añadiendo...",
    kangCreated: "✅ <b>¡Nuevo pack {format} creado!</b>",
    kangAdded: "✅ <b>¡Sticker añadido!</b>",
    totalLabel: "Total",
    emojiLabel: "Emoji",
    kangFail: "❌ Error al añadir",
    startFirst: "Envía <b>/start</b> en privado primero.",
    noPacks: "¡Aún no tienes packs!",
    myPacksTitle: "Tus Packs ({n}):",
    needReplyDel: "Responde con <code>/delsticker</code>.",
    notYourPack: "⚠️ No es de tu pack.",
    delOk: "🗑 ¡Eliminado!",
    delFail: "❌ Error",
    langSaved: "✅ Idioma:",
    langTitle: "🌐 <b>Elige tu idioma:</b>",
    themeTitle: "🎨 <b>Elige tu tema:</b>\nActual: <b>{t}</b>",
    themeSaved: "✅ Tema guardado:",
    needForceJoin: "⚠️ Únete primero al canal:",
    joinBtn: "📢 Unirse",
    joinedBtn: "✅ Ya me uní",
    notJoinedAlert: "¡Únete primero!",
    needReplyInfo: "Responde con <code>/packinfo</code>!",
    setTitleUsage: "Uso: <code>/settitle Nombre</code>",
    setTitleOk: "✅ Actualizado:",
    cooldown: "⏳ Espera {s}s.",
    banned: "🚫 Estás bloqueado.",
    newPackReady: "🆕 <b>Nuevo pack listo!</b>\nPróximo: <b>Pack #{n}</b>.",
    checkPackText: "📦 <b>{title}</b>\n• Total: <b>{count}/{max}</b>\n• Formato: <b>{format}</b>",
  },
  ru: {
    label: "🇷🇺 Русский",
    startTitle: "Kang QuoteXBot PRO",
    startBody:
      "• <b>/q</b> — Ответьте на сообщение для стикера-цитаты\n" +
      "  <i>Темы:</i> <code>/q white</code> • <code>/q blue</code> • <code>/q random</code> • <code>/q r</code> • <code>/q 3</code>\n" +
      "• <b>/kang [эмодзи]</b> — Добавить стикер в свой пак\n" +
      "• <b>/newpack</b> — Начать новый пак\n" +
      "• <b>/checkpack</b> — Проверить число стикеров на сервере\n" +
      "• <b>/packinfo</b> — Информация о стикере\n" +
      "• <b>/settitle Имя</b> — Переименовать пак\n" +
      "• <b>/theme</b> — Тема по умолчанию\n" +
      "• <b>/mypacks</b> — Мои паки\n" +
      "• <b>/delsticker</b> — Удалить стикер\n" +
      "• <b>/lang</b> — Сменить язык",
    btnPacks: "📦 Мои паки",
    btnTheme: "🎨 Тема",
    btnLang: "🌐 Язык",
    btnHelp: "❓ Темы",
    btnAddPack: "➕ Добавить пак",
    needReplyQ: "Ответьте на сообщение командой <code>/q</code>!",
    noTextQ: "Нет текста в сообщении.",
    qFailed: "Ошибка создания цитаты",
    qTip: "Ответьте командой /kang!",
    qTipBtn: "🔥 Reply /kang",
    needReplyKang: "Ответьте на стикер командой <code>/kang</code>!",
    needStickerKang: "Только <b>стикеры</b> и цитаты <b>/q</b>.",
    kanging: "⏳ Добавляем...",
    kangCreated: "✅ <b>Создан новый {format} пак!</b>",
    kangAdded: "✅ <b>Стикер добавлен!</b>",
    totalLabel: "Всего",
    emojiLabel: "Эмодзи",
    kangFail: "❌ Ошибка добавления",
    startFirst: "Сначала отправьте <b>/start</b> в ЛС.",
    noPacks: "У вас пока нет паков!",
    myPacksTitle: "Ваши паки ({n}):",
    needReplyDel: "Ответьте командой <code>/delsticker</code>.",
    notYourPack: "⚠️ Это не ваш пак.",
    delOk: "🗑 Удалено!",
    delFail: "❌ Ошибка",
    langSaved: "✅ Язык обновлён:",
    langTitle: "🌐 <b>Выберите язык:</b>",
    themeTitle: "🎨 <b>Выберите тему:</b>\nТекущая: <b>{t}</b>",
    themeSaved: "✅ Тема сохранена:",
    needForceJoin: "⚠️ Сначала подпишитесь на канал:",
    joinBtn: "📢 Подписаться",
    joinedBtn: "✅ Готово",
    notJoinedAlert: "Сначала подпишитесь!",
    needReplyInfo: "Ответьте командой <code>/packinfo</code>!",
    setTitleUsage: "Пример: <code>/settitle Мой Пак</code>",
    setTitleOk: "✅ Обновлено:",
    cooldown: "⏳ Подождите {s}с.",
    banned: "🚫 Вы заблокированы.",
    newPackReady: "🆕 <b>Новый пак готов!</b>\nСледующий: <b>Pack #{n}</b>.",
    checkPackText: "📦 <b>{title}</b>\n• Всего: <b>{count}/{max}</b>\n• Формат: <b>{format}</b>",
  },
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "GET" && path === "/health") {
      return json({
        ok: true,
        bot: "Kang QuoteXBot Public PRO v3.0",
        languages: Object.keys(LANGS),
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

      await tg(env, "setMyCommands", {
        commands: [
          { command: "start", description: "Start & menu" },
          { command: "q", description: "Reply to message to make Quote sticker" },
          { command: "kang", description: "Reply to sticker to add to your pack" },
          { command: "newpack", description: "Start a fresh new sticker pack" },
          { command: "checkpack", description: "Check live sticker count" },
          { command: "mypacks", description: "View all your sticker packs" },
          { command: "packinfo", description: "Inspect any sticker's pack" },
          { command: "settitle", description: "Rename your active sticker pack" },
          { command: "theme", description: "Choose default /q theme" },
          { command: "lang", description: "Change language (6 languages)" },
          { command: "delsticker", description: "Remove sticker from your pack" },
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

    return new Response("Kang QuoteXBot Public PRO v3.0 is running.", {
      status: 200,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
};

/* ---------------- Update Router ---------------- */

async function handleUpdate(update, env) {
  if (!env.BOT_TOKEN || !env.BOT_KV) return;

  if (update.callback_query) return handleCallback(update.callback_query, env);

  const msg = update.message;
  if (!msg || !msg.chat || !msg.from) return;

  await trackUser(env, msg.from);

  if ((msg.text || msg.caption) && !(msg.text || "").startsWith("/")) {
    await pushChatMsg(env, msg);
  }

  const rawText = (msg.text || msg.caption || "").trim();
  if (!rawText.startsWith("/")) return;

  const firstToken = rawText.split(/\s+/)[0];
  const cmd = firstToken.split("@")[0].toLowerCase();
  const args = rawText.slice(firstToken.length).trim();

  const isOwner = env.OWNER_ID && String(msg.from.id) === String(env.OWNER_ID).trim();
  const lang = await getUserLang(env, msg.from);
  const L = LANGS[lang] || LANGS.en;

  // Ban check
  if (!isOwner && (await env.BOT_KV.get(`ban:${msg.from.id}`))) {
    return tg(env, "sendMessage", { chat_id: msg.chat.id, text: L.banned });
  }

  // Force-Join check
  if (!isOwner && ["/q", "/kang", "/newpack", "/checkpack", "/mypacks", "/packinfo", "/settitle"].includes(cmd)) {
    const ok = await checkForceJoin(env, msg.from.id, msg.chat.id, lang);
    if (!ok) return;
  }

  // Anti-spam cooldown on heavy actions
  if (!isOwner && ["/q", "/kang"].includes(cmd)) {
    const wait = await checkCooldown(env, msg.from.id);
    if (wait > 0) {
      return tg(env, "sendMessage", {
        chat_id: msg.chat.id,
        reply_to_message_id: msg.message_id,
        text: L.cooldown.replace("{s}", wait),
      });
    }
  }

  if (cmd === "/start" || cmd === "/help") return sendStartMenu(env, msg, lang);
  if (cmd === "/lang") return sendLangMenu(env, msg.chat.id, lang, msg.message_id);
  if (cmd === "/theme") return sendThemeMenu(env, msg.chat.id, msg.from.id, lang, msg.message_id);
  if (cmd === "/q") return handleQuote(env, msg, args, lang);
  if (cmd === "/kang") return handleKang(env, msg, args, lang);
  if (cmd === "/newpack") return handleNewPack(env, msg, lang);
  if (cmd === "/checkpack") return handleCheckPack(env, msg, lang);
  if (cmd === "/mypacks") return sendMyPacks(env, msg.chat.id, msg.from.id, lang, msg.message_id);
  if (cmd === "/packinfo") return handlePackInfo(env, msg, lang);
  if (cmd === "/settitle") return handleSetTitle(env, msg, args, lang);
  if (cmd === "/delsticker") return handleDeleteSticker(env, msg, lang);

  // Owner commands
  if (isOwner) {
    if (cmd === "/admin") return handleAdmin(env, msg);
    if (cmd === "/users") return handleUsers(env, msg.chat.id, 0);
    if (cmd === "/ban") return handleBan(env, msg, args, true);
    if (cmd === "/unban") return handleBan(env, msg, args, false);
    if (cmd === "/setforce") return handleSetForce(env, msg, args);
    if (cmd === "/setpromo") return handleSetPromo(env, msg, args);
  }
}

/* ---------------- Menus ---------------- */

async function sendStartMenu(env, msg, lang) {
  const L = LANGS[lang] || LANGS.en;
  const rows = [
    [btn(L.btnPacks, "mypacks", "primary"), btn(L.btnTheme, "theme_menu", "success")],
    [btn(L.btnLang, "lang_menu", "primary"), btn(L.btnHelp, "help_themes", "primary")],
  ];
  const promo = await getJSON(env, "promo_btn");
  if (promo?.text && promo?.url) {
    rows.push([{ text: promo.text, url: promo.url, style: "success" }]);
  }

  await tg(env, "sendMessage", {
    chat_id: msg.chat.id,
    text: `🎨 <b>${L.startTitle}</b>\n\n${L.startBody}`,
    parse_mode: "HTML",
    reply_markup: inlineKb(rows),
  });
}

async function sendLangMenu(env, chatId, currentLang, replyTo) {
  const L = LANGS[currentLang] || LANGS.en;
  await tg(env, "sendMessage", {
    chat_id: chatId,
    reply_to_message_id: replyTo || undefined,
    text: L.langTitle,
    parse_mode: "HTML",
    reply_markup: inlineKb([
      [btn(LANGS.bn.label, "setlang:bn", currentLang === "bn" ? "success" : "primary"), btn(LANGS.en.label, "setlang:en", currentLang === "en" ? "success" : "primary")],
      [btn(LANGS.hi.label, "setlang:hi", currentLang === "hi" ? "success" : "primary"), btn(LANGS.ar.label, "setlang:ar", currentLang === "ar" ? "success" : "primary")],
      [btn(LANGS.es.label, "setlang:es", currentLang === "es" ? "success" : "primary"), btn(LANGS.ru.label, "setlang:ru", currentLang === "ru" ? "success" : "primary")],
    ]),
  });
}

async function sendThemeMenu(env, chatId, userId, lang, replyTo) {
  const L = LANGS[lang] || LANGS.en;
  const current = (await env.BOT_KV.get(`theme:${userId}`)) || "dark";
  const keys = ["dark", "white", "blue", "red", "green", "purple", "pink", "gold", "cyber"];
  const rows = [];
  for (let i = 0; i < keys.length; i += 3) {
    rows.push(
      keys.slice(i, i + 3).map((k) => btn(k.toUpperCase(), `settheme:${k}`, current === k ? "success" : "primary"))
    );
  }
  await tg(env, "sendMessage", {
    chat_id: chatId,
    reply_to_message_id: replyTo || undefined,
    text: L.themeTitle.replace("{t}", current.toUpperCase()),
    parse_mode: "HTML",
    reply_markup: inlineKb(rows),
  });
}

/* ---------------- Quote Engine ---------------- */

async function handleQuote(env, msg, args, lang) {
  const L = LANGS[lang] || LANGS.en;
  const target = msg.reply_to_message;
  if (!target) {
    return tg(env, "sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: L.needReplyQ, parse_mode: "HTML" });
  }

  const baseText = target.text || target.caption || "";
  if (!baseText.trim()) {
    return tg(env, "sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: L.noTextQ, parse_mode: "HTML" });
  }

  const savedTheme = (await env.BOT_KV.get(`theme:${msg.from.id}`)) || "dark";
  let bgColor = THEMES[savedTheme] || THEMES.dark;
  let includeReply = false;
  let count = 1;

  for (const t of args.toLowerCase().split(/\s+/).filter(Boolean)) {
    if (t === "random" || t === "rand") {
      const vals = Object.values(THEMES);
      bgColor = vals[Math.floor(Math.random() * vals.length)];
    } else if (THEMES[t]) {
      bgColor = THEMES[t];
    } else if (t === "r" || t === "reply") {
      includeReply = true;
    } else if (/^[1-5]$/.test(t)) {
      count = Number(t);
    } else if (/^#[0-9a-f]{6}$/i.test(t)) {
      bgColor = t;
    }
  }

  const quoteMsgs = [];
  if (count > 1) {
    const cached = (await getJSON(env, `ch:${msg.chat.id}`)) || [];
    const idx = cached.findIndex((m) => m.id === target.message_id);
    if (idx !== -1) {
      for (const cm of cached.slice(idx, idx + count)) {
        quoteMsgs.push({
          entities: [],
          avatar: true,
          from: { id: cm.uid, name: cm.name },
          text: cm.text.slice(0, 400),
          replyMessage: {},
        });
      }
    }
  }

  if (!quoteMsgs.length) {
    const sender = target.from || target.sender_chat || { id: 1, first_name: "Unknown" };
    const mObj = {
      entities: [],
      avatar: true,
      from: { id: Number(sender.id || target.chat.id || 1), name: displayName(sender) },
      text: baseText.slice(0, 500),
      replyMessage: {},
    };
    if (includeReply && target.reply_to_message) {
      const rm = target.reply_to_message;
      mObj.replyMessage = {
        name: displayName(rm.from || rm.sender_chat),
        text: (rm.text || rm.caption || "[Media]").slice(0, 120),
        entities: [],
      };
    }
    if (target.from?.id) {
      const avatarUrl = await getUserAvatarUrl(env, target.from.id);
      if (avatarUrl) mObj.from.photo = { url: avatarUrl };
    }
    quoteMsgs.push(mObj);
  }

  const payload = {
    type: "quote",
    format: "webp",
    backgroundColor: bgColor,
    width: 512,
    height: 768,
    scale: 2,
    messages: quoteMsgs,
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
        lastErr = `HTTP ${qRes.status}`;
        continue;
      }
      const qJson = await qRes.json();
      const b64 = qJson?.result?.image;
      if (!qJson?.ok || !b64) {
        lastErr = "Empty image";
        continue;
      }
      stickerBytes = base64ToBytes(b64);
      break;
    } catch (e) {
      lastErr = e?.message || "Fetch error";
    }
  }

  if (!stickerBytes) {
    return tg(env, "sendMessage", {
      chat_id: msg.chat.id,
      reply_to_message_id: msg.message_id,
      text: `⚠️ ${L.qFailed} (${esc(lastErr)}).`,
      parse_mode: "HTML",
    });
  }

  const form = new FormData();
  form.append("chat_id", String(msg.chat.id));
  form.append("reply_to_message_id", String(msg.message_id));
  form.append("sticker", new Blob([stickerBytes], { type: "image/webp" }), "quote.webp");
  form.append("reply_markup", JSON.stringify(inlineKb([[btn(L.qTipBtn, "kang_tip", "primary")]])));

  const sentRes = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendSticker`, {
    method: "POST",
    body: form,
  });
  const sentJson = await sentRes.json().catch(() => ({ ok: false }));

  if (sentJson.ok) await incStat(env, "quotes");
  else {
    await tg(env, "sendMessage", {
      chat_id: msg.chat.id,
      reply_to_message_id: msg.message_id,
      text: `❌ ${esc(sentJson.description || "Send sticker failed")}`,
      parse_mode: "HTML",
    });
  }
}

/* ---------------- Kang Engine ---------------- */

async function handleKang(env, msg, args, lang) {
  const L = LANGS[lang] || LANGS.en;
  const target = msg.reply_to_message;
  if (!target) {
    return tg(env, "sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: L.needReplyKang, parse_mode: "HTML" });
  }
  const st = target.sticker;
  if (!st) {
    return tg(env, "sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: L.needStickerKang, parse_mode: "HTML" });
  }

  const botInfo = await getBotInfo(env);
  if (!botInfo?.username) return;

  const user = msg.from;
  const userId = user.id;
  const format = st.is_animated ? "animated" : st.is_video ? "video" : "static";
  const maxPerPack = format === "animated" ? MAX_ANIMATED_PACK : format === "video" ? MAX_VIDEO_PACK : MAX_STATIC_PACK;
  const emojis = extractEmojis(args);
  const emojiList = emojis.length ? emojis : [extractEmoji(st.emoji) || "🔥"];

  const statusMsg = await tg(env, "sendMessage", {
    chat_id: msg.chat.id,
    reply_to_message_id: msg.message_id,
    text: L.kanging,
  });

  const userPacks = await getUserPacks(env, userId);
  const botUsername = botInfo.username;
  let packNum = userPacks.counts?.[format] || 1;
  let packName = "";
  let packTitle = "";

  const inputSticker = {
    sticker: st.file_id,
    format,
    emoji_list: emojiList.slice(0, 20),
  };

  let createdNew = false;
  let success = false;
  let lastError = "";
  let totalInPack = 1;

  for (let attempt = 0; attempt < 8; attempt++) {
    packName = attempt === 7
      ? buildPackName(format, userId, `${packNum}_${Date.now().toString(36).slice(-4)}`, botUsername)
      : buildPackName(format, userId, packNum, botUsername);
    packTitle = buildPackTitle(user, format, packNum);

    const existing = await tg(env, "getStickerSet", { name: packName });
    if (existing.ok && existing.result) {
      const currentLen = existing.result.stickers?.length || 0;
      if (currentLen >= maxPerPack) {
        packNum += 1;
        continue;
      }
      const addRes = await tg(env, "addStickerToSet", { user_id: userId, name: packName, sticker: inputSticker });
      if (addRes.ok) {
        totalInPack = currentLen + 1;
        packTitle = existing.result.title || packTitle;
        success = true;
        break;
      }
      lastError = addRes.description || "addStickerToSet failed";
      if (/STICKERSET_TOO_FULL|STICKERS_TOO_MUCH|STICKERSET_INVALID|occupied|already taken/i.test(lastError)) {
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
        totalInPack = 1;
        success = true;
        break;
      }
      lastError = createRes.description || "createNewStickerSet failed";
      if (/STICKERSET_INVALID|occupied|already taken/i.test(lastError)) {
        packNum += 1;
        continue;
      }
      break;
    }
  }

  if (!success) {
    const hint = /bot was blocked|USER_ID_INVALID|Forbidden/i.test(lastError) ? `\n\n<i>${L.startFirst}</i>` : "";
    return editMsg(env, msg.chat.id, statusMsg.result?.message_id, `${L.kangFail}: <code>${esc(lastError)}</code>${hint}`);
  }

  userPacks.counts = userPacks.counts || {};
  userPacks.counts[format] = packNum;
  userPacks.list = userPacks.list || [];
  const idx = userPacks.list.findIndex((p) => p.name === packName);
  if (idx >= 0) userPacks.list[idx].title = packTitle;
  else userPacks.list.unshift({ name: packName, title: packTitle, format, num: packNum });
  await setJSON(env, `packs:${userId}`, userPacks);

  await incStat(env, "kangs");
  if (createdNew) await incStat(env, "packs");

  const packUrl = `https://t.me/addstickers/${packName}`;
  const formatLabel = format === "animated" ? "Animated" : format === "video" ? "Video" : "Static";
  const head = (createdNew ? L.kangCreated : L.kangAdded).replace("{format}", formatLabel);

  const kbRows = [
    [{ text: L.btnAddPack, url: packUrl, style: "success" }],
    [btn(L.btnPacks, "mypacks", "primary")],
  ];

  await editMsg(
    env,
    msg.chat.id,
    statusMsg.result?.message_id,
    `${head}\n📦 <b>${esc(packTitle)}</b>\n${L.totalLabel}: <b>${totalInPack}/${maxPerPack}</b> • ${L.emojiLabel}: ${emojiList.join(" ")}`,
    inlineKb(kbRows)
  );
}

/* ---------------- Pack Management Commands ---------------- */

async function handleNewPack(env, msg, lang) {
  const L = LANGS[lang] || LANGS.en;
  const userPacks = await getUserPacks(env, msg.from.id);
  userPacks.counts = userPacks.counts || {};
  const next = (userPacks.counts.static || 0) + 1;
  userPacks.counts.static = next;
  await setJSON(env, `packs:${msg.from.id}`, userPacks);
  await tg(env, "sendMessage", {
    chat_id: msg.chat.id,
    reply_to_message_id: msg.message_id,
    text: L.newPackReady.replace("{n}", next),
    parse_mode: "HTML",
  });
}

async function handleCheckPack(env, msg, lang) {
  const L = LANGS[lang] || LANGS.en;
  const userPacks = await getUserPacks(env, msg.from.id);
  const latest = (userPacks.list || [])[0];
  if (!latest) {
    return tg(env, "sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: L.noPacks, parse_mode: "HTML" });
  }
  const set = await tg(env, "getStickerSet", { name: latest.name });
  if (!set.ok || !set.result) {
    return tg(env, "sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: L.noPacks, parse_mode: "HTML" });
  }
  const max = latest.format === "animated" ? MAX_ANIMATED_PACK : latest.format === "video" ? MAX_VIDEO_PACK : MAX_STATIC_PACK;
  const text = L.checkPackText
    .replace("{title}", esc(set.result.title))
    .replace("{count}", set.result.stickers?.length || 0)
    .replace("{max}", max)
    .replace("{format}", latest.format);
  await tg(env, "sendMessage", {
    chat_id: msg.chat.id,
    reply_to_message_id: msg.message_id,
    text,
    parse_mode: "HTML",
    reply_markup: inlineKb([[{ text: L.btnAddPack, url: `https://t.me/addstickers/${latest.name}`, style: "success" }]]),
  });
}

async function sendMyPacks(env, chatId, userId, lang, replyTo) {
  const L = LANGS[lang] || LANGS.en;
  const userPacks = await getUserPacks(env, userId);
  const list = userPacks.list || [];
  if (!list.length) {
    return tg(env, "sendMessage", { chat_id: chatId, reply_to_message_id: replyTo || undefined, text: L.noPacks, parse_mode: "HTML" });
  }
  const rows = list.slice(0, 12).map((p) => [
    { text: `📦 ${p.title} (${p.format})`, url: `https://t.me/addstickers/${p.name}`, style: "primary" },
  ]);
  await tg(env, "sendMessage", {
    chat_id: chatId,
    reply_to_message_id: replyTo || undefined,
    text: `<b>${L.myPacksTitle.replace("{n}", list.length)}</b>`,
    parse_mode: "HTML",
    reply_markup: inlineKb(rows),
  });
}

async function handlePackInfo(env, msg, lang) {
  const L = LANGS[lang] || LANGS.en;
  const st = msg.reply_to_message?.sticker;
  if (!st) {
    return tg(env, "sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: L.needReplyInfo, parse_mode: "HTML" });
  }
  const format = st.is_animated ? "Animated (TGS)" : st.is_video ? "Video (WEBM)" : "Static (WEBP)";
  const kb = st.set_name
    ? inlineKb([[{ text: L.btnAddPack, url: `https://t.me/addstickers/${st.set_name}`, style: "success" }]])
    : undefined;
  await tg(env, "sendMessage", {
    chat_id: msg.chat.id,
    reply_to_message_id: msg.message_id,
    text: `🔎 <b>Sticker Info</b>\n• Format: <b>${format}</b>\n• Size: <b>${st.width}×${st.height}</b>\n• Emoji: ${st.emoji || "—"}\n• Pack: <code>${esc(st.set_name || "None")}</code>`,
    parse_mode: "HTML",
    reply_markup: kb,
  });
}

async function handleSetTitle(env, msg, args, lang) {
  const L = LANGS[lang] || LANGS.en;
  const newTitle = args.trim().slice(0, 64);
  if (!newTitle) {
    return tg(env, "sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: L.setTitleUsage, parse_mode: "HTML" });
  }
  const userPacks = await getUserPacks(env, msg.from.id);
  const target = (userPacks.list || [])[0];
  if (!target) {
    return tg(env, "sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: L.noPacks, parse_mode: "HTML" });
  }
  const res = await tg(env, "setStickerSetTitle", { name: target.name, title: newTitle });
  if (res.ok) {
    target.title = newTitle;
    await setJSON(env, `packs:${msg.from.id}`, userPacks);
    await tg(env, "sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: `${L.setTitleOk} <b>${esc(newTitle)}</b>`, parse_mode: "HTML" });
  } else {
    await tg(env, "sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: `❌ ${esc(res.description || "Error")}`, parse_mode: "HTML" });
  }
}

async function handleDeleteSticker(env, msg, lang) {
  const L = LANGS[lang] || LANGS.en;
  const st = msg.reply_to_message?.sticker;
  if (!st) {
    return tg(env, "sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: L.needReplyDel, parse_mode: "HTML" });
  }
  const userPacks = await getUserPacks(env, msg.from.id);
  if (!(userPacks.list || []).some((p) => p.name === st.set_name)) {
    return tg(env, "sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: L.notYourPack });
  }
  const res = await tg(env, "deleteStickerFromSet", { sticker: st.file_id });
  await tg(env, "sendMessage", {
    chat_id: msg.chat.id,
    reply_to_message_id: msg.message_id,
    text: res.ok ? L.delOk : `${L.delFail}: ${esc(res.description || "Error")}`,
    parse_mode: "HTML",
  });
}

/* ---------------- Owner Admin Panel ---------------- */

async function handleAdmin(env, msg) {
  const stats = (await getJSON(env, "stats")) || {};
  const forceCh = (await env.BOT_KV.get("force_channel")) || "OFF";
  const promo = await getJSON(env, "promo_btn");
  await tg(env, "sendMessage", {
    chat_id: msg.chat.id,
    text:
      `📊 <b>Admin Panel (PRO v3.0)</b>\n\n` +
      `👥 Users: <b>${stats.users || 0}</b>\n` +
      `💬 Quotes: <b>${stats.quotes || 0}</b>\n` +
      `🔥 Kangs: <b>${stats.kangs || 0}</b>\n` +
      `📦 Packs: <b>${stats.packs || 0}</b>\n` +
      `🔒 Force-Join: <code>${esc(forceCh)}</code>\n` +
      `📢 Promo Btn: <code>${esc(promo?.text || "OFF")}</code>\n\n` +
      `<b>Commands:</b>\n` +
      `<code>/setforce @channel</code> | <code>/setforce off</code>\n` +
      `<code>/setpromo Join Channel | https://t.me/channel</code> | <code>/setpromo off</code>\n` +
      `<code>/users</code> | <code>/ban USER_ID</code> | <code>/unban USER_ID</code>`,
    parse_mode: "HTML",
    reply_markup: inlineKb([[btn("👥 সাম্প্রতিক ইউজার লিস্ট", "users_page:0", "primary")]]),
  });
}

async function handleUsers(env, chatId, page = 0, editMsgId = null) {
  const list = (await getJSON(env, "users:recent")) || [];
  const perPage = 15;
  const totalPages = Math.max(1, Math.ceil(list.length / perPage));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const slice = list.slice(safePage * perPage, safePage * perPage + perPage);

  if (!slice.length) {
    const emptyText = "👥 এখনো নতুন কোনো ইউজারের তথ্য রেকর্ড হয়নি। নতুন কেউ বট ব্যবহার করলেই এখানে দেখাবে!";
    if (editMsgId) return editMsg(env, chatId, editMsgId, emptyText);
    return tg(env, "sendMessage", { chat_id: chatId, text: emptyText });
  }

  const lines = slice.map((u, i) => {
    const num = safePage * perPage + i + 1;
    const uname = u.username ? ` (@${esc(u.username)})` : "";
    const langTag = u.lang ? ` [${esc(u.lang)}]` : "";
    const dt = u.joinedAt ? new Date(u.joinedAt).toISOString().slice(0, 10) : "";
    return `${num}. <a href="tg://user?id=${u.id}">${esc(u.name || "User")}</a>${uname}${langTag}\n   🆔 <code>${u.id}</code>${dt ? ` • ${dt}` : ""}`;
  });

  const text =
    `👥 <b>সাম্প্রতিক ইউজার (${list.length}জন) — পেজ ${safePage + 1}/${totalPages}</b>\n\n` +
    lines.join("\n");

  const nav = [];
  if (safePage > 0) nav.push(btn("⬅️ আগের", `users_page:${safePage - 1}`, "primary"));
  if (safePage < totalPages - 1) nav.push(btn("পরের ➡️", `users_page:${safePage + 1}`, "primary"));
  const kb = nav.length ? inlineKb([nav]) : undefined;

  if (editMsgId) return editMsg(env, chatId, editMsgId, text, kb);
  return tg(env, "sendMessage", { chat_id: chatId, text, parse_mode: "HTML", reply_markup: kb });
}

async function handleBan(env, msg, args, ban) {
  const uid = args.trim().split(/\s+/)[0];
  if (!uid || !/^\d+$/.test(uid)) {
    return tg(env, "sendMessage", { chat_id: msg.chat.id, text: `ব্যবহার: <code>${ban ? "/ban" : "/unban"} USER_ID</code>`, parse_mode: "HTML" });
  }
  if (ban) await env.BOT_KV.put(`ban:${uid}`, "1");
  else await env.BOT_KV.delete(`ban:${uid}`);
  await tg(env, "sendMessage", {
    chat_id: msg.chat.id,
    text: ban ? `🚫 User <code>${uid}</code> banned.` : `✅ User <code>${uid}</code> unbanned.`,
    parse_mode: "HTML",
  });
}

async function handleSetForce(env, msg, args) {
  const v = args.trim();
  if (!v || v.toLowerCase() === "off") {
    await env.BOT_KV.delete("force_channel");
    return tg(env, "sendMessage", { chat_id: msg.chat.id, text: "✅ Force-Join OFF." });
  }
  await env.BOT_KV.put("force_channel", v);
  await tg(env, "sendMessage", { chat_id: msg.chat.id, text: `🔒 Force-Join ON: <code>${esc(v)}</code>`, parse_mode: "HTML" });
}

async function handleSetPromo(env, msg, args) {
  const v = args.trim();
  if (!v || v.toLowerCase() === "off") {
    await env.BOT_KV.delete("promo_btn");
    return tg(env, "sendMessage", { chat_id: msg.chat.id, text: "✅ Promo button OFF." });
  }
  const parts = v.split("|");
  if (parts.length < 2 || !/^https?:\/\//i.test(parts[1].trim())) {
    return tg(env, "sendMessage", {
      chat_id: msg.chat.id,
      text: "ব্যবহার: <code>/setpromo Updates | https://t.me/YourChannel</code>",
      parse_mode: "HTML",
    });
  }
  await setJSON(env, "promo_btn", { text: parts[0].trim(), url: parts[1].trim() });
  await tg(env, "sendMessage", {
    chat_id: msg.chat.id,
    text: `✅ Promo button set: <b>${esc(parts[0].trim())}</b>`,
    parse_mode: "HTML",
  });
}

async function checkForceJoin(env, userId, chatId, lang) {
  const forceCh = await env.BOT_KV.get("force_channel");
  if (!forceCh) return true;
  const member = await tg(env, "getChatMember", { chat_id: forceCh, user_id: userId });
  if (["creator", "administrator", "member", "restricted"].includes(member?.result?.status)) return true;

  const L = LANGS[lang] || LANGS.en;
  const url = forceCh.startsWith("@") ? `https://t.me/${forceCh.slice(1)}` : null;
  const rows = [];
  if (url) rows.push([{ text: L.joinBtn, url, style: "primary" }]);
  rows.push([btn(L.joinedBtn, "check_join", "success")]);
  await tg(env, "sendMessage", { chat_id: chatId, text: L.needForceJoin, reply_markup: inlineKb(rows) });
  return false;
}

/* ---------------- Callbacks ---------------- */

async function handleCallback(cq, env) {
  const data = cq.data || "";
  const userId = cq.from?.id;
  const chatId = cq.message?.chat?.id || userId;
  const lang = await getUserLang(env, cq.from);
  const L = LANGS[lang] || LANGS.en;

  if (data === "kang_tip") {
    return tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: L.qTip, show_alert: true });
  }

  if (data === "check_join") {
    const forceCh = await env.BOT_KV.get("force_channel");
    if (!forceCh) return tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "OK" });
    const m = await tg(env, "getChatMember", { chat_id: forceCh, user_id: userId });
    if (["creator", "administrator", "member", "restricted"].includes(m?.result?.status)) {
      await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "✅ Verified!" });
      await tg(env, "deleteMessage", { chat_id: chatId, message_id: cq.message.message_id });
    } else {
      await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: L.notJoinedAlert, show_alert: true });
    }
    return;
  }

  await tg(env, "answerCallbackQuery", { callback_query_id: cq.id });

  if (data.startsWith("users_page:")) {
    if (!env.OWNER_ID || String(userId) !== String(env.OWNER_ID).trim()) return;
    const pNum = Number(data.slice(11)) || 0;
    return handleUsers(env, chatId, pNum, cq.message?.message_id);
  }

  if (data === "mypacks") return sendMyPacks(env, chatId, userId, lang);
  if (data === "lang_menu") return sendLangMenu(env, chatId, lang);
  if (data === "theme_menu") return sendThemeMenu(env, chatId, userId, lang);

  if (data.startsWith("setlang:")) {
    const nl = data.slice(8);
    if (LANGS[nl]) {
      await env.BOT_KV.put(`lang:${userId}`, nl);
      await editMsg(env, chatId, cq.message?.message_id, `${LANGS[nl].langSaved} <b>${LANGS[nl].label}</b>`);
    }
    return;
  }

  if (data.startsWith("settheme:")) {
    const t = data.slice(9);
    if (THEMES[t]) {
      await env.BOT_KV.put(`theme:${userId}`, t);
      await editMsg(env, chatId, cq.message?.message_id, `${L.themeSaved} <b>${t.toUpperCase()}</b>`);
    }
    return;
  }

  if (data === "help_themes") {
    const list = Object.keys(THEMES).map((k) => `<code>/q ${k}</code>`).join(" • ");
    await tg(env, "sendMessage", {
      chat_id: chatId,
      text: `🎨 <b>Themes:</b>\n${list} • <code>/q random</code>\n\n<b>Extras:</b>\n<code>/q r</code> (reply preview) • <code>/q 2</code>–<code>5</code> (multi-msg) • <code>/q #22223b</code>`,
      parse_mode: "HTML",
    });
  }
}

/* ---------------- Helpers ---------------- */

async function checkCooldown(env, userId) {
  const key = `cd:${userId}`;
  const last = Number((await env.BOT_KV.get(key)) || 0);
  const now = Date.now();
  if (now - last < COOLDOWN_MS) {
    return Math.ceil((COOLDOWN_MS - (now - last)) / 1000);
  }
  await env.BOT_KV.put(key, String(now), { expirationTtl: 60 });
  return 0;
}

async function getUserLang(env, user) {
  const saved = await env.BOT_KV.get(`lang:${user.id}`);
  if (saved && LANGS[saved]) return saved;
  const code = String(user.language_code || "").toLowerCase().slice(0, 2);
  if (LANGS[code]) return code;
  return "en";
}

async function pushChatMsg(env, msg) {
  const key = `ch:${msg.chat.id}`;
  const list = (await getJSON(env, key)) || [];
  list.push({
    id: msg.message_id,
    uid: Number(msg.from.id),
    name: displayName(msg.from),
    text: (msg.text || msg.caption || "").slice(0, 400),
  });
  await setJSON(env, key, list.slice(-RECENT_CHAT_MSGS), 60 * 60 * 6);
}

function buildPackName(format, userId, num, botUsername) {
  const prefix = format === "animated" ? "a" : format === "video" ? "v" : "s";
  return `${prefix}${userId}_p${num}_by_${botUsername}`.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 64);
}

function buildPackTitle(user, format, num) {
  const name = (user.first_name || "User").slice(0, 28);
  const tag = format === "animated" ? "Anim" : format === "video" ? "Video" : "Pack";
  return `${name}'s ${tag} #${num}`.slice(0, 64);
}

function extractEmojis(str) {
  if (!str) return [];
  const matches = str.match(/(\p{Extended_Pictographic}|\p{Emoji_Presentation})/gu);
  return matches ? [...new Set(matches)] : [];
}

function extractEmoji(str) {
  return extractEmojis(str)[0] || "";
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
  const existing = await env.BOT_KV.get(key);
  const info = {
    id: user.id,
    name: displayName(user).slice(0, 40),
    username: user.username || "",
    lang: String(user.language_code || "").toLowerCase().slice(0, 2) || "",
    joinedAt: Date.now(),
  };

  if (!existing) {
    await setJSON(env, key, info);
    await incStat(env, "users");
    const recent = (await getJSON(env, "users:recent")) || [];
    const filtered = recent.filter((x) => String(x.id) !== String(user.id));
    filtered.unshift(info);
    await setJSON(env, "users:recent", filtered.slice(0, 100));
  } else if (existing === "1") {
    // Upgrade legacy record into users:recent once
    await setJSON(env, key, info);
    const recent = (await getJSON(env, "users:recent")) || [];
    if (!recent.some((x) => String(x.id) === String(user.id))) {
      recent.unshift(info);
      await setJSON(env, "users:recent", recent.slice(0, 100));
    }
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
