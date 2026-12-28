// 换一个词。旧词记进「以前用过」，换回来时原来的判断也跟着回来。
import { back } from '../../app/router';
import { save, useData } from '../../app/store';
import { toast } from '../../app/toast';
import { SubHead } from '../../components/ui';
import { wordKey } from '../../core/rules';
import type { StyleWord, WordRole } from '../../core/types';
import { ROLE_LABEL } from '../../core/words';
import { WordStep } from './WordStep';

export function EditWord({ role }: { role: WordRole }) {
  const profile = useData().profile!;
  const old = profile.words[role];
  const done = async (word: StyleWord) => {
    if (wordKey(word) !== wordKey(old)) {
      const same = (w: StyleWord) => wordKey(w) === wordKey(word) || wordKey(w) === wordKey(old);
      const past = [{ role, word: old }, ...profile.past.filter(p => p.role !== role || !same(p.word))].slice(0, 30);
      if (!await save({ profile: { ...profile, words: { ...profile.words, [role]: word }, past } })) return;
      toast(`${ROLE_LABEL[role]}换成了「${word.text}」`);
    }
    back('profile');
  };
  return (
    <>
      <SubHead title={`换${ROLE_LABEL[role]}`} fallback="profile" />
      <WordStep role={role} initial={old} action="就用这个词" onDone={done} />
      <p className="small" style={{ marginTop: 12 }}>换词后，衣服会按新词重新对照。以前定过的判断还留着，换回来就恢复。</p>
    </>
  );
}
