// 外壳：顶部左边个人中心、右边设置，底部四个入口，中间换页面。
import { useEffect } from 'react';
import { Icon } from '../components/ui';
import { Buy } from '../pages/should-i-buy/Buy';
import { Dream } from '../pages/dream-style/Dream';
import { Compose } from '../pages/my-style/Compose';
import { GarmentForm } from '../pages/my-style/GarmentForm';
import { MyStyle } from '../pages/my-style/MyStyle';
import { EditWord } from '../pages/onboarding/EditWord';
import { Onboarding } from '../pages/onboarding/Onboarding';
import { ProfilePage } from '../pages/profile/ProfilePage';
import { SettingsPage } from '../pages/settings/SettingsPage';
import { Today } from '../pages/today/Today';
import { go, useRoute } from './router';
import { useData } from './store';
import { useToast } from './toast';

const TABS = [
  ['today', 'TODAY'], ['my-style', 'MY STYLE'], ['dream-style', 'DREAM STYLE'], ['should-i-buy', 'SHOULD I BUY?'],
] as const;

function pageFor([page, sub, id]: string[], query: URLSearchParams) {
  switch (page) {
    case 'my-style':
      if (sub === 'add') return <GarmentForm key="add" preset={query} />;
      if (sub === 'item' && id) return <GarmentForm key={id} id={id} preset={query} />;
      if (sub === 'compose') return <Compose />;
      return <MyStyle tab={sub === 'outfits' ? 'outfits' : 'wardrobe'} />;
    case 'dream-style': return <Dream />;
    case 'should-i-buy': return <Buy />;
    case 'profile': return <ProfilePage />;
    case 'settings': return <SettingsPage />;
    case 'word': return <EditWord role={sub === 'aspire' || sub === 'feel' ? sub : 'real'} />;
    default: return <Today />;
  }
}

export function App() {
  const { profile } = useData();
  const { parts, query } = useRoute();
  const message = useToast();
  const path = parts.join('/');
  useEffect(() => { window.scrollTo(0, 0); }, [path, !profile]);

  const isTab = TABS.some(([id]) => id === parts[0]) && !['add', 'item', 'compose'].includes(parts[1] ?? '');
  const current = TABS.some(([id]) => id === parts[0]) ? parts[0] : '';
  return (
    <div className="app">
      {!profile ? <Onboarding /> : <>
        {isTab && (
          <header className="top">
            <button className="icon-btn" aria-label="个人中心" onClick={() => go('profile')}><Icon name="user-round" /></button>
            <button className="icon-btn" aria-label="设置" onClick={() => go('settings')}><Icon name="settings-2" /></button>
          </header>
        )}
        <main className="page" style={isTab ? undefined : { paddingTop: 'max(14px, env(safe-area-inset-top))' }}>{pageFor(parts, query)}</main>
        {isTab && (
          <nav className="nav" aria-label="主要页面">
            {TABS.map(([id, label]) => (
              <a key={id} href={`#/${id}`} aria-current={current === id ? 'page' : undefined}><span>{label}</span></a>
            ))}
          </nav>
        )}
      </>}
      <div className="toast" role="status">{message}</div>
    </div>
  );
}
