// 全应用共用的数据格式。规则（core）、存储（data）、画面（pages）都以这里为准。

export type WordRole = 'real' | 'aspire' | 'feel';
export const ROLES: readonly WordRole[] = ['real', 'aspire', 'feel'];

/** 特征分六组，一件衣服每组最多选一个。 */
export type Axis = 'tone' | 'pattern' | 'fit' | 'hand' | 'detail' | 'formality';
export type TraitId =
  | 'tone:neutral' | 'tone:earth' | 'tone:dark' | 'tone:bright'
  | 'pattern:plain' | 'pattern:lined' | 'pattern:print'
  | 'fit:loose' | 'fit:straight' | 'fit:slim'
  | 'hand:crisp' | 'hand:soft' | 'hand:rough' | 'hand:sheen'
  | 'detail:clean' | 'detail:classic' | 'detail:rich' | 'detail:sporty'
  | 'formality:casual' | 'formality:smart' | 'formality:formal';

/** 一个词和它的特征。同一组可以有多个特征，表示这几个都算对得上。 */
export interface StyleWord {
  text: string;
  traits: TraitId[];
}
export type Words = Record<WordRole, StyleWord>;

export type Verdict = 'yes' | 'no' | 'unknown';

export type Category = 'outer' | 'top' | 'bottom' | 'dress' | 'shoes' | 'accessory';
export type Warmth = 'thin' | 'mid' | 'thick';

/** 用户亲自定过的判断。键由 wordKey() 生成，换词后旧判断还在，换回来就恢复。 */
export type Overrides = Record<string, 'yes' | 'no'>;

/** 能对照三个词判断的东西：衣橱里的衣服、想买的商品。 */
export interface Judgeable {
  traits: TraitId[];
  overrides: Overrides;
}

export interface Garment extends Judgeable {
  id: string;
  name: string;
  category: Category;
  warmth: Warmth;
  imageId: string;
  /** 图片是不是透明底。不是的话，页面上按小方图显示。 */
  cutout: boolean;
  createdAt: number;
}

export interface SavedOutfit {
  id: string;
  garmentIds: string[];
  createdAt: number;
}

export interface Inspiration {
  id: string;
  imageId: string;
  /** 存的时候对应的向往词 */
  word: string;
  createdAt: number;
}

/** 买不买的记录。words 和 verdicts 是当时的，之后改词不影响。 */
export interface Purchase {
  id: string;
  name: string;
  imageId: string;
  words: Words;
  verdicts: Record<WordRole, Verdict>;
  pass: boolean;
  createdAt: number;
}

export interface Profile {
  nickname: string;
  words: Words;
  /** 以前用过的词，最近的在前 */
  past: { role: WordRole; word: StyleWord }[];
}

export interface City {
  name: string;
  latitude: number;
  longitude: number;
}

export interface Settings {
  city: City | null;
}

export type TempBand = 'cold' | 'cool' | 'mild' | 'hot';
export type Occasion = 'work' | 'date' | 'friends' | 'home';
export type Mood = 'relaxed' | 'sharp' | 'bright' | 'quiet';

export type Slot = 'outer' | 'top' | 'bottom' | 'dress' | 'shoes';

export interface WordStatus {
  /** match：至少一件符合；missing：每件都不符合；pending：没有符合的，但有的还没判断 */
  state: 'match' | 'missing' | 'pending';
  garmentIds: string[];
}
export type OutfitStatus = Record<WordRole, WordStatus>;

export interface Recommendation {
  /** full：成套且三个词都凑齐；near：成套但还差词；partial：衣服不够成套 */
  kind: 'full' | 'near' | 'partial';
  /** 由衣服 id 排序后拼成，同一套衣服永远一样 */
  key: string;
  garments: Garment[];
  /** 还缺的位置，例如天冷但没有外套 */
  gaps: Slot[];
  status: OutfitStatus;
}

export interface RecommendInput {
  garments: Garment[];
  words: Words;
  /** null 表示不知道冷暖 */
  band: TempBand | null;
  occasion: Occasion | null;
  mood: Mood | null;
  /** 最近推荐过的 key，越靠后越新 */
  recent: string[];
}

export type BuyReason =
  | 'all' | 'real-aspire' | 'real-feel'
  | 'no-real' | 'only-real' | 'only-one' | 'none' | 'pending';
export interface BuyDecision {
  /** null 表示三个词还没判断完 */
  pass: boolean | null;
  reason: BuyReason;
}

export interface ExampleItem {
  slot: Slot;
  /** 这一件主要体现哪个词；null 是用来配齐的 */
  role: WordRole | null;
  traits: TraitId[];
}

/** 除图片外的全部数据 */
export interface AppData {
  profile: Profile | null;
  settings: Settings;
  garments: Garment[];
  outfits: SavedOutfit[];
  inspirations: Inspiration[];
  purchases: Purchase[];
  recent: string[];
}
