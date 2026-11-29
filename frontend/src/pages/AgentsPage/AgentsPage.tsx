import { PageHeading, EmptyState } from '../../components/Kuif/Workspace';
import { Modal } from '../../components/Kuif/Modal';
import { Button } from '../../components/Kuif/Button';
import { Select } from '@kaspersky/hexa-ui/select';
import { TextInput } from '../../components/Kuif/Inputs';
import { useState, useEffect } from 'react';
import { copyText } from '../../lib/api';
import './AgentsPage.css';

interface NftRedirect {
  protocol: string;
  from_port: number;
  to_port: number;
}

interface Service {
  id: number;
  name: string;
  port: number;
  http_parse: boolean;
  decrypt_tls: boolean;
}

interface NetworkSettings {
  interface: string | null;
  interface_source: string;
  machine_ip: string | null;
  machine_ip_source: string;
  last_acked_revision: number;
  current_revision: number;
  sync_state: string;
  last_sync_error?: string | null;
}

/** One row of GET /api/protect/{agent}/state: desired proxy state plus the
 * agent-reported capture source. */
interface ProtectionRow {
  agent_id: string;
  service_id: number;
  service_name: string;
  service_port: number;
  protocol: string;
  enabled: boolean;
  listen_port: number | null;
  target_port: number | null;
  tls_mode: string | null;
  http2_enabled: boolean;
  revision: number;
  effective: boolean;
  effective_revision: number | null;
  capture_source: 'passive' | 'proxy' | 'transitioning' | 'proxy_unavailable';
  last_error?: string | null;
}

interface Agent {
  agent_id: string;
  uptime_secs: number;
  sniffer_active: boolean;
  /** "8080/tcp" entries - protocol-aware since the v4 control plane */
  sniffer_ports: string[];
  sniffer_idle?: boolean | null;
  applied_revision?: number | null;
  effective_interface?: string | null;
  effective_machine_ip?: string | null;
  last_sync_error?: string | null;
  harpoon_rules: string[];
  active_filters: number;
  nft_redirects: NftRedirect[];
  tls_available: boolean;
  /** undefined = agent didn't report (older binary) — no verdict */
  nft_available?: boolean | null;
  timestamp_ms: number;
  online: boolean;
  /** Persistent per-agent settings from /api/agent (may be absent) */
  network?: NetworkSettings | null;
}

interface ProxyForm {
  name: string;
  listen: string;
  target: string;
  protocol: string;
  tls_mode: string;
  nft_redirect_port: string;
  duplicate_to: string;
}

interface ReplayForm {
  name: string;
  listen_port: string;
  target_addr: string;
  protocol: string;
}

const defaultProxy: ProxyForm = {
  name: '', listen: '', target: '', protocol: 'tcp',
  tls_mode: '', nft_redirect_port: '', duplicate_to: ''
};

const defaultReplay: ReplayForm = {
  name: '', listen_port: '', target_addr: '', protocol: 'tcp'
};

function formatUptime(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return `${h}h ${m}m ${s}s`;
}

export default function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  // Install-command modal ("+" next to the agent counter)
  const [installModal, setInstallModal] = useState(false);
  const [installCommand, setInstallCommand] = useState<string | null>(null);
  const [installError, setInstallError] = useState<string | null>(null);
  const [installCopied, setInstallCopied] = useState<'wget' | 'run' | null>(null);

  const [proxyModal, setProxyModal] = useState(false);
  const [proxyForm, setProxyForm] = useState<ProxyForm>(defaultProxy);

  const [replayModal, setReplayModal] = useState(false);
  const [replayForm, setReplayForm] = useState<ReplayForm>(defaultReplay);

  // Sniffer config state — previously missing entirely, which made the
  // "Настроить" button throw a ReferenceError at runtime. The modal UI that
  // will read these values is not implemented yet; only the setters are used.
  const [, setSnifferModal] = useState(false);
  const [, setSnifferPorts] = useState('');

  const [services, setServices] = useState<Service[]>([]);
  const [boundServices, setBoundServices] = useState<number[]>([]);

  // Proxy protection desired/effective state for the selected agent.
  const [protection, setProtection] = useState<ProtectionRow[]>([]);

  // Per-agent network settings (interface / machine IP) editing
  const [netEditing, setNetEditing] = useState(false);
  const [netInterface, setNetInterface] = useState('');
  const [netMachineIp, setNetMachineIp] = useState('');
  const [netBusy, setNetBusy] = useState(false);

  const openNetEditor = () => {
    const net = selectedAgent?.network;
    setNetInterface(net?.interface ?? '');
    setNetMachineIp(net?.machine_ip ?? '');
    setNetEditing(true);
  };

  const sourceBadge = (source: string) =>
    source === 'override' ? 'option-badge' : 'info-badge';

  const sourceLabel = (source: string) =>
    source === 'override' ? 'override' : source === 'bootstrap' ? 'bootstrap' : source;

  const syncStateLabel = (state: string) =>
    state === 'ok' ? 'synced' : state === 'pending' ? 'pending sync' : 'error';

  const syncStateBadge = (state: string) =>
    state === 'ok' ? 'info-badge' : state === 'pending' ? 'badge info-badge' : 'option-badge';

  const saveNetworkSettings = async () => {
    if (!selected) return;
    if (netInterface.trim() === '' && netMachineIp.trim() === '') {
      // Both empty = reset to bootstrap values
      await resetNetworkSettings();
      return;
    }
    setNetBusy(true);
    try {
      const r = await fetch(`/api/agent/${selected}/network-settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interface: netInterface.trim() === '' ? null : netInterface.trim(),
          machine_ip: netMachineIp.trim() === '' ? null : netMachineIp.trim(),
        }),
      });
      if (!r.ok) {
        alert(`Не сохранено (${r.status}): ${(await r.text()).slice(0, 300)}`);
        return;
      }
      const body = await r.json().catch(() => null);
      if (body?.sync === 'pending') {
        alert('Сохранено, но доставка агенту не удалась - снапшот будет повторён при следующем heartbeat');
      }
      setNetEditing(false);
      setTimeout(fetchAgents, 1000);
    } catch (e) {
      alert(`Не сохранено: ${e}`);
    } finally {
      setNetBusy(false);
    }
  };

  const resetNetworkSettings = async () => {
    if (!selected) return;
    setNetBusy(true);
    try {
      const r = await fetch(`/api/agent/${selected}/network-settings/reset`, { method: 'POST' });
      if (!r.ok) {
        alert(`Не сброшено (${r.status}): ${(await r.text()).slice(0, 300)}`);
        return;
      }
      setNetEditing(false);
      setTimeout(fetchAgents, 1000);
    } catch (e) {
      alert(`Не сброшено: ${e}`);
    } finally {
      setNetBusy(false);
    }
  };

  const fetchAgents = async (): Promise<Agent[]> => {
    try {
      const r = await fetch('/api/agent');
      if (!r.ok) return [];
      const data = await r.json();
      const list = Array.isArray(data) ? data : Object.values(data);
      setAgents(list);
      return list;
    } catch {
      return [];
    }
  };

  const fetchServices = () => {
    fetch('/api/service')
      .then(r => r.json())
      .then(data => setServices(Array.isArray(data) ? data : Object.values(data)))
      .catch(() => {});
  };

  const fetchBoundServices = (agentId: string) => {
    fetch(`/api/agent/${agentId}/services`)
      .then(r => r.json())
      .then(data => setBoundServices(Array.isArray(data) ? data : []))
      .catch(() => setBoundServices([]));
  };

  const fetchProtection = (agentId: string) => {
    fetch(`/api/protect/${agentId}/state`)
      .then(r => (r.ok ? r.json() : []))
      .then(data => setProtection(Array.isArray(data) ? data : []))
      .catch(() => setProtection([]));
  };

  const refreshSelected = (agentId: string | null) => {
    if (!agentId) return;
    fetchBoundServices(agentId);
    fetchProtection(agentId);
  };

  const bindService = (serviceId: number) => {
    if (!selected) return;
    fetch(`/api/agent/${selected}/services/bind`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ service_id: serviceId }),
    }).then(() => {
      fetchBoundServices(selected);
      setTimeout(fetchAgents, 1000);
    });
  };

  const unbindService = (serviceId: number) => {
    if (!selected) return;
    fetch(`/api/agent/${selected}/services/unbind`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ service_id: serviceId }),
    }).then(() => {
      fetchBoundServices(selected);
      setTimeout(fetchAgents, 1000);
    });
  };

  // Capture source for a service on the selected agent, from the
  // protection state API (desired + agent-reported effective state). The
  // backend write alone is never "Proxy": only an agent ack makes it one.
  const protectionRow = (serviceId: number): ProtectionRow | null =>
    protection.find(p => p.service_id === serviceId) ?? null;

  const getProtectionStatus = (
    service: Service
  ): { source: ProtectionRow['capture_source']; error?: string | null } => {
    if (!selectedAgent) return { source: 'passive' };
    const row = protectionRow(service.id);
    if (row) {
      return { source: row.capture_source, error: row.last_error };
    }
    const isSniffed = selectedAgent.sniffer_ports.some(p =>
      p.startsWith(`${service.port}/`)
    );
    return { source: isSniffed ? 'passive' : 'passive' };
  };

  const statusLabel: Record<ProtectionRow['capture_source'], string> = {
    'passive': 'Passive',
    'proxy': 'Proxy',
    'transitioning': 'Transitioning',
    'proxy_unavailable': 'No proxy capture',
  };

  const statusStyle: Record<ProtectionRow['capture_source'], string> = {
    'passive': 'info-badge',
    'proxy': 'option-badge',
    'transitioning': 'badge info-badge',
    'proxy_unavailable': 'danger-badge',
  };

  const toggleProtection = async (service: Service, enable: boolean, tlsMitm: boolean = false) => {
    if (!selected) return;
    const agent = selectedAgent;
    // TLS MITM silently degrades to a plain proxy when the agent has no
    // CA certs — refuse loudly instead.
    if (enable && tlsMitm && agent && !agent.tls_available) {
      alert(`У агента ${selected} нет TLS-сертификатов — MITM невозможен.\n Proxy + TLS не будет применён.`);
      return;
    }
    // Proxy needs the nft redirect to intercept traffic; without nft the
    // agent will reject the command (previously: silent no-op).
    if (enable && agent && !agent.nft_available) {
      alert(`На хосте агента ${selected} нет nftables (nft) — прокси не сможет перехватить трафик.\nУстановите nftables / дайте агенту NET_ADMIN.`);
      return;
    }
    try {
      const response = await fetch('/api/protect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: service.id,
          agent_id: selected,
          enable,
          tls_mitm: tlsMitm,
        }),
      });
      if (!response.ok) {
        alert(`Ошибка ${enable ? 'включения' : 'отключения'} защиты: ${await response.text()}`);
        return;
      }
      const body = await response.json().catch(() => null);
      if (body?.sync === 'pending') {
        alert(
          'Желаемое состояние сохранено, но доставка агенту не удалась - ' +
            'снапшот будет повторён при следующем heartbeat. ' +
            'Состояние защиты обновится после применения агентом.'
        );
      }
    } catch (e) {
      alert(`Ошибка ${enable ? 'включения' : 'отключения'} защиты: ${e}`);
      return;
    }
    // The desired state is committed; the capture source flips to Proxy
    // only after the agent reports the effective state.
    setTimeout(() => refreshSelected(selected), 1500);
  };

  useEffect(() => {
    fetchAgents();
    fetchServices();
    const interval = setInterval(fetchAgents, 5000);
    return () => clearInterval(interval);
  }, []);

  // Re-poll the selected agent's bound services + protection state with
  // the same cadence so transition states stay visible.
  useEffect(() => {
    if (!selected) return;
    refreshSelected(selected);
    const interval = setInterval(() => refreshSelected(selected), 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  const selectedAgent = agents.find(a => a.agent_id === selected);

  const sendCommand = (agentId: string, command: object) => {
    fetch(`/api/agent/${agentId}/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(command)
    }).then(async r => {
      // The backend refuses offline/unknown agents — surface it instead of
      // pretending the command landed.
      if (!r.ok) {
        alert(`Команда не отправлена (${r.status}): ${(await r.text()).slice(0, 200)}`);
        return;
      }
      setTimeout(fetchAgents, 1000);
    });
  };

  // Proxy
  const saveProxy = () => {
    if (!selected || !proxyForm.name.trim() || !proxyForm.listen.trim() || !proxyForm.target.trim()) return;
    const cmd: any = {
      type: 'ProxyAdd',
      name: proxyForm.name,
      listen: proxyForm.listen,
      target: proxyForm.target,
      protocol: proxyForm.protocol
    };
    if (proxyForm.tls_mode) cmd.tls_mode = proxyForm.tls_mode;
    if (proxyForm.nft_redirect_port) cmd.nft_redirect_port = parseInt(proxyForm.nft_redirect_port);
    if (proxyForm.duplicate_to) cmd.duplicate_to = proxyForm.duplicate_to;
    sendCommand(selected, cmd);
    setProxyModal(false);
    setProxyForm(defaultProxy);
  };

  const removeProxy = (ruleName: string) => {
    if (!selected || !confirm(`Удалить прокси "${ruleName}"?`)) return;
    sendCommand(selected, { type: 'ProxyRemove', name: ruleName });
  };

  // Replay
  const saveReplay = () => {
    if (!selected || !replayForm.name.trim() || !replayForm.listen_port || !replayForm.target_addr.trim()) return;
    sendCommand(selected, {
      type: 'ReplayForward',
      name: replayForm.name,
      listen_port: parseInt(replayForm.listen_port),
      target_addr: replayForm.target_addr,
      protocol: replayForm.protocol,
    });
    setReplayModal(false);
    setReplayForm(defaultReplay);
  };

  // Agent install modal: the run command carries real NATS credentials and
  // comes from an AUTHORIZED endpoint; the binary itself downloads without
  // authorization from /download/agent (outside the /api auth scope — see
  // backend/src/api/download.rs).
  const openInstallModal = () => {
    setInstallError(null);
    setInstallCommand(null);
    setInstallModal(true);
    fetch('/api/install-command')
      .then(async r => {
        if (!r.ok) throw new Error(`${r.status}: ${await r.text()}`);
        return r.json();
      })
      .then(data => setInstallCommand(data.command))
      .catch(e => setInstallError(String(e)));
  };

  const wgetCommand = `wget ${window.location.origin}/download/agent -O red-eye-agent && chmod +x red-eye-agent`;

  const copyWith = (text: string, tag: 'wget' | 'run') => {
    copyText(text);
    setInstallCopied(tag);
    setTimeout(() => setInstallCopied(null), 2000);
  };

  // Sniffer config is applied via the (not yet implemented) sniffer modal;
  // when it lands it should build on setSnifferPorts above.

  return (
    <div className="AgentsPage">
      <PageHeading title="Agents" description="Connect a collector, then select it to inspect traffic capture and manage its configuration." action={<Button mode="primary" onClick={openInstallModal}>Подключить агента</Button>} />
      <div className="agents-columns">
        {/* Column 1: Agent List */}
        <div className="agents-column">
          <div className="column-header">
            <h2>Агенты</h2>
            <span className="agent-count">{agents.filter(a => a.online).length}/{agents.length}</span>

          </div>
          <div className="items-list">
            {agents.map(agent => (
              <div
                key={agent.agent_id}
                role="button" tabIndex={0} aria-pressed={selected === agent.agent_id}
                onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(agent.agent_id); refreshSelected(agent.agent_id); } }}
                className={`agent-card ${selected === agent.agent_id ? 'selected' : ''} ${agent.online ? 'online' : 'offline'}`}
                onClick={() => { setSelected(agent.agent_id); refreshSelected(agent.agent_id); }}
              >
                <div className="agent-card-header">
                  <span className={`status-dot ${agent.online ? 'online' : 'offline'}`} />
                  <span className="agent-name">{agent.agent_id}</span>
                </div>
                <div className="agent-card-meta">
                  <span className="badge info-badge">{formatUptime(agent.uptime_secs)}</span>
                  {agent.harpoon_rules.length > 0 && (
                    <span className="badge option-badge">{agent.harpoon_rules.length} proxy</span>
                  )}
                  {agent.active_filters > 0 && (
                    <span className="badge option-badge">{agent.active_filters} filters</span>
                  )}
                  {agent.tls_available && <span className="badge info-badge">TLS</span>}
                  {agent.nft_available === false && (
                    <span className="badge danger-badge" title="nftables отсутствует: Proxy / бан IP не сработают">no nft</span>
                  )}
                </div>
              </div>
            ))}
            {agents.length === 0 && (
              <EmptyState title="Нет подключенных агентов" description="Нажмите «Подключить агента», чтобы получить команду установки на хост с сервисом." />
            )}
          </div>
        </div>

        {/* Column 2: Agent Details */}
        <div className="agents-column">
          {selectedAgent ? (
            <>
              <div className="column-header">
                <h2>{selectedAgent.agent_id}</h2>
                <span className={`status-text ${selectedAgent.online ? 'online' : 'offline'}`}>
                  {selectedAgent.online ? 'Online' : 'Offline'}
                </span>
              </div>
              <div className="items-list">
                {/* Sniffer */}
                <div className="detail-section">
                  <div className="section-header">
                    <h3>Sniffer</h3>
                    <Button mode="secondary" className="small-btn" onClick={() => {
                      setSnifferPorts(selectedAgent.sniffer_ports.join(', '));
                      setSnifferModal(true);
                    }}>Настроить</Button>
                  </div>
                  <div className="badges-row">
                    {selectedAgent.sniffer_ports.map(p => (
                      <span key={p} className="badge info-badge">:{p}</span>
                    ))}
                    {selectedAgent.sniffer_ports.length === 0 && (
                      <span className="text-muted">
                        {selectedAgent.sniffer_idle
                          ? 'Нет назначенных сервисов - ожидание (здоров)'
                          : 'Нет портов'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Network settings (per-agent interface / machine IP) */}
                <div className="detail-section">
                  <div className="section-header">
                    <h3>Сеть</h3>
                    {!netEditing && (
                      <Button mode="secondary" className="small-btn" onClick={openNetEditor}>Настроить</Button>
                    )}
                  </div>
                  {netEditing ? (
                    <div>
                      <TextInput
                        placeholder="Интерфейс (например eth0)"
                        value={netInterface}
                        onChange={e => setNetInterface(e)}
                      />
                      <TextInput
                        placeholder="Machine IP (IP или 0.0.0.0/:: - wildcard)"
                        value={netMachineIp}
                        onChange={e => setNetMachineIp(e)}
                      />
                      <div className="card-buttons">
                        <Button mode="secondary" className="small-btn" disabled={netBusy} onClick={saveNetworkSettings}>Сохранить</Button>
                        <Button mode="dangerOutlined" className="small-btn btn-danger" disabled={netBusy} onClick={resetNetworkSettings}>Сбросить</Button>
                        <Button mode="secondary" className="small-btn" disabled={netBusy} onClick={() => setNetEditing(false)}>Отмена</Button>
                      </div>
                      <span className="text-muted" style={{ fontSize: '11px' }}>
                        Пустое поле = сброс к bootstrap-значению. Интерфейс проверяется на агенте.
                      </span>
                    </div>
                  ) : (
                    <div>
                      <div className="card-row">
                        <span className="rule-name">Интерфейс</span>
                        <div className="card-right">
                          <span className="port-label">{selectedAgent.network?.interface || selectedAgent.effective_interface || '—'}</span>
                          <span className={`badge ${sourceBadge(selectedAgent.network?.interface_source || 'unknown')}`}>
                            {sourceLabel(selectedAgent.network?.interface_source || 'unknown')}
                          </span>
                        </div>
                      </div>
                      <div className="card-row">
                        <span className="rule-name">Machine IP</span>
                        <div className="card-right">
                          <span className="port-label">{selectedAgent.network?.machine_ip || selectedAgent.effective_machine_ip || '—'}</span>
                          <span className={`badge ${sourceBadge(selectedAgent.network?.machine_ip_source || 'unknown')}`}>
                            {sourceLabel(selectedAgent.network?.machine_ip_source || 'unknown')}
                          </span>
                        </div>
                      </div>
                      {selectedAgent.network && (
                        <div className="card-row">
                          <span className="rule-name">Ревизия</span>
                          <div className="card-right">
                            <span className="port-label">
                              {selectedAgent.network.last_acked_revision}/{selectedAgent.network.current_revision}
                            </span>
                            <span className={`badge ${syncStateBadge(selectedAgent.network.sync_state)}`}>
                              {syncStateLabel(selectedAgent.network.sync_state)}
                            </span>
                          </div>
                        </div>
                      )}
                      {(selectedAgent.network?.last_sync_error || selectedAgent.last_sync_error) && (
                        <span className="text-muted" style={{ fontSize: '11px', color: '#e8a33d' }}>
                          Ошибка синхронизации: {selectedAgent.network?.last_sync_error || selectedAgent.last_sync_error}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Proxy Rules */}
                <div className="detail-section">
                  <div className="section-header">
                    <h3>Proxy Rules</h3>
                    <Button mode="secondary" className="small-btn" onClick={() => setProxyModal(true)}>+ Добавить</Button>
                  </div>
                  {selectedAgent.harpoon_rules.map(rule => (
                    <div key={rule} className="settings-card">
                      <div className="card-row">
                        <span className="rule-name">{rule}</span>
                        <div className="card-actions">
                          <Button mode="secondary" onClick={() => removeProxy(rule)}>✕</Button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {selectedAgent.harpoon_rules.length === 0 && <span className="text-muted">Нет прокси-правил</span>}
                </div>

                {/* NFTables */}
                {selectedAgent.nft_redirects.length > 0 && (
                  <div className="detail-section">
                    <h3>NFTables Redirects</h3>
                    {selectedAgent.nft_redirects.map((r, i) => (
                      <div key={i} className="badges-row">
                        <span className="badge info-badge">{r.protocol}</span>
                        <span className="badge option-badge">:{r.from_port} → :{r.to_port}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Filters */}
                <div className="detail-section">
                  <div className="section-header">
                    <h3>Firewall Filters</h3>
                    <span className="badge info-badge">{selectedAgent.active_filters} active</span>
                  </div>
                </div>

                {/* Services bound to this agent */}
                <div className="detail-section">
                  <div className="section-header">
                    <h3>Сервисы</h3>
                  </div>
                  {services.map(svc => {
                    const isBound = boundServices.includes(svc.id);
                    const { source, error } = getProtectionStatus(svc);
                    const row = protectionRow(svc.id);
                    const hasProxy = row?.enabled ?? false;
                    return (
                      <div key={svc.id} className={`settings-card ${!isBound ? 'card-dimmed' : ''}`}>
                        <div className="card-row">
                          <span className="rule-name">{svc.name}</span>
                          <div className="card-right">
                            <span className="port-label">:{svc.port}</span>
                            {isBound && (
                              <span className={`badge ${statusStyle[source]}`}
                                title={error ?? undefined}>
                                {statusLabel[source]}
                              </span>
                            )}
                          </div>
                        </div>
                        {isBound && (source === 'transitioning' || source === 'proxy_unavailable') && (
                          <div className="card-row">
                            <span className="text-muted" style={{ fontSize: '11px', color: source === 'proxy_unavailable' ? '#e8a33d' : undefined }}>
                              {source === 'transitioning'
                                ? 'Переключение источника захвата...'
                                : error ?? 'Proxy desired, but no proxy capture is running'}
                            </span>
                          </div>
                        )}
                        <div className="card-buttons">
                          {isBound ? (
                            <>
                              {!hasProxy ? (
                                <>
                                  <Button mode="secondary" className="small-btn" onClick={() => toggleProtection(svc, true)}>Proxy</Button>
                                  <Button mode="secondary" className="small-btn" onClick={() => toggleProtection(svc, true, true)}>Proxy + TLS</Button>
                                </>
                              ) : (
                                <Button mode="dangerOutlined" className="small-btn btn-danger" onClick={() => toggleProtection(svc, false)}>Отключить защиту</Button>
                              )}
                              <Button mode="dangerOutlined" className="small-btn btn-danger" onClick={() => unbindService(svc.id)}>Отвязать</Button>
                            </>
                          ) : (
                            <Button mode="secondary" className="small-btn" onClick={() => bindService(svc.id)}>Привязать</Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {services.length === 0 && <span className="text-muted">Нет сервисов</span>}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="column-header">
                <h2>Детали</h2>
              </div>
              <EmptyState title="Выберите агента слева" description="Здесь появятся состояние, назначенные сервисы и правила выбранного агента." />
            </>
          )}
        </div>

        {/* Column 3: Actions */}
        <div className="agents-column">
          <div className="column-header"><h2>Действия</h2></div>
          <div className="items-list">
            <div className="action-group">
              <h3>Для выбранного агента</h3><p className="panel-description">{selected ? `Агент: ${selected}` : "Выберите агента, чтобы настроить перенаправление трафика."}</p>
              <Button mode="secondary" className="action-btn" disabled={!selected} onClick={() => setReplayModal(true)}>Port Forward</Button>

            </div>
            <div className="action-group">
              <h3>Для всех агентов</h3>
<p className="panel-description">Правила обнаружения и блокировки настраиваются централизованно.</p><a className="action-navigation" href="/settings#filters">Настроить фильтры →</a>
            </div>
          </div>
        </div>
      </div>

      {/* Proxy Modal */}
      {proxyModal && (
        <Modal visible onCancel={() => setProxyModal(false)} header={<>Добавить прокси</>} size="small" actions={{ FIRST_ACTION: { text: "Добавить", mode: 'primary', onClick: saveProxy }, SECOND_ACTION: { text: "Отмена", mode: 'secondary', onClick: () => setProxyModal(false) } }}>


            <div className="modal-body">
              <TextInput placeholder="Имя правила" value={proxyForm.name}
                onChange={e => setProxyForm({...proxyForm, name: e})} />
              <TextInput placeholder="Listen (0.0.0.0:19080)" value={proxyForm.listen}
                onChange={e => setProxyForm({...proxyForm, listen: e})} />
              <TextInput placeholder="Target (127.0.0.1:8080)" value={proxyForm.target}
                onChange={e => setProxyForm({...proxyForm, target: e})} />
              <Select className="select-input" value={proxyForm.protocol}
                onChange={e => setProxyForm({...proxyForm, protocol: e})}>
                <Select.Option value="tcp">TCP</Select.Option>
                <Select.Option value="udp">UDP</Select.Option>
              </Select>
              <Select className="select-input" value={proxyForm.tls_mode}
                onChange={e => setProxyForm({...proxyForm, tls_mode: e})}>
                <Select.Option value="">Без TLS</Select.Option>
                <Select.Option value="mitm">MITM</Select.Option>
                <Select.Option value="terminate">Terminate</Select.Option>
                <Select.Option value="passthrough">Passthrough</Select.Option>
              </Select>
              <TextInput placeholder="NFT Redirect Port (необяз.)" value={proxyForm.nft_redirect_port}
                onChange={e => setProxyForm({...proxyForm, nft_redirect_port: e})} />
              <TextInput placeholder="Duplicate To (необяз., IP:port)" value={proxyForm.duplicate_to}
                onChange={e => setProxyForm({...proxyForm, duplicate_to: e})} />
            </div>
            

        </Modal>
      )}

      {/* Replay Modal */}
      {replayModal && (
        <Modal visible onCancel={() => setReplayModal(false)} header={<>Port Forward</>} size="small" actions={{ FIRST_ACTION: { text: "Запустить", mode: 'primary', onClick: saveReplay }, SECOND_ACTION: { text: "Отмена", mode: 'secondary', onClick: () => setReplayModal(false) } }}>


            <div className="modal-body">
              <TextInput placeholder="Имя" value={replayForm.name}
                onChange={e => setReplayForm({...replayForm, name: e})} />
              <Select value={replayForm.protocol}
                onChange={e => setReplayForm({...replayForm, protocol: e})}>
                <Select.Option value="tcp">TCP</Select.Option>
                <Select.Option value="udp">UDP</Select.Option>
              </Select>
              <TextInput placeholder="Listen Port (29000)" value={replayForm.listen_port}
                onChange={e => setReplayForm({...replayForm, listen_port: e})} />
              <TextInput placeholder="Target (10.80.2.1:8080)" value={replayForm.target_addr}
                onChange={e => setReplayForm({...replayForm, target_addr: e})} />
            </div>
            

        </Modal>
      )}

      {/* Agent install modal: download (public) + run command (authorized) */}
      {installModal && (
        <Modal visible onCancel={() => setInstallModal(false)} header={<>Подключить агента</>} size="large" actions={{ FIRST_ACTION: { text: "Закрыть", mode: 'secondary', onClick: () => setInstallModal(false) } }}>


            <div className="modal-body">
              <div className="install-step">
                <div className="install-step-title">1. Скачать бинарник на хост с сервисом (без авторизации):</div>
                <div className="install-cmd-row">
                  <pre className="install-cmd">{wgetCommand}</pre>
                  <Button mode="secondary" onClick={() => copyWith(wgetCommand, 'wget')}>
                    {installCopied === 'wget' ? '✓' : 'Copy'}
                  </Button>
                </div>
                <div className="install-hint">
                  Скачивание доступно без пароля — креды нужны только для запуска (шаг 2).
                  Версию можно проверить: <code>./red-eye-agent --version</code>
                </div>
              </div>
              <div className="install-step">
                <div className="install-step-title">2. Запустить с актуальными кредами:</div>
                {installError && <div className="install-error">Не удалось получить команду: {installError}</div>}
                {!installError && (
                  <div className="install-cmd-row">
                    <pre className="install-cmd">{installCommand ?? 'Загрузка…'}</pre>
                    {installCommand && (
                      <Button mode="secondary" onClick={() => copyWith(installCommand, 'run')}>
                        {installCopied === 'run' ? '✓' : 'Copy'}
                      </Button>
                    )}
                  </div>
                )}
                <div className="install-hint">
                  Подставьте свой <code>--agent-id</code>, интерфейс <code>-i</code> и порты сервиса <code>-p</code>.
                  Команда содержит пароль — не светите её в чатах.
                </div>
              </div>
            </div>
            

        </Modal>
      )}

      {/* Sniffer modal removed — ports managed via service bindings */}
    </div>
  );
}
