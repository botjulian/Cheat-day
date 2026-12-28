// TODAY：从衣橱里挑出三个词都凑齐的一套。衣橱空着时给一套文字示例。
import { useEffect, useMemo, useRef, useState } from 'react';
import { go } from '../../app/router';
import { newId, save, useData } from '../../app/store';
import { toast } from '../../app/toast';
import { FlatLay } from '../../components/FlatLay';
import { Picture } from '../../components/Picture';
import { Choices, Icon, Sheet } from '../../components/ui';
import { statusNote, WordSheet, WordsRow } from '../../components/words';
import { exampleOutfit } from '../../core/example';
import { recommend } from '../../core/recommend';
import { tempBand } from '../../core/rules';
import { ROLES, type Mood, type Occasion, type Recommendation, type Slot, type TempBand, type WordRole } from '../../core/types';
import { MOOD_LABEL, OCCASION_LABEL, SLOT_LABEL, TRAIT_LABEL } from '../../core/words';
import { getWeather, type Weather } from '../../services/weather';

const BAND_LABEL: Record<TempBand, string> = { cold: '冷', cool: '有点凉', mild: '舒服', hot: '热' };
const DAY_KEY = 'cheat-day:today';
interface Day { date: string; key: string; occasion: Occasion | null; mood: Mood | null; band: TempBand | null }

const today = () => new Date().toDateString();
function readDay(): Partial<Day> {
  try {
    const day = JSON.parse(localStorage.getItem(DAY_KEY) ?? '{}') as Partial<Day>;
    return day.date === today() ? day : {};
  } catch {
    return {};
  }
}

function useWeather() {
  const { city } = useData().settings;
  const [state, setState] = useState<{ loading: boolean; weather: Weather | null }>({ loading: !!city, weather: null });
  useEffect(() => {
    if (!city) return setState({ loading: false, weather: null });
    let live = true;
    setState({ loading: true, weather: null });
    void getWeather(city).then(weather => { if (live) setState({ loading: false, weather }); });
    return () => { live = false; };
  }, [city]);
  return { city, ...state };
}

function reasonLine(rec: Recommendation, band: TempBand | null, words: Record<WordRole, { text: string }>) {
  const wants = rec.gaps.filter(s => s !== 'outer');
  if (wants.length) return `再添${wants.map(s => SLOT_LABEL[s]).join('和')}，就能凑成一套。`;
  const named = (state: string) => ROLES.filter(r => rec.status[r].state === state).map(r => `「${words[r].text}」`).join('和');
  const outer = rec.garments.find(g => g.category === 'outer');
  const cold = rec.gaps.length ? '天冷，记得加件外套。'
    : band === 'cold' && outer ? `天冷，所以加了${outer.warmth === 'thick' ? '厚' : ''}外套。`
      : band === 'cool' && outer ? '有点凉，带上外套。' : '';
  const word = named('missing') ? `衣橱里最接近的一套，还差${named('missing')}。`
    : named('pending') ? `${named('pending')}还没判断，点一下词就能补上。` : '';
  return cold + word || (band ? '三个词都凑齐了。' : '三个词都凑齐了。没有参考天气。');
}

export function Today() {
  const data = useData();
  const words = data.profile!.words;
  const { city, loading, weather } = useWeather();
  const [day] = useState(readDay);
  const [occasion, setOccasion] = useState<Occasion | null>(day.occasion ?? null);
  const [mood, setMood] = useState<Mood | null>(day.mood ?? null);
  const [manual, setManual] = useState<TempBand | null>(day.band ?? null);
  const [sheet, setSheet] = useState<'context' | WordRole | null>(null);
  const [sample, setSample] = useState(0);
  const band = weather ? tempBand(weather.feelsLike) : manual;

  // 进页面时的「最近推荐过」固定下来，免得每看一套就重排
  const recent = useRef(data.recent.filter(k => k !== day.key));
  const list = useMemo(
    () => recommend({ garments: data.garments, words, band, occasion, mood, recent: recent.current }),
    [data.garments, words, band, occasion, mood],
  );
  const [key, setKey] = useState(day.key ?? '');
  const index = Math.max(0, list.findIndex(r => r.key === key));
  const rec = list[index];

  useEffect(() => {
    if (loading || !rec) return;
    localStorage.setItem(DAY_KEY, JSON.stringify({ date: today(), key: rec.key, occasion, mood, band: manual } satisfies Day));
    if (data.recent.at(-1) !== rec.key) void save({ recent: [...data.recent.filter(k => k !== rec.key), rec.key].slice(-40) });
  }, [loading, rec?.key, occasion, mood, manual]);

  const next = () => {
    if (list.length < 2) return toast('衣橱里能搭的就这一套，再添几件就有得换。');
    if (index === list.length - 1) toast('衣橱里合适的都看过了，从头再看。');
    setKey(list[(index + 1) % list.length]!.key);
  };

  const choice = [occasion && OCCASION_LABEL[occasion], mood && MOOD_LABEL[mood]].filter(Boolean).join('，') || '不限场合和心情';
  const stale = weather && Date.now() - weather.at > 60 * 60_000;
  const time = weather && new Date(weather.at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });

  const head = (
    <div className="head">
      <h1>TODAY</h1>
      <div className="side small">
        {!city ? <button className="link" onClick={() => go('settings')}>设个城市看天气</button>
          : loading ? <div>{city.name}</div>
            : weather ? <div>{city.name} {Math.round(weather.temperature)}° {weather.text}{stale && `（${time}）`}</div>
              : <div>{city.name}，天气没取到</div>}
        {rec && (
          <button className="with-icon" style={{ gap: 2, minHeight: 28, color: 'var(--mute)' }} onClick={() => setSheet('context')}>
            {choice}<Icon name="chevron-down" />
          </button>
        )}
      </div>
    </div>
  );

  const contextSheet = sheet === 'context' && (
    <Sheet title="今天想怎么穿" onClose={() => setSheet(null)}>
      <p className="small">只调整推荐顺序，三个词的要求不变。</p>
      <Choices label="场合" options={OCCASION_LABEL} value={occasion} onChange={setOccasion} />
      <Choices label="心情" options={MOOD_LABEL} value={mood} onChange={setMood} />
      {!weather && <Choices label="外面冷不冷" options={BAND_LABEL} value={manual} onChange={setManual} />}
    </Sheet>
  );

  if (!rec) {
    const items = exampleOutfit(words, sample, band);
    const noteOf = (role: WordRole) => {
      const item = items.find(i => i.role === role);
      return item ? SLOT_LABEL[item.slot] : '';
    };
    return (
      <>
        {head}
        <WordsRow words={words} note={noteOf} />
        <div className="actions" style={{ marginTop: 28, alignItems: 'center' }}>
          <p className="small">示例搭配，还不是你的衣服</p>
          <button onClick={() => setSample(sample + 1)}>换一套<Icon name="refresh-cw" /></button>
        </div>
        <ul className="rows">
          {items.map(item => (
            <li key={item.slot} style={{ minHeight: 60 }}>
              <span className="h2">{SLOT_LABEL[item.slot]}</span>
              <span className="small" style={{ textAlign: 'right' }}>{item.traits.map(t => TRAIT_LABEL[t]).join('、')}</span>
            </li>
          ))}
        </ul>
        <div className="foot stack">
          <p className="h2">从最常穿的那件开始。传齐上装、下装和鞋，这里就换成你自己的衣服。</p>
          <button className="primary" onClick={() => go('my-style/add')}>添加第一件衣服</button>
        </div>
      </>
    );
  }

  const saved = data.outfits.find(o => o.garmentIds.length === rec.garments.length && rec.garments.every(g => o.garmentIds.includes(g.id)));
  const toggleSave = async () => {
    const outfits = saved ? data.outfits.filter(o => o !== saved)
      : [{ id: newId(), garmentIds: rec.garments.map(g => g.id), createdAt: Date.now() }, ...data.outfits];
    if (await save({ outfits })) toast(saved ? '已取消收藏' : '已收藏，在 MY STYLE 里能看到');
  };
  const add = (slot: Slot) => go(`my-style/add?category=${slot}`);
  return (
    <>
      {head}
      <WordsRow words={words} note={statusNote(rec.status, rec.garments)} onPick={setSheet} open={r => rec.status[r].state !== 'match'} />
      <FlatLay key={rec.key} className="enter" gaps={rec.gaps} onGap={add}
        pieces={rec.garments.map(g => ({ key: g.id, category: g.category, node: <Picture id={g.imageId} cutout={g.cutout} alt={g.name} /> }))} />
      <p className="small">{reasonLine(rec, band, words)}</p>
      <div className="actions">
        <button onClick={next}>换一套<Icon name="refresh-cw" /></button>
        <button className={saved ? 'saved' : ''} aria-pressed={!!saved} onClick={toggleSave}>{saved ? '已收藏' : '收藏'}<Icon name="bookmark" /></button>
      </div>
      {contextSheet}
      {sheet && sheet !== 'context' && <WordSheet role={sheet} garmentIds={rec.garments.map(g => g.id)} onClose={() => setSheet(null)} />}
    </>
  );
}
