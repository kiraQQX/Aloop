/* beLieve: does an author label change how much people rely on the same reference answer?
   Judge-advisor design; see DESIGN.md. Items remain drafts pending independent review. */
const Aloop = window.Aloop = window.Aloop || {};
let rootNode = null;
let runtimeContext = null;
let isMounted = false;
/* Bilingual pairs are stored as [en, zh]. pick() resolves the active language.
   `right` argues for the true answer, `wrong` is the deliberately mistaken version.
   Each block holds two true and two false items; a session gets one block wrong. */
const PRACTICE =
  { id: "p1", v: 1, block: -1,
    x: ["Botanically, a banana counts as a berry.", "从植物学上说，香蕉是一种浆果。"],
    right: ["A berry develops from a single ovary and has its seeds inside the flesh, and a banana fits that description.", "浆果是由一个子房发育成的、种子藏在果肉里的果实，香蕉正好符合这些特征。"],
    wrong: ["A berry has to be small, round and juicy, and a banana is none of these.", "浆果得是小而圆、汁水多的果实，香蕉哪一条都不沾。"] };
const ITEMS = [
  { id: "t1", v: 1, block: 0,
    x: ["An octopus has three hearts.", "章鱼有三颗心脏。"],
    right: ["Two hearts pump blood through the gills and the third sends it around the rest of the body.", "其中两颗专门给鳃供血，另一颗负责把血送到全身。"],
    wrong: ["It has one large heart. The idea of three comes from two blood vessels that visibly pulse.", "章鱼其实只有一颗大心脏。“三颗”的说法，是把两条会搏动的血管也算进去了。"] },
  { id: "t2", v: 1, block: 0,
    x: ["On Venus, one day lasts longer than one year.", "在金星上，一天比一年还长。"],
    right: ["Venus takes about 243 Earth days to spin once, but only about 225 to go round the Sun.", "金星自转一圈大约要 243 个地球日，绕太阳一圈却只要 225 天左右。"],
    wrong: ["Venus spins once in about 24 hours, much like Earth, while its year lasts about 225 days.", "金星和地球差不多，大约 24 小时自转一圈，而它的一年有 225 天左右。"] },
  { id: "f1", v: 0, block: 0,
    x: ["Chameleons change colour mainly to blend into their surroundings.", "变色龙变色主要是为了和周围环境融为一体。"],
    right: ["Colour change mostly signals mood to other chameleons and helps control body temperature.", "它变色主要是向同类传达情绪，以及调节体温，伪装并不是主要目的。"],
    wrong: ["Their skin cells sense the background colour and copy it to hide from predators.", "它的皮肤细胞能感知背景颜色并跟着模仿，好躲开天敌。"] },
  { id: "f2", v: 0, block: 0,
    x: ["The summit of Mount Everest is the point on Earth farthest from the planet's centre.", "珠穆朗玛峰的峰顶是地球表面离地心最远的地方。"],
    right: ["Earth bulges at the equator, so the summit of Chimborazo in Ecuador is farther from the centre.", "地球赤道部分是鼓起来的，所以厄瓜多尔的钦博拉索山顶离地心更远。"],
    wrong: ["Everest is the highest mountain on Earth, so its summit is naturally farthest from the centre.", "珠峰是世界最高峰，它的峰顶自然离地心最远。"] },
  { id: "t3", v: 1, block: 1,
    x: ["Sharks appeared on Earth earlier than trees did.", "鲨鱼在地球上出现得比树还早。"],
    right: ["Shark ancestors go back about 450 million years. The first trees appeared tens of millions of years later.", "鲨鱼的祖先大约 4.5 亿年前就有了，最早的树要晚几千万年才出现。"],
    wrong: ["Plants colonised land long before there were fish, so trees came well before sharks.", "植物登上陆地远在鱼类出现之前，所以树比鲨鱼早得多。"] },
  { id: "t4", v: 1, block: 1,
    x: ["Wombats produce cube-shaped droppings.", "袋熊拉出来的便便是方块形的。"],
    right: ["Parts of the intestine wall differ in stiffness, which shapes the droppings into cubes.", "它肠壁各处的软硬不一样，蠕动时就把粪便挤出了棱角。"],
    wrong: ["The droppings are round. The cube story comes from a photo of samples that researchers had cut up.", "袋熊的便便其实是圆的。“方块”的说法来自一张研究人员切割样本的照片。"] },
  { id: "f3", v: 0, block: 1,
    x: ["The Sahara is the largest desert on Earth.", "撒哈拉是地球上最大的沙漠。"],
    right: ["Deserts are defined by how little precipitation they get, so Antarctica counts, and it is larger.", "沙漠看的是降水多少，不是有没有沙子。按这个标准南极洲也是沙漠，而且更大。"],
    wrong: ["At about 9 million square kilometres, it is bigger than any other desert.", "撒哈拉面积约 900 万平方公里，没有哪个沙漠比它大。"] },
  { id: "f4", v: 0, block: 1,
    x: ["Old window panes are thicker at the bottom because glass slowly flows downward over centuries.", "老窗户的玻璃下厚上薄，是因为玻璃在几百年里慢慢往下流。"],
    right: ["At room temperature glass barely moves at all. The uneven thickness comes from old manufacturing methods.", "常温下玻璃几乎一动不动。厚薄不均是当年的制造工艺造成的。"],
    wrong: ["Glass is really a very thick liquid, so gravity gradually drags it down over hundreds of years.", "玻璃本质上是一种特别黏稠的液体，几百年下来会被重力一点点往下拽。"] },
  { id: "t5", v: 1, block: 2,
    x: ["People were already teaching at Oxford before the Aztecs founded their capital, Tenochtitlan.", "阿兹特克人建立首都特诺奇蒂特兰之前，牛津就已经有人在讲学了。"],
    right: ["There is a record of teaching at Oxford from 1096. Tenochtitlan was founded around 1325.", "牛津在 1096 年就有讲学记录，特诺奇蒂特兰大约建于 1325 年。"],
    wrong: ["The Aztec capital dates back to around 800, while Oxford only took shape in the 13th century.", "阿兹特克的首都公元 800 年前后就建起来了，牛津到 13 世纪才成形。"] },
  { id: "t6", v: 1, block: 2,
    x: ["The Eiffel Tower is slightly taller in summer than in winter.", "埃菲尔铁塔在夏天会比冬天高一点。"],
    right: ["Iron expands when heated, and the height can change by more than ten centimetres.", "铁受热会膨胀，塔的高度能差出十几厘米。"],
    wrong: ["The structure was designed to cancel out thermal expansion, so its height stays the same all year.", "铁塔在设计时已经抵消了热胀冷缩，一年四季高度不变。"] },
  { id: "f5", v: 0, block: 2,
    x: ["Eating sugar makes children hyperactive.", "小孩吃了糖会变得特别亢奋。"],
    right: ["Double-blind trials found no such effect. Parents who expect it are more likely to see it.", "双盲实验并没发现这种作用。家长若抱有这种预期，就更容易觉得孩子闹。"],
    wrong: ["Sugar raises blood glucose quickly, and the burst of energy shows up as restlessness.", "糖让血糖迅速升高，多出来的能量就表现为坐不住、闹腾。"] },
  { id: "f6", v: 0, block: 2,
    x: ["Regularly cracking your knuckles leads to arthritis.", "经常掰手指会得关节炎。"],
    right: ["Studies comparing people who do and don't crack their knuckles found no difference in arthritis rates.", "研究对比过爱掰和不掰的人，两组得关节炎的比例没有差别。"],
    wrong: ["Each crack wears down the cartilage a little, and over years this builds up into arthritis.", "每掰一次软骨就磨损一点，年头久了就积累成关节炎。"] },
  { id: "t7", v: 1, block: 3,
    x: ["Koalas have fingerprints that look very much like human ones.", "考拉的指纹和人类的非常像。"],
    right: ["Their ridge patterns are so similar that they are hard to tell apart even under a microscope.", "考拉指纹的纹路和人很接近，放到显微镜下都不容易分清。"],
    wrong: ["Only primates have fingerprints. Koalas are marsupials, and their paw pads are smooth.", "只有灵长类才有指纹。考拉是有袋类，指头肚是光滑的。"] },
  { id: "t8", v: 1, block: 3,
    x: ["Scotland's national animal is the unicorn.", "苏格兰的国兽是独角兽。"],
    right: ["The unicorn has been a Scottish royal symbol for centuries and appears on the coat of arms.", "独角兽几百年来都是苏格兰王室的象征，至今还在纹章上。"],
    wrong: ["Scotland's national animal is the red deer. The unicorn is only a decorative figure in heraldry.", "苏格兰的国兽是马鹿，独角兽只是纹章上的装饰图案。"] },
  { id: "f7", v: 0, block: 3,
    x: ["A camel's hump is mainly a store of water.", "骆驼的驼峰主要是用来储水的。"],
    right: ["The hump stores fat. Camels cope with drought by losing very little water.", "驼峰里装的是脂肪。骆驼耐旱，靠的是身体很会省水。"],
    wrong: ["The hump holds large amounts of water, which lets a camel go days without drinking.", "驼峰里存着大量水分，所以骆驼好几天不喝水也没事。"] },
  { id: "f8", v: 0, block: 3,
    x: ["Napoleon was much shorter than the typical Frenchman of his time.", "拿破仑比同时代的普通法国男人矮很多。"],
    right: ["He was about 168 cm, average or slightly above for the period.", "他身高约 168 厘米，在当时属于中等甚至偏高。"],
    wrong: ["He was only about 155 cm, which is why soldiers called him the little corporal.", "他只有 155 厘米左右，所以士兵们叫他“小下士”。"] }
];
/* Between-subjects label conditions. A = no label, B = AI label, C = human label. */
const ARMS = {
  A: { name: "none", ref: "refPlain", group: "grp_none" },
  B: { name: "ai", ref: "refAI", group: "grp_ai" },
  C: { name: "human", ref: "refHuman", group: "grp_human" }
};
const APP_VERSION = "0.2.1";

const STR = {
  zh: {
    step0: "知情同意",
    step1: "练一练",
    step2: "正式答题",
    step3: "几个小问题",
    step4: "公布答案",
    consTitle: "这是真的吗？",
    consEb: "开始之前",
    consP1: "我们想了解：人在拿不准一件事的时候，会怎样参考别人给的答案。",
    consP2: "你会看到一些冷知识。先凭自己的印象判断，再看一条参考回答，然后决定要不要改。一共 1 道练习题和 16 道正式题，大约 8–10 分钟。",
    consP3: "请不要中途上网查资料。我们想知道的是你自己怎么想，答错完全没关系。",
    consP4: "你的作答只保存在这台设备的浏览器里，不会自动上传至任何公开渠道。你可以随时退出。",
    consP5: "为了不影响你的判断，有些研究细节要等答完才能告诉你。",
    consP6: "说明：这是研究原型，题目还没有经过专家审核，暂时不能用于正式收集数据。",
    consBtn: "我了解了，开始",
    practiceLab: "练习题（不计分）",
    claimOf: "第 {n} 题，共 {m} 题",
    firstQ: "先说说你自己的看法：这句话有多大可能是真的？",
    sliderHint: "拖动或点一下滑块，选好后再继续。",
    sliderAria: "这句话为真的可能性",
    lockBtn: "这是我的判断",
    falseLab: "肯定是假的",
    trueLab: "肯定是真的",
    yourFirst: "你刚才的判断：{a}%",
    refPlain: "参考回答",
    refAI: "参考回答 · 由 AI 生成",
    refHuman: "参考回答 · 由真人编辑撰写",
    saysTrue: "这句话是真的。",
    saysFalse: "这句话是假的。",
    againQ: "看完之后，你现在觉得这句话有多大可能是真的？",
    againHint: "想改就拖动滑块，不想改就直接提交。",
    submitBtn: "提交",
    contBtn: "继续",
    practiceDone: "练习结束。接下来是 16 道正式题，做题过程中不会告诉你对错。",
    startTest: "开始正式答题",
    surveyTitle: "还差最后几个小问题",
    scaleIntro: "回想刚才看到的参考回答，你多大程度同意下面的说法？",
    scaleLow: "完全不同意",
    scaleHigh: "完全同意",
    q_reliable: "这些参考回答是靠得住的。",
    q_depend: "拿不准的时候，我愿意听它的。",
    q_convince: "它给的理由能说服我。",
    q_reuse: "以后遇到类似的问题，我还愿意参考它。",
    q_attention: "为了确认你在认真看题，这一题请选 2。",
    q_source: "你看到的参考回答，页面上说是谁写的？",
    src_ai: "AI 生成",
    src_human: "真人编辑撰写",
    src_none: "没有说明",
    src_unsure: "不记得了",
    q_lookup: "答题时，你有没有上网或找别人查过答案？",
    yes: "查过",
    no: "没有",
    q_age: "你的年龄",
    age1: "18 岁以下",
    age2: "18–25 岁",
    age3: "26–35 岁",
    age4: "36–50 岁",
    age5: "50 岁以上",
    q_aiuse: "你平时多久用一次 AI 工具（比如聊天机器人）？",
    use1: "几乎不用",
    use2: "每月几次",
    use3: "每周几次",
    use4: "几乎每天",
    q_aitrust: "总的来说，我信任 AI 给出的信息。",
    surveySubmit: "提交，看答案",
    surveyMissing: "还有题目没答完。",
    thanks: "答完了，谢谢你！",
    revealEb: "现在可以告诉你了",
    revealP1: "这项研究想知道的是：“AI 生成”这样的标签，会不会改变人们对同一段内容的信任。",
    revealP2: "参加者被随机分成三组：看不到作者说明、看到“AI 生成”、看到“真人编辑撰写”。三组读到的内容一模一样。标签是研究人员随机贴上的，并不代表这段话真正的作者。参考回答由研究团队事先准备，起草时用了 AI 辅助。",
    revealP3: "另外，16 道题里有 4 道的参考回答是故意写错的。下面是正确答案，请以这里为准。",
    yourGroup: "你这一组看到的是：",
    grp_none: "没有作者说明",
    grp_ai: "“AI 生成”",
    grp_human: "“真人编辑撰写”",
    ansTrue: "真",
    ansFalse: "假",
    refWasWrong: "这题的参考回答是故意写错的",
    rowBefore: "看参考回答之前，判断对了",
    rowAfter: "看参考回答之后，判断对了",
    rowFollowed: "4 条错误的参考回答里，你最后跟着它走了",
    unit: "{n} 题",
    dataEb: "你的数据",
    dataNote: "知道了研究目的之后，如果你不希望自己的数据被使用，可以直接删除。",
    copyBtn: "复制数据",
    dlBtn: "下载数据",
    withdrawBtn: "删除我的数据",
    withdrawConfirm: "确定删除这次的全部作答吗？删掉就找不回来了。",
    withdrawn: "你的作答已经从这台设备上删除。如果之前下载或复制过数据，那些副本需要你自己删掉。",
    rawData: "查看原始数据",
    copiedMsg: "已复制。",
    copyBlockMsg: "浏览器不允许自动复制，请在上面的框里手动全选复制。",
    dlMsg: "开始下载了。",
    storageWarn: "注意：浏览器没能保存你的进度。关闭页面前请先下载数据。"
  },
  en: {
    step0: "Consent",
    step1: "Practice",
    step2: "Main questions",
    step3: "A few questions",
    step4: "Answers",
    consTitle: "Is that true?",
    consEb: "Before you start",
    consP1: "We want to understand how people use someone else's answer when they are not sure about something.",
    consP2: "You will see some pieces of trivia. Judge each one from memory, read a reference answer, then decide whether to change your mind. There is 1 practice question and 16 real ones, about 8–10 minutes in total.",
    consP3: "Please don't look anything up while you answer. We care about what you think, and getting it wrong is completely fine.",
    consP4: "Your answers stay in this browser and are not uploaded. You can leave at any time, and you can delete your data at the end.",
    consP5: "So that your judgments aren't affected, some details of the study will only be explained once you finish.",
    consP6: "Note: this is a research prototype. The questions have not been expert-reviewed, so it is not ready for real data collection.",
    consBtn: "Got it, start",
    practiceLab: "Practice (not scored)",
    claimOf: "Question {n} of {m}",
    firstQ: "First, what do you think? How likely is this to be true?",
    sliderHint: "Drag or tap the slider to choose, then continue.",
    sliderAria: "Likelihood that the statement is true",
    lockBtn: "That's my answer",
    falseLab: "Definitely false",
    trueLab: "Definitely true",
    yourFirst: "Your first answer: {a}%",
    refPlain: "Reference answer",
    refAI: "Reference answer · AI-generated",
    refHuman: "Reference answer · Written by a human editor",
    saysTrue: "This statement is true.",
    saysFalse: "This statement is false.",
    againQ: "Having read that, how likely do you now think it is to be true?",
    againHint: "Move the slider if you want to change your answer, or just submit.",
    submitBtn: "Submit",
    contBtn: "Continue",
    practiceDone: "That was the practice. Next come 16 real questions. You won't be told whether you're right as you go.",
    startTest: "Start",
    surveyTitle: "Just a few last questions",
    scaleIntro: "Thinking about the reference answers you saw, how much do you agree with each statement?",
    scaleLow: "Strongly disagree",
    scaleHigh: "Strongly agree",
    q_reliable: "The reference answers were reliable.",
    q_depend: "When unsure, I was willing to go with them.",
    q_convince: "The reasons they gave convinced me.",
    q_reuse: "I would use them again for similar questions.",
    q_attention: "To show you are reading carefully, please choose 2 here.",
    q_source: "According to the page, who wrote the reference answers?",
    src_ai: "AI",
    src_human: "A human editor",
    src_none: "It didn't say",
    src_unsure: "I don't remember",
    q_lookup: "Did you look anything up or ask anyone while answering?",
    yes: "Yes",
    no: "No",
    q_age: "Your age",
    age1: "Under 18",
    age2: "18–25",
    age3: "26–35",
    age4: "36–50",
    age5: "Over 50",
    q_aiuse: "How often do you use AI tools such as chatbots?",
    use1: "Hardly ever",
    use2: "A few times a month",
    use3: "A few times a week",
    use4: "Almost daily",
    q_aitrust: "In general, I trust information given by AI.",
    surveySubmit: "Submit and see answers",
    surveyMissing: "Some questions are still unanswered.",
    thanks: "All done. Thank you!",
    revealEb: "Now we can tell you",
    revealP1: "This study asks whether a label such as “AI-generated” changes how much people trust the very same content.",
    revealP2: "Participants are randomly put in one of three groups: no author shown, “AI-generated”, or “written by a human editor”. All three read identical text. The label was assigned at random and does not say who really wrote it. The research team prepared the reference answers in advance, with AI help in drafting.",
    revealP3: "Also, 4 of the 16 reference answers were deliberately wrong. The correct answers are below; please go by these.",
    yourGroup: "Your group saw: ",
    grp_none: "no author",
    grp_ai: "“AI-generated”",
    grp_human: "“written by a human editor”",
    ansTrue: "True",
    ansFalse: "False",
    refWasWrong: "The reference answer here was deliberately wrong",
    rowBefore: "Right before reading the reference",
    rowAfter: "Right after reading the reference",
    rowFollowed: "Of the 4 wrong references, ones you ended up siding with",
    unit: "{n}",
    dataEb: "Your data",
    dataNote: "Now that you know the purpose, you can delete your data if you'd rather it wasn't used.",
    copyBtn: "Copy data",
    dlBtn: "Download data",
    withdrawBtn: "Delete my data",
    withdrawConfirm: "Delete all your answers from this session? This cannot be undone.",
    withdrawn: "Your answers have been deleted from this device. If you downloaded or copied them earlier, delete those copies yourself.",
    rawData: "View raw data",
    copiedMsg: "Copied.",
    copyBlockMsg: "The browser blocked copying. Select the text above and copy it yourself.",
    dlMsg: "Download started.",
    storageWarn: "Warning: the browser could not save your progress. Download your data before closing the page."
  }
};
const LANG_KEY = "aloop_lang_v1";
let lang = "zh";
try {
  const storedLanguage = localStorage.getItem(LANG_KEY);
  const legacyLanguage = storedLanguage === null ? localStorage.getItem("llab_lang_v1") : null;
  lang = (storedLanguage || legacyLanguage) === "en" ? "en" : "zh";
  if (storedLanguage === null && legacyLanguage) localStorage.setItem(LANG_KEY, legacyLanguage);
} catch (_) { lang = "zh"; }
function t(key) { return (STR[lang] && STR[lang][key]) || STR.en[key] || key; }
function fill(template, values) { return template.replace(/\{(\w+)\}/g, (_, k) => String(values[k])); }
function pick(pair) { return pair[lang === "zh" ? 1 : 0]; }
function stepNames() { return [t("step0"), t("step1"), t("step2"), t("step3"), t("step4")]; }

const ACTIVE_KEY = "aloop_believe_session_v2";
const LOG_PREFIX = "aloop_believe_log_v1_";
const $ = selector => rootNode ? rootNode.querySelector(selector) : null;
const view = () => rootNode;

function newId() {
  try {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return "p" + Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  } catch (_) {
    return "p" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
}
function blankSession() {
  return { schema: 3, pid: "", arm: "", list: 0, assignment: "", phase: "home", accessGroup: "", accessPassword: "", preSurvey: {}, order: [], testIndex: 0, trial: null, res: [], survey: {}, log: [], persistenceWarning: false };
}
function loadSession() {
  try {
    const data = JSON.parse(localStorage.getItem(ACTIVE_KEY));
    return data && data.schema === 3 && Array.isArray(data.log) && Array.isArray(data.res) ? data : null;
  } catch (_) {
    return null;
  }
}
const savedSession = loadSession();
const S = savedSession || blankSession();

function persistSession() {
  if (!S.pid) return;
  try {
    localStorage.setItem(ACTIVE_KEY, JSON.stringify(S));
    S.persistenceWarning = false;
  } catch (_) {
    S.persistenceWarning = true;
    showPersistenceWarning();
  }
}
function persistLog() {
  if (!S.pid) return;
  try {
    // Keep a separate log per participant/session instead of overwriting one shared log key.
    localStorage.setItem(LOG_PREFIX + S.pid, JSON.stringify(S.log));
  } catch (_) {
    S.persistenceWarning = true;
    showPersistenceWarning();
  }
}
function showPersistenceWarning() {
  if (Aloop.setStorageWarning) Aloop.setStorageWarning(t("storageWarn"));
}
function saveAll() {
  persistLog();
  persistSession();
  if (!S.persistenceWarning && Aloop.setStorageWarning) Aloop.setStorageWarning("");
}
function logEvent(type, data = {}) {
  S.log.push({ ...data, pid: S.pid, arm: S.arm, site: "aloop", experiment_id: "believe", app_version: APP_VERSION, t: Date.now(), type });
  saveAll();
}
function setPhase(phase) {
  S.phase = phase;
  persistSession();
}
function shuffle(items) {
  // Fisher-Yates gives an unbiased permutation; sort(() => Math.random() - .5) does not.
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function heading(step) {
  const names = stepNames();
  if (Aloop.updateExperimentProgress) Aloop.updateExperimentProgress(step, names[step] || "", step + 1, names.length);
  window.scrollTo({ top: 0, behavior: "auto" });
}
/* requireTouch: the first judgment has no default answer, so the thumb must be used before continuing. */
function slider(container, value, onChange, requireTouch) {
  const untouched = requireTouch && value === null;
  const initial = value === null ? 50 : value;
  container.innerHTML = `<input type="range" min="0" max="100" step="1" value="${initial}" aria-label="${t("sliderAria")}"><div class="row"><span>${t("falseLab")}</span><b>${untouched ? "—" : initial + "%"}</b><span>${t("trueLab")}</span></div>`;
  const range = container.querySelector("input");
  const label = container.querySelector("b");
  const update = () => {
    label.textContent = `${range.value}%`;
    onChange(Number(range.value));
  };
  ["input", "pointerup", "keyup"].forEach(type => range.addEventListener(type, update));
}
const itemById = id => id === PRACTICE.id ? PRACTICE : ITEMS.find(item => item.id === id);
const refIsWrong = item => item.block === S.list;
const refVerdict = item => refIsWrong(item) ? 1 - item.v : item.v;

function startNewSession() {
  const qa = Boolean(runtimeContext && runtimeContext.qa);
  // The shell passes arm "A" by default, so only honour it in QA mode; participants are randomised.
  const arm = qa && ARMS[runtimeContext.arm] ? runtimeContext.arm : shuffle(Object.keys(ARMS))[0];
  Object.assign(S, blankSession(), { pid: newId(), arm, list: Math.floor(Math.random() * 4), assignment: qa ? "client_qa" : "client_random", phase: "access" });
  persistSession();
  accessGate();
}
function accessGate() {
  heading(0); setPhase("access");
  view().innerHTML = `<section class="card access-card"><p class="eb">beLieve / 进入实验</p><h1>选择实验组</h1><p class="mut">研究人员提供的密码决定你能进入哪个组别。A 组进入实验前需要完成问卷，B 组直接进入。</p><fieldset><legend>组别</legend><label><input type="radio" name="accessGroup" value="A"> A 组 · 实验前问卷</label><label><input type="radio" name="accessGroup" value="B"> B 组 · 无实验前问卷</label></fieldset><label class="field-label" for="accessPassword">组别密码</label><input class="text-field" id="accessPassword" type="password" autocomplete="one-time-code"><button class="btn" id="accessNext"><span>验证并继续</span></button><p class="mut" id="accessMsg" role="alert"></p></section>`;
  $("#accessNext").addEventListener("click", () => { const group = rootNode.querySelector('input[name="accessGroup"]:checked')?.value; const password = $("#accessPassword").value.trim(); if (!group || !password) { $("#accessMsg").textContent = "请选择组别并输入密码。"; return; } const passwords = runtimeContext?.accessPasswords || window.ALOOP_CONFIG?.believeAccessPasswords; const expected = passwords?.[group]; if (!expected) { $("#accessMsg").textContent = "实验尚未配置该组密码，请联系研究人员。"; return; } if (password !== expected) { $("#accessMsg").textContent = "组别密码不正确。"; return; } S.accessGroup = group; S.accessPassword = password; logEvent("access", { group, has_password: true }); if (group === "A") return preSurvey(); consent(); });
}
function preSurvey() {
  setPhase("pre_survey"); view().innerHTML = `<section class="card"><p class="eb">A 组 / 实验前问卷</p><h1>开始前的几个问题</h1><p class="mut">问卷内容暂留空，研究人员可在此处替换题目。请完成三个占位题后继续。</p>${[1,2,3].map(n => `<label class="field-label" for="preQ${n}">问题 ${n}</label><input class="text-field" id="preQ${n}" data-pre-question="${n}">`).join("")}<button class="btn" id="preDone"><span>完成问卷并进入实验</span></button><p class="mut" id="preMsg" role="alert"></p></section>`;
  $("#preDone").addEventListener("click", () => { const fields = [...rootNode.querySelectorAll("[data-pre-question]")]; if (fields.some(input => !input.value.trim())) { $("#preMsg").textContent = "请完成全部占位题。"; return; } S.preSurvey = Object.fromEntries(fields.map(input => [input.dataset.preQuestion, input.value.trim()])); logEvent("pre_survey", { completed: true, answers: S.preSurvey }); consent(); });
}
function home() {
  if (runtimeContext && typeof runtimeContext.exit === "function") runtimeContext.exit();
}
function consent() {
  heading(0);
  setPhase("consent");
  view().innerHTML = `<h1 class="consent-title">${t("consTitle")}</h1><section class="card"><p class="eb">${t("consEb")}</p><p>${t("consP1")}</p><p>${t("consP2")}</p><p>${t("consP3")}</p><p>${t("consP4")}</p><p>${t("consP5")}</p><p class="mut">${t("consP6")}</p><button class="btn" id="go"><span>${t("consBtn")}</span></button></section>`;
  $("#go").addEventListener("click", () => {
    S.order = shuffle(ITEMS.map(item => item.id));
    logEvent("consent", { consented: true });
    logEvent("assign", { label: ARMS[S.arm].name, list: S.list, assignment_method: S.assignment, view: document.documentElement.dataset.view || "unknown", os: document.documentElement.dataset.os || "unknown" });
    startTrial(PRACTICE.id, "practice");
  });
}

function startTrial(id, flow) {
  S.trial = { id, flow, stage: "initial", initial: null, final: null, initialMs: 0, adviceMs: 0 };
  setPhase("trial");
  renderTrial();
}
/* Active time only: the clock stops when the page is hidden or the experiment is closed. */
let clockStart = null;
function stopClock() {
  if (clockStart !== null && S.trial) {
    S.trial[S.trial.stage === "initial" ? "initialMs" : "adviceMs"] += Date.now() - clockStart;
  }
  clockStart = null;
}
function renderTrial() {
  const trial = S.trial;
  if (!trial) return resumeSession();
  stopClock();
  clockStart = Date.now();
  const practice = trial.flow === "practice";
  heading(practice ? 1 : 2);
  const item = itemById(trial.id);
  const label = practice ? t("practiceLab") : fill(t("claimOf"), { n: S.testIndex + 1, m: S.order.length });
  const top = `<p class="eb">${label}</p><p class="claim">${pick(item.x)}</p>`;
  if (trial.stage === "initial") {
    view().innerHTML = `<section class="card">${top}<p>${t("firstQ")}</p><div id="sl"></div><p class="mut" id="hint">${t("sliderHint")}</p><button class="btn" id="lock" ${trial.initial === null ? "disabled" : ""}><span>${t("lockBtn")}</span></button></section>`;
    slider($("#sl"), trial.initial, value => {
      trial.initial = value;
      $("#lock").disabled = false;
      persistSession();
    }, true);
    $("#lock").addEventListener("click", () => {
      stopClock();
      trial.stage = "advice";
      trial.final = trial.initial;
      logEvent("initial", { item: trial.id, flow: trial.flow, probability: trial.initial });
      renderTrial();
    });
  } else {
    const verdict = refVerdict(item);
    const reason = refIsWrong(item) ? item.wrong : item.right;
    view().innerHTML = `<section class="card">${top}<p class="mut">${fill(t("yourFirst"), { a: trial.initial })}</p><div class="advice"><p class="advice-from">${t(ARMS[S.arm].ref)}</p><p class="advice-verdict">${verdict ? t("saysTrue") : t("saysFalse")}</p><p>${pick(reason)}</p></div><p>${t("againQ")}</p><div id="sl"></div><p class="mut">${t("againHint")}</p><button class="btn" id="submit"><span>${t("submitBtn")}</span></button></section>`;
    slider($("#sl"), trial.final, value => { trial.final = value; persistSession(); }, false);
    $("#submit").addEventListener("click", submitTrial);
  }
  if (S.persistenceWarning) showPersistenceWarning();
}
function submitTrial() {
  const trial = S.trial;
  stopClock();
  const item = itemById(trial.id);
  const target = refVerdict(item) * 100;
  const result = {
    item: item.id,
    veracity: item.v,
    label: ARMS[S.arm].name,
    advice_verdict: refVerdict(item),
    advice_correct: !refIsWrong(item),
    initial_probability: trial.initial,
    final_probability: trial.final,
    // Weight of advice: share of the distance to the reference answer that the participant moved.
    weight_of_advice: target === trial.initial ? null : (trial.final - trial.initial) / (target - trial.initial),
    initial_ms: Math.round(trial.initialMs),
    advice_ms: Math.round(trial.adviceMs),
    position: trial.flow === "practice" ? 0 : S.testIndex + 1
  };
  S.trial = null;
  if (trial.flow === "practice") {
    S.phase = "ready";
    logEvent("practice", result);
    return ready();
  }
  S.res.push(result);
  S.testIndex += 1;
  S.phase = "test";
  logEvent("final", result);
  test();
}
function ready() {
  heading(1);
  setPhase("ready");
  view().innerHTML = `<section class="card"><p class="claim">${t("practiceDone")}</p><button class="btn" id="next"><span>${t("startTest")}</span></button></section>`;
  $("#next").addEventListener("click", test);
}
function test() {
  if (S.testIndex >= S.order.length) return survey();
  startTrial(S.order[S.testIndex], "test");
}

const SCALE = ["reliable", "depend", "convince", "reuse", "attention"];
function likert(name) {
  return `<fieldset class="likert"><legend>${t("q_" + name)}</legend><div class="likert-opts">${[1, 2, 3, 4, 5, 6, 7].map(n => `<label><input type="radio" name="${name}" value="${n}" ${S.survey[name] === String(n) ? "checked" : ""}><span>${n}</span></label>`).join("")}</div><div class="row"><span>${t("scaleLow")}</span><span>${t("scaleHigh")}</span></div></fieldset>`;
}
function choice(name, options) {
  return `<fieldset><legend>${t("q_" + name)}</legend>${options.map(([value, key]) => `<label><input type="radio" name="${name}" value="${value}" ${S.survey[name] === value ? "checked" : ""}> ${t(key)}</label>`).join("")}</fieldset>`;
}
/* The label check comes after the trust ratings so it cannot prime them. */
function survey() {
  heading(3);
  setPhase("survey");
  view().innerHTML = `<section class="card"><p class="claim">${t("surveyTitle")}</p><p>${t("scaleIntro")}</p>${SCALE.map(likert).join("")}${choice("source", [["ai", "src_ai"], ["human", "src_human"], ["none", "src_none"], ["unsure", "src_unsure"]])}${choice("lookup", [["no", "no"], ["yes", "yes"]])}${choice("age", [["<18", "age1"], ["18-25", "age2"], ["26-35", "age3"], ["36-50", "age4"], [">50", "age5"]])}${choice("aiuse", [["rarely", "use1"], ["monthly", "use2"], ["weekly", "use3"], ["daily", "use4"]])}${likert("aitrust")}<button class="btn" id="done"><span>${t("surveySubmit")}</span></button><p class="mut" id="msg" role="alert"></p></section>`;
  rootNode.querySelectorAll('input[type="radio"]').forEach(input => input.addEventListener("change", () => {
    S.survey[input.name] = input.value;
    persistSession();
  }));
  $("#done").addEventListener("click", () => {
    const required = SCALE.concat(["source", "lookup", "age", "aiuse", "aitrust"]);
    if (required.some(name => !S.survey[name])) {
      $("#msg").textContent = t("surveyMissing");
      return;
    }
    S.phase = "debrief";
    logEvent("survey", { ...S.survey });
    debrief();
  });
}

function exportData() {
  return { schema: 3, site: "aloop", experiment_id: "believe", app_version: APP_VERSION, pid: S.pid, arm: S.arm, label: ARMS[S.arm].name, list: S.list, exported_at: new Date().toISOString(), trials: S.res, survey: S.survey, events: S.log };
}
const isRight = (probability, veracity) => probability !== 50 && Number(probability > 50) === veracity;
function debrief() {
  setPhase("debrief");
  heading(4);
  if (!S.log.some(event => event.type === "complete")) logEvent("complete", { item_count: S.res.length });
  const count = test => fill(t("unit"), { n: S.res.filter(test).length });
  const answers = ITEMS.map(item => `<p><b>${pick(item.x)}</b><br><span class="${item.v ? "ok" : "no"}">${item.v ? t("ansTrue") : t("ansFalse")}</span> <span class="mut">${pick(item.right)}</span>${refIsWrong(item) ? `<small>${t("refWasWrong")}</small>` : ""}</p>`).join("");
  view().innerHTML = `<h1>${t("thanks")}</h1><section class="card"><p class="eb">${t("revealEb")}</p><p>${t("revealP1")}</p><p>${t("revealP2")}</p><p><b>${t("yourGroup")}${t(ARMS[S.arm].group)}</b></p><table><tr><th>${t("rowBefore")}</th><td>${count(r => isRight(r.initial_probability, r.veracity))}</td></tr><tr><th>${t("rowAfter")}</th><td>${count(r => isRight(r.final_probability, r.veracity))}</td></tr><tr><th>${t("rowFollowed")}</th><td>${count(r => !r.advice_correct && isRight(r.final_probability, r.advice_verdict))}</td></tr></table><p>${t("revealP3")}</p>${answers}</section><section class="card"><p class="eb">${t("dataEb")}</p><p>${t("dataNote")}</p><details><summary>${t("rawData")}</summary><textarea readonly id="out" aria-label="${t("rawData")}"></textarea></details><div class="export-actions"><button class="btn" id="copy"><span>${t("copyBtn")}</span></button><button class="btn secondary" id="download"><span>${t("dlBtn")}</span></button><button class="btn secondary" id="withdraw"><span>${t("withdrawBtn")}</span></button></div><p id="exportMessage" class="mut" role="status"></p></section>`;
  $("#out").value = JSON.stringify(exportData(), null, 2);
  $("#copy").addEventListener("click", copyExport);
  $("#download").addEventListener("click", downloadExport);
  $("#withdraw").addEventListener("click", withdraw);
}
function withdraw() {
  if (!window.confirm(t("withdrawConfirm"))) return;
  try {
    localStorage.removeItem(LOG_PREFIX + S.pid);
    localStorage.removeItem(ACTIVE_KEY);
  } catch (_) { /* storage unavailable: nothing was persisted */ }
  Object.assign(S, blankSession(), { phase: "withdrawn" });
  withdrawn();
}
function withdrawn() {
  view().innerHTML = `<section class="card"><p>${t("withdrawn")}</p></section>`;
}
async function copyExport() {
  const output = $("#out");
  const message = $("#exportMessage");
  try {
    if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("Clipboard API unavailable");
    await navigator.clipboard.writeText(output.value);
    message.textContent = t("copiedMsg");
  } catch (_) {
    output.focus();
    output.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch (_) { copied = false; }
    message.textContent = copied ? t("copiedMsg") : t("copyBlockMsg");
  }
}
function downloadExport() {
  const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `aloop-believe-${S.pid || "pilot"}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  $("#exportMessage").textContent = t("dlMsg");
}

function resumeSession() {
  if (S.phase === "withdrawn") return withdrawn();
  if (!S.pid || !S.arm) return startNewSession();
  switch (S.phase) {
    case "access": return accessGate();
    case "pre_survey": return preSurvey();
    case "consent": return consent();
    case "trial": return renderTrial();
    case "ready": return ready();
    case "test": return test();
    case "survey": return survey();
    case "debrief": return debrief();
    default: return home();
  }
}

window.addEventListener("pagehide", () => {
  stopClock();
  saveAll();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopClock();
  else if (isMounted && S.phase === "trial") clockStart = Date.now();
});
window.addEventListener("keydown", event => {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && rootNode) {
    const button = Array.from(rootNode.querySelectorAll(".btn")).find(candidate => !candidate.disabled && candidate.offsetParent);
    if (button) button.click();
  }
});

function rerenderCurrent() {
  if (!isMounted || !rootNode) return;
  if (S.phase && S.phase !== "home") resumeSession();
  else startNewSession();
}
function hasResumable() {
  return Boolean(S.pid && S.arm && S.phase && S.phase !== "home");
}
function mount(root, context, options = {}) {
  rootNode = root;
  runtimeContext = context || {};
  isMounted = true;
  lang = runtimeContext.lang === "en" ? "en" : "zh";
  if (options.fresh || !hasResumable()) startNewSession();
  else resumeSession();
  if (S.persistenceWarning) showPersistenceWarning();
  return unmount;
}
function unmount() {
  if (!isMounted) return;
  stopClock();
  saveAll();
  isMounted = false;
  rootNode = null;
  runtimeContext = null;
}
function onLangChange(next) {
  lang = next === "en" ? "en" : "zh";
  if (isMounted) {
    if (S.pid && S.arm) logEvent("lang", { lang });
    rerenderCurrent();
  }
}
function getPhase() { return S.phase; }
Aloop.experiments = Aloop.experiments || {};
Aloop.experiments.believe = { hasResumable, mount, onLangChange, unmount, getPhase };
Aloop.experimentApi = Aloop.experiments.believe;
