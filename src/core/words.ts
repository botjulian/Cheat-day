// 词库：每个词对应哪些看得见的特征，以及界面上用的中文名。
import type { Axis, Category, Mood, Occasion, Slot, StyleWord, TraitId, Warmth, WordRole } from './types';

export const AXES: { id: Axis; label: string; options: { id: TraitId; label: string }[] }[] = [
  { id: 'tone', label: '颜色', options: [
    { id: 'tone:neutral', label: '素净' }, { id: 'tone:earth', label: '大地色' },
    { id: 'tone:dark', label: '深色' }, { id: 'tone:bright', label: '鲜亮' }] },
  { id: 'pattern', label: '图案', options: [
    { id: 'pattern:plain', label: '纯色' }, { id: 'pattern:lined', label: '条纹格纹' }, { id: 'pattern:print', label: '印花' }] },
  { id: 'fit', label: '版型', options: [
    { id: 'fit:loose', label: '宽松' }, { id: 'fit:straight', label: '合体' }, { id: 'fit:slim', label: '修身' }] },
  { id: 'hand', label: '面料', options: [
    { id: 'hand:crisp', label: '挺括' }, { id: 'hand:soft', label: '柔软' },
    { id: 'hand:rough', label: '粗纺' }, { id: 'hand:sheen', label: '有光泽' }] },
  { id: 'detail', label: '细节', options: [
    { id: 'detail:clean', label: '少装饰' }, { id: 'detail:classic', label: '经典款' },
    { id: 'detail:rich', label: '装饰多' }, { id: 'detail:sporty', label: '运动款' }] },
  { id: 'formality', label: '场合', options: [
    { id: 'formality:casual', label: '随意' }, { id: 'formality:smart', label: '得体' }, { id: 'formality:formal', label: '正式' }] },
];

export const TRAIT_LABEL = Object.fromEntries(
  AXES.flatMap(a => a.options.map(o => [o.id, o.label])),
) as Record<TraitId, string>;

export const axisOf = (t: TraitId) => t.split(':')[0] as Axis;

const w = (text: string, ...traits: TraitId[]): StyleWord => ({ text, traits });

export const WORD_LIBRARY: Record<WordRole, StyleWord[]> = {
  real: [
    w('极简', 'tone:neutral', 'tone:dark', 'pattern:plain', 'detail:clean'),
    w('利落', 'pattern:plain', 'fit:straight', 'fit:slim', 'hand:crisp', 'detail:clean'),
    w('休闲', 'fit:loose', 'hand:soft', 'formality:casual'),
    w('经典', 'tone:neutral', 'tone:dark', 'tone:earth', 'pattern:plain', 'pattern:lined', 'detail:classic', 'formality:smart'),
    w('中性', 'tone:neutral', 'tone:dark', 'fit:straight', 'fit:loose', 'detail:clean'),
    w('运动', 'fit:loose', 'hand:soft', 'detail:sporty', 'formality:casual'),
    w('松弛', 'fit:loose', 'hand:soft', 'hand:rough', 'detail:clean'),
    w('实用', 'tone:neutral', 'tone:dark', 'tone:earth', 'pattern:plain', 'detail:clean', 'detail:sporty', 'formality:casual', 'formality:smart'),
    w('学院', 'pattern:lined', 'detail:classic', 'formality:smart'),
  ],
  aspire: [
    w('复古', 'tone:earth', 'hand:rough', 'detail:classic'),
    w('优雅', 'fit:straight', 'fit:slim', 'hand:soft', 'hand:sheen', 'formality:smart', 'formality:formal'),
    w('法式', 'tone:neutral', 'tone:dark', 'pattern:plain', 'pattern:lined', 'detail:classic', 'formality:smart'),
    w('浪漫', 'fit:loose', 'hand:soft', 'hand:sheen', 'detail:rich'),
    w('知性', 'tone:neutral', 'tone:earth', 'tone:dark', 'fit:straight', 'formality:smart', 'formality:formal'),
    w('先锋', 'tone:dark', 'tone:bright', 'hand:rough', 'hand:sheen', 'detail:rich'),
    w('街头', 'pattern:print', 'fit:loose', 'detail:sporty', 'formality:casual'),
    w('户外', 'tone:earth', 'hand:rough', 'hand:crisp', 'detail:sporty'),
    w('精致', 'hand:crisp', 'hand:sheen', 'detail:classic', 'detail:rich', 'formality:smart', 'formality:formal'),
  ],
  feel: [
    w('从容', 'fit:loose', 'fit:straight', 'hand:soft', 'formality:smart'),
    w('自在', 'fit:loose', 'hand:soft', 'formality:casual'),
    w('自信', 'fit:straight', 'fit:slim', 'hand:crisp', 'hand:sheen', 'formality:smart', 'formality:formal'),
    w('有力', 'tone:dark', 'tone:bright', 'fit:straight', 'hand:crisp', 'hand:rough'),
    w('温柔', 'tone:neutral', 'tone:earth', 'fit:loose', 'hand:soft'),
    w('轻盈', 'tone:neutral', 'tone:bright', 'pattern:plain', 'fit:loose', 'hand:soft', 'hand:sheen'),
    w('安心', 'tone:neutral', 'tone:earth', 'tone:dark', 'fit:loose', 'hand:soft', 'hand:rough'),
    w('清爽', 'tone:neutral', 'tone:bright', 'pattern:plain', 'pattern:lined', 'hand:crisp', 'detail:clean'),
    w('愉快', 'tone:bright', 'pattern:lined', 'pattern:print', 'formality:casual'),
  ],
};

export const ROLE_LABEL: Record<WordRole, string> = { real: '现实词', aspire: '向往词', feel: '感受词' };
export const CATEGORY_LABEL: Record<Category, string> = {
  outer: '外套', top: '上装', bottom: '下装', dress: '连衣裙', shoes: '鞋', accessory: '配饰',
};
export const SLOT_LABEL: Record<Slot, string> = {
  outer: '外套', top: '上装', bottom: '下装', dress: '连衣裙', shoes: '鞋',
};
export const WARMTH_LABEL: Record<Warmth, string> = { thin: '薄', mid: '适中', thick: '厚' };
export const OCCASION_LABEL: Record<Occasion, string> = { work: '上班', date: '约会', friends: '见朋友', home: '在家附近' };
export const MOOD_LABEL: Record<Mood, string> = { relaxed: '想放松', sharp: '想精神点', bright: '想亮一点', quiet: '想低调' };
