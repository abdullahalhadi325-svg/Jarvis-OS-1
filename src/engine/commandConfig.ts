import type { CommandDomain, ScheduledTask, TaskDeliveryMode } from '../types/jarvis';

export interface Track1Match {
  intentId: string;
  intentLabel: string;
  domain: CommandDomain;
  banglaTts: string;
  englishConfirmation: string;
  extractedTask?: Omit<ScheduledTask, 'id' | 'createdAtIso' | 'sourceTrack'>;
}

interface AppLaunchSpec {
  id: string;
  displayName: string;
  banglaName: string;
  aliases: readonly string[];
}

interface HardwareActionSpec {
  intentId: string;
  intentLabel: string;
  domain: CommandDomain;
  subjects: readonly string[];
  verbs: readonly string[];
  directPhrases: readonly string[];
  banglaTts: string;
  englishConfirmation: string;
}

const APP_LAUNCH_VERBS: readonly string[] = [
  'open',
  'launch',
  'start',
  'run',
  'switch to',
  'show',
  'খোলো',
  'খোল',
  'খুলে দাও',
  'চালু কর',
  'চালু করো',
  'ওপেন কর',
  'ওপেন করো',
  'অ্যাপ খোলো',
  'khulo',
  'khol',
  'open kor',
  'open koro',
  'chalu kor',
  'chalu koro',
];

const APP_CATALOG: readonly AppLaunchSpec[] = [
  {
    id: 'whatsapp',
    displayName: 'WhatsApp',
    banglaName: 'হোয়াটসঅ্যাপ',
    aliases: ['whatsapp', 'whats app', 'wp', 'wa', 'হোয়াটসঅ্যাপ', 'ওয়াটসঅ্যাপ', 'হোয়াটসঅ্যাপ'],
  },
  {
    id: 'youtube',
    displayName: 'YouTube',
    banglaName: 'ইউটিউব',
    aliases: ['youtube', 'yt', 'you tube', 'ইউটিউব', 'ইওটিউব'],
  },
  {
    id: 'facebook',
    displayName: 'Facebook',
    banglaName: 'ফেসবুক',
    aliases: ['facebook', 'fb', 'face book', 'ফেসবুক', 'এফবি'],
  },
  {
    id: 'camera',
    displayName: 'Camera',
    banglaName: 'ক্যামেরা',
    aliases: ['camera', 'cam', 'selfie', 'ক্যামেরা', 'ক্যাম'],
  },
  {
    id: 'settings',
    displayName: 'Settings',
    banglaName: 'সেটিংস',
    aliases: ['settings', 'setting', 'system settings', 'সেটিংস', 'সেটিং'],
  },
  {
    id: 'gallery',
    displayName: 'Gallery',
    banglaName: 'গ্যালারি',
    aliases: ['gallery', 'photos', 'pictures', 'গ্যালারি', 'ফটো', 'ছবি'],
  },
  {
    id: 'calculator',
    displayName: 'Calculator',
    banglaName: 'ক্যালকুলেটর',
    aliases: ['calculator', 'calc', 'হিসাব', 'ক্যালকুলেটর'],
  },
  {
    id: 'phone',
    displayName: 'Phone Dialer',
    banglaName: 'ফোন ডায়ালার',
    aliases: ['phone', 'dialer', 'contacts', 'ফোন', 'ডায়ালার', 'কল লগ'],
  },
  {
    id: 'messages',
    displayName: 'Messages',
    banglaName: 'মেসেজ অ্যাপ',
    aliases: ['messages', 'sms', 'inbox', 'মেসেজ অ্যাপ', 'এসএমএস'],
  },
  {
    id: 'chrome',
    displayName: 'Chrome',
    banglaName: 'ক্রোম ব্রাউজার',
    aliases: ['chrome', 'browser', 'google chrome', 'ক্রোম', 'ব্রাউজার'],
  },
  {
    id: 'play_store',
    displayName: 'Play Store',
    banglaName: 'প্লে স্টোর',
    aliases: ['play store', 'playstore', 'app store', 'প্লে স্টোর'],
  },
  {
    id: 'games',
    displayName: 'Game Hub',
    banglaName: 'গেম স্পেস',
    aliases: ['games', 'game hub', 'game space', 'bgmi', 'free fire', 'pubg', 'গেম', 'গেমস'],
  },
];

const HARDWARE_AND_SYSTEM_MATRIX: readonly HardwareActionSpec[] = [
  {
    intentId: 'volume_down',
    intentLabel: 'Volume Down',
    domain: 'hardware_control',
    subjects: ['volume', 'sound', 'audio', 'vol', 'ভলিউম', 'সাউন্ড', 'আওয়াজ', 'শব্দ'],
    verbs: ['down', 'decrease', 'lower', 'reduce', 'less', 'komao', 'koma', 'komiye dao', 'কমাও', 'কমিয়ে দাও', 'কম কর', 'নিচে নামাও'],
    directPhrases: ['quieter', 'softer', 'ভলিউম কমাও', 'সাউন্ড কমাও', 'volume komao'],
    banglaTts: 'বস, ভলিউম কমিয়ে দিয়েছি।',
    englishConfirmation: 'Media volume decreased by 20%',
  },
  {
    intentId: 'volume_up',
    intentLabel: 'Volume Up',
    domain: 'hardware_control',
    subjects: ['volume', 'sound', 'audio', 'vol', 'ভলিউম', 'সাউন্ড', 'আওয়াজ', 'শব্দ'],
    verbs: ['up', 'increase', 'raise', 'max', 'higher', 'barao', 'bara', 'bariye dao', 'বাড়াও', 'বাড়িয়ে দাও', 'বেশি কর', 'ফুল কর'],
    directPhrases: ['louder', 'ভলিউম বাড়াও', 'সাউন্ড বাড়াও', 'volume barao'],
    banglaTts: 'বস, ভলিউম বাড়িয়ে দিয়েছি।',
    englishConfirmation: 'Media volume increased by 20%',
  },
  {
    intentId: 'volume_mute',
    intentLabel: 'Mute Audio',
    domain: 'hardware_control',
    subjects: ['volume', 'sound', 'audio', 'phone', 'ring', 'ভলিউম', 'সাউন্ড', 'ফোন', 'রিং'],
    verbs: ['mute', 'silent', 'silence', 'off', 'bondho kor', 'মিউট কর', 'সাইলেন্ট কর', 'বন্ধ কর', 'চুপ কর'],
    directPhrases: ['mute', 'silent mode', 'মিউট কর', 'সাইলেন্ট মোড'],
    banglaTts: 'বস, ফোন সাইলেন্ট করে দিয়েছি।',
    englishConfirmation: 'System audio muted cleanly',
  },
  {
    intentId: 'brightness_down',
    intentLabel: 'Brightness Down',
    domain: 'hardware_control',
    subjects: ['brightness', 'screen light', 'display', 'light', 'ব্রাইটনেস', 'স্ক্রিন আলো', 'আলো'],
    verbs: ['down', 'decrease', 'dim', 'lower', 'komao', 'komiye dao', 'কমাও', 'কমিয়ে দাও', 'ডিম কর'],
    directPhrases: ['dim screen', 'ব্রাইটনেস কমাও', 'brightness komao'],
    banglaTts: 'বস, স্ক্রিন ব্রাইটনেস কমিয়ে দিয়েছি।',
    englishConfirmation: 'Display brightness reduced by 20%',
  },
  {
    intentId: 'brightness_up',
    intentLabel: 'Brightness Up',
    domain: 'hardware_control',
    subjects: ['brightness', 'screen light', 'display', 'light', 'ব্রাইটনেস', 'স্ক্রিন আলো', 'আলো'],
    verbs: ['up', 'increase', 'higher', 'max', 'barao', 'bariye dao', 'বাড়াও', 'বাড়িয়ে দাও', 'ফুল কর'],
    directPhrases: ['brighter', 'ব্রাইটনেস বাড়াও', 'brightness barao'],
    banglaTts: 'বস, স্ক্রিন ব্রাইটনেস বাড়িয়ে দিয়েছি।',
    englishConfirmation: 'Display brightness raised by 20%',
  },
  {
    intentId: 'brightness_auto',
    intentLabel: 'Auto Brightness',
    domain: 'hardware_control',
    subjects: ['brightness', 'display', 'ব্রাইটনেস', 'আলো'],
    verbs: ['auto', 'adaptive', 'automatic', 'অটো', 'অটো কর', 'অটোমেটিক'],
    directPhrases: ['auto brightness', 'adaptive brightness', 'অটো ব্রাইটনেস'],
    banglaTts: 'বস, অটো ব্রাইটনেস চালু করা হয়েছে।',
    englishConfirmation: 'Adaptive brightness enabled',
  },
  {
    intentId: 'take_screenshot',
    intentLabel: 'Capture Screenshot',
    domain: 'hardware_control',
    subjects: ['screenshot', 'screen shot', 'screen capture', 'স্ক্রিনশট', 'স্ক্রিন শট'],
    verbs: ['take', 'capture', 'grab', 'save', 'nao', 'tolo', 'kor', 'নাও', 'তোলো', 'তুলো', 'সেভ কর', 'কর'],
    directPhrases: ['screenshot', 'screen shot', 'স্ক্রিনশট', 'স্ক্রিনশট নাও'],
    banglaTts: 'বস, স্ক্রিনশট সেভ হয়ে গেছে।',
    englishConfirmation: 'Screenshot saved to Pictures/Jarvis',
  },
  {
    intentId: 'flashlight_on',
    intentLabel: 'Flashlight On',
    domain: 'hardware_control',
    subjects: ['flashlight', 'torch', 'flash', 'ফ্ল্যাশলাইট', 'টর্চ', 'টর্চলাইট', 'লাইট'],
    verbs: ['on', 'enable', 'start', 'turn on', 'jalao', 'on kor', 'অন কর', 'জ্বালাও', 'চালু কর'],
    directPhrases: ['torch on', 'flashlight on', 'টর্চ জ্বালাও', 'ফ্ল্যাশলাইট অন কর'],
    banglaTts: 'বস, ফ্ল্যাশলাইট চালু করেছি।',
    englishConfirmation: 'Rear LED flashlight turned on',
  },
  {
    intentId: 'flashlight_off',
    intentLabel: 'Flashlight Off',
    domain: 'hardware_control',
    subjects: ['flashlight', 'torch', 'flash', 'ফ্ল্যাশলাইট', 'টর্চ', 'টর্চলাইট', 'লাইট'],
    verbs: ['off', 'disable', 'stop', 'turn off', 'nibhao', 'bondho kor', 'অফ কর', 'বন্ধ কর', 'নিভাও'],
    directPhrases: ['torch off', 'flashlight off', 'টর্চ বন্ধ কর', 'ফ্ল্যাশলাইট অফ কর'],
    banglaTts: 'বস, ফ্ল্যাশলাইট বন্ধ করেছি।',
    englishConfirmation: 'Rear LED flashlight turned off',
  },
  {
    intentId: 'wifi_toggle',
    intentLabel: 'WiFi Toggle',
    domain: 'hardware_control',
    subjects: ['wifi', 'wi fi', 'wireless', 'ওয়াইফাই', 'ওয়াইফাই', 'নেট'],
    verbs: ['on', 'off', 'toggle', 'enable', 'disable', 'on kor', 'off kor', 'অন কর', 'অফ কর', 'চালু কর', 'বন্ধ কর'],
    directPhrases: ['toggle wifi', 'ওয়াইফাই অন কর', 'ওয়াইফাই বন্ধ কর'],
    banglaTts: 'বস, ওয়াইফাই স্ট্যাটাস আপডেট করেছি।',
    englishConfirmation: 'WiFi radio state toggled',
  },
  {
    intentId: 'bluetooth_toggle',
    intentLabel: 'Bluetooth Toggle',
    domain: 'hardware_control',
    subjects: ['bluetooth', 'bt', 'ব্লুটুথ'],
    verbs: ['on', 'off', 'toggle', 'enable', 'disable', 'on kor', 'off kor', 'অন কর', 'অফ কর', 'চালু কর', 'বন্ধ কর'],
    directPhrases: ['toggle bluetooth', 'ব্লুটুথ অন কর', 'ব্লুটুথ বন্ধ কর'],
    banglaTts: 'বস, ব্লুটুথ টগল করে দিয়েছি।',
    englishConfirmation: 'Bluetooth adapter toggled',
  },
  {
    intentId: 'dnd_toggle',
    intentLabel: 'Do Not Disturb',
    domain: 'hardware_control',
    subjects: ['dnd', 'do not disturb', 'disturb', 'ডিএনডি', 'বিরক্ত'],
    verbs: ['on', 'off', 'toggle', 'enable', 'disable', 'on kor', 'চালু কর', 'অন কর', 'বন্ধ কর'],
    directPhrases: ['do not disturb', 'dnd mode', 'ডিএনডি চালু কর'],
    banglaTts: 'বস, ডু নট ডিস্টার্ব মোড আপডেট করেছি।',
    englishConfirmation: 'Do Not Disturb filter toggled',
  },
  {
    intentId: 'nav_back',
    intentLabel: 'System Back',
    domain: 'hardware_control',
    subjects: ['back', 'previous', 'ব্যাক', 'পিছনে'],
    verbs: ['go', 'press', 'jao', 'koro', 'যাও', 'চাপো', 'কর'],
    directPhrases: ['go back', 'back', 'ব্যাক যাও', 'ব্যাক'],
    banglaTts: 'বস, ব্যাক করা হয়েছে।',
    englishConfirmation: 'Android global BACK action dispatched',
  },
  {
    intentId: 'nav_home',
    intentLabel: 'System Home',
    domain: 'hardware_control',
    subjects: ['home', 'home screen', 'হোম', 'হোম স্ক্রিন'],
    verbs: ['go', 'press', 'jao', 'firo', 'যাও', 'চলো', 'ফেরো'],
    directPhrases: ['go home', 'home screen', 'হোম স্ক্রিন', 'হোমে যাও'],
    banglaTts: 'বস, হোম স্ক্রিনে নিয়ে যাচ্ছি।',
    englishConfirmation: 'Android global HOME action dispatched',
  },
  {
    intentId: 'nav_recents',
    intentLabel: 'Recent Apps',
    domain: 'hardware_control',
    subjects: ['recent', 'recents', 'recent apps', 'overview', 'রিসেন্ট', 'রিসেন্ট অ্যাপ'],
    verbs: ['open', 'show', 'dekhao', 'kholo', 'দেখাও', 'খোলো'],
    directPhrases: ['recent apps', 'recents', 'রিসেন্ট অ্যাপ'],
    banglaTts: 'বস, রিসেন্ট অ্যাপস খুলে দিয়েছি।',
    englishConfirmation: 'Android RECENTS overview opened',
  },
  {
    intentId: 'call_answer',
    intentLabel: 'Answer Call',
    domain: 'hardware_control',
    subjects: ['call', 'phone', 'incoming', 'কল', 'ফোন'],
    verbs: ['answer', 'accept', 'receive', 'pick up', 'dhoro', 'receive kor', 'ধরো', 'রিসিভ কর', 'তোলো'],
    directPhrases: ['answer call', 'pick up', 'কল ধরো', 'ফোন ধরো'],
    banglaTts: 'বস, কল রিসিভ করেছি।',
    englishConfirmation: 'Incoming call accepted hands free',
  },
  {
    intentId: 'call_reject',
    intentLabel: 'Reject Call',
    domain: 'hardware_control',
    subjects: ['call', 'phone', 'incoming', 'কল', 'ফোন'],
    verbs: ['reject', 'decline', 'cut', 'end', 'kato', 'reject kor', 'কাট', 'কেটে দাও', 'রিজেক্ট কর'],
    directPhrases: ['reject call', 'cut call', 'কল কাট', 'কল কেটে দাও'],
    banglaTts: 'বস, কল কেটে দিয়েছি।',
    englishConfirmation: 'Incoming call declined cleanly',
  },
  {
    intentId: 'speakerphone_toggle',
    intentLabel: 'Speakerphone',
    domain: 'hardware_control',
    subjects: ['speaker', 'speakerphone', 'loudspeaker', 'স্পিকার', 'লাউডস্পিকার'],
    verbs: ['on', 'off', 'toggle', 'on kor', 'অন কর', 'চালু কর', 'বন্ধ কর'],
    directPhrases: ['speaker on', 'speakerphone', 'স্পিকার অন কর'],
    banglaTts: 'বস, স্পিকারফোন চালু করেছি।',
    englishConfirmation: 'Call audio routed to speakerphone',
  },
  {
    intentId: 'game_fps_boost',
    intentLabel: 'Game FPS Boost',
    domain: 'hardware_control',
    subjects: ['game mode', 'fps boost', 'game boost', 'gaming mode', 'গেম মোড', 'গেম বুস্ট', 'এফপিএস বুস্ট'],
    verbs: ['on', 'enable', 'activate', 'start', 'on kor', 'chalu kor', 'অন কর', 'চালু কর', 'অ্যাক্টিভ কর'],
    directPhrases: ['game mode', 'game mode on', 'fps boost', 'গেম মোড অন কর', 'গেম মোড চালু কর'],
    banglaTts: 'বস, গেম এফপিএস বুস্ট চালু করেছি। ব্যাকগ্রাউন্ড অ্যাপ ফ্রিজ এবং ১টি বিগ কোর ইউআইয়ের জন্য লক আছে।',
    englishConfirmation: 'Game FPS Boost active with Big Core UI lock and DND',
  },
  {
    intentId: 'study_lock_on',
    intentLabel: 'Study Lock On',
    domain: 'focus_system',
    subjects: ['study lock', 'focus lock', 'focus mode', 'distraction shield', 'স্টাডি লক', 'ফোকাস লক', 'ফোকাস মোড'],
    verbs: ['on', 'enable', 'start', 'activate', 'on kor', 'chalu kor', 'অন কর', 'চালু কর', 'লক কর'],
    directPhrases: ['study lock on', 'start study lock', 'স্টাডি লক অন কর', 'ফোকাস মোড চালু কর'],
    banglaTts: 'বস, স্টাডি লক চালু হয়েছে। সোশ্যাল অ্যাপগুলো ব্লক করা হয়েছে।',
    englishConfirmation: 'Study Lock active and distracting packages shielded',
  },
  {
    intentId: 'study_lock_off',
    intentLabel: 'Study Lock Off',
    domain: 'focus_system',
    subjects: ['study lock', 'focus lock', 'focus mode', 'স্টাডি লক', 'ফোকাস লক', 'ফোকাস মোড'],
    verbs: ['off', 'disable', 'stop', 'unlock', 'off kor', 'bondho kor', 'অফ কর', 'বন্ধ কর', 'খোলো'],
    directPhrases: ['study lock off', 'unlock study', 'স্টাডি লক বন্ধ কর'],
    banglaTts: 'বস, স্টাডি লক বন্ধ করে দিয়েছি।',
    englishConfirmation: 'Study Lock released cleanly',
  },
  {
    intentId: 'micro_pass_3m',
    intentLabel: '3 Min Micro Pass',
    domain: 'focus_system',
    subjects: ['micro pass', '3 min pass', '3 minute pass', 'short break', 'মাইক্রো পাস', '৩ মিনিট পাস'],
    verbs: ['give', 'start', 'enable', 'on', 'dao', 'on kor', 'দাও', 'চালু কর', 'অন কর'],
    directPhrases: ['micro pass', '3 min micro pass', '৩ মিনিট মাইক্রো পাস', 'মাইক্রো পাস দাও'],
    banglaTts: 'বস, ৩ মিনিটের মাইক্রো পাস চালু করেছি। সময় শেষে আবার লক হবে।',
    englishConfirmation: '3 min Micro Pass active with auto relock timer',
  },
  {
    intentId: 'ram_clean_freeze',
    intentLabel: 'RAM Clean and Freeze',
    domain: 'focus_system',
    subjects: ['ram', 'memory', 'background apps', 'cache', 'র‍্যাম', 'মেমোরি', 'ব্যাকগ্রাউন্ড অ্যাপ'],
    verbs: ['clean', 'clear', 'boost', 'freeze', 'free', 'clean kor', 'freeze kor', 'ক্লিন কর', 'ফ্রিজ কর', 'খালি কর', 'বুস্ট কর'],
    directPhrases: ['ram clean', 'clean ram', 'freeze background apps', 'র‍্যাম ক্লিন কর'],
    banglaTts: 'বস, ডেড ব্যাকগ্রাউন্ড অ্যাপ ফ্রিজ করে ৪২০ এমবি র‍্যাম খালি করেছি।',
    englishConfirmation: 'Rust RAM guard froze 4 idle apps and freed 420 MB',
  },
  {
    intentId: 'organize_storage',
    intentLabel: 'Organize Downloads and Screenshots',
    domain: 'focus_system',
    subjects: ['downloads', 'screenshots', 'files', 'storage', 'ডাউনলোড', 'স্ক্রিনশট', 'ফাইল'],
    verbs: ['organize', 'sort', 'clean', 'tidy', 'arrange', 'organize kor', 'গুছিয়ে রাখো', 'গুছাও', 'অর্গানাইজ কর', 'সাজাও'],
    directPhrases: ['organize downloads', 'organize screenshots', 'ডাউনলোড গুছিয়ে রাখো', 'স্ক্রিনশট অর্গানাইজ কর'],
    banglaTts: 'বস, ডাউনলোড এবং স্ক্রিনশট ফোল্ডার তারিখ অনুযায়ী সাজিয়ে রেখেছি।',
    englishConfirmation: 'Sorted 18 Downloads and 11 Screenshots by date',
  },
  {
    intentId: 'check_usage_stats',
    intentLabel: 'Screen Time and Data Check',
    domain: 'focus_system',
    subjects: ['screen time', 'mobile data', 'data usage', 'usage', 'স্ক্রিন টাইম', 'মোবাইল ডেটা', 'ডেটা ইউসেজ'],
    verbs: ['check', 'show', 'report', 'dekhao', 'check kor', 'দেখাও', 'চেক কর', 'বলো'],
    directPhrases: ['screen time', 'mobile data check', 'স্ক্রিন টাইম দেখাও', 'মোবাইল ডেটা চেক কর'],
    banglaTts: 'বস, আজকের স্ক্রিন টাইম ২ ঘণ্টা ১৮ মিনিট এবং মোবাইল ডেটা ব্যবহার ৬৪০ এমবি।',
    englishConfirmation: 'Screen time 2h 18m today and mobile data 640 MB used',
  },
];

const BANGLA_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizeCommandText(raw: string): string {
  let converted = raw.trim().toLowerCase();
  for (const [bn, en] of Object.entries(BANGLA_DIGIT_MAP)) {
    converted = converted.split(bn).join(en);
  }
  return converted.replace(/[.,!?।]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function getCommandMatrixCount(): number {
  const appCombinations = APP_CATALOG.reduce(
    (sum, app) => sum + app.aliases.length * APP_LAUNCH_VERBS.length,
    0
  );

  const hardwareCombinations = HARDWARE_AND_SYSTEM_MATRIX.reduce(
    (sum, spec) =>
      sum + spec.subjects.length * spec.verbs.length + spec.directPhrases.length,
    0
  );

  // Scheduler templates: Alarm (24 hours x 4 periods x 3 languages) + Timer (30 presets x 4 templates) + WhatsApp message schedule patterns
  const schedulerTemplateSpace = 24 * 4 * 3 + 30 * 4 + 96;

  return appCombinations + hardwareCombinations + schedulerTemplateSpace;
}

function tryMatchSchedulerCommand(raw: string, normalized: string): Track1Match | null {
  // 1. WhatsApp message scheduling (Bangla, Banglish, English)
  const isMessageSchedule =
    normalized.includes('মেসেজ') ||
    normalized.includes('message') ||
    normalized.includes('whatsapp') ||
    normalized.includes('হোয়াটসঅ্যাপ') ||
    normalized.includes('msg');

  const hasScheduleCue =
    normalized.includes('টায়') ||
    normalized.includes('টায়') ||
    normalized.includes('টা') ||
    normalized.includes('at ') ||
    normalized.includes('schedule') ||
    normalized.includes('দিস') ||
    normalized.includes('পাঠাও') ||
    normalized.includes('পাঠিয়ে');

  if (isMessageSchedule && hasScheduleCue) {
    // Extract time cue (e.g., "রাত 8টায়", "সকাল 10টা", "8 pm", "8:30 pm")
    const bnTimeMatch = raw.match(/(সকাল|দুপুর|বিকাল|বিকেল|সন্ধ্যা|রাত)?\s*([০-৯0-9]{1,2}(?::[০-৯0-9]{2})?)\s*(?:টায়|টায়|টা)/);
    const enTimeMatch = normalized.match(/(?:at\s+)?(\d{1,2}(?::\d{2})?)\s*(am|pm)/i);

    let timeLabel = '08:00 PM';
    if (bnTimeMatch) {
      const period = bnTimeMatch[1] ?? '';
      const rawDigits = normalizeCommandText(bnTimeMatch[2]);
      const periodEn =
        period === 'সকাল'
          ? 'AM'
          : period === 'দুপুর' || period === 'বিকাল' || period === 'বিকেল' || period === 'সন্ধ্যা' || period === 'রাত'
            ? 'PM'
            : 'PM';
      timeLabel = `${rawDigits.includes(':') ? rawDigits : `${rawDigits}:00`} ${periodEn}`;
    } else if (enTimeMatch) {
      const timeCore = enTimeMatch[1].includes(':')
        ? enTimeMatch[1]
        : `${enTimeMatch[1]}:00`;
      timeLabel = `${timeCore} ${enTimeMatch[2].toUpperCase()}`;
    }

    // Extract Bangla recipient ending in কে (e.g., রফিককে -> রফিক) or English "to <Name>"
    let recipient = 'Contact';
    const bnRecipientMatch = raw.match(/(?:^|\s)([\u0980-\u09FF]{2,})কে(?=\s|$)/);
    const enRecipientMatch = raw.match(/\bto\s+([a-zA-Z]{2,})\b/i);
    if (bnRecipientMatch && bnRecipientMatch[1]) {
      recipient = bnRecipientMatch[1];
    } else if (enRecipientMatch && enRecipientMatch[1]) {
      recipient =
        enRecipientMatch[1].charAt(0).toUpperCase() +
        enRecipientMatch[1].slice(1);
    }

    // Extract message body after cue word (দিস / পাঠাও / saying / :)
    let body = 'Scheduled message';
    const bnBodyMatch = raw.match(/(?:মেসেজ\s*(?:দিস|দিও|দাও|পাঠাও|পাঠিয়ে\s*দিস)|বলে\s*দিস)\s+(.+)$/);
    const enBodyMatch = raw.match(/(?:pm|am|saying|message)\s+(.+)$/i);
    if (bnBodyMatch && bnBodyMatch[1]) {
      body = bnBodyMatch[1].trim();
    } else if (enBodyMatch && enBodyMatch[1]) {
      body = enBodyMatch[1].trim();
    }

    const deliveryMode: TaskDeliveryMode = 'offline_queued';

    return {
      intentId: 'schedule_whatsapp_message',
      intentLabel: 'Schedule WhatsApp Message',
      domain: 'scheduler',
      banglaTts: `বস, ${timeLabel} সময়ে ${recipient} কে "${body}" মেসেজটি শিডিউল করে রেখেছি।`,
      englishConfirmation: `Scheduled WhatsApp to ${recipient} at ${timeLabel}`,
      extractedTask: {
        title: `WhatsApp to ${recipient}: ${body}`,
        recipient,
        scheduledTimeLabel: timeLabel,
        notes: 'Captured offline via Track 1 rule parser',
        dueAtIso: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        priority: 'high',
        status: 'pending',
        deliveryMode,
        recurrence: 'none',
      },
    };
  }

  // 2. Alarm scheduling
  const isAlarm =
    normalized.includes('alarm') ||
    normalized.includes('অ্যালার্ম') ||
    normalized.includes('এলার্ম');

  if (isAlarm) {
    const timeMatch = normalized.match(/(\d{1,2}(?::\d{2})?)\s*(am|pm)?/);
    const timeStr = timeMatch
      ? `${timeMatch[1].includes(':') ? timeMatch[1] : `${timeMatch[1]}:00`} ${(timeMatch[2] ?? 'AM').toUpperCase()}`
      : '06:30 AM';

    return {
      intentId: 'set_alarm',
      intentLabel: 'Set Exact Alarm',
      domain: 'scheduler',
      banglaTts: `বস, ${timeStr} এর জন্য অ্যালার্ম সেট করে দিয়েছি। স্ক্রিন লক থাকলেও কাজ করবে।`,
      englishConfirmation: `Exact alarm armed for ${timeStr}`,
      extractedTask: {
        title: `Alarm at ${timeStr}`,
        scheduledTimeLabel: timeStr,
        notes: 'Exact offline AlarmManager trigger',
        dueAtIso: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
        priority: 'high',
        status: 'pending',
        deliveryMode: 'screen_locked_ready',
        recurrence: 'none',
      },
    };
  }

  // 3. Countdown Timer
  const isTimer =
    normalized.includes('timer') || normalized.includes('টাইমার');

  if (isTimer) {
    const durationMatch = normalized.match(/(\d{1,3})\s*(min|minute|minutes|sec|second|মিনিট|সেকেন্ড)?/);
    const amount = durationMatch ? durationMatch[1] : '5';
    const rawUnit = durationMatch?.[2] ?? 'min';
    const unitLabel =
      rawUnit.startsWith('sec') || rawUnit.includes('সেকেন্ড') ? 'sec' : 'min';

    return {
      intentId: 'set_timer',
      intentLabel: 'Start Countdown Timer',
      domain: 'scheduler',
      banglaTts: `বস, ${amount} ${unitLabel === 'sec' ? 'সেকেন্ডের' : 'মিনিটের'} টাইমার শুরু করেছি।`,
      englishConfirmation: `Offline countdown timer set for ${amount} ${unitLabel}`,
      extractedTask: {
        title: `Countdown Timer ${amount} ${unitLabel}`,
        scheduledTimeLabel: `In ${amount} ${unitLabel}`,
        notes: 'Runs locally with screen locked wake',
        dueAtIso: new Date(Date.now() + Number(amount) * 60 * 1000).toISOString(),
        priority: 'medium',
        status: 'pending',
        deliveryMode: 'screen_locked_ready',
        recurrence: 'none',
      },
    };
  }

  return null;
}

export function matchTrack1Command(rawInput: string): Track1Match | null {
  const normalized = normalizeCommandText(rawInput);
  if (!normalized) {
    return null;
  }

  // Reject multi-step compound prompts so they escalate cleanly to Track 2 Tiny LLM
  const hasMultiStepConnector =
    normalized.includes(' এবং ') ||
    normalized.includes(' আর তারপর ') ||
    normalized.includes(' then ') ||
    normalized.includes(' and also ');

  if (hasMultiStepConnector) {
    return null;
  }

  // 1. Scheduler commands (WhatsApp schedule, Alarm, Timer)
  const schedulerMatch = tryMatchSchedulerCommand(rawInput, normalized);
  if (schedulerMatch) {
    return schedulerMatch;
  }

  // 2. Hardware, Game-Time & Focus/System Matrix
  for (const spec of HARDWARE_AND_SYSTEM_MATRIX) {
    const directHit = spec.directPhrases.some((phrase) =>
      normalized.includes(normalizeCommandText(phrase))
    );
    if (directHit) {
      return {
        intentId: spec.intentId,
        intentLabel: spec.intentLabel,
        domain: spec.domain,
        banglaTts: spec.banglaTts,
        englishConfirmation: spec.englishConfirmation,
      };
    }

    const subjectHit = spec.subjects.some((subject) =>
      normalized.includes(normalizeCommandText(subject))
    );
    const verbHit = spec.verbs.some((verb) =>
      normalized.includes(normalizeCommandText(verb))
    );

    if (subjectHit && verbHit) {
      return {
        intentId: spec.intentId,
        intentLabel: spec.intentLabel,
        domain: spec.domain,
        banglaTts: spec.banglaTts,
        englishConfirmation: spec.englishConfirmation,
      };
    }
  }

  // 3. App Launcher Matrix
  const hasLaunchVerb = APP_LAUNCH_VERBS.some((verb) =>
    normalized.includes(normalizeCommandText(verb))
  );

  if (hasLaunchVerb) {
    for (const app of APP_CATALOG) {
      const appHit = app.aliases.some((alias) =>
        normalized.includes(normalizeCommandText(alias))
      );
      if (appHit) {
        return {
          intentId: `launch_${app.id}`,
          intentLabel: `Launch ${app.displayName}`,
          domain: 'app_launcher',
          banglaTts: `বস, ${app.banglaName} খুলে দিচ্ছি।`,
          englishConfirmation: `Launched ${app.displayName} via Android intent`,
        };
      }
    }
  }

  return null;
}

export const QUICK_TEST_COMMANDS: readonly {
  id: string;
  label: string;
  expectedTrack: 'track_1' | 'track_2' | 'track_3';
}[] = [
  {
    id: 'chip-vol',
    label: 'ভলিউম কমাও',
    expectedTrack: 'track_1',
  },
  {
    id: 'chip-game',
    label: 'গেম মোড অন কর',
    expectedTrack: 'track_1',
  },
  {
    id: 'chip-wa',
    label: 'রাত ৮টায় রফিককে মেসেজ দিস কাজ শেষ',
    expectedTrack: 'track_1',
  },
  {
    id: 'chip-weather',
    label: 'আজকের ওয়েদার কেমন',
    expectedTrack: 'track_3',
  },
  {
    id: 'chip-multistep',
    label: 'স্টাডি নোট গুছিয়ে রিমাইন্ডার দাও এবং ডাউনলোড ক্লিন কর',
    expectedTrack: 'track_2',
  },
];
