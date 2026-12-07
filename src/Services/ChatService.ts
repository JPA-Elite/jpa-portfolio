import { gettext } from "@/core/getText";
import { KnowledgeBaseService, type KnowledgeSection } from "@/Services/KnowledgeBaseService";
import { GeminiService, type ChatTurn } from "@/Services/GeminiService";
import { SortOrder } from "@/core/configurations";
import { SURVEY_LINKS } from "@/constants/site";
import { cache } from "@/lib/cache";
import { SITE_PROFESSIONAL } from "@/site/constants";

export const CHAT_MATCH_THRESHOLD = 0.36;
export const CHAT_SUGGEST_THRESHOLD = 0.28;

export const CHAT_SESSION_TTL_SECONDS = 3600;
export const CHAT_SESSION_MAX_COUNT = 300;
export const CHAT_SESSION_MAX_TURNS = 24;

export const CHAT_COVERAGE_THRESHOLD = 0.5;
export const CHAT_FUZZY_WORD_RATIO = 0.8;
export const CHAT_KB_GUARD_THRESHOLD = 0.62;

export const CHAT_AI_KB_CHAR_BUDGET = 8000;
export const CHAT_AI_KB_MAX_SECTIONS = 10;
export const CHAT_QA_CACHE_TTL_SECONDS = 120;
export const CHAT_LIVE_CONTEXT_TTL_SECONDS = 60;

let shared_knowledge_base_service: KnowledgeBaseService | null = null;

export const CHAT_AI_ALWAYS_KEYS = new Set([
  "name",
  "age",
  "job",
  "skills",
  "contact",
  "education",
  "booking",
]);
export const CHAT_AI_ALWAYS_HEADINGS = new Set([
  "What is your name?",
  "What is your age?",
  "When is your birthday?",
  "What is your job?",
  "Tell me about yourself",
  "Summary",
  "Skills",
  "Education",
  "Certifications",
  "Contact",
  "Booking",
  "What pages does this website have?",
  "What is this chat assistant?",
]);

export const DYNAMIC_KB_QUESTIONS = new Set(["What is your job?"]);

export const CHAT_STOPWORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "am", "be", "been", "being",
  "do", "does", "did", "doing", "what", "whats", "which", "when", "where",
  "who", "whom", "whose", "why", "how", "your", "yours", "you", "yourself",
  "i", "me", "my", "mine", "myself", "we", "us", "our", "ours",
  "he", "she", "him", "her", "his", "hers", "it", "its", "they", "them", "their", "theirs",
  "to", "of", "in", "on", "at", "for", "with", "by", "from", "up", "down", "out", "off", "over", "under",
  "and", "or", "but", "not", "no", "nor", "so", "than", "too", "very", "just",
  "can", "could", "would", "should", "shall", "will", "please", "tell", "about",
  "that", "this", "these", "those", "there", "here", "want", "know", "need",
  "ang", "mga", "nga", "ug", "sa", "kay", "na", "pa", "ba", "ng", "ay",
  "ako", "ko", "ka", "ikaw", "akong", "imong", "iyang", "mo",
  "kini", "kana", "kanang", "didto", "diri", "namo", "nila", "sila",
  "ito", "iyan", "iyon", "doon", "dito", "si", "sina", "para", "may",
  "pero", "kung", "kapag", "niya", "kanila",
]);

export const CHAT_ALIASES: Record<string, string[]> = {
  "What is your name?": [
    "who are you", "introduce yourself", "your name", "name", "what is your full name",
    "full name", "tell me your name", "what's your name",
  ],
  "What is your age?": [
    "how old", "years old", "age", "born", "birthday", "birthdate", "year born",
    "how old are you",
  ],
  "What do you call yourself?": [
    "nickname", "call you", "nicknames", "what should i call you", "your nickname",
  ],
  "What is your job?": [
    "what do you do", "occupation", "profession", "work", "job", "job title",
    "what do you do for a living", "your job", "what is your work",
  ],
  "What is your favorite sport?": [
    "favorite sport", "sport", "basketball", "hobby", "games", "play", "what sport",
    "favorite hobby", "what do you play",
  ],
  "What is your favorite subject?": [
    "favorite subject", "subject", "math", "school subject", "favorite class",
    "what subject",
  ],
  "Where do you live?": [
    "where do you live", "where are you from", "location", "address", "hometown",
    "home", "where you live", "your hometown", "from where", "where do you stay",
  ],
  "What is your dream job?": [
    "dream job", "dream", "aspiration", "future job", "become", "what do you want to be",
    "dream career",
  ],
  "What type of person are you?": [
    "type of person", "personality", "describe yourself", "introvert", "behavior",
    "character", "what kind of person",
  ],
  "What is your favorite programming language?": [
    "programming language", "programming", "coding", "code", "python", "language",
    "favorite language", "what language", "what programming language",
  ],
};

export const CHAT_ALIASES_LOCALIZED: Record<string, Record<string, string[]>> = {
  ceb: {
    "What is your name?": ["kinsa ka", "unsa imong pangalan", "pangalan"],
    "What is your age?": ["pila imong edad", "edad", "panuigon"],
    "What is your job?": ["unsa imong trabaho", "trabaho"],
    "What is your favorite sport?": ["paborito nga dula", "paborito nga sports"],
    "Where do you live?": ["asa ka nagpuyo", "asa ka taga", "puy-anan", "tagadiha"],
    "What is your dream job?": ["pangandoy nga trabaho", "pangandoy"],
    "What type of person are you?": ["unsa nga klase sa tao", "klase sa tao"],
    "What is your favorite programming language?": [
      "paborito nga programming language",
      "paborito nga language",
    ],
  },
  fil_PH: {
    "What is your name?": ["sino ka", "ano pangalan mo", "pangalan"],
    "What is your age?": ["ilang taon mo", "edad"],
    "What is your job?": ["ano trabaho mo", "trabaho"],
    "What is your favorite sport?": ["paborito mong laro", "laro"],
    "Where do you live?": ["saan ka nakatira", "taga saan"],
    "What is your dream job?": ["pangarap na trabaho", "pangarap"],
    "What type of person are you?": ["anong klaseng tao", "klase ng tao"],
    "What is your favorite programming language?": [
      "paborito mong programming language",
      "paboritong language",
    ],
  },
  fr: {
    "What is your name?": ["comment tu t'appelles", "ton nom", "quel est ton nom"],
    "What is your age?": ["quel age as tu", "ton age"],
    "What is your job?": ["quel est ton travail", "ton metier", "c'est quoi ton travail"],
    "What is your favorite sport?": ["ton sport prefere", "sport prefere"],
    "Where do you live?": ["ou habites tu", "tu habites ou", "d'ou viens tu"],
    "What is your dream job?": ["ton reve", "metier de reve"],
    "What type of person are you?": ["quel genre de personne"],
    "What is your favorite programming language?": [
      "ton langage de programmation prefere",
      "langage prefere",
    ],
  },
};

export const FOLLOW_UP_MORE_PATTERNS = [
  "tell me more", "more details", "more info", "more information", "details",
  "elaborate", "elaborate more", "explain more", "expand", "go on", "continue",
  "and then", "more about", "what else", "anything else", "tell me about it",
  "talk more", "keep going", "give me more", "more",
];

export const FOLLOW_UP_WHICH_PATTERNS = [
  "which one", "which of them", "which of these", "which one is",
  "how about", "what about", "pick one", "choose one",
];

export const PARTTIME_PATTERNS = [
  "part time", "part-time", "parttime", "side job", "side gig",
  "sideline", "second job", "extra income", "moonlight",
];

export const COMPLAINT_PATTERNS = [
  "answer my question", "answer the question", "answer me",
  "you did not answer", "you didnt answer", "you didn't answer",
  "not answering", "never answered", "not what i asked",
  "not what i am asking", "that is not what", "thats not what",
  "that is not what i asked", "i am asking", "are you listening",
];

export const PERSONAL_TOPIC_STEMS = [
  "your name", "pangalan", "ngalan",
  "old are you", "edad", "taong gulang", "pila ka tuig",
  "birthday", "kaarawan", "natawhan", "when were you born",
  "do you live", "where do you live", "live alone",
  "nagpuyo", "nakatira",
  "crush", "uyab", "syota", "nobyo", "nobya",
  "zodiac", "minyo", "ulitawo", "dalaga", "binata",
  "favorite sport", "dula",
  "favorite song", "kanta",
  "hobby", "hobbies", "hilig", "for fun",
  "favorite food", "pagkaon", "pagkain",
  "favorite movie", "pelikula",
  "favorite color", "kolor",
];

export const ORDINAL_WORDS: Record<string, number> = {
  first: 0, "1st": 0,
  second: 1, "2nd": 1,
  third: 2, "3rd": 2,
  fourth: 3, "4th": 3,
  fifth: 4, "5th": 4,
  sixth: 5, "6th": 5,
};

export const SENSITIVE_WORDS = new Set([
  "password", "passcode", "secret", "secret key", "api key", "apikey",
  "access token", "token", "oauth", "credential", "credentials", "private key",
  "ssh", "login", "auth", "session id", "cookie", "credit card", "debit card",
  "card number", "cvv", "cvc", "bank account", "banking", "ssn", "social security",
  "national id", "passport",
]);

export const EMOJI_ONLY_PATTERN =
  /[\u{1F000}-\u{1FAFF}\u{1F900}-\u{1F9FF}\u2600-\u27BF\u2B50\u2764\uFE0F\u2728]/u;

export const GREETING_PATTERNS = [
  "hi", "hello", "hey", "hola", "kumusta",
  "good morning", "good afternoon", "good evening", "good day",
];

export const QUICK_QUESTIONS_PATTERNS = [
  "suggested questions",
  "quick questions",
  "what can you answer",
  "what can i ask",
  "what can you do",
  "show the questions",
  "list the questions",
  "what are the options",
  "help",
];

export const FAREWELL_PHRASES = [
  "bye", "goodbye", "see you", "see ya", "farewell", "good night", "talk to you later",
];

export const APPRECIATION_PHRASES = [
  "thanks", "thank you", "thank", "awesome", "amazing", "excellent", "wow", "cool",
  "great", "nice", "nice one", "love it", "loved it", "liked it", "appreciate it",
  "brilliant", "perfect", "helpful", "well done", "good job", "good answer",
  "that's good", "thats good", "very good", "so good",
];

export const HOW_ARE_YOU_PATTERNS = [
  "how are you", "how's it going", "hows it going", "how are you doing",
  "you good", "how have you been", "how is it going", "how are u",
];

export const GIRLFRIEND_PATTERNS = [
  "girlfriend", "girl friend", "gf", "fiona", "samantha", "escarro",
];

export const GIRLFRIEND_PRIVATE_PATTERNS = [
  "contact", "contacts", "contact number", "number", "phone", "cellphone",
  "cell phone", "mobile", "email", "address", "facebook", "instagram",
  "messenger", "whatsapp", "tiktok", "social media", "socials", "reach",
];

export const GIRLFRIEND_COMPANY_WORDS = [
  "company", "which company", "what company", "her company",
  "employer", "where does she work", "where do she work", "where she works",
];

export const GIRLFRIEND_AGE_WORDS = [
  "age", "how old", "years old", "year old", "old", "birthday", "birthdate",
  "born", "edad", "panuigon", "taon", "anyos",
];

export const GIRLFRIEND_BIRTHDAY = { year: 2005, month: 4, day: 11 };

export const UNRELATED_PATTERNS = [
  "1 + 1", "1+1", "2 + 2", "2+2", "3 + 3", "4 + 4", "5 + 5", "10 + 10",
  "plus", "minus", "multiply", "multiplied", "divided by", "divide", "division",
  "equation", "calculate", "calculator", "solve", "math problem", "math question",
  "weather", "temperature", "forecast", "is it raining", "is it sunny",
  "recipe", "cooking", "bake", "baking", "ingredients",
  "translate", "translation",
  "capital of", "population of", "currency of",
];

export const PROJECTS_PATTERNS = [
  "projects", "project", "what have you built", "what did you build", "your works",
  "portfolio projects", "key projects", "what do you build",
];

export const EXPERIENCE_PATTERNS = [
  "your experience", "work history", "where did you work", "where have you worked",
  "companies you worked", "your job history", "career journey", "company roadmap",
  "roadmap", "internship", "intern",
];

export const SUMMARY_PATTERNS = [
  "years of experience", "years of coding", "how many projects", "how experienced",
  "experience level", "your stats", "projects shipped",
];

export const ABOUT_PATTERNS = [
  "tell me about yourself", "about you", "about yourself", "tell me about you",
];

export const CERTIFICATIONS_PATTERNS = [
  "certifications", "certification", "certificates", "certs", "certified",
];

export const EDUCATION_PATTERNS = [
  "education", "school", "resume", "degree", "where did you study", "college",
  "academic", "university", "studied",
];

export const GALLERY_PATTERNS = [
  "gallery", "photos", "pictures", "your photos", "photographs", "images",
];

export const VLOG_PATTERNS = ["vlog", "vlogs", "videos", "your vlog", "video", "watch"];

export const MUSIC_PATTERNS = [
  "music", "songs", "playlist", "favorite music", "song", "your music",
  "artist", "artists", "who sings", "who composed", "who wrote the song",
];

export const DONATION_PATTERNS = [
  "donate", "donation", "support you", "send a gift", "contribution", "donate money",
  "gift",
];

export const BOOKING_PATTERNS = [
  "book", "booking", "book you", "appointment", "hire", "services", "rates",
  "consultation", "session", "schedule", "employ",
];

export const CONCERN_PATTERNS = [
  "concern", "feedback", "complaint", "share your thoughts", "give feedback",
  "report", "suggestion",
];

export const QR_CODE_PATTERNS = ["qr", "qr code", "qrcode"];

export const SURVEY_LINK_PATTERNS = [
  "survey link", "survey url", "survey button", "take the survey",
  "google form", "google forms", "forms.gle", "the survey",
];

export const SURVEY_URL_DEFAULT = SURVEY_LINKS.default;
export const SURVEY_URL_PROFESSIONAL = SURVEY_LINKS.professional;

export const URL_QUESTION_PATTERNS = [
  "what is the url", "whats the url", "what is url", "whats url", "whats your url",
  "what is your url", "what is the link", "whats the link", "what is link",
  "what is your website", "whats your website",
  "the url for", "the url of", "url for", "url of",
  "the link for", "the link of", "link for", "link of",
  "give me the url", "give me the link", "send me the url", "send me the link",
  "send the url", "send the link",
  "where can i find", "where do i find",
  "take me to", "how do i go to", "how to go to",
  "link to the", "url to the",
];

export const SOCIAL_LINK_WORDS = [
  "facebook", "instagram", "linkedin", "github", "twitter", "social", "email",
];

export const PAGE_TOPIC_KEYWORDS: Array<[string, string[]]> = [
  ["donation", ["donation", "donate", "qr"]],
  ["gallery", ["gallery", "photos", "pictures"]],
  ["vlog", ["vlog", "video"]],
  ["music", ["music", "song"]],
  ["build", ["booking", "book", "build", "hire", "appointment", "schedule", "consultation"]],
  ["concern", ["concern", "feedback", "complaint"]],
  ["portfolio", ["portfolio", "project", "projects", "resume"]],
  ["home", ["home", "website", "site"]],
];

export const PAGE_PATHS: Record<string, string> = {
  home: "/",
  portfolio: "/portfolio",
  gallery: "/gallery",
  vlog: "/vlog",
  music: "/music",
  donation: "/donation",
  build: "/build",
  concern: "/concern",
};

export const TOPIC_HANDLERS: Array<[string, string[], string]> = [
  ["summary", SUMMARY_PATTERNS, "_topic_summary"],
  ["about", ABOUT_PATTERNS, "_topic_about"],
  ["projects", PROJECTS_PATTERNS, "_topic_projects"],
  ["experience", EXPERIENCE_PATTERNS, "_topic_experience"],
  ["certifications", CERTIFICATIONS_PATTERNS, "_topic_certifications"],
  ["education", EDUCATION_PATTERNS, "_topic_education"],
  ["gallery", GALLERY_PATTERNS, "_topic_gallery"],
  ["vlog", VLOG_PATTERNS, "_topic_vlog"],
  ["music", MUSIC_PATTERNS, "_topic_music"],
  ["donation", DONATION_PATTERNS, "_topic_donation"],
  ["booking", BOOKING_PATTERNS, "_topic_booking"],
  ["concern", CONCERN_PATTERNS, "_topic_concern"],
];

export const TOPIC_METHODS: Record<string, string> = Object.fromEntries(
  TOPIC_HANDLERS.map(([name, , method]) => [name, method]),
);

export const PROFESSIONAL_QUESTION_HEADINGS = new Set([
  "Tell me about yourself",
  "Summary",
  "What is your professional mindset?",
  "What are your goals?",
  "What is your job?",
  "What is your dream job?",
  "Skills",
  "What programming languages do you know?",
  "What frameworks do you use?",
  "What databases and tools do you use?",
  "What is your experience with Python?",
  "What is your experience with JavaScript?",
  "What do you use Java for?",
  "What is your experience with Angular?",
  "What is your experience with React?",
  "What is your experience with Laravel?",
  "What is your experience with Vue?",
  "What is your experience with Flask?",
  "Certifications",
  "Education",
  "What is your career journey?",
  "How did you get into software engineering?",
  "What did you learn from your internships?",
  "Do you have team experience?",
  "Which project are you most proud of?",
  "What is your development process?",
  "What motivates you?",
  "What are your strengths?",
  "What are your weaknesses?",
  "Do you prefer working alone?",
  "What advice do you have for aspiring developers?",
  "What is on the Portfolio page?",
  "Is there a resume?",
  "What technology is this website built with?",
  "What is professional mode?",
  "Contact",
  "Are you available for work?",
  "Are you open to freelance work?",
  "Are you open to part-time work?",
  "Booking",
  "How much do you charge?",
  "How long does a project take?",
  "Do you provide support after a project?",
]);

export const PROFESSIONAL_QUESTION_LABELS: Record<string, string> = {
  "Tell me about yourself": "Can you tell me about yourself?",
  Summary: "What is your professional summary?",
  Skills: "What are your skills?",
  Certifications: "What certifications do you have?",
  Education: "What is your educational background?",
  Contact: "How can I contact you?",
  Booking: "How do I book your services?",
};

export const DEVELOPERS_PATTERNS = [
  "who made this", "who built this", "who developed this", "who created this",
  "who designed", "credits", "who made the site",
  "who made this website", "who built the website",
];

export const IDENTITY_PATTERNS = [
  "who made you", "who created you", "who built you", "are you a robot",
  "are you real", "are you ai", "are you an ai", "are you human", "are you a bot",
];

export const NEGATIVE_PHRASES = [
  "that's wrong", "thats wrong", "not helpful", "bad answer", "you're wrong",
  "youre wrong", "incorrect", "useless", "wrong answer", "doesn't work",
];

export const JOKE_PATTERNS = [
  "tell me a joke", "make me laugh", "say something funny", "a joke", "joke", "funny",
];

export const REDIRECT_PHRASES = [
  "i don't understand", "i dont understand", "what do you mean", "i don't get it",
  "i dont get it", "confused", "im lost", "im confused", "i'm confused",
];

export const NOISE_PREFIXES = [
  "please tell me", "can you tell me", "could you tell me", "do you know",
  "i want to know", "i would like to know", "can i know", "hey", "hello", "hi",
  "well", "so",
];

export const CONTRACTIONS: Record<string, string> = {
  wats: "what is", whats: "what is", wat: "what", wut: "what",
  wheres: "where is", whre: "where", "where'd": "where did",
  ur: "your", u: "you", im: "i am", dont: "do not",
  doesnt: "does not", didnt: "did not", cant: "can not",
  thats: "that is", wouldnt: "would not", wanna: "want to",
  gonna: "going to", pls: "please", plz: "please", hows: "how is",
};

export type ChatReply = {
  answer: string;
  action: string | null;
  matched_question: string | null;
};

export type ChatItemRecord = { title: string; detail: string };

export type ChatQaItem = {
  question: string;
  answer: string;
  aliases: string[];
  source_heading: string;
  display_question?: string;
};

type SessionState = {
  updated_at: number;
  last_topic: string | null;
  last_item: ChatItemRecord | null;
  last_items: ChatItemRecord[] | null;
  turns: Array<Record<string, any>>;
};

export type ChatServiceDeps = {
  key_project_service?: any;
  company_roadmap_service?: any;
  gallery_service?: any;
  video_service?: any;
  music_service?: any;
  knowledge_base_service?: KnowledgeBaseService | null;
  gemini_service?: GeminiService | null;
  site?: string;
  base_url?: string;
};

type Prepared = ChatReply | { message: string; normalized: string; expanded: string; work_restricted: boolean };

export class ChatService {
  readonly key_project_service: any;
  readonly company_roadmap_service: any;
  readonly gallery_service: any;
  readonly video_service: any;
  readonly music_service: any;
  readonly knowledge_base_service: KnowledgeBaseService | null;
  gemini_service: GeminiService | null;
  private readonly _site: string;
  private readonly _base_url: string;
  private _kb_cache: KnowledgeBaseService | null = null;
  private _locale = "en";
  private _session_id: string | null = null;
  private _last_topic: string | null = null;
  private _last_item: ChatItemRecord | null = null;
  private _last_reply_items: ChatItemRecord[] | null = null;
  private _sessions = new Map<string, SessionState>();

  constructor(deps: ChatServiceDeps = {}) {
    this.key_project_service = deps.key_project_service ?? null;
    this.company_roadmap_service = deps.company_roadmap_service ?? null;
    this.gallery_service = deps.gallery_service ?? null;
    this.video_service = deps.video_service ?? null;
    this.music_service = deps.music_service ?? null;
    this.knowledge_base_service = deps.knowledge_base_service ?? null;
    this.gemini_service = deps.gemini_service ?? null;
    this._site = deps.site ?? SITE_PROFESSIONAL === deps.site ? "professional" : deps.site ?? "";
    this._base_url = deps.base_url ?? process.env.SITE_URL ?? "";
  }

  _knowledge_base(): KnowledgeBaseService {
    if (this._kb_cache === null) {
      this._kb_cache =
        this.knowledge_base_service ??
        (shared_knowledge_base_service ??= new KnowledgeBaseService());
    }
    return this._kb_cache;
  }

  _kb_section_by_key(key: string): KnowledgeSection | null {
    for (const section of this._knowledge_base().sections()) {
      if (section.key === key) {
        return section;
      }
    }
    return null;
  }

  _current_locale(): string {
    return this._locale || "en";
  }

  _kb_section_reply(key: string, fallback_key: string): string {
    const locale = this._current_locale();
    const section = this._kb_section_by_key(key);
    if (section) {
      const loc = (section.localized[locale] ?? {}) as Record<string, any>;
      const body = loc.body ?? section.body;
      if (body) {
        return String(body);
      }
    }
    return gettext(fallback_key, locale);
  }

  async get_qa_data(professional_only: boolean | null = null): Promise<ChatQaItem[]> {
    const items = await this._qa_items();
    if (this.knowledge_base_service !== null) {
      return items;
    }
    const onlyProfessional =
      professional_only === null ? this._is_professional_site() : professional_only;
    if (!onlyProfessional) {
      return items;
    }
    const filtered = this._work_qa(items);
    return filtered.length ? filtered : items;
  }

  private async _qa_items(): Promise<ChatQaItem[]> {
    const locale = this._current_locale();
    const cacheable = this.knowledge_base_service === null;
    const key = `chat_qa_data:${locale}`;
    if (cacheable) {
      const cached = cache.get<ChatQaItem[]>(key);
      if (cached) {
        return cached;
      }
    }
    const items = await Promise.all(
      this._knowledge_base()
        .sections()
        .map((section) => this._qa_item(section, locale)),
    );
    if (cacheable) {
      cache.set(key, items, CHAT_QA_CACHE_TTL_SECONDS);
    }
    return items;
  }

  _is_professional_site(): boolean {
    return this._site === "professional";
  }

  _work_only_refusal(): ChatReply {
    this._last_topic = null;
    this._last_item = null;
    this._last_reply_items = null;
    return this._reply(gettext("chat_work_only_reply", this._current_locale()), "expand_options");
  }

  _mentions_girlfriend(normalized: string): boolean {
    return Boolean(
      this._resolve_girlfriend_contact(normalized) ||
        this._resolve_girlfriend_followup_contact(normalized) ||
        this._resolve_girlfriend_company(normalized) ||
        this._resolve_girlfriend_followup_company(normalized) ||
        this._resolve_girlfriend_age(normalized) ||
        this._resolve_girlfriend_followup_age(normalized) ||
        this._resolve_girlfriend(normalized) ||
        this._resolve_girlfriend_followup(normalized) ||
        this._is_girlfriend_question(normalized),
    );
  }

  _work_qa(qa_data: ChatQaItem[]): ChatQaItem[] {
    const labeled: ChatQaItem[] = [];
    for (const item of qa_data ?? []) {
      const key = item.source_heading || item.question;
      if (!PROFESSIONAL_QUESTION_HEADINGS.has(key)) {
        continue;
      }
      labeled.push({
        ...item,
        display_question: PROFESSIONAL_QUESTION_LABELS[key] ?? item.question,
      });
    }
    return labeled;
  }

  _option_label(item: ChatQaItem): string {
    return item.display_question || item.question || "";
  }

  async _qa_item(section: KnowledgeSection, locale: string): Promise<ChatQaItem> {
    const loc = (section.localized[locale] ?? {}) as Record<string, any>;
    const question = String(loc.heading ?? section.heading);
    let answer = String(loc.body ?? section.body);
    if (DYNAMIC_KB_QUESTIONS.has(question)) {
      const dynamic = await this._current_company_reply();
      if (dynamic) {
        answer = dynamic;
      }
    }

    const aliases = [...section.aliases];
    for (const alias of (loc.aliases as string[]) ?? []) {
      if (!aliases.includes(alias)) {
        aliases.push(alias);
      }
    }

    return {
      question,
      answer,
      aliases,
      source_heading: section.heading,
    };
  }

  _collect_aliases(item: ChatQaItem): string[] {
    const q_text = item.question || "";
    const aliases = [...(CHAT_ALIASES[q_text] ?? [])];
    aliases.push(...(item.aliases ?? []));

    const langs = [this._locale];
    if (this._locale === "ceb" || this._locale === "fil_PH") {
      langs.push(this._locale === "ceb" ? "fil_PH" : "ceb");
    }
    for (const lang of langs) {
      aliases.push(...((CHAT_ALIASES_LOCALIZED[lang] ?? {})[q_text] ?? []));
    }
    return aliases;
  }

  async _kb_answer_for(item: ChatQaItem): Promise<string> {
    if (DYNAMIC_KB_QUESTIONS.has(item.source_heading)) {
      const dynamic = await this._current_company_reply();
      if (dynamic !== null) {
        return dynamic;
      }
    }
    return item.answer;
  }

  _current_roadmap_entry(entries: Record<string, any>[]): Record<string, any> | null {
    if (!entries.length) {
      return null;
    }
    const present = entries.filter((entry) =>
      String(entry.period ?? "").toLowerCase().includes("present"),
    );
    const pool = present.length ? present : entries;
    return pool.reduce((best, entry) =>
      Number(entry.sort_order ?? 0) > Number(best.sort_order ?? 0) ? entry : best,
    );
  }

  _company_reply_from(items: any[]): string | null {
    const entries = (items ?? []).map((item) => this._as_dict(item));
    const current = this._current_roadmap_entry(entries);
    if (!current) {
      return null;
    }
    const role = this._localize_roadmap_role(current);
    const company = String(current.company_name ?? "").trim();
    if (!role || !company) {
      return null;
    }
    return gettext("chat_current_role_reply", this._current_locale())
      .replace("{role}", role)
      .replace("{company}", company);
  }

  async _current_company_reply(): Promise<string | null> {
    if (this.company_roadmap_service === null) {
      return null;
    }
    try {
      const items = await this.company_roadmap_service.get_active_company_roadmaps();
      return this._company_reply_from(items);
    } catch {
      return null;
    }
  }

  async _kb_match(expanded: string): Promise<ChatReply | null> {
    const qa = await this.get_qa_data();
    const best = this._find_best_qa(expanded, qa);
    if (best && best.score >= CHAT_KB_GUARD_THRESHOLD) {
      return this._reply(
        this._apply_age(await this._kb_answer_for(best.qa)),
        null,
        best.qa.question,
      );
    }
    return null;
  }

  _is_count_question(expanded: string): boolean {
    if (["how many", "count", "number of", "total"].some((word) => expanded.includes(word))) {
      return true;
    }
    if (this._locale === "ceb" && ["pila", "tagpila", "pila ka"].some((w) => expanded.includes(w))) {
      return true;
    }
    if (
      this._locale === "fil_PH" &&
      ["ilan", "ilan ba", "gaano karami"].some((w) => expanded.includes(w))
    ) {
      return true;
    }
    return false;
  }

  async resolve(message: string, qa_data: ChatQaItem[] | null = null, session_id: string | null = null): Promise<ChatReply> {
    const prepared = await this._prepare_resolution(message, qa_data, session_id);
    if (!("message" in prepared)) {
      return prepared;
    }
    const { message: msg, normalized, expanded, work_restricted } = prepared;

    const instant = await this._instant_reply(msg, expanded, work_restricted, qa_data);
    if (instant) {
      return instant;
    }

    let ai_answer: string | null = null;
    if (!this._blocks_ai(expanded, work_restricted)) {
      ai_answer = await this._ai_chat_answer(msg);
    }
    if (ai_answer) {
      return this._reply(ai_answer);
    }

    return this._resolve_after_ai(msg, normalized, expanded, work_restricted, qa_data);
  }

  async *resolve_stream(
    message: string,
    qa_data: ChatQaItem[] | null = null,
    session_id: string | null = null,
    signal: AbortSignal | null = null,
  ): AsyncGenerator<Record<string, any>> {
    const started_at = Date.now();
    const prepared = await this._prepare_resolution(message, qa_data, session_id);
    if (!("message" in prepared)) {
      yield { type: "final", result: prepared };
      return;
    }
    const { message: msg, normalized, expanded, work_restricted } = prepared;

    const instant = await this._instant_reply(msg, expanded, work_restricted, qa_data);
    if (instant) {
      this._log_timing(started_at, null, "instant");
      yield { type: "final", result: instant };
      return;
    }

    let answer = "";
    let first_token_at: number | null = null;
    if (!this._blocks_ai(expanded, work_restricted)) {
      for await (const token of this._ai_chat_answer_stream(msg, signal)) {
        if (signal?.aborted) {
          return;
        }
        if (first_token_at === null) {
          first_token_at = Date.now();
        }
        answer += token;
        yield { type: "token", text: token };
      }
    }
    answer = answer.trim();
    if (answer) {
      this._log_timing(started_at, first_token_at, "ai");
      yield { type: "final", result: this._reply(answer) };
      return;
    }
    const result = await this._resolve_after_ai(msg, normalized, expanded, work_restricted, qa_data);
    this._log_timing(started_at, first_token_at, "fallback");
    yield { type: "final", result };
  }

  async _instant_reply(
    message: string,
    expanded: string,
    work_restricted: boolean,
    qa_data: ChatQaItem[] | null,
  ): Promise<ChatReply | null> {
    if (
      work_restricted &&
      ["she", "her", "hers", "herself"].some((word) => this._contains_word(expanded, word))
    ) {
      return null;
    }
    const qa = qa_data ?? (await this.get_qa_data());
    const exact = await this._get_exact_answer(message, qa);
    if (exact) {
      return this._reply(exact, null, message);
    }
    const best = this._find_best_qa(expanded, qa);
    if (best && best.score >= CHAT_KB_GUARD_THRESHOLD) {
      return this._reply(
        this._apply_age(await this._kb_answer_for(best.qa)),
        null,
        best.qa.question,
      );
    }
    return null;
  }

  _log_timing(started_at: number, first_token_at: number | null, source: string): void {
    if (process.env.CHAT_TIMING_LOGS !== "1") {
      return;
    }
    const total_ms = Date.now() - started_at;
    const ttft_ms = first_token_at === null ? "none" : String(first_token_at - started_at);
    console.info(`[chat] source=${source} ttft_ms=${ttft_ms} total_ms=${total_ms}`);
  }

  _blocks_ai(expanded: string, work_restricted: boolean): boolean {
    if (!work_restricted) {
      return false;
    }
    return ["she", "her", "hers", "herself"].some((word) => this._contains_word(expanded, word));
  }

  async _prepare_resolution(
    message: string,
    qa_data: ChatQaItem[] | null = null,
    session_id: string | null = null,
  ): Promise<Prepared> {
    const trimmed = (message || "").trim();
    this._session_id = session_id || null;
    this._last_topic = null;
    this._last_item = null;
    this._last_reply_items = null;

    if (!trimmed) {
      return this._reply(gettext("chat_unknown_fallback", this._current_locale()));
    }

    this._locale = this._current_locale();

    const normalized = trimmed.toLowerCase();
    const expanded = this._normalize_spacing(this._expand_message(normalized));
    this._prune_sessions();
    this._remember_user(trimmed);
    const work_restricted = this._is_professional_site();

    if (this._is_sensitive(normalized)) {
      return this._reply(gettext("chat_sensitive_refusal", this._current_locale()), "expand_options");
    }

    if (this._is_emoji_only(normalized)) {
      return this._reply(gettext("chat_emoji_only_reply", this._current_locale()));
    }

    if (this._is_quick_questions(normalized)) {
      const source = qa_data ?? (await this.get_qa_data());
      const questions = source.slice(0, 10).map((item) => this._option_label(item)).join(" • ");
      return this._reply(
        `${gettext("chat_quick_questions_intro", this._current_locale())} ${questions}`,
        "expand_options",
      );
    }

    if (this._is_greeting(normalized)) {
      return this._reply(gettext("chat_greeting_fallback", this._current_locale()));
    }

    if (this._is_farewell(normalized)) {
      return this._reply(gettext("chat_farewell_reply", this._current_locale()));
    }

    if (this._is_appreciation(normalized)) {
      return this._reply(gettext("chat_appreciation_reply", this._current_locale()));
    }

    if (this._is_how_are_you(expanded)) {
      return this._reply(gettext("chat_how_are_you_reply", this._current_locale()));
    }

    if (this._is_qr_question(normalized)) {
      if (work_restricted) {
        return this._work_only_refusal();
      }
      return this._reply(
        gettext("chat_qr_reply", this._current_locale()).replace(
          "{url}",
          this._site_url(PAGE_PATHS.donation),
        ),
      );
    }

    const survey_reply = this._resolve_survey_question(normalized);
    if (survey_reply) {
      return this._reply(survey_reply);
    }

    const url_reply = this._resolve_url_question(normalized);
    if (url_reply) {
      return this._reply(url_reply);
    }

    const parttime_reply = this._resolve_parttime_question(normalized);
    if (parttime_reply) {
      return this._reply(parttime_reply);
    }

    if (work_restricted && this._mentions_girlfriend(normalized)) {
      return this._work_only_refusal();
    }

    const girlfriend_contact = this._resolve_girlfriend_contact(normalized);
    if (girlfriend_contact) {
      return this._reply(girlfriend_contact);
    }

    const girlfriend_followup_contact = this._resolve_girlfriend_followup_contact(normalized);
    if (girlfriend_followup_contact) {
      return this._reply(girlfriend_followup_contact);
    }

    const girlfriend_company = this._resolve_girlfriend_company(normalized);
    if (girlfriend_company) {
      return this._reply(girlfriend_company);
    }

    const girlfriend_followup_company = this._resolve_girlfriend_followup_company(normalized);
    if (girlfriend_followup_company) {
      return this._reply(girlfriend_followup_company);
    }

    const girlfriend_age = this._resolve_girlfriend_age(normalized);
    if (girlfriend_age) {
      return this._reply(girlfriend_age);
    }

    const girlfriend_followup_age = this._resolve_girlfriend_followup_age(normalized);
    if (girlfriend_followup_age) {
      return this._reply(girlfriend_followup_age);
    }

    if (this._is_girlfriend_question(normalized)) {
      if (work_restricted) {
        return this._work_only_refusal();
      }
      this._last_topic = "girlfriend";
    }

    if (this._is_unrelated(normalized, expanded)) {
      return this._reply(gettext("chat_unrelated_reply", this._current_locale()));
    }

    return { message: trimmed, normalized, expanded, work_restricted };
  }

  async _resolve_after_ai(
    message: string,
    normalized: string,
    expanded: string,
    work_restricted: boolean,
    qa_data: ChatQaItem[] | null,
  ): Promise<ChatReply> {
    const girlfriend_reply = this._resolve_girlfriend(normalized);
    if (girlfriend_reply) {
      return this._reply(girlfriend_reply);
    }

    const girlfriend_followup = this._resolve_girlfriend_followup(normalized);
    if (girlfriend_followup) {
      return this._reply(girlfriend_followup);
    }

    const content = await this._resolve_content(normalized, expanded);
    if (content) {
      return content;
    }

    if (
      work_restricted &&
      ["she", "her", "hers", "herself"].some((word) => this._contains_word(expanded, word))
    ) {
      return this._work_only_refusal();
    }

    if (this._is_developers(normalized)) {
      return this._reply(gettext("chat_developers_reply", this._current_locale()));
    }

    const contact = this._is_contact(expanded);
    if (contact) {
      return this._reply(contact);
    }

    const skills = this._is_skills(expanded);
    if (skills) {
      return this._reply(skills);
    }

    if (this._is_identity(normalized)) {
      return this._reply(gettext("chat_identity_reply", this._current_locale()));
    }

    if (this._is_negative(normalized)) {
      return this._reply(gettext("chat_negative_reply", this._current_locale()));
    }

    if (this._is_joke(normalized)) {
      if (work_restricted) {
        return this._work_only_refusal();
      }
      return this._reply(gettext("chat_joke_reply", this._current_locale()));
    }

    if (this._is_redirect(normalized)) {
      return this._reply(
        gettext("chat_redirect_reply", this._current_locale()),
        "expand_options",
      );
    }

    const followup = this._resolve_follow_up(normalized, expanded);
    if (followup) {
      return followup;
    }

    if (this._is_complaint(expanded)) {
      return this._reply(
        gettext("chat_redirect_reply", this._current_locale()),
        "expand_options",
      );
    }

    const qa = qa_data ?? (await this.get_qa_data());

    const exact = await this._get_exact_answer(message, qa);
    if (exact) {
      return this._reply(exact, null, message);
    }

    if (
      work_restricted &&
      PERSONAL_TOPIC_STEMS.some((phrase) => this._contains_word(expanded, phrase))
    ) {
      return this._work_only_refusal();
    }

    const topic = await this._search_topics_content(expanded);
    if (topic) {
      return this._dispatch_topic(TOPIC_METHODS[topic], normalized, expanded);
    }

    const fuzzy = this._fuzzy_topic_match(normalized);
    if (fuzzy) {
      return this._dispatch_topic(fuzzy[2], normalized, expanded);
    }

    const best = this._find_best_qa(expanded, qa);
    if (best && best.score >= CHAT_MATCH_THRESHOLD) {
      return this._reply(
        this._apply_age(await this._kb_answer_for(best.qa)),
        null,
        best.qa.question,
      );
    }

    if (best && best.score >= CHAT_SUGGEST_THRESHOLD) {
      const suggestions = this._suggest_questions(expanded, qa);
      return this._reply(
        `${gettext("chat_did_you_mean", this._current_locale())} ${suggestions.join(" • ")}`,
        "expand_options",
      );
    }

    const suggested = this._suggest_follow_ups(qa);
    if (suggested) {
      return this._reply(suggested, "expand_options");
    }

    if (work_restricted) {
      return this._work_only_refusal();
    }
    return this._reply(
      `${gettext("chat_unknown_fallback_intro", this._current_locale())} ${gettext(
        "chat_unknown_fallback",
        this._current_locale(),
      )}`,
    );
  }

  async _dispatch_topic(method: string, normalized: string, expanded: string): Promise<ChatReply> {
    const handler = (this as unknown as Record<string, (a: string, b: string) => Promise<ChatReply>>)[method];
    return handler.call(this, normalized, expanded);
  }

  _reply(answer: string, action: string | null = null, matched_question: string | null = null): ChatReply {
    const result: ChatReply = { answer, action, matched_question };
    this._remember_turn(result);
    return result;
  }

  _is_sensitive(normalized: string): boolean {
    for (const word of SENSITIVE_WORDS) {
      if (this._contains_word(normalized, word)) {
        return true;
      }
    }
    return false;
  }

  _is_quick_questions(normalized: string): boolean {
    return QUICK_QUESTIONS_PATTERNS.some((pattern) => normalized.includes(pattern));
  }

  _is_emoji_only(normalized: string): boolean {
    if (!normalized) {
      return false;
    }
    if (/[a-z0-9]/.test(normalized)) {
      return false;
    }
    return EMOJI_ONLY_PATTERN.test(normalized);
  }

  _is_greeting(normalized: string): boolean {
    return GREETING_PATTERNS.some((word) => this._contains_word(normalized, word));
  }

  _is_farewell(normalized: string): boolean {
    return FAREWELL_PHRASES.some((word) => this._contains_word(normalized, word));
  }

  _is_appreciation(normalized: string): boolean {
    return APPRECIATION_PHRASES.some((word) => this._contains_word(normalized, word));
  }

  _is_how_are_you(normalized: string): boolean {
    return HOW_ARE_YOU_PATTERNS.some((word) => this._contains_word(normalized, word));
  }

  _is_developers(normalized: string): boolean {
    return DEVELOPERS_PATTERNS.some((word) => this._contains_word(normalized, word));
  }

  _is_contact(normalized: string): string | null {
    const words = [
      ...BOOKING_PATTERNS,
      "contact", "email", "social media", "facebook", "instagram", "linkedin", "github",
      "reach you", "phone number", "get in touch",
    ];
    if (words.some((word) => this._contains_word(normalized, word))) {
      this._last_topic = "contact";
      return this._kb_section_reply("contact", "chat_contact_reply");
    }
    return null;
  }

  _is_skills(normalized: string): string | null {
    const words = ["skills", "technologies", "tech stack", "what do you know", "stack"];
    if (words.some((word) => this._contains_word(normalized, word))) {
      this._last_topic = "skills";
      return this._kb_section_reply("skills", "chat_skills_reply");
    }
    return null;
  }

  _is_identity(normalized: string): boolean {
    return IDENTITY_PATTERNS.some((word) => this._contains_word(normalized, word));
  }

  _is_negative(normalized: string): boolean {
    return NEGATIVE_PHRASES.some((word) => this._contains_word(normalized, word));
  }

  _is_joke(normalized: string): boolean {
    return JOKE_PATTERNS.some((word) => this._contains_word(normalized, word));
  }

  _is_redirect(normalized: string): boolean {
    if (REDIRECT_PHRASES.some((word) => this._contains_word(normalized, word))) {
      return true;
    }
    const cleaned = normalized.replace(/^[\s?!.,;:]+|[\s?!.,;:]+$/g, "");
    return ["what", "huh", "idk", "wat", "wut", "hmm"].includes(cleaned);
  }

  _is_qr_question(normalized: string): boolean {
    return QR_CODE_PATTERNS.some((word) => this._contains_word(normalized, word));
  }

  _is_survey_question(normalized: string): boolean {
    return SURVEY_LINK_PATTERNS.some((word) => this._contains_word(normalized, word));
  }

  _survey_url(): string {
    return this._is_professional_site() ? SURVEY_URL_PROFESSIONAL : SURVEY_URL_DEFAULT;
  }

  _resolve_survey_question(normalized: string): string | null {
    if (!this._is_survey_question(normalized)) {
      const hasGoogle = this._contains_word(normalized, "google");
      const hasUrlPattern = URL_QUESTION_PATTERNS.some((pattern) => normalized.includes(pattern));
      if (!(hasGoogle && hasUrlPattern)) {
        return null;
      }
    }
    return gettext("chat_survey_reply", this._current_locale()).replace("{url}", this._survey_url());
  }

  _is_parttime_question(normalized: string): boolean {
    return PARTTIME_PATTERNS.some((pattern) => normalized.includes(pattern));
  }

  _resolve_parttime_question(normalized: string): string | null {
    if (!this._is_parttime_question(normalized)) {
      return null;
    }
    this._last_topic = "booking";
    return this._kb_section_reply("parttime", "chat_booking_reply");
  }

  _is_complaint(expanded: string): boolean {
    return COMPLAINT_PATTERNS.some((pattern) => expanded.includes(pattern));
  }

  _url_topic_from_text(normalized: string): string | null {
    for (const [topic, keywords] of PAGE_TOPIC_KEYWORDS) {
      if (keywords.some((keyword) => this._contains_word(normalized, keyword))) {
        return topic;
      }
    }
    return null;
  }

  _resolve_url_question(normalized: string): string | null {
    if (SOCIAL_LINK_WORDS.some((word) => this._contains_word(normalized, word))) {
      return null;
    }
    if (!URL_QUESTION_PATTERNS.some((pattern) => normalized.includes(pattern))) {
      return null;
    }
    let topic = this._url_topic_from_text(normalized);
    if (topic === null && this._session_id) {
      const session = this._sessions.get(this._session_id);
      if (session && session.last_topic && session.last_topic in PAGE_PATHS) {
        topic = session.last_topic;
      }
    }
    if (topic && topic in PAGE_PATHS) {
      return gettext("chat_url_reply", this._current_locale()).replace(
        "{url}",
        this._site_url(PAGE_PATHS[topic]),
      );
    }
    const urls = Object.keys(PAGE_PATHS)
      .map((key) => this._site_url(PAGE_PATHS[key]))
      .join(" • ");
    return gettext("chat_urls_all", this._current_locale()).replace("{urls}", urls);
  }

  _is_girlfriend_question(normalized: string): boolean {
    return GIRLFRIEND_PATTERNS.some((word) => this._contains_word(normalized, word));
  }

  _is_unrelated(normalized: string, expanded: string): boolean {
    const text = `${normalized} ${expanded}`;
    return UNRELATED_PATTERNS.some((pattern) => this._contains_word(text, pattern));
  }

  _resolve_girlfriend_contact(normalized: string): string | null {
    if (!this._is_girlfriend_question(normalized)) {
      return null;
    }
    if (!GIRLFRIEND_PRIVATE_PATTERNS.some((word) => this._contains_word(normalized, word))) {
      return null;
    }
    this._last_topic = "girlfriend";
    return gettext("chat_girlfriend_contact_reply", this._current_locale());
  }

  _resolve_girlfriend_followup_contact(normalized: string): string | null {
    if (!this._session_id || !this._girlfriend_session_context()) {
      return null;
    }
    if (!["she", "her"].some((word) => this._contains_word(normalized, word))) {
      return null;
    }
    if (!GIRLFRIEND_PRIVATE_PATTERNS.some((word) => this._contains_word(normalized, word))) {
      return null;
    }
    this._last_topic = "girlfriend";
    return gettext("chat_girlfriend_contact_reply", this._current_locale());
  }

  _resolve_girlfriend_company(normalized: string): string | null {
    if (!this._is_girlfriend_question(normalized)) {
      return null;
    }
    if (!GIRLFRIEND_COMPANY_WORDS.some((word) => this._contains_word(normalized, word))) {
      return null;
    }
    this._last_topic = "girlfriend";
    return gettext("chat_girlfriend_company_reply", this._current_locale());
  }

  _resolve_girlfriend_followup_company(normalized: string): string | null {
    if (!this._session_id || !this._girlfriend_session_context()) {
      return null;
    }
    if (!["she", "her"].some((word) => this._contains_word(normalized, word))) {
      return null;
    }
    if (!GIRLFRIEND_COMPANY_WORDS.some((word) => this._contains_word(normalized, word))) {
      return null;
    }
    this._last_topic = "girlfriend";
    return gettext("chat_girlfriend_company_reply", this._current_locale());
  }

  _resolve_girlfriend_age(normalized: string): string | null {
    if (!this._is_girlfriend_question(normalized)) {
      return null;
    }
    if (!GIRLFRIEND_AGE_WORDS.some((word) => this._contains_word(normalized, word))) {
      return null;
    }
    this._last_topic = "girlfriend";
    return this._girlfriend_age_reply(normalized);
  }

  _resolve_girlfriend_followup_age(normalized: string): string | null {
    if (!this._session_id || !this._girlfriend_session_context()) {
      return null;
    }
    if (!["she", "her"].some((word) => this._contains_word(normalized, word))) {
      return null;
    }
    if (!GIRLFRIEND_AGE_WORDS.some((word) => this._contains_word(normalized, word))) {
      return null;
    }
    this._last_topic = "girlfriend";
    return this._girlfriend_age_reply(normalized);
  }

  _girlfriend_age(): number {
    const today = new Date();
    let age = today.getFullYear() - GIRLFRIEND_BIRTHDAY.year;
    const month = today.getMonth() + 1;
    const day = today.getDate();
    if (month < GIRLFRIEND_BIRTHDAY.month || (month === GIRLFRIEND_BIRTHDAY.month && day < GIRLFRIEND_BIRTHDAY.day)) {
      age -= 1;
    }
    return age;
  }

  _asked_age(normalized: string): number | null {
    let match = normalized.match(/(\d+)\s*(?:years?\s*old|yrs?\b|year\b)/);
    if (match) {
      return Number.parseInt(match[1], 10);
    }
    if (normalized.includes("years old") || normalized.includes("age")) {
      match = normalized.match(/\b(\d+)\b/);
      if (match) {
        return Number.parseInt(match[1], 10);
      }
    }
    return null;
  }

  _girlfriend_age_reply(normalized: string): string {
    const age = this._girlfriend_age();
    const asked = this._asked_age(normalized);
    const locale = this._current_locale();
    if (asked !== null) {
      if (asked === age) {
        return gettext("chat_girlfriend_age_yes_reply", locale).replace("{age}", String(age));
      }
      return gettext("chat_girlfriend_age_no_reply", locale)
        .replace("{age}", String(age))
        .replace("{asked}", String(asked));
    }
    return gettext("chat_girlfriend_age_reply", locale).replace("{age}", String(age));
  }

  _girlfriend_session_context(): boolean {
    if (!this._session_id) {
      return false;
    }
    const session = this._sessions.get(this._session_id);
    if (!session) {
      return false;
    }
    if (session.last_topic === "girlfriend") {
      return true;
    }
    for (const turn of (session.turns ?? []).slice(-8)) {
      const text = String(turn.text ?? "").toLowerCase();
      if (text.includes("fiona") || text.includes("girlfriend")) {
        return true;
      }
    }
    return false;
  }

  _resolve_girlfriend(normalized: string): string | null {
    if (!this._is_girlfriend_question(normalized)) {
      return null;
    }
    this._last_topic = "girlfriend";
    return gettext("chat_girlfriend_reply", this._current_locale());
  }

  _resolve_girlfriend_followup(normalized: string): string | null {
    if (!this._session_id || !this._girlfriend_session_context()) {
      return null;
    }
    if (!["she", "her"].some((word) => this._contains_word(normalized, word))) {
      return null;
    }
    this._last_topic = "girlfriend";
    return gettext("chat_girlfriend_reply", this._current_locale());
  }

  _site_base_url(): string {
    return this._base_url || process.env.SITE_URL || "";
  }

  _site_url(path = ""): string {
    const base = this._site_base_url();
    if (!base) {
      return path;
    }
    const trimmedBase = base.replace(/\/+$/, "");
    const cleaned = (path || "").replace(/^\/+/, "");
    if (!cleaned) {
      return trimmedBase;
    }
    return `${trimmedBase}/${cleaned}`;
  }

  _get_gemini_service(): GeminiService | null {
    if (this.gemini_service === null) {
      const candidate = new GeminiService();
      if (candidate.is_available()) {
        this.gemini_service = candidate;
      }
    }
    return this.gemini_service;
  }

  async _ai_context(question: string | null = null): Promise<string> {
    const base = this._site_base_url();
    const professional_site = this._is_professional_site();

    const site_mode_line = professional_site
      ? "SITE MODE: professional. You are on Joshua's professional portfolio " +
        "site speaking with a potential employer or client. Prioritize his " +
        "portfolio, skills, experience, projects, education, certifications, " +
        "contact and booking information. Keep answers concise and professional. " +
        "SCOPE: Only answer work-related questions about Joshua's career, " +
        "skills, projects, hiring and booking. Politely decline anything " +
        "else and steer the visitor back to work topics."
      : "SITE MODE: social. You are on Joshua's personal portfolio site. " +
        "Answer warmly about anything on the site.";

    const survey_line = professional_site
      ? `CONCERN SURVEY LINK: ${SURVEY_URL_PROFESSIONAL}`
      : `CONCERN SURVEY LINK: ${SURVEY_URL_DEFAULT} (professional site: ${SURVEY_URL_PROFESSIONAL})`;

    const parts: string[] = [
      site_mode_line,
      `SITE BASE URL: ${base || "(use relative paths)"}`,
      `PAGE LINKS: ${Object.keys(PAGE_PATHS)
        .map((key) => `${key}=${this._site_url(PAGE_PATHS[key])}`)
        .join(", ")}`,
      survey_line,
      "GIRLFRIEND: Fiona Samantha Escarro is the girlfriend of the site owner.",
      "GIRLFRIEND PERSONALITY: She is an introvert and smart. Her face often looks " +
        "angry but she is actually pretty. She is a small girl, and in the site owner's " +
        "opinion she is sexy. When asked about her, describe her with these traits " +
        "warmly and in detail.",
      "GIRLFRIEND FACTS: Her birthday is 04/11/2005. She lives in Bantayan. " +
        "She is one of the PN scholars. She worked as an intern at TrustArc and is " +
        "now a non-voice assistant at her current work, Teleperformance in IT Park. " +
        "When asked about her company, say she works at Teleperformance in IT Park.",
      "GIRLFRIEND RULES: When asked about her, answer in detail and warmly. " +
        "Never reveal her personal contact details such as phone number, email, " +
        "address, or social media accounts. If asked about those, say you do not " +
        "know about her contacts. If asked further about Teleperformance as a BPO " +
        "company, answer in detail.",
    ];

    const locale = this._current_locale();
    const age = String(this._age());

    const { roadmaps, lines } = await this._live_context(locale);
    const dynamic_reply = this._company_reply_from(roadmaps);

    for (const section of this._ai_kb_sections(question)) {
      const loc = (section.localized[locale] ?? {}) as Record<string, any>;
      const heading = String(loc.heading ?? section.heading);
      let body = String(loc.body ?? section.body);
      if (DYNAMIC_KB_QUESTIONS.has(heading) && dynamic_reply) {
        body = dynamic_reply;
      }
      if (heading && body) {
        parts.push(`Q: ${heading}\nA: ${body.replace(/{age}/g, age)}`);
      }
    }

    for (const line of lines) {
      parts.push(line);
    }

    return parts.join("\n");
  }

  async _live_context(
    locale: string,
  ): Promise<{ roadmaps: Record<string, any>[]; lines: string[] }> {
    const key = `chat_live_context:${locale}`;
    const cached = cache.get<{ roadmaps: Record<string, any>[]; lines: string[] }>(key);
    if (cached) {
      return cached;
    }

    const safe = async (
      fetcher: () => Promise<[Record<string, any>[], string[]]>,
    ): Promise<Record<string, any>[]> => {
      try {
        return (await fetcher())[0] ?? [];
      } catch {
        return [];
      }
    };

    const [roadmaps, projects, gallery, vlog, music] = await Promise.all([
      safe(() => this._fetch_roadmaps()),
      safe(() => this._fetch_projects()),
      safe(() => this._fetch_gallery()),
      safe(() => this._fetch_vlog()),
      safe(() => this._fetch_music()),
    ]);

    const lines: string[] = [];
    const groups: Array<[string, Record<string, any>[]]> = [
      ["projects", projects],
      ["experience", roadmaps],
      ["gallery", gallery],
      ["vlog", vlog],
      ["music", music],
    ];

    for (const [topic, items] of groups) {
      for (const item of items.slice(0, 20)) {
        const record = this._item_record(topic, item);
        if (record.detail) {
          lines.push(`${topic.toUpperCase()}: ${record.detail}`);
        }
      }
    }

    for (const entry of roadmaps.slice(0, 10)) {
      const company = String(entry.company_name ?? "").trim();
      if (!company) {
        continue;
      }
      const role = this._localize_roadmap_role(entry);
      const period = String(entry.period ?? "").trim();
      const location = String(entry.location ?? "").trim();
      const definition = this._localize_text(entry.definition);
      const summary = this._localize_text(entry.summary);
      const highlights = entry.highlights ?? [];
      lines.push(`COMPANY: ${company}`);
      if (role) lines.push(`COMPANY ROLE: ${role}`);
      if (period) lines.push(`COMPANY PERIOD: ${period}`);
      if (location) lines.push(`COMPANY LOCATION: ${location}`);
      if (definition) lines.push(`COMPANY DEFINITION: ${definition}`);
      if (summary) lines.push(`COMPANY SUMMARY: ${summary}`);
      if (highlights.length) {
        lines.push(`COMPANY HIGHLIGHTS: ${highlights.map((h: unknown) => String(h)).join("; ")}`);
      }
    }

    const company_rules = this._company_rules_text(roadmaps);
    if (company_rules) {
      lines.push(company_rules);
    }

    const result = { roadmaps, lines };
    cache.set(key, result, CHAT_LIVE_CONTEXT_TTL_SECONDS);
    return result;
  }

  _ai_kb_sections(question: string | null = null): KnowledgeSection[] {
    const sections = this._knowledge_base().sections();
    if (!question) {
      return sections;
    }
    const locale = this._current_locale();
    const tokens = new Set(this._normalize_tokens(question));
    const selected: KnowledgeSection[] = [];
    let remaining = CHAT_AI_KB_CHAR_BUDGET;
    const used = new Set<KnowledgeSection>();

    for (const section of sections) {
      const heading = section.heading || "";
      const loc = (section.localized[locale] ?? {}) as Record<string, any>;
      const localized_heading = String(loc.heading ?? heading);
      if (
        CHAT_AI_ALWAYS_HEADINGS.has(heading) ||
        (section.key && CHAT_AI_ALWAYS_KEYS.has(section.key)) ||
        CHAT_AI_ALWAYS_HEADINGS.has(localized_heading)
      ) {
        selected.push(section);
        used.add(section);
        remaining -= (section.body || "").length;
      }
    }

    if (!tokens.size || remaining <= 0 || selected.length >= CHAT_AI_KB_MAX_SECTIONS) {
      return selected;
    }

    const ranked: Array<[number, KnowledgeSection]> = [];
    for (const section of sections) {
      if (used.has(section)) {
        continue;
      }
      const score = this._ai_kb_score(section, tokens, locale);
      if (score) {
        ranked.push([score, section]);
      }
    }
    ranked.sort((a, b) => b[0] - a[0]);

    for (const [, section] of ranked) {
      if (selected.length >= CHAT_AI_KB_MAX_SECTIONS || remaining <= 0) {
        break;
      }
      selected.push(section);
      remaining -= (section.body || "").length;
    }

    return selected;
  }

  _ai_kb_score(section: KnowledgeSection, tokens: Set<string>, locale: string): number {
    if (!tokens.size) {
      return 0;
    }
    const loc = (section.localized[locale] ?? {}) as Record<string, any>;
    const text = [
      String(section.heading ?? ""),
      String(section.body ?? ""),
      (section.aliases ?? []).join(" "),
      String(loc.heading ?? ""),
      String(loc.body ?? ""),
      ((loc.aliases as string[]) ?? []).join(" "),
    ]
      .join(" ")
      .toLowerCase();

    const sectionTokens = new Set(this._normalize_tokens(text));
    let score = 0;
    for (const token of tokens) {
      if (sectionTokens.has(token)) {
        score += 1;
      }
    }
    return score;
  }

  _company_rules_text(roadmaps: any[]): string {
    const entries = (roadmaps ?? []).map((item) => this._as_dict(item));
    const companies: string[] = [];
    for (const entry of entries) {
      const company = String(entry.company_name ?? "").trim();
      if (company && !companies.includes(company)) {
        companies.push(company);
      }
    }
    const current = this._current_roadmap_entry(entries);
    const current_name = current ? String(current.company_name ?? "").trim() : "";

    if (!companies.length) {
      return "COMPANY RULES: When asked about a company Joshua has worked at, answer in full detail about the company itself.";
    }

    const lines = [`COMPANY RULES: The companies Joshua has worked at are: ${companies.join(", ")}.`];
    if (current_name) {
      lines.push(`His current company is ${current_name}.`);
    }
    lines.push(
      "When the user asks about the COMPANY itself (for example 'your company', " +
        `'what is ${current_name || companies[0]} about', 'what does the company ` +
        "offer', 'what is the purpose'), answer with a full company profile based on " +
        "the COMPANY data included in this content: the company name, what it does, " +
        "its purpose, the services and offers it provides, where it is located, and " +
        "its highlights — mention Joshua's role only briefly. Use the COMPANY data as " +
        "the base and your own knowledge of the company for additional detail. Never " +
        "contradict the COMPANY data.",
    );
    return lines.join("\n");
  }

  _ai_history(message: string): ChatTurn[] {
    if (!this._session_id) {
      return [];
    }
    const session = this._sessions.get(this._session_id);
    if (!session) {
      return [];
    }
    let turns = session.turns ?? [];
    if (turns.length && turns[turns.length - 1].text === message) {
      turns = turns.slice(0, -1);
    }
    return turns
      .slice(-6)
      .filter((turn) => turn.text)
      .map((turn) => ({ role: String(turn.role ?? ""), text: String(turn.text ?? "") }));
  }

  async _ai_chat_answer(message: string): Promise<string | null> {
    const gemini = this._get_gemini_service();
    if (gemini === null) {
      return null;
    }
    let context = "";
    try {
      context = await this._ai_context(message);
    } catch {
      context = "";
    }
    let history: ChatTurn[] = [];
    try {
      history = this._ai_history(message);
    } catch {
      history = [];
    }
    try {
      return await gemini.answer(message, context, history);
    } catch {
      return null;
    }
  }

  async *_ai_chat_answer_stream(
    message: string,
    signal: AbortSignal | null = null,
  ): AsyncGenerator<string> {
    const gemini = this._get_gemini_service();
    if (gemini === null) {
      return;
    }
    let context = "";
    try {
      context = await this._ai_context(message);
    } catch {
      context = "";
    }
    let history: ChatTurn[] = [];
    try {
      history = this._ai_history(message);
    } catch {
      history = [];
    }
    try {
      for await (const token of gemini.stream_answer(message, context, history, signal)) {
        if (token) {
          yield token;
        }
      }
    } catch {
      return;
    }
  }

  _contains_word(text: string, word: string): boolean {
    return new RegExp(`\\b${escapeRegex(word)}\\b`).test(text);
  }

  _contains_phrase(text: string, phrase: string): boolean {
    return new RegExp(`\\b${escapeRegex(phrase)}\\b`).test(text);
  }

  _prune_sessions(): void {
    const now = Date.now() / 1000;
    for (const [sid, session] of [...this._sessions.entries()]) {
      if (now - (session.updated_at ?? 0) > CHAT_SESSION_TTL_SECONDS) {
        this._sessions.delete(sid);
      }
    }
    if (this._sessions.size > CHAT_SESSION_MAX_COUNT) {
      const oldest = [...this._sessions.entries()]
        .sort((a, b) => (a[1].updated_at ?? 0) - (b[1].updated_at ?? 0))
        .map(([sid]) => sid);
      for (const sid of oldest.slice(0, this._sessions.size - CHAT_SESSION_MAX_COUNT)) {
        this._sessions.delete(sid);
      }
    }
  }

  _get_session(session_id: string): SessionState {
    const now = Date.now() / 1000;
    let session = this._sessions.get(session_id);
    if (!session) {
      session = {
        updated_at: now,
        last_topic: null,
        last_item: null,
        last_items: null,
        turns: [],
      };
      this._sessions.set(session_id, session);
    }
    session.updated_at = now;
    if (session.turns.length > CHAT_SESSION_MAX_TURNS) {
      session.turns = session.turns.slice(-CHAT_SESSION_MAX_TURNS);
    }
    return session;
  }

  _remember_user(message: string): void {
    if (!this._session_id) {
      return;
    }
    const session = this._get_session(this._session_id);
    session.turns.push({ role: "user", text: message });
  }

  _remember_turn(result: ChatReply): void {
    if (!this._session_id) {
      return;
    }
    const session = this._get_session(this._session_id);
    if (this._last_topic !== null) {
      session.last_topic = this._last_topic;
    }
    if (this._last_item !== null) {
      session.last_item = this._last_item;
      session.last_items = null;
    }
    if (this._last_reply_items !== null) {
      session.last_items = this._last_reply_items;
      session.last_item = null;
    }
    session.turns.push({
      role: "bot",
      text: result.answer,
      matched_question: result.matched_question,
      topic: this._last_topic,
    });
    this._last_topic = null;
    this._last_item = null;
    this._last_reply_items = null;
  }

  _resolve_follow_up(normalized: string, expanded: string): ChatReply | null {
    if (!this._session_id) {
      return null;
    }
    const session = this._sessions.get(this._session_id);
    if (!session) {
      return null;
    }
    const last_item = session.last_item;
    const last_items = session.last_items ?? [];
    if (!last_item && !last_items.length) {
      return null;
    }

    if (this._is_follow_up_more(expanded)) {
      if (last_item) {
        return this._reply(last_item.detail, null, last_item.title);
      }
      return this._follow_up_list_reply(last_items);
    }

    const ordinal = this._ordinal_index(expanded);
    if (ordinal !== null && last_items.length) {
      if (ordinal >= 0 && ordinal < last_items.length) {
        const entry = last_items[ordinal];
        this._last_item = entry;
        return this._reply(entry.detail, null, entry.title);
      }
      return this._reply(
        gettext("chat_followup_range", this._current_locale()).replace(
          "{count}",
          String(last_items.length),
        ),
      );
    }

    if (this._is_follow_up_which(expanded) && last_items.length && this._has_item_reference(expanded)) {
      return this._follow_up_list_reply(last_items);
    }

    return null;
  }

  _follow_up_list_reply(last_items: ChatItemRecord[]): ChatReply | null {
    const shown = last_items.slice(0, 3).filter((entry) => entry.title).map((entry) => entry.title);
    if (!shown.length) {
      return null;
    }
    this._last_reply_items = last_items;
    const answer = `${gettext("chat_followup_more_intro", this._current_locale())} ${shown.join(" • ")}`;
    return this._reply(answer, "expand_options");
  }

  _is_follow_up_more(expanded: string): boolean {
    return FOLLOW_UP_MORE_PATTERNS.some((phrase) => expanded.includes(phrase));
  }

  _is_follow_up_which(expanded: string): boolean {
    return FOLLOW_UP_WHICH_PATTERNS.some((phrase) => expanded.includes(phrase));
  }

  _ordinal_index(expanded: string): number | null {
    for (const [word, index] of Object.entries(ORDINAL_WORDS)) {
      if (this._contains_word(expanded, word)) {
        return index;
      }
    }
    return null;
  }

  _has_item_reference(expanded: string): boolean {
    if (this._ordinal_index(expanded) !== null) {
      return true;
    }
    return [
      "this one", "that one", "one of", "any of", "them", "these", "those", "this", "that",
    ].some((phrase) => expanded.includes(phrase));
  }

  _suggest_follow_ups(qa: ChatQaItem[]): string | null {
    if (!this._session_id) {
      return null;
    }
    const session = this._sessions.get(this._session_id);
    if (!session) {
      return null;
    }
    const last_item = session.last_item;
    const last_items = session.last_items ?? [];
    if (last_item && last_item.title) {
      return `${gettext("chat_followup_more_intro", this._current_locale())} ${last_item.title}`;
    }
    if (last_items.length) {
      const shown = last_items.slice(0, 3).filter((entry) => entry.title).map((entry) => entry.title);
      if (shown.length) {
        return `${gettext("chat_followup_more_intro", this._current_locale())} ${shown.join(" • ")}`;
      }
    }
    return null;
  }

  async _resolve_content(normalized: string, expanded: string): Promise<ChatReply | null> {
    for (const [, patterns, method] of TOPIC_HANDLERS) {
      if (patterns.some((word) => this._contains_word(normalized, word))) {
        return this._dispatch_topic(method, normalized, expanded);
      }
    }
    return null;
  }

  async _search_topics_content(expanded: string): Promise<string | null> {
    const searches: Array<[string, () => Promise<[Record<string, any>[], string[]]>]> = [
      ["projects", () => this._fetch_projects()],
      ["experience", () => this._fetch_roadmaps()],
      ["gallery", () => this._fetch_gallery()],
      ["vlog", () => this._fetch_vlog()],
      ["music", () => this._fetch_music()],
    ];

    const results = await Promise.all(
      searches.map(async ([topic, fetcher]) => {
        try {
          const [items, fields] = await fetcher();
          return [topic, items ?? [], fields ?? []] as [
            string,
            Record<string, any>[],
            string[],
          ];
        } catch {
          return null;
        }
      }),
    );

    const available = results.filter(
      (entry): entry is [string, Record<string, any>[], string[]] => entry !== null,
    );

    for (const [topic, items] of available) {
      if (items.length && this._content_phrase_hit(expanded, topic, items)) {
        return topic;
      }
    }

    for (const [topic, items, fields] of available) {
      if (items.length && this._best_content_item(expanded, items, fields)) {
        return topic;
      }
    }

    return null;
  }

  _content_phrase_hit(expanded: string, topic: string, items: Record<string, any>[]): boolean {
    for (const item of items) {
      if (topic === "experience") {
        const company = String(item.company_name ?? "").trim();
        const role = this._localize_roadmap_role(item);
        if (company && this._contains_word(expanded, this._normalize_spacing(company.toLowerCase()))) {
          return true;
        }
        if (role && this._contains_word(expanded, this._normalize_spacing(role.toLowerCase()))) {
          return true;
        }
      } else if (topic === "music") {
        const title = String(item.title ?? "").trim();
        const artist = String(item.artist ?? "").trim();
        if (title && this._contains_word(expanded, this._normalize_spacing(title.toLowerCase()))) {
          return true;
        }
        if (artist && this._contains_word(expanded, this._normalize_spacing(artist.toLowerCase()))) {
          return true;
        }
      } else {
        const title = this._localize_text(item.title);
        if (title && this._contains_word(expanded, this._normalize_spacing(title.toLowerCase()))) {
          return true;
        }
      }
    }
    return false;
  }

  async _fetch_projects(): Promise<[Record<string, any>[], string[]]> {
    if (this.key_project_service === null) {
      return [[], []];
    }
    const items = await this.key_project_service.get_active_key_projects();
    return [
      (items ?? []).map((item: any) => this._as_dict(item)),
      ["title", "description", "stack", "status"],
    ];
  }

  async _fetch_roadmaps(): Promise<[Record<string, any>[], string[]]> {
    if (this.company_roadmap_service === null) {
      return [[], []];
    }
    const items = await this.company_roadmap_service.get_active_company_roadmaps();
    return [
      (items ?? []).map((item: any) => this._as_dict(item)),
      ["company_name", "role_title", "role_title_i18n", "location", "period"],
    ];
  }

  async _fetch_gallery(): Promise<[Record<string, any>[], string[]]> {
    if (this.gallery_service === null) {
      return [[], []];
    }
    const [items] = await this.gallery_service.search_gallery_paginated(
      "",
      "",
      this._locale,
      1,
      6,
      SortOrder.DESC,
    );
    return [
      (items ?? []).map((item: any) => this._as_dict(item)),
      ["title", "description", "tags"],
    ];
  }

  async _fetch_vlog(): Promise<[Record<string, any>[], string[]]> {
    if (this.video_service === null) {
      return [[], []];
    }
    const [items] = await this.video_service.search_video_paginated(
      "",
      "",
      this._locale,
      1,
      6,
      SortOrder.DESC,
    );
    return [
      (items ?? []).map((item: any) => this._as_dict(item)),
      ["title", "description", "tags"],
    ];
  }

  async _fetch_music(): Promise<[Record<string, any>[], string[]]> {
    if (this.music_service === null) {
      return [[], []];
    }
    const [items] = await this.music_service.get_paginated_music_list(
      1,
      6,
      SortOrder.DESC,
      "",
      "",
    );
    return [(items ?? []).map((item: any) => this._as_dict(item)), ["title", "artist"]];
  }

  _fuzzy_topic_match(normalized: string): [string, string[], string] | null {
    const tokens = this._normalize_tokens(normalized);
    if (!tokens.length) {
      return null;
    }

    let best: [string, string[], string] | null = null;
    let best_key: [number, number] | null = null;

    for (const [topic, patterns, method] of TOPIC_HANDLERS) {
      let hits = 0;
      let max_ratio = 0;

      for (const phrase of patterns) {
        const words = (phrase.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(
          (w) => w.length > 1 && !CHAT_STOPWORDS.has(w),
        );
        if (!words.length) {
          continue;
        }

        const ratios = words.map((word) =>
          Math.max(...tokens.map((token) => this._fuzzy_ratio(word, [token])), 0),
        );

        if (ratios.every((ratio) => ratio >= CHAT_FUZZY_WORD_RATIO)) {
          hits = Math.max(hits, words.length);
          max_ratio = Math.max(max_ratio, Math.max(...ratios, 0));
        }
      }

      const key: [number, number] = [hits, max_ratio];
      if (hits >= 1 && (best_key === null || key[0] > best_key[0] || (key[0] === best_key[0] && key[1] > best_key[1]))) {
        best_key = key;
        best = [topic, patterns, method];
      }
    }

    return best;
  }

  _content_blob(item: Record<string, any>, fields: string[]): string {
    const parts: string[] = [];
    for (const field of fields) {
      let value = item[field];
      if (value && typeof value === "object" && !Array.isArray(value)) {
        value = this._localize_text(value);
      }
      if (Array.isArray(value)) {
        parts.push(...value.map((x) => String(x)));
      } else {
        parts.push(String(value ?? ""));
      }
    }
    return parts.join(" ").toLowerCase();
  }

  _content_score(
    text: string,
    tokens: string[],
    blob_text: string,
  ): { overlap: number; bigram: number; distinct: number; coverage: number } {
    const blob_tokens = this._normalize_tokens(blob_text);
    const overlap = this._token_overlap(tokens, blob_tokens);
    const bigram = this._bigram_similarity(text, blob_text);
    const blob_set = new Set(blob_tokens);
    const common = tokens.filter((word) => blob_set.has(word)).length;
    const distinct = new Set(tokens.filter((word) => blob_set.has(word))).size;
    const coverage = tokens.length ? common / tokens.length : 0;
    return { overlap, bigram, distinct, coverage };
  }

  _content_is_match(score: { distinct: number; coverage: number } | null): boolean {
    if (!score || score.distinct < 2) {
      return false;
    }
    return score.coverage >= CHAT_COVERAGE_THRESHOLD;
  }

  _best_content_item(
    text: string,
    items: Record<string, any>[],
    fields: string[],
  ): Record<string, any> | null {
    const tokens = this._normalize_tokens(text);
    if (!tokens.length) {
      return null;
    }

    const scored: Array<[number, { distinct: number; coverage: number }, Record<string, any>]> = [];
    for (const item of items) {
      const blob_text = this._content_blob(item, fields);
      const score = this._content_score(text, tokens, blob_text);
      if (!score.distinct) {
        continue;
      }
      const rank = score.overlap + 0.3 * score.bigram;
      scored.push([rank, score, item]);
    }

    if (!scored.length) {
      return null;
    }

    scored.sort((a, b) => b[0] - a[0]);
    const [, score, item] = scored[0];
    return this._content_is_match(score) ? item : null;
  }

  _item_record(topic: string, item: Record<string, any>): ChatItemRecord {
    if (topic === "projects") {
      const title = this._localize_text(item.title);
      return { title, detail: this._project_detail(item, title) };
    }
    if (topic === "experience") {
      const role = this._localize_roadmap_role(item);
      const company = String(item.company_name ?? "").trim();
      const period = String(item.period ?? "").trim();
      let detail: string;
      if (company && period) {
        detail = `${role} @ ${company} (${period})`;
      } else if (company) {
        detail = `${role} @ ${company}`;
      } else {
        detail = role;
      }
      return { title: company || role, detail };
    }
    if (topic === "music") {
      const title = String(item.title ?? "").trim();
      const artist = String(item.artist ?? "").trim();
      const detail = title && artist ? `${title} - ${artist}` : title || artist;
      return { title: title || artist, detail };
    }
    const title = this._localize_text(item.title);
    const description = this._localize_text(item.description);
    let detail = title;
    if (description) {
      detail += ` — ${description}`;
    }
    return { title, detail };
  }

  _topic_item_reply(record: ChatItemRecord): ChatReply {
    this._last_item = record;
    return this._reply(record.detail, null, record.title);
  }

  async _topic_summary(normalized: string, expanded: string): Promise<ChatReply> {
    this._last_topic = "summary";
    return this._reply(this._kb_section_reply("summary", "chat_summary_reply"));
  }

  async _topic_about(normalized: string, expanded: string): Promise<ChatReply> {
    this._last_topic = "about";
    return this._reply(this._kb_section_reply("about", "chat_about_reply"));
  }

  async _topic_projects(normalized: string, expanded: string): Promise<ChatReply> {
    this._last_topic = "projects";
    const kb = await this._kb_match(expanded);
    if (kb) {
      return kb;
    }
    const service = this.key_project_service;
    if (service === null) {
      return this._reply(gettext("chat_content_unavailable", this._current_locale()));
    }

    let items: any[];
    try {
      items = await service.get_active_key_projects();
    } catch {
      return this._reply(gettext("chat_content_unavailable", this._current_locale()));
    }

    const projects = (items ?? []).map((item) => this._as_dict(item));
    if (!projects.length) {
      return this._reply(gettext("chat_content_empty", this._current_locale()));
    }

    for (const project of projects) {
      const title = this._localize_text(project.title);
      if (title && this._contains_word(expanded, this._normalize_spacing(title.toLowerCase()))) {
        return this._topic_item_reply(this._item_record("projects", project));
      }
    }

    const best = this._best_content_item(expanded, projects, [
      "title",
      "description",
      "stack",
      "status",
    ]);
    if (best) {
      return this._topic_item_reply(this._item_record("projects", best));
    }

    const titles = projects
      .map((p) => this._localize_text(p.title))
      .filter((t) => t);
    const [shown, total] = this._cap_list(titles);
    this._last_reply_items = projects.slice(0, 6).map((p) => this._item_record("projects", p));
    let answer = `${gettext("chat_projects_intro", this._current_locale())} ${shown.join(" • ")}`;
    if (total > shown.length) {
      answer += this._count_suffix(total);
    }
    return this._reply(answer);
  }

  async _topic_experience(normalized: string, expanded: string): Promise<ChatReply> {
    this._last_topic = "experience";
    const kb = await this._kb_match(expanded);
    if (kb) {
      return kb;
    }
    const service = this.company_roadmap_service;
    if (service === null) {
      return this._reply(gettext("chat_content_unavailable", this._current_locale()));
    }

    let items: any[];
    try {
      items = await service.get_active_company_roadmaps();
    } catch {
      return this._reply(gettext("chat_content_unavailable", this._current_locale()));
    }

    const entries = (items ?? []).map((item) => this._as_dict(item));
    if (!entries.length) {
      return this._reply(gettext("chat_content_empty", this._current_locale()));
    }

    for (const entry of entries) {
      const company = String(entry.company_name ?? "").trim();
      if (company && this._contains_word(expanded, this._normalize_spacing(company.toLowerCase()))) {
        return this._topic_item_reply(this._item_record("experience", entry));
      }
    }

    const best = this._best_content_item(expanded, entries, [
      "company_name",
      "role_title",
      "role_title_i18n",
      "location",
      "period",
    ]);
    if (best) {
      return this._topic_item_reply(this._item_record("experience", best));
    }

    const roles = entries
      .map((entry) => this._item_record("experience", entry).detail)
      .filter((r) => r);
    const [shown, total] = this._cap_list(roles);
    this._last_reply_items = entries.slice(0, 6).map((e) => this._item_record("experience", e));
    let answer = `${gettext("chat_experience_intro", this._current_locale())} ${shown.join(" • ")}`;
    if (total > shown.length) {
      answer += this._count_suffix(total);
    }
    return this._reply(answer);
  }

  async _topic_certifications(normalized: string, expanded: string): Promise<ChatReply> {
    this._last_topic = "certifications";
    return this._reply(this._kb_section_reply("certifications", "chat_certifications_reply"));
  }

  async _topic_education(normalized: string, expanded: string): Promise<ChatReply> {
    this._last_topic = "education";
    return this._reply(this._kb_section_reply("education", "chat_education_reply"));
  }

  async _topic_gallery(normalized: string, expanded: string): Promise<ChatReply> {
    if (this._is_professional_site()) {
      return this._work_only_refusal();
    }
    this._last_topic = "gallery";
    const kb = await this._kb_match(expanded);
    if (kb) {
      return kb;
    }
    const service = this.gallery_service;
    if (service === null) {
      return this._reply(gettext("chat_content_unavailable", this._current_locale()));
    }

    let itemsRaw: any[];
    let total: number;
    try {
      [itemsRaw, total] = await service.search_gallery_paginated(
        "",
        "",
        this._locale,
        1,
        6,
        SortOrder.DESC,
      );
    } catch {
      return this._reply(gettext("chat_content_unavailable", this._current_locale()));
    }

    if (this._is_count_question(expanded)) {
      return this._reply(
        gettext("chat_gallery_count_reply", this._current_locale()).replace("{total}", String(total)),
      );
    }

    const items = (itemsRaw ?? []).map((item) => this._as_dict(item));
    if (!items.length) {
      return this._reply(gettext("chat_content_empty", this._current_locale()));
    }

    for (const item of items) {
      const title = this._localize_text(item.title);
      if (title && this._contains_word(expanded, this._normalize_spacing(title.toLowerCase()))) {
        return this._topic_item_reply(this._item_record("gallery", item));
      }
    }

    const best = this._best_content_item(expanded, items, ["title", "description", "tags"]);
    if (best) {
      return this._topic_item_reply(this._item_record("gallery", best));
    }

    const titles = items.map((item) => this._localize_text(item.title)).filter((t) => t);
    const [shown, shownTotal] = this._cap_list(titles, total);
    this._last_reply_items = items.slice(0, 6).map((item) => this._item_record("gallery", item));
    let answer = `${gettext("chat_gallery_intro", this._current_locale())} ${shown.join(" • ")}`;
    if (shownTotal > shown.length) {
      answer += this._count_suffix(shownTotal);
    }
    return this._reply(answer);
  }

  async _topic_vlog(normalized: string, expanded: string): Promise<ChatReply> {
    if (this._is_professional_site()) {
      return this._work_only_refusal();
    }
    this._last_topic = "vlog";
    const kb = await this._kb_match(expanded);
    if (kb) {
      return kb;
    }
    const service = this.video_service;
    if (service === null) {
      return this._reply(gettext("chat_content_unavailable", this._current_locale()));
    }

    let itemsRaw: any[];
    let total: number;
    try {
      [itemsRaw, total] = await service.search_video_paginated(
        "",
        "",
        this._locale,
        1,
        6,
        SortOrder.DESC,
      );
    } catch {
      return this._reply(gettext("chat_content_unavailable", this._current_locale()));
    }

    if (this._is_count_question(expanded)) {
      return this._reply(
        gettext("chat_vlog_count_reply", this._current_locale()).replace("{total}", String(total)),
      );
    }

    const items = (itemsRaw ?? []).map((item) => this._as_dict(item));
    if (!items.length) {
      return this._reply(gettext("chat_content_empty", this._current_locale()));
    }

    for (const item of items) {
      const title = this._localize_text(item.title);
      if (title && this._contains_word(expanded, this._normalize_spacing(title.toLowerCase()))) {
        return this._topic_item_reply(this._item_record("vlog", item));
      }
    }

    const best = this._best_content_item(expanded, items, ["title", "description", "tags"]);
    if (best) {
      return this._topic_item_reply(this._item_record("vlog", best));
    }

    const titles = items.map((item) => this._localize_text(item.title)).filter((t) => t);
    const [shown, shownTotal] = this._cap_list(titles, total);
    this._last_reply_items = items.slice(0, 6).map((item) => this._item_record("vlog", item));
    let answer = `${gettext("chat_vlog_intro", this._current_locale())} ${shown.join(" • ")}`;
    if (shownTotal > shown.length) {
      answer += this._count_suffix(shownTotal);
    }
    return this._reply(answer);
  }

  async _topic_music(normalized: string, expanded: string): Promise<ChatReply> {
    if (this._is_professional_site()) {
      return this._work_only_refusal();
    }
    this._last_topic = "music";
    const kb = await this._kb_match(expanded);
    if (kb) {
      return kb;
    }
    const service = this.music_service;
    if (service === null) {
      return this._reply(gettext("chat_content_unavailable", this._current_locale()));
    }

    let itemsRaw: any[];
    let total: number;
    try {
      [itemsRaw, total] = await service.get_paginated_music_list(1, 6, SortOrder.DESC, "", "");
    } catch {
      return this._reply(gettext("chat_content_unavailable", this._current_locale()));
    }

    if (this._is_count_question(expanded)) {
      return this._reply(
        gettext("chat_music_count_reply", this._current_locale()).replace("{total}", String(total)),
      );
    }

    const items = (itemsRaw ?? []).map((item) => this._as_dict(item));
    if (!items.length) {
      return this._reply(gettext("chat_content_empty", this._current_locale()));
    }

    for (const item of items) {
      const title = String(item.title ?? "").trim();
      const artist = String(item.artist ?? "").trim();
      if (title && this._contains_word(expanded, this._normalize_spacing(title.toLowerCase()))) {
        return this._topic_item_reply(this._item_record("music", item));
      }
      if (artist && this._contains_word(expanded, this._normalize_spacing(artist.toLowerCase()))) {
        return this._topic_item_reply(this._item_record("music", item));
      }
    }

    const best = this._best_content_item(expanded, items, ["title", "artist"]);
    if (best) {
      return this._topic_item_reply(this._item_record("music", best));
    }

    const songs = items
      .map((item) => this._item_record("music", item).detail)
      .filter((d) => d);
    const [shown, shownTotal] = this._cap_list(songs, total);
    this._last_reply_items = items.slice(0, 6).map((item) => this._item_record("music", item));
    let answer = `${gettext("chat_music_intro", this._current_locale())} ${shown.join(" • ")}`;
    if (shownTotal > shown.length) {
      answer += this._count_suffix(shownTotal);
    }
    return this._reply(answer);
  }

  async _topic_donation(normalized: string, expanded: string): Promise<ChatReply> {
    if (this._is_professional_site()) {
      return this._work_only_refusal();
    }
    this._last_topic = "donation";
    return this._reply(this._kb_section_reply("donation", "chat_donation_reply"));
  }

  async _topic_booking(normalized: string, expanded: string): Promise<ChatReply> {
    this._last_topic = "booking";
    return this._reply(this._kb_section_reply("booking", "chat_booking_reply"));
  }

  async _topic_concern(normalized: string, expanded: string): Promise<ChatReply> {
    this._last_topic = "concern";
    return this._reply(this._kb_section_reply("concern", "chat_concern_reply"));
  }

  _project_detail(project: Record<string, any>, title?: string): string {
    const resolvedTitle = title ?? this._localize_text(project.title);
    const description = this._localize_text(project.description);
    const stack = String(project.stack ?? "").trim();
    const status = String(project.status ?? "").trim();
    const parts = [resolvedTitle];
    if (description) parts.push(description);
    if (stack) parts.push(`[${stack}]`);
    if (status) parts.push(`[${status}]`);
    return parts.join(" — ");
  }

  _as_dict(item: any): Record<string, any> {
    if (item && typeof item.to_dict === "function") {
      return item.to_dict();
    }
    return { ...(item ?? {}) };
  }

  _localize_text(value: unknown): string {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const record = value as Record<string, any>;
      return String(record[this._locale] ?? record.en ?? "").trim();
    }
    return String(value ?? "").trim();
  }

  _localize_roadmap_role(entry: Record<string, any>): string {
    const i18n = entry.role_title_i18n ?? {};
    let role = this._localize_text(i18n);
    if (!role) {
      role = String(entry.role_title ?? "").trim();
    }
    return role;
  }

  _cap_list(items: string[], total?: number): [string[], number] {
    const list = [...items];
    return [list.slice(0, 6), Math.max(total || list.length, list.length)];
  }

  _count_suffix(total: number): string {
    return gettext("chat_content_more", this._current_locale()).replace(
      "{count}",
      String(total - 6),
    );
  }

  _expand_message(text: string): string {
    let result = (text || "").toLowerCase();
    const entries = Object.entries(CONTRACTIONS).sort((a, b) => b[0].length - a[0].length);
    for (const [source, target] of entries) {
      result = result.replace(new RegExp(`\\b${escapeRegex(source)}\\b`, "g"), target);
    }
    return result;
  }

  _normalize_spacing(text: string): string {
    const result = (text || "").toLowerCase().replace(/[-_·•/]+/g, " ");
    return result.replace(/\s+/g, " ").trim();
  }

  _strip_noise(text: string): string {
    let result = (text || "").trim();
    let changed = true;
    while (changed) {
      changed = false;
      for (const phrase of NOISE_PREFIXES) {
        if (result === phrase || result.startsWith(`${phrase} `)) {
          result = result.slice(phrase.length).replace(/^[\s,?!.:;]+|[\s,?!.:;]+$/g, "");
          changed = true;
        }
      }
    }
    return result;
  }

  async _get_exact_answer(message: string, qa_data: ChatQaItem[]): Promise<string | null> {
    for (const item of qa_data) {
      if (item.question === message) {
        return this._apply_age(await this._kb_answer_for(item));
      }
    }
    return null;
  }

  _apply_age(answer: string): string {
    return answer.replace(/{age}/g, String(this._age()));
  }

  _age(): number {
    const today = new Date();
    const birth = { year: 2001, month: 9, day: 16 };
    let age = today.getFullYear() - birth.year;
    const month = today.getMonth() + 1;
    const day = today.getDate();
    if (month < birth.month || (month === birth.month && day < birth.day)) {
      age -= 1;
    }
    return age;
  }

  _normalize_tokens(text: string): string[] {
    let cleaned = (text || "").toLowerCase().replace(/[^a-z0-9\u00e0-\u024f\s]/g, " ");
    cleaned = cleaned.replace(/\s+/g, " ").trim();
    if (!cleaned) {
      return [];
    }
    return cleaned
      .split(" ")
      .filter((word) => word.length > 1 && !CHAT_STOPWORDS.has(word))
      .map((word) => this._stem_word(word));
  }

  _stem_word(word: string): string {
    if (word.length <= 3) {
      return word;
    }
    if (word.endsWith("ies")) {
      return `${word.slice(0, -3)}y`;
    }
    if (word.endsWith("ing") && word.length > 5) {
      return word.slice(0, -3);
    }
    if (word.endsWith("es") && word.length > 3) {
      return word.slice(0, -2);
    }
    if (word.endsWith("ed") && word.length > 3) {
      return word.slice(0, -2);
    }
    if (word.endsWith("s") && !word.endsWith("ss") && word.length > 3) {
      return word.slice(0, -1);
    }
    return word;
  }

  _levenshtein(a: string, b: string): number {
    const m = a.length;
    const n = b.length;
    if (!m) return n;
    if (!n) return m;

    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i += 1) {
      const curr = [i];
      for (let j = 1; j <= n; j += 1) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr.push(Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost));
      }
      prev = curr;
    }
    return prev[n];
  }

  _token_overlap(a: string[], b: string[]): number {
    if (!a.length || !b.length) {
      return 0;
    }
    const setA = new Set(a);
    const common = b.filter((word) => setA.has(word)).length;
    return (2 * common) / (a.length + b.length);
  }

  _bigram_similarity(a: string, b: string): number {
    const grams = (s: string): string[] => {
      const t = (s || "").toLowerCase().replace(/\s+/g, "");
      const result: string[] = [];
      for (let i = 0; i < t.length - 1; i += 1) {
        result.push(t.slice(i, i + 2));
      }
      return result;
    };

    const ga = grams(a);
    const gb = grams(b);
    if (!ga.length || !gb.length) {
      return 0;
    }
    const setA = new Set(ga);
    const common = gb.filter((g) => setA.has(g)).length;
    return (2 * common) / (ga.length + gb.length);
  }

  _fuzzy_ratio(word: string, tokens: string[]): number {
    if (!word || !tokens.length) {
      return 0;
    }
    let best = 0;
    for (const token of tokens) {
      const maxLen = Math.max(word.length, token.length);
      if (!maxLen) {
        continue;
      }
      const ratio = 1 - this._levenshtein(word, token) / maxLen;
      best = Math.max(best, ratio);
    }
    return best;
  }

  _score_qa(text: string, item: ChatQaItem): number {
    const rawLower = (text || "").toLowerCase();
    const matchText = this._strip_noise(rawLower);
    const tokens = this._normalize_tokens(matchText);
    const qText = item.question || "";
    const qTokens = this._normalize_tokens(qText);

    let score = 0.35 * this._token_overlap(tokens, qTokens);
    score += 0.15 * this._bigram_similarity(matchText, qText);

    if (tokens.length) {
      const fuzzyTotal = tokens.reduce((sum, word) => sum + this._fuzzy_ratio(word, qTokens), 0);
      score += 0.15 * (fuzzyTotal / tokens.length);
    }

    const aliases = this._collect_aliases(item);
    if (aliases.some((alias) => this._contains_phrase(rawLower, alias))) {
      return score + 0.4;
    }

    for (const alias of aliases) {
      const aliasTokens = this._normalize_tokens(alias);
      if (aliasTokens.length < 2 || aliasTokens.length > tokens.length) {
        continue;
      }
      if (aliasTokens.every((word) => this._fuzzy_ratio(word, tokens) >= CHAT_FUZZY_WORD_RATIO)) {
        score += 0.4;
        break;
      }
    }

    return score;
  }

  _find_best_qa(text: string, qa_data: ChatQaItem[]): { qa: ChatQaItem; score: number } | null {
    let bestQa: ChatQaItem | null = null;
    let bestScore = 0;

    for (const item of qa_data) {
      const score = this._score_qa(text, item);
      if (score > bestScore) {
        bestScore = score;
        bestQa = item;
      }
    }

    if (bestScore >= CHAT_SUGGEST_THRESHOLD && bestQa) {
      return { qa: bestQa, score: bestScore };
    }
    return null;
  }

  _suggest_questions(text: string, qa_data: ChatQaItem[], limit = 3): string[] {
    const scored: Array<[number, string]> = [];
    for (const item of qa_data) {
      const score = this._score_qa(text, item);
      if (score >= CHAT_SUGGEST_THRESHOLD) {
        scored.push([score, this._option_label(item)]);
      }
    }
    scored.sort((a, b) => b[0] - a[0]);
    return scored.slice(0, limit).map(([, question]) => question);
  }
}

function escapeRegex(value: string): string {
  return String(value ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
