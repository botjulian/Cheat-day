// 首次使用：一屏介绍，三步选词，选完进 TODAY。
import { useEffect, useState } from 'react';
import { go } from '../../app/router';
import { save } from '../../app/store';
import coat from '../../assets/intro/coat.webp';
import loafers from '../../assets/intro/loafers.webp';
import shirt from '../../assets/intro/shirt.webp';
import trousers from '../../assets/intro/trousers.webp';
import { FlatLay } from '../../components/FlatLay';
import { Icon } from '../../components/ui';
import { WordsRow } from '../../components/words';
import { ROLES, type StyleWord, type WordRole, type Words } from '../../core/types';
import { ROLE_LABEL } from '../../core/words';
import { WordStep } from './WordStep';

const LOOK = [
  ['outer', coat], ['top', shirt], ['bottom', trousers], ['shoes', loafers],
] as const;

export function Onboarding() {
  const [step, setStep] = useState(-1);
  const [words, setWords] = useState<Partial<Record<WordRole, StyleWord>>>({});
  const [live, setLive] = useState<StyleWord | null>(null);
  const role = ROLES[step];
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  if (!role) {
    return (
      <main className="page intro" style={{ paddingTop: 'max(28px, env(safe-area-inset-top))' }}>
        <div className="head"><h1>Cheat Day</h1></div>
        <p className="small" lang="en">Your Style, Your Rules.</p>
        <FlatLay className="enter" pieces={LOOK.map(([category, src]) => ({ key: category, category, node: <img className="cut" src={src} alt="" /> }))} />
        <p className="h2">用三个词说清你的风格，<br />再用衣橱里已有的衣服搭出来。</p>
        <div className="foot"><button className="primary" onClick={() => setStep(0)}>选我的三个词</button></div>
      </main>
    );
  }

  const done = async (word: StyleWord) => {
    const next = { ...words, [role]: word };
    setWords(next);
    if (step < 2) return setStep(step + 1);
    go('today', true);
    await save({ profile: { nickname: '', words: next as Words, past: [] } });
  };
  return (
    <main className="page" style={{ paddingTop: 'max(14px, env(safe-area-inset-top))' }}>
      <div className="top" style={{ padding: 0, margin: '0 -12px' }}>
        <button className="icon-btn" aria-label="上一步" onClick={() => setStep(step - 1)}><Icon name="chevron-left" /></button>
        <span className="steps">{step + 1} / 3</span>
      </div>
      <WordsRow
        words={Object.fromEntries(ROLES.map(r => [r, (r === role ? live : words[r]) ?? { text: '' }])) as Words}
        note={r => ROLE_LABEL[r]}
      />
      <WordStep key={role} role={role} initial={words[role] ?? null} action={step < 2 ? '下一步' : '看看今天穿什么'} onDone={done} onPick={setLive} />
    </main>
  );
}
