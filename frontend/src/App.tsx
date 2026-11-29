import { useState } from 'react';
import { Menu } from '@kaspersky/hexa-ui/menu';
import { Analytics, Agents, Settings, Ai, Network } from '@kaspersky/hexa-ui-icons/24';
import { AlertToast } from './components/AlertToast';
import { PagesProvider, RenderPage, usePages } from './PagesProvider';
import { RedEyeProvider } from './context/RedEyeContext';

const destinations = [
  { state: '/', key: 'Dashboard', icon: Analytics },
  { state: '/packets', key: 'Traffic investigation', icon: Network },
  { state: '/agents', key: 'Agents', icon: Agents },
  { state: '/settings', key: 'Settings', icon: Settings },
  { state: '/ai', key: 'AI & integrations', icon: Ai },
];

function Workspace() {
  const { name, navigate } = usePages();
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  const login = name === '/login';
  return (
    <div className={`section ${login ? 'workspace-login' : ''}`}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      {!login && <>
        <header className="workspace-header">
          <a href="/" className="workspace-brand" onClick={e => { e.preventDefault(); navigate('/'); }}>
            <span className="workspace-mark">r<span>e</span></span>
            <strong>RedEye</strong>
          </a>
          <span className="workspace-product">Traffic analysis</span>
          <span className="workspace-context">Security workspace</span>
        </header>
        <nav className="workspace-navigation" aria-label="Main navigation">
          <Menu
            applyAppTheme
            style={{ background: "var(--re-nav-bg)" }}
            width={240}
            collapsedWidth={64}
            collapsed={collapsed}
            onCollapse={setCollapsed}
            minimizerBottom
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
            {!collapsed && <div className="navigation-caption">WORKSPACE</div>}
          </Menu>
        </nav>
      </>}
      <main className="content" id="main-content"><RenderPage /></main>
      {!login && <AlertToast />}
    </div>
  );
}

export function App() {
  return <RedEyeProvider><PagesProvider><Workspace /></PagesProvider></RedEyeProvider>;
}
