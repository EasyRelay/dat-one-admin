import { useSyncExternalStore } from 'react';

/**
 * Explanations on the VPN pages in English or Uzbek (owner 2026-12-18: many
 * people in the team read Uzbek only). Only the help texts are translated —
 * menu names, buttons and data stay as they are. The choice is kept per
 * browser (localStorage) and switched at the top of the VPN page.
 */
export type VpnLang = 'en' | 'uz';

const KEY = 'easyvpn:lang';
const listeners = new Set<() => void>();

function read(): VpnLang {
  try {
    return localStorage.getItem(KEY) === 'uz' ? 'uz' : 'en';
  } catch {
    return 'en';
  }
}

export function setVpnLang(lang: VpnLang): void {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // private mode: the choice lasts until reload
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useVpnLang(): VpnLang {
  return useSyncExternalStore(subscribe, read, () => 'en');
}

const EN = {
  // ---- section hints (under the title) and help (the ? next to it) ----
  'hint.overview': 'State, changes and problems at a glance',
  'help.overview':
    'The whole VPN at a glance: what runs now, what changed in the last 14 days and what needs a look. Every number and every problem opens the page that deals with it.',
  'hint.access': 'Each account with all its offices and IPs',
  'help.access':
    'Everyone who uses the VPN, one row per account. Press + to see its offices: an account can own several IPs and be a member of other offices. Routes: what goes through this person\'s VPN. Block: the VPN is off for this person only — offices, IPs and payments stay. Give: let someone in without paying (a free office). Cancel: close an office that is still waiting for an IP.',
  'hint.offices': 'Every office: one IP, its people, billing',
  'help.offices':
    'An office is one US IP for one company: the owner pays for it (or support gives it free) and adds as many people as they like. The plan (3, 5 or 10) is how many of them can use the VPN at the same time. Hover a ? or a status to see what it means.',
  'hint.connected': 'Whose VPN is on right now, on which device',
  'help.connected':
    'Every account whose VPN is on now and the device holding it: the app (Easy DAT Pro and LogistVPN count as two devices, even in one Chrome), its address and browser, since when, and the last minute check. One account runs the VPN on one device. Disconnect frees it at once, so another device can switch on; on the old device the VPN turns off within a minute and the person can switch it on again. A row whose check went silent is an app that was closed: it frees itself 3 minutes after the last check.',
  'hint.logistvpn': 'The product in numbers',
  'help.logistvpn':
    'LogistVPN (or Easy DAT Pro) in numbers: users, running offices, who pays, who is on the free month and who waits for an IP.',
  'hint.ips': 'Proxies, states, accounts',
  'help.ips':
    'Every IP bought from CatProxies: in use, free, resting (7 days after it was taken back) or broken. Actions ▾ on a row says what each action does.',
  'hint.buy': 'New US IPs from CatProxies: by hand, Telegram or automatic',
  'help.buy':
    'Buy new IPs from CatProxies: by hand, with a Telegram approval, or automatically when free IPs run low. Buying spends money from the CatProxies balance.',
  'hint.renewals': 'IPs ending, approvals',
  'help.renewals': 'IPs whose CatProxies term ends soon. 3 days before the end the server writes to Telegram. IPs in use renew by themselves 1 day before; the rest are asked about there. An IP that is not renewed in time is lost for good.',
  'ren.auto': 'IPs that do not renew by themselves are asked about in Telegram.',
  'hint.prices': 'Six monthly prices',
  'help.prices':
    'The monthly price of each plan (3, 5 or 10 people online at the same time) for Easy DAT Pro VPN and LogistVPN. A new price applies to new buyers; people already paying keep theirs.',
  'hint.promo': 'One-time VPN discounts',
  'help.promo':
    'Promo codes for advertisers: a one-time discount on the first VPN payment, for one product. Shows who bought with each code.',
  'hint.traffic': 'Per day and per account',
  'help.traffic':
    'How much traffic went through the VPN, per day and per account. Works only with a gateway server (empty in direct mode).',
  'hint.domains': 'What goes through the VPN',
  'help.domains':
    'Sites the DAT pages call. Ticked ones go through the VPN for accounts set to "DAT only".',

  // ---- offices: columns and statuses ----
  'col.seats': 'People in the office (any number), then how many are online now out of the plan. "+1" = a token sent but not used yet. Hover for the names.',
  'col.status': 'Hover a status to see what it means.',
  'col.card':
    '"card on file" = a card is saved in Stripe and the next payment is taken by itself. "no card" = it stops at the end date unless the owner adds one. "—" = free from support (or the server is older than 1.56).',
  'col.ends':
    'Free month: the day it ends. Paid: the next payment day (or the last day, when cancelled). Free from support: its end, or "no end". Shown in this computer\'s time; hover for how long is left.',
  'status.trialing':
    'Free first month. If a card was added, the first payment is taken when it ends; if not, the office stops then.',
  'status.active': 'Paid (or free from support) and working.',
  'status.grace': 'The card was declined. The VPN still works for 1 day while Stripe retries, then it stops.',
  'status.suspended': 'Not paid: the VPN is off and the unpaid bill is cancelled. The same IP is held 7 days: if the owner adds a card in that time, a new month starts at once. After that the office ends.',
  'status.ended': 'Over, nobody uses it. If the customer asks, find its old IP on the IP pool page and give it back: the office opens again.',
  'status.cancelling':
    'The owner pressed "Cancel subscription": it keeps working until this day, then ends. Nothing more is charged.',

  // ---- end office window ----
  'end.tip': 'Stop this office now (asks what to do with its IP)',
  'end.intro': 'This happens at once:',
  'end.members': 'the owner and every member ({n}) lose the VPN on this IP;',
  'end.card': 'its Stripe subscription is cancelled: no more charges;',
  'end.nocard': 'nothing is charged (no card on this office);',
  'end.noBack': 'the owner cannot open it again and starts a new one. You can bring it back while its IP is still ours: give the IP back on the IP pool page.',
  'end.membersNoIp': 'the owner and every member ({n}) stop waiting: this office never gets an IP;',
  'end.noIp': 'This office has no IP yet, so there is no IP to rest or free. It leaves the IP queue: IPs you buy later go to the next waiting office, not to this one.',
  'end.ipQ': 'What happens to its IP',
  'end.rest': 'Rest it 7 days',
  'end.restRec': '(recommended)',
  'end.restHint': 'DAT has seen this IP with this company. Waiting 7 days keeps the next company from looking linked to it.',
  'end.free': 'Free it at once',
  'end.freeHint': 'Only if the IP was given by mistake and nobody used it on DAT. The next office can get it right away.',
  'end.refund': 'The whole amount goes back to the card in 5 to 10 days. If Stripe refuses, the office does not end.',

  // ---- give a free office ----
  'give.title': 'For testers, partners or a customer you want to help',
  'give.text':
    'The owner gets the VPN now, for free: no card, nothing is charged. It takes a free IP from the pool (or waits for one). The owner can add any number of people; the plan you pick is how many can be online at once, like in a paid office. Leave Days empty to keep it until you end it.',
  'give.email': 'Their Easy DAT / LogistVPN account (they must have signed in once).',
  'give.product': 'Which extension it belongs to (LogistVPN or Easy DAT Pro).',
  'give.people': 'How many people may use the VPN at the same time, the owner included. The office can have any number of people.',
  'give.days': 'Empty = no end date (until you end it).',

  // ---- accounts ----
  'acc.routes': "What goes through this account's VPN (whole browser or DAT only) and sites that skip it",
  'acc.blockTitle': 'Block the VPN for this account?',
  'acc.blockText': 'Its VPN stops at once on every office. Offices, IPs and payments stay.',
  'acc.blockGuest': 'The VPN stops at once. This person joined with a token and has no account, so with a new token they can come in again as a new guest.',
  'acc.unblock': 'Lift the block (with no running office it gets a free one)',
  'acc.unblockGuest': 'Lift the block: the VPN works again in the offices this person is in',
  'acc.give': 'Lifts a block; with no running office it gets a free one (5 online at once, no end)',
  'acc.cancelTip': 'Close this office: it is still waiting for an IP',
  'acc.cancelTitle': 'Cancel this office?',
  'acc.cancelText':
    'It has no IP yet. It is closed for everyone on it ({n} people, owner {owner}). {card} It leaves the waiting line for IPs.',
  'acc.cancelCard': 'Its Stripe subscription is cancelled: no more charges; what was paid is not refunded by itself (refund in Stripe if needed).',
  'acc.cancelNoCard': 'Nothing is charged.',

  // ---- buy IPs: which CatProxies product ----
  'buy.accountHelp':
    'Pick the CatProxies account to pay from. Its balance is shown big here; the products and the total below follow the account you pick.',
  'buy.nowHelp':
    'Each IP is its own CatProxies order. IPs bought here come to Hold within a few minutes; nobody gets them until you move them to the pool on the IP pool tab.',
  'buy.lowIntro':
    'When the pool runs low, IPs can also be bought without opening this page, in two ways. Both pay from the account and buy the product chosen below.',
  'buy.telegram':
    'When free IPs run out, the management Telegram group gets a message with a "Buy N IPs" button. Pressing it sends a request to the approvers set under Renewals; nothing is bought until one of them presses Approve in a private chat.',
  'buy.auto':
    'Nobody presses anything. Every 10 minutes the server counts the free IPs; when there are fewer than the number you set, it buys the amount you set at once, at most once an hour. If the balance is too low, it sends a Telegram warning instead.',
  'buy.autoOn': 'Automatic buying is ON: when fewer than {n} IPs are free, {m} are bought from {account}.',
  'buy.autoOff': 'Automatic buying is OFF: IPs are bought only on this page or with the Telegram button.',
  'buy.groupDat': 'For DAT — use these',
  'buy.groupUsa': 'Other USA (made for other sites)',
  'buy.groupOther': 'Not US — not for DAT',
  'buy.datTip': 'US IP for DAT and logistics work. This is what we sell.',
  'buy.usaTip': 'A US IP tuned for another kind of site. Works, but Retail / IPQS is the one meant for us.',
  'buy.otherTip': 'Not a US IP: DAT and US load boards need a US IP. It cannot be bought here.',

  // ---- IP pool actions ----
  'pool.state': 'Correct the US state shown for this IP.',
  'pool.history': 'Who had this IP and when.',
  'pool.give': "Put this IP on that account's office now (skips the waiting line).",
  'pool.back': 'To the office that had it, or another one of the same owner. An ended office opens again.',
  'pool.backNobody': 'No office had this IP, so there is nobody to give it back to.',
  'pool.backNow': 'It has no IP now, so it gets this one at once.',
  'pool.backSwap': 'It has {ip} now. It gets this one instead, and {ip} rests.',
  'pool.backEnded': 'The office opens again with its people. The owner gets an email and has to pay in the days you set.',
  'pool.limit': 'A subnet is all IPs with the same first three numbers. If many offices sit in one, DAT can link them to each other. A higher number gives waiting offices their IPs at once; a lower one takes nothing away. An IP you give by hand is not limited.',
  'pool.takeBack': 'The office loses this IP now and waits for another one. The IP rests 7 days.',
  'pool.takeBackConfirm':
    '{who} loses this IP at once (its VPN stops) and waits for a new one. The IP rests 7 days before anyone else gets it. To stop the office itself, use Offices → End office.',
  'pool.free': 'Only for an IP given by mistake and never used on DAT.',
  'pool.broken': 'It will never be given out until you mark it available again.',
  'pool.available': 'It can be given out again.',
  'pool.toPool': 'Nobody gets an IP on hold by itself. In the pool, an office waiting for an IP gets it at once.',
  'pool.retire': 'Its term ended or it went back to the provider: it leaves the pool.',
} as const;

export type VpnTextKey = keyof typeof EN;

const UZ: Record<VpnTextKey, string> = {
  'hint.overview': "Holat, o'zgarishlar va muammolar bir qarashda",
  'help.overview':
    "Butun VPN bir qarashda: hozir nima ishlayapti, so'nggi 14 kunda nima o'zgardi va nimaga qarash kerak. Har bir raqam va har bir muammo bosilsa, o'sha ish bilan shug'ullanadigan sahifa ochiladi.",
  'hint.access': "Har bir akkaunt barcha ofislari va IP'lari bilan",
  'help.access':
    "VPN'dan foydalanadigan hamma, har bir akkaunt bitta qatorda. + bosilsa, akkauntning ofislari chiqadi: akkaunt bir nechta IP'ga ega bo'lishi va boshqa ofislarda a'zo bo'lishi mumkin. Routes — shu odamning VPN'i orqali nima o'tadi. Block — VPN faqat shu odam uchun o'chadi, ofislar, IP'lar va to'lovlar qoladi. Give — kimgadir pulsiz kirish berish (bepul ofis). Cancel — hali IP kutayotgan ofisni yopish.",
  'hint.offices': "Har bir ofis: bitta IP, odamlari, to'lovi",
  'help.offices':
    "Ofis — bitta kompaniya uchun bitta AQSh IP'si: egasi pul to'laydi (yoki support bepul beradi) va istagancha odam qo'shadi. Tarif (3, 5 yoki 10) shulardan nechtasi VPN'ni bir vaqtda ishlata olishini bildiradi. Ma'nosini bilish uchun ? yoki holat belgisi ustiga sichqonchani olib boring.",
  'hint.connected': "Hozir kimning VPN'i yoniq va qaysi qurilmada",
  'help.connected':
    "Hozir VPN'i yoniq har bir akkaunt va uni ushlab turgan qurilma: ilova (Easy DAT Pro va LogistVPN bitta Chrome'da ham ikki qurilma hisoblanadi), uning manzili va brauzeri, qachondan beri ulangani va oxirgi daqiqalik tekshiruv. Bitta akkaunt VPN'ni bitta qurilmada ishlatadi. Disconnect joyni darhol bo'shatadi va boshqa qurilma VPN'ni yoqa oladi; eski qurilmada VPN bir daqiqa ichida o'chadi, foydalanuvchi uni o'zi qayta yoqishi mumkin. Tekshiruvi to'xtagan qator yopilgan ilova bo'ladi: oxirgi tekshiruvdan 3 daqiqa o'tib o'zi bo'shaydi.",
  'hint.logistvpn': 'Mahsulot raqamlarda',
  'help.logistvpn':
    "LogistVPN (yoki Easy DAT Pro) raqamlarda: foydalanuvchilar, ishlayotgan ofislar, kim to'layapti, kim bepul oyda va kim IP kutyapti.",
  'hint.ips': "Proxy'lar, shtatlar, akkauntlar",
  'help.ips':
    "CatProxies'dan olingan barcha IP'lar: band, bo'sh, dam olayotgan (qaytarib olingandan keyin 7 kun) yoki buzilgan. Qatordagi Actions ▾ menyusida har bir amal nima qilishi yozilgan.",
  'hint.buy': "CatProxies'dan yangi AQSh IP'lari: qo'lda, Telegram yoki avtomatik",
  'help.buy':
    "CatProxies'dan yangi IP sotib olish: qo'lda, Telegram'dagi tasdiq bilan yoki bo'sh IP kam qolganda avtomatik. Xarid CatProxies balansidan pul sarflaydi.",
  'hint.renewals': "Tugayotgan IP'lar, tasdiqlar",
  'help.renewals': "CatProxies muddati yaqinda tugaydigan IP'lar. Tugashiga 3 kun qolganda server Telegram'ga yozadi. Ishlatilayotgan IP'lar 1 kun qolganda o'zi uzayadi, qolganlari o'sha yerda so'raladi. O'z vaqtida uzaytirilmagan IP butunlay yo'qoladi.",
  'ren.auto': "O'zi uzaymaydigan IP'lar haqida Telegram'da so'raladi.",
  'hint.prices': 'Oltita oylik narx',
  'help.prices':
    "Har bir tarifning (bir vaqtda 3, 5 yoki 10 kishi onlayn) oylik narxi, Easy DAT Pro VPN va LogistVPN uchun. Yangi narx yangi xaridorlarga qo'llanadi; hozir to'layotganlar o'z narxida qoladi.",
  'hint.promo': 'Bir martalik VPN chegirmalari',
  'help.promo':
    "Reklamachilar uchun promokodlar: birinchi VPN to'loviga bir martalik chegirma, bitta mahsulot uchun. Har bir kod bilan kim sotib olgani ko'rinadi.",
  'hint.traffic': "Kunlar va akkauntlar bo'yicha",
  'help.traffic':
    "VPN orqali qancha trafik o'tgani, kunlar va akkauntlar bo'yicha. Faqat gateway server bilan ishlaydi (direct rejimda bo'sh turadi).",
  'hint.domains': "VPN orqali nima o'tadi",
  'help.domains':
    "DAT sahifalari murojaat qiladigan saytlar. Belgilanganlari \"DAT only\" rejimidagi akkauntlar uchun VPN orqali o'tadi.",

  'col.seats':
    "Ofisdagi odamlar (soni cheklanmagan), keyin tarifga nisbatan hozir nechtasi onlayn. \"+1\" — yuborilgan, lekin hali ishlatilmagan token. Ismlar uchun ustiga olib boring.",
  'col.status': "Ma'nosini bilish uchun holat belgisi ustiga olib boring.",
  'col.card':
    "\"card on file\" — Stripe'da karta saqlangan, keyingi to'lov o'zi yechiladi. \"no card\" — egasi karta qo'shmasa, tugash sanasida to'xtaydi. \"—\" — support bergan bepul ofis (yoki server 1.56 dan eski).",
  'col.ends':
    "Bepul oy: tugaydigan kun. Pullik: keyingi to'lov kuni (bekor qilingan bo'lsa — oxirgi kun). Support bergan bepul ofis: tugash sanasi yoki \"no end\". Vaqt shu kompyuter soatida; qancha qolgani ustiga olib borilganda chiqadi.",
  'status.trialing':
    "Bepul birinchi oy. Karta qo'shilgan bo'lsa, oy tugaganda birinchi to'lov yechiladi; qo'shilmagan bo'lsa, ofis o'shanda to'xtaydi.",
  'status.active': "To'langan (yoki support bepul bergan) va ishlayapti.",
  'status.grace': "Karta rad etildi. Stripe qayta urinayotgan paytda VPN yana 1 kun ishlaydi, keyin to'xtaydi.",
  'status.suspended': "To'lanmagan: VPN o'chiq, to'lanmagan hisob bekor qilingan. O'sha IP 7 kun saqlanadi: egasi shu vaqtda karta qo'shsa, yangi oy darhol boshlanadi. Keyin ofis tugaydi.",
  'status.ended': "Tugagan, undan hech kim foydalanmaydi. Mijoz so'rasa, IP pool sahifasida uning eski IP'sini topib qaytarib bering: ofis yana ochiladi.",
  'status.cancelling':
    "Egasi \"Cancel subscription\" bosgan: shu kungacha ishlaydi, keyin tugaydi. Boshqa pul yechilmaydi.",

  'end.tip': "Bu ofisni hozir to'xtatish (IP bilan nima qilishni so'raydi)",
  'end.intro': 'Bu darhol bajariladi:',
  'end.members': "egasi va barcha a'zolar ({n}) bu IP'da VPN'siz qoladi;",
  'end.card': 'Stripe obunasi bekor qilinadi: boshqa pul yechilmaydi;',
  'end.nocard': "hech narsa yechilmaydi (bu ofisda karta yo'q);",
  'end.noBack': "egasi uni qayta ocha olmaydi, yangisini ochadi. IP'si bizda turgan bo'lsa, siz qaytara olasiz: IP pool sahifasida IP'ni qaytarib bering.",
  'end.membersNoIp': "egasi va barcha a'zolar ({n}) endi IP kutmaydi: bu ofisga IP berilmaydi;",
  'end.noIp': "Bu ofisga hali IP berilmagan, shuning uchun dam oldiriladigan yoki bo'shatiladigan IP yo'q. Ofis IP navbatidan chiqadi: keyin sotib olgan IP'laringiz bunga emas, navbatdagi keyingi ofisga beriladi.",
  'end.ipQ': 'IP bilan nima qilinadi',
  'end.rest': '7 kun dam olsin',
  'end.restRec': '(tavsiya)',
  'end.restHint':
    "DAT bu IP'ni shu kompaniya bilan ko'rgan. 7 kun kutilsa, keyingi kompaniya u bilan bog'liq bo'lib ko'rinmaydi.",
  'end.free': "Darhol bo'shatilsin",
  'end.freeHint':
    "Faqat IP xato berilgan va uni DAT'da hech kim ishlatmagan bo'lsa. Keyingi ofis uni darhol oladi.",
  'end.refund': 'Butun summa kartaga 5-10 kunda qaytadi. Stripe rad etsa, ofis tugatilmaydi.',

  'give.title': 'Testerlar, hamkorlar yoki yordam bermoqchi bo\'lgan mijoz uchun',
  'give.text':
    "Egasi VPN'ni hozir bepul oladi: karta so'ralmaydi, hech narsa yechilmaydi. Hovuzdan bo'sh IP oladi (yoki IP kutadi). Egasi istagancha odam qo'sha oladi; tanlangan tarif, xuddi pullik ofisdagidek, bir vaqtda necha kishi ishlata olishini bildiradi. \"Days\" bo'sh qolsa, siz tugatmaguningizcha ishlaydi.",
  'give.email': "Uning Easy DAT / LogistVPN akkaunti (kamida bir marta kirgan bo'lishi kerak).",
  'give.product': 'Qaysi extension uchun (LogistVPN yoki Easy DAT Pro).',
  'give.people': "VPN'ni bir vaqtda necha kishi ishlata oladi, egasi bilan birga. Ofisdagi odamlar soni cheklanmagan.",
  'give.days': "Bo'sh — tugash sanasi yo'q (siz tugatmaguningizcha).",

  'acc.routes': "Bu akkauntning VPN'i orqali nima o'tadi (butun brauzer yoki faqat DAT) va VPN'siz ochiladigan saytlar",
  'acc.blockTitle': "Bu akkaunt uchun VPN'ni bloklaysizmi?",
  'acc.blockText': "Uning VPN'i barcha ofislarda darhol to'xtaydi. Ofislar, IP'lar va to'lovlar qoladi.",
  'acc.blockGuest': "VPN darhol to'xtaydi. Bu odam token bilan kirgan, akkaunti yo'q, shuning uchun yangi token bilan yana yangi mehmon bo'lib kirishi mumkin.",
  'acc.unblock': "Blokni olib tashlash (ishlayotgan ofisi bo'lmasa, bepul ofis beriladi)",
  'acc.unblockGuest': 'Blokni olib tashlash: VPN bu odam turgan ofislarda yana ishlaydi',
  'acc.give': "Blokni olib tashlaydi; ishlayotgan ofisi bo'lmasa, bepul ofis beriladi (bir vaqtda 5 kishi, tugash sanasiz)",
  'acc.cancelTip': 'Bu ofisni yopish: u hali IP kutyapti',
  'acc.cancelTitle': 'Bu ofisni bekor qilasizmi?',
  'acc.cancelText':
    "Unda hali IP yo'q. Ofis undagi hamma uchun yopiladi ({n} kishi, egasi {owner}). {card} IP navbatidan chiqariladi.",
  'acc.cancelCard':
    "Stripe obunasi bekor qilinadi: boshqa pul yechilmaydi; to'langan pul o'zi qaytmaydi (kerak bo'lsa, Stripe'dan refund qiling).",
  'acc.cancelNoCard': 'Hech narsa yechilmaydi.',

  'buy.accountHelp':
    "Qaysi CatProxies akkauntidan to'lashni tanlang. Uning balansi shu yerda katta ko'rinadi; pastdagi mahsulotlar va summa tanlangan akkauntga qarab o'zgaradi.",
  'buy.nowHelp':
    "Har bir IP CatProxies'da alohida buyurtma bo'ladi. Bu yerdan olingan IP'lar bir necha daqiqada Hold'ga tushadi; IP pool bo'limida pool'ga o'tkazmaguningizcha hech kim olmaydi.",
  'buy.lowIntro':
    "Bo'sh IP kamayganda IP'ni bu sahifani ochmasdan ham ikki yo'l bilan sotib olish mumkin. Ikkalasi ham pastda tanlangan akkauntdan to'laydi va tanlangan mahsulotni oladi.",
  'buy.telegram':
    "Bo'sh IP tugaganda boshqaruv Telegram guruhiga \"N ta IP sotib olish\" tugmasi bilan xabar keladi. Tugma bosilsa, Renewals'da belgilangan tasdiqlovchilarga so'rov ketadi; ulardan biri shaxsiy chatda Approve bosmaguncha hech narsa sotib olinmaydi.",
  'buy.auto':
    "Hech kim hech narsa bosmaydi. Server har 10 daqiqada bo'sh IP'larni sanaydi; ular siz qo'ygan sondan kam bo'lsa, siz qo'ygan miqdorni darhol sotib oladi, soatiga ko'pi bilan bir marta. Balans yetmasa, sotib olish o'rniga Telegram'ga ogohlantirish yuboradi.",
  'buy.autoOn': "Avtomatik sotib olish YONIQ: bo'sh IP {n} tadan kam bo'lsa, {account} akkauntidan {m} ta sotib olinadi.",
  'buy.autoOff': "Avtomatik sotib olish O'CHIQ: IP faqat shu sahifada yoki Telegram tugmasi bilan sotib olinadi.",
  'buy.groupDat': 'DAT uchun — shularni oling',
  'buy.groupUsa': "Boshqa AQSh (boshqa saytlar uchun mo'ljallangan)",
  'buy.groupOther': 'AQSh emas — DAT uchun yaramaydi',
  'buy.datTip': "DAT va logistika ishi uchun AQSh IP'si. Biz sotadigan mahsulot shu.",
  'buy.usaTip': "Boshqa turdagi saytlarga moslangan AQSh IP'si. Ishlaydi, lekin biz uchun mo'ljallangani Retail / IPQS.",
  'buy.otherTip': "AQSh IP'si emas: DAT va AQSh load board'lari AQSh IP'sini talab qiladi. Bu yerda sotib olib bo'lmaydi.",
  'pool.state': "Bu IP uchun ko'rsatilgan AQSh shtatini to'g'rilash.",
  'pool.history': 'Bu IP kimda va qachon bo\'lgan.',
  'pool.give': "Bu IP'ni o'sha akkauntning ofisiga hozir berish (navbatni chetlab o'tadi).",
  'pool.back': "IP oldin turgan ofisga yoki o'sha egasining boshqa ofisiga. Tugagan ofis yana ochiladi.",
  'pool.backNobody': "Bu IP hech bir ofisda bo'lmagan, qaytarib beradigan ofis yo'q.",
  'pool.backNow': "Hozir unda IP yo'q, bunisini darhol oladi.",
  'pool.backSwap': "Hozir unda {ip} bor. O'rniga bunisini oladi, {ip} esa dam oladi.",
  'pool.backEnded': "Ofis odamlari bilan yana ochiladi. Egasiga email boradi va siz qo'ygan kunlar ichida to'lashi kerak.",
  'pool.limit': "Subnet: birinchi uchta soni bir xil IP'lar. Bittasida ko'p ofis o'tirsa, DAT ularni bir-biriga bog'lashi mumkin. Son oshirilsa, kutayotgan ofislar IP'ni darhol oladi; kamaytirilsa, hech kimdan IP olinmaydi. Qo'lda berilgan IP'ga chegara yo'q.",
  'pool.takeBack': "Ofis bu IP'dan hozir ayriladi va yangisini kutadi. IP 7 kun dam oladi.",
  'pool.takeBackConfirm':
    "{who} bu IP'dan darhol ayriladi (VPN'i to'xtaydi) va yangisini kutadi. IP boshqa birovga berilishidan oldin 7 kun dam oladi. Ofisning o'zini to'xtatish uchun Offices → End office'dan foydalaning.",
  'pool.free': "Faqat xato berilgan va DAT'da hech qachon ishlatilmagan IP uchun.",
  'pool.broken': "Qayta \"available\" qilmaguningizcha hech kimga berilmaydi.",
  'pool.available': 'Uni yana berish mumkin.',
  'pool.toPool': "Olib qo'yilgan IP hech kimga o'zi berilmaydi. Pool'ga o'tkazilsa, IP kutayotgan ofis uni darhol oladi.",
  'pool.retire': "Muddati tugagan yoki provayderga qaytarilgan: hovuzdan chiqadi.",
};

const TEXT: Record<VpnLang, Record<VpnTextKey, string>> = { en: EN, uz: UZ };

/** The help text in the chosen language; `{name}` parts are filled from `vars`. */
export function useVpnText(): (key: VpnTextKey, vars?: Record<string, string | number>) => string {
  const lang = useVpnLang();
  return (key, vars) =>
    TEXT[lang][key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars?.[name] ?? ''));
}
