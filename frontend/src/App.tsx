import { useState } from 'react';
import { ArrowDoubleLeft, ArrowDoubleRight } from '@kaspersky/hexa-ui-icons/16';
import { Button } from './components/Kuif/Button';
import { Menu } from '@kaspersky/hexa-ui/menu';
import { Analytics, Agents, Settings, Ai, Network } from '@kaspersky/hexa-ui-icons/24';
import { AlertToast } from './components/AlertToast';
import { PagesProvider, RenderPage, Transit, usePages } from './PagesProvider';
import { RedEyeProvider } from './context/RedEyeContext';

const destinations = [
  { state: '/', key: 'Обзор', compact: 'Обзор', icon: Analytics },
  { state: '/packets', key: 'Исследование трафика', compact: 'Трафик', icon: Network },
  { state: '/agents', key: 'Агенты', compact: 'Агенты', icon: Agents },
  { state: '/settings', key: 'Настройки', compact: 'Настройки', icon: Settings },
  { state: '/ai', key: 'AI и интеграции', compact: 'AI', icon: Ai },
];

function Workspace() {
  const { name, navigate } = usePages();
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  const login = name === '/login';
  return (
    <div className={`section ${login ? 'workspace-login' : ''}`}>
      <a className="skip-link" href="#main-content">К содержимому</a>
      {!login && <>
        <header className="workspace-header">
          <a href="/" className="workspace-brand" onClick={e => { e.preventDefault(); navigate('/'); }}>
            <img src="/red-eye.svg" width="30" height="30" alt="" />
            <strong>RedEye</strong>
          </a>
          <span className="workspace-product">Анализ трафика</span>
        </header>
        <nav className="workspace-navigation" aria-label="Основная навигация">
          <Menu
            applyAppTheme
            style={{ background: "var(--re-nav-bg)" }}
            width={212}
            collapsedWidth={64}
            collapsed={collapsed}
            onCollapse={setCollapsed}
            navItems={destinations.map(item => ({
              ...item, href: item.state, active: name === item.state,
              canBeAddedAsFav: false,
              onClick: e => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                navigate(item.state);
              },
            }))}
          >
            <Button mode="tertiary" size="small" className="menu-size-control"
              aria-label={collapsed ? 'Развернуть меню' : 'Свернуть меню'}
              aria-expanded={!collapsed}
              iconBefore={collapsed ? <ArrowDoubleRight /> : <ArrowDoubleLeft />}
              onClick={() => setCollapsed(value => !value)}>
              {collapsed ? undefined : 'Свернуть меню'}
            </Button>
          </Menu>
          <div className="compact-navigation">
            {destinations.map(({ state, compact, icon: Icon }) => (
              <Transit key={state} to={state}><Icon aria-hidden /><span>{compact}</span></Transit>
            ))}
          </div>
        </nav>
      </>}
      <main className="content" id="main-content" tabIndex={-1}><RenderPage /></main>
      {!login && <AlertToast />}
    </div>
  );
}

export function App() {
  return <RedEyeProvider><PagesProvider><Workspace /></PagesProvider></RedEyeProvider>;
}
