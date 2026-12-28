// 个人中心：昵称、三个词、衣橱入口。
import { useState } from 'react';
import { go } from '../../app/router';
import { save, useData } from '../../app/store';
import { SubHead } from '../../components/ui';
import { WordsRow } from '../../components/words';
import { TRAIT_LABEL, ROLE_LABEL } from '../../core/words';
import { ROLES } from '../../core/types';

export function ProfilePage() {
  const data = useData();
  const profile = data.profile!;
  const [nickname, setNickname] = useState(profile.nickname);
  return (
    <>
      <SubHead title="个人中心" fallback="today" />
      <div className="field" style={{ marginTop: 8 }}>
        <label htmlFor="nick">怎么称呼你</label>
        <input id="nick" className="input" value={nickname} maxLength={12} placeholder="写个名字" autoComplete="off"
          onChange={e => setNickname(e.target.value)}
          onBlur={() => { if (nickname.trim() !== profile.nickname) void save({ profile: { ...profile, nickname: nickname.trim() } }); }} />
      </div>
      <section className="field">
        <h2>我的三个词，点一下可以换</h2>
        <WordsRow words={profile.words} note={r => ROLE_LABEL[r]} onPick={r => go(`word/${r}`)} />
        <ul className="rows" style={{ marginTop: 24 }}>
          {ROLES.map(r => (
            <li key={r} style={{ minHeight: 56 }}>
              <span>{profile.words[r].text}</span>
              <span className="small" style={{ textAlign: 'right' }}>{profile.words[r].traits.map(t => TRAIT_LABEL[t]).join('、')}</span>
            </li>
          ))}
        </ul>
      </section>
      {profile.past.length > 0 && (
        <section className="field">
          <h2>以前用过的词</h2>
          <p>{profile.past.map(p => p.word.text).join('、')}</p>
        </section>
      )}
      <div className="foot"><button className="plain" onClick={() => go('my-style')}>去我的衣橱{data.garments.length > 0 && `，${data.garments.length} 件`}</button></div>
    </>
  );
}
