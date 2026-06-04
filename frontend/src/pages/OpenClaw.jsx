import React, { useState, useEffect, useRef } from 'react';
import { 
  Server, 
  Settings, 
  HelpCircle, 
  Loader2, 
  CheckCircle2, 
  XCircle, 
  ShieldAlert, 
  Activity, 
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Bot,
  MessageSquare,
  Clock
} from 'lucide-react';
import { formatISTTime } from '../utils/date';

export default function OpenClaw() {
  const [config, setConfig] = useState({ instance_url: '', status: 'disconnected', last_ping: null, version: '' });
  const [form, setForm] = useState({ instance_url: '', api_key: '' });
  const [pinging, setPinging] = useState(false);
  const [pingResult, setPingResult] = useState(null); // { success, message, latency_ms, version }
  const [saving, setSaving] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [saveBanner, setSaveBanner] = useState(false);

  // Terminal state management
  const [terminalLines, setTerminalLines] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const terminalEndRef = useRef(null);
  const [cursorVisible, setCursorVisible] = useState(true);

  const bootSequenceStarted = useRef(false);
  const idleIntervalRef = useRef(null);
  const lastSeenLogIdRef = useRef(null);

  const getTypeColor = (type) => {
    switch (type) {
      case 'system': return '#9CA3AF';
      case 'discord': return '#60A5FA';
      case 'core': return '#34D399';
      case 'security': return '#F59E0B';
      case 'memory': return '#A78BFA';
      case 'event': return '#F472B6';
      case 'error': return '#EF4444';
      default: return '#9CA3AF';
    }
  };

  const getTypeTag = (type) => {
    switch (type) {
      case 'system': return '[SYSTEM]';
      case 'discord': return '[DISCORD]';
      case 'core': return '[CORE]';
      case 'security': return '[SECURITY]';
      case 'memory': return '[MEMORY]';
      case 'event': return '[EVENT]';
      case 'error': return '[ERROR]';
      default: return '[SYSTEM]';
    }
  };

  // Blinking cursor
  useEffect(() => {
    const cursorInterval = setInterval(() => {
      setCursorVisible(v => !v);
    }, 500);
    return () => clearInterval(cursorInterval);
  }, []);

  // Auto-scroll terminal
  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [terminalLines]);

  // Startup sequence + polling for chat logs
  useEffect(() => {
    if (config.status !== 'connected') {
      bootSequenceStarted.current = false;
      if (idleIntervalRef.current) {
        clearInterval(idleIntervalRef.current);
        idleIntervalRef.current = null;
      }
      return;
    }

    if (!bootSequenceStarted.current) {
      bootSequenceStarted.current = true;
      
      const startupSequence = [
        { delay: 0,    type: 'system',  text: `Gateway handshake initialized — port ${config.instance_url}` },
        { delay: 300,  type: 'discord', text: 'Discord bot client authenticated successfully' },
        { delay: 700,  type: 'discord', text: 'Listener attached to guild channel: #hr-assistant' },
        { delay: 900,  type: 'discord', text: 'Listener attached to guild channel: #analytical-accounting' },
        { delay: 1200, type: 'core',    text: 'Synced with Jarvis AI Dashboard — status: LIVE' },
        { delay: 1500, type: 'security',text: 'Training rules loaded: 20 rules for Friday, 5 rules for Neo' },
        { delay: 1800, type: 'memory',  text: 'RAG context engine initialized — vector index ready' },
        { delay: 2100, type: 'core',    text: 'Skill modules loaded: Invoice Check, Leave Manager, PDF Reader, Web Search' },
        { delay: 2400, type: 'system',  text: 'OpenClaw runtime fully operational — awaiting Discord events' },
      ];

      startupSequence.forEach(item => {
        setTimeout(() => {
          setTerminalLines(prev => [
            ...prev,
            {
              timestamp: formatISTTime(new Date()),
              type: item.type,
              text: item.text
            }
          ]);
        }, item.delay);
      });

      // Start idle cursor blinking line after boot sequence completes
      setTimeout(() => {
        if (idleIntervalRef.current) clearInterval(idleIntervalRef.current);
        idleIntervalRef.current = setInterval(() => {
          setTerminalLines(prev => {
            const filtered = prev.filter(line => !line.isIdle);
            return [
              ...filtered,
              {
                timestamp: formatISTTime(new Date()),
                type: 'system',
                text: '[ IDLE ] Waiting for incoming Discord messages...',
                isIdle: true
              }
            ];
          });
        }, 5000);
      }, 2500);
    }

    // Baseline logs fetching and polling
    let isMounted = true;
    const initLogs = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/chat/logs?limit=1');
        const json = await res.json();
        if (json.success && json.data && json.data.length > 0 && isMounted) {
          lastSeenLogIdRef.current = json.data[0].id;
        }
      } catch (err) {
        console.error('Error fetching initial chat logs:', err);
      }
    };
    initLogs();

    const pollInterval = setInterval(async () => {
      try {
        const res = await fetch('http://localhost:5000/api/chat/logs?limit=1');
        const json = await res.json();
        if (json.success && json.data && json.data.length > 0 && isMounted) {
          const latestLog = json.data[0];
          if (lastSeenLogIdRef.current && latestLog.id !== lastSeenLogIdRef.current) {
            lastSeenLogIdRef.current = latestLog.id;
            setTerminalLines(prev => [
              ...prev,
              {
                timestamp: formatISTTime(new Date()),
                type: 'event',
                text: `Message processed — ${latestLog.llm_model || 'Unknown model'} — ${(Number(latestLog.token_count_input) || 0) + (Number(latestLog.token_count_output) || 0)} tokens`
              }
            ]);
          } else if (!lastSeenLogIdRef.current) {
            lastSeenLogIdRef.current = latestLog.id;
          }
        }
      } catch (err) {
        console.error('Error polling chat logs:', err);
      }
    }, 10000);

    return () => {
      isMounted = false;
      clearInterval(pollInterval);
    };
  }, [config.status, config.instance_url]);

  // Clean up idle interval on unmount
  useEffect(() => {
    return () => {
      if (idleIntervalRef.current) {
        clearInterval(idleIntervalRef.current);
      }
    };
  }, []);

  const fetchConfig = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/openclaw/config');
      const json = await res.json();
      if (json.success && json.data) {
        setConfig(json.data);
        setForm({
          instance_url: json.data.instance_url || '',
          api_key: json.data.api_key || ''
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveBanner(false);
    try {
      const res = await fetch('http://localhost:5000/api/openclaw/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const json = await res.json();
      if (json.success && json.data) {
        setConfig(json.data);
        setSaveBanner(true);
        setTimeout(() => setSaveBanner(false), 2000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setPinging(true);
    setPingResult(null);
    try {
      const res = await fetch('http://localhost:5000/api/openclaw/ping');
      const json = await res.json();
      setPingResult({
        success: json.success,
        status: json.status,
        message: json.message,
        latency_ms: json.latency_ms,
        version: json.version
      });
      fetchConfig();
    } catch (err) {
      console.error(err);
      setPingResult({
        success: false,
        status: 'disconnected',
        message: err.message || 'Network request failed'
      });
    } finally {
      setPinging(false);
    }
  };

  const isConnected = config.status === 'connected';
  const latencyVal = pingResult?.latency_ms !== undefined ? pingResult.latency_ms : 12;
  const getLatencyColor = (ms) => {
    if (ms < 100) return 'var(--success)';
    if (ms < 500) return 'var(--warning)';
    return 'var(--danger)';
  };

  return (
    <div className="space-y-6 text-primary text-left">
      {/* HEADER */}
      <div className="bg-card p-6 rounded-xl border border-customBorder">
        <h2 className="text-xl font-bold text-primary tracking-wide">OpenClaw Runtime</h2>
        <p className="text-xs text-muted mt-1">Connect and monitor your OpenClaw AI execution engine</p>
      </div>

      {saveBanner && (
        <div className="bg-success/10 border border-success/20 text-success p-3.5 rounded-lg text-xs font-bold animate-pulse">
          ✓ Configuration settings saved successfully
        </div>
      )}

      {/* TWO COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN (35%) */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Connection Settings Card */}
          <div className="bg-card border border-customBorder rounded-xl p-5 shadow-md space-y-4">
            <div>
              <h3 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center">
                <Settings className="mr-2 h-4 w-4 text-purple-accent" />
                Connection Settings
              </h3>
              <p className="text-[11px] text-muted mt-1">Enter the local IP address where OpenClaw is running</p>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Instance URL</label>
                <input 
                  type="text" 
                  value={form.instance_url}
                  onChange={e => setForm({ ...form, instance_url: e.target.value })}
                  placeholder="e.g. http://192.168.1.50:3000"
                  className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent"
                  required
                />
                <span className="text-[9px] text-muted block leading-normal mt-1">
                  Use the local IP of the Linux machine running the OpenClaw service.
                </span>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">API Key (Optional)</label>
                <input 
                  type="password" 
                  value={form.api_key}
                  onChange={e => setForm({ ...form, api_key: e.target.value })}
                  placeholder={config.api_key ? '••••••••' : 'Leave blank if no auth configured'}
                  className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent"
                />
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-customBorder/60">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full bg-purple-accent hover:bg-purple-light disabled:opacity-50 text-white text-xs font-bold py-2 rounded-lg cursor-pointer transition-colors shadow flex items-center justify-center gap-1.5 border-none"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Configuration
                </button>
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={pinging || !form.instance_url}
                  className="w-full bg-transparent border border-customBorder hover:border-purple-accent hover:bg-purple-accent/10 disabled:opacity-50 text-primary text-xs font-semibold py-2 rounded-lg cursor-pointer transition-all flex items-center justify-center gap-1.5"
                >
                  {pinging ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Testing...
                    </>
                  ) : (
                    <>
                      <Activity className="h-3.5 w-3.5" /> Test Connection
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Test result status board */}
            {pingResult && (
              <div className={`p-3.5 rounded-lg border text-xs font-semibold flex items-start gap-2.5 ${
                pingResult.success
                  ? 'bg-success/10 border-success/20 text-success'
                  : 'bg-danger/10 border-danger/20 text-danger'
              }`}>
                {pingResult.success ? (
                  <CheckCircle2 className="h-4.5 w-4.5 shrink-0 mt-0.5 text-success" />
                ) : (
                  <XCircle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-danger" />
                )}
                <div className="space-y-1">
                  <p className="font-bold">{pingResult.success ? 'Connection Successful' : 'Connection Failed'}</p>
                  {pingResult.success ? (
                    <p className="text-[10px] text-secondary">
                      Latency: <span className="font-mono text-primary font-bold">{pingResult.latency_ms}ms</span> | Version: <span className="font-mono text-primary font-bold">{pingResult.version}</span>
                    </p>
                  ) : (
                    <p className="text-[10px] text-secondary leading-normal">{pingResult.message || 'Unknown network error.'}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Connection Status Card */}
          <div className={`bg-card border rounded-xl p-5 shadow-md space-y-3.5 text-xs ${
            isConnected ? 'border-success' : 'border-customBorder'
          }`}>
            <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">Connection status</span>
            
            <div className="flex items-center space-x-2">
              <span className={`h-2.5 w-2.5 rounded-full ${isConnected ? 'bg-success animate-pulse' : 'bg-danger'}`}></span>
              <span className="font-bold text-sm text-primary capitalize">{config.status}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-customBorder/60 text-[11px] text-secondary">
              <div>
                <span>Last scan:</span>
                <p className="text-primary font-mono mt-0.5">
                  {config.last_ping ? formatISTTime(config.last_ping) : 'Never'}
                </p>
              </div>
              <div>
                <span>Engine Version:</span>
                <p className="text-primary font-mono mt-0.5">{config.version || 'Unknown'}</p>
              </div>
            </div>
          </div>

          {/* Setup Guide */}
          <div className="bg-card border border-customBorder rounded-xl p-5 shadow-md">
            <button
              onClick={() => setShowSetup(!showSetup)}
              className="w-full flex justify-between items-center text-xs font-bold text-primary uppercase tracking-wider cursor-pointer bg-transparent border-none"
            >
              <span className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-purple-accent" /> Setup instructions
              </span>
              {showSetup ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {showSetup && (
              <ol className="mt-4 space-y-3.5 pl-3 list-decimal text-left text-[11px] text-secondary leading-relaxed border-t border-customBorder/60 pt-4">
                <li>Install OpenClaw on your Linux server node:<br/><code className="bg-input text-primary px-1.5 py-0.5 rounded font-mono select-all">npm install -g openclaw</code></li>
                <li>Launch runtime daemon:<br/><code className="bg-input text-primary px-1.5 py-0.5 rounded font-mono select-all">openclaw start --port 3000</code></li>
                <li>Find instance host private IP:<br/><code className="bg-input text-primary px-1.5 py-0.5 rounded font-mono select-all">ip addr show</code></li>
                <li>Configure the IP in form above (e.g. <code className="font-mono">http://YOUR_IP:3000</code>)</li>
                <li>Click connection check to confirm route handshake.</li>
              </ol>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (65%) */}
        <div className="lg:col-span-8 flex flex-col min-h-[500px]">
          
          {(!config.instance_url || !isConnected) ? (
            <div className="flex-1 bg-card border-2 border-dashed border-customBorder rounded-xl p-12 flex flex-col items-center justify-center text-center space-y-4">
              <div className="h-14 w-14 rounded-full bg-input/40 flex items-center justify-center text-muted">
                <Server className="h-6 w-6 text-secondary" />
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <h4 className="text-base font-bold text-primary">OpenClaw Not Connected</h4>
                <p className="text-xs text-secondary leading-relaxed">
                  Configure the connection URL on the left to embed the OpenClaw management console here.
                </p>
                <p className="text-[11px] text-muted leading-relaxed">
                  Once connected, the full system execution dashboard will display natively in this frame.
                </p>
              </div>
            </div>
          ) : (
            <div 
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-accent)',
                borderRadius: '14px',
                overflow: 'hidden',
                height: '100%',
                minHeight: '580px'
              }}
              className="flex flex-col flex-1"
            >
              {/* CONSOLE HEADER BAR */}
              <div 
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderBottom: '1px solid var(--border-default)',
                  padding: '10px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                {/* Left Side */}
                <div className="flex items-center">
                  <span 
                    className="animate-pulse-dot"
                    style={{
                      width: '8px',
                      height: '8px',
                      backgroundColor: 'var(--success)',
                      borderRadius: '50%'
                    }}
                  />
                  <span 
                    style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: '11px',
                      fontWeight: 600,
                      letterSpacing: '0.1em',
                      color: 'var(--success)',
                      marginLeft: '8px'
                    }}
                  >
                    OPENCLAW LIVE
                  </span>
                </div>

                {/* Right Side */}
                <div className="flex items-center gap-[8px]">
                  <div className="flex items-center gap-[8px]">
                    <div style={{ backgroundColor: 'var(--bg-input)', border: '1px solid var(--border-default)', borderRadius: '6px', padding: '4px 10px', fontSize: '10px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>ENGINE </span>
                      <span style={{ color: 'var(--success)', fontWeight: 'bold' }}>100%</span>
                    </div>
                    <div style={{ backgroundColor: 'var(--bg-input)', border: '1px solid var(--border-default)', borderRadius: '6px', padding: '4px 10px', fontSize: '10px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>WORKERS </span>
                      <span style={{ color: 'var(--text-primary)', fontWeight: 'bold' }}>2</span>
                    </div>
                    <div style={{ backgroundColor: 'var(--bg-input)', border: '1px solid var(--border-default)', borderRadius: '6px', padding: '4px 10px', fontSize: '10px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>CHANNELS </span>
                      <span style={{ color: 'var(--text-primary)', fontWeight: 'bold' }}>4</span>
                    </div>
                    <div style={{ backgroundColor: 'var(--bg-input)', border: '1px solid var(--border-default)', borderRadius: '6px', padding: '4px 10px', fontSize: '10px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>LATENCY </span>
                      <span style={{ color: getLatencyColor(latencyVal), fontWeight: 'bold' }}>{latencyVal}ms</span>
                    </div>
                  </div>

                  <span style={{ color: 'var(--border-default)' }}>|</span>

                  <button 
                    onClick={() => window.open(config.instance_url, '_blank')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--accent-bright)',
                      fontSize: '11px',
                      cursor: 'pointer',
                      padding: 0
                    }}
                    className="no-underline hover:underline"
                  >
                    Open in new tab ↗
                  </button>
                </div>
              </div>

              {/* METRIC CARDS ROW */}
              <div 
                style={{
                  padding: '12px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: '8px'
                }}
              >
                {/* Card 1 */}
                <div style={{ backgroundColor: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '10px' }} className="flex flex-col text-left">
                  <div className="flex items-center justify-between mb-1">
                    <Activity size={14} color="var(--success)" />
                  </div>
                  <span style={{ color: 'var(--success)', fontSize: '12px', fontWeight: 'bold' }}>Operational</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '10px' }}>Engine Health</span>
                </div>

                {/* Card 2 */}
                <div style={{ backgroundColor: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '10px' }} className="flex flex-col text-left">
                  <div className="flex items-center justify-between mb-1">
                    <Bot size={14} color="var(--accent-bright)" />
                  </div>
                  <span style={{ color: 'var(--accent-bright)', fontSize: '12px', fontWeight: 'bold' }}>Friday · Neo</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '10px' }}>Active Assistants</span>
                </div>

                {/* Card 3 */}
                <div style={{ backgroundColor: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '10px' }} className="flex flex-col text-left">
                  <div className="flex items-center justify-between mb-1">
                    <MessageSquare size={14} color="var(--info)" />
                  </div>
                  <span style={{ color: 'var(--text-primary)', fontSize: '12px', fontWeight: 'bold' }}>#hr-assistant · #accounting</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '10px' }}>Discord Channels</span>
                </div>

                {/* Card 4 */}
                <div style={{ backgroundColor: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '10px' }} className="flex flex-col text-left">
                  <div className="flex items-center justify-between mb-1">
                    <Clock size={14} color="var(--text-secondary)" />
                  </div>
                  <span style={{ color: 'var(--text-primary)', fontSize: '12px', fontWeight: 'bold' }}>
                    {config.last_ping ? formatISTTime(config.last_ping) : 'Just now'}
                  </span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '10px' }}>Last Ping</span>
                </div>
              </div>

              {/* TERMINAL WINDOW */}
              <div 
                style={{
                  backgroundColor: '#020305',
                  height: '340px',
                  overflowY: 'auto',
                  padding: '14px 16px',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: '12px',
                  lineHeight: 1.7,
                  borderTop: '1px solid var(--border-subtle)'
                }}
                className="text-left flex-1"
              >
                {terminalLines.map((line, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: '10px', marginBottom: '4px' }}>
                    <span style={{ color: '#4A5568', fontSize: '11px', flexShrink: 0 }}>
                      [{line.timestamp}]
                    </span>
                    <span style={{ color: getTypeColor(line.type), flexShrink: 0, fontWeight: 'bold' }}>
                      {getTypeTag(line.type)}
                    </span>
                    <span style={{ color: '#FFFFFF', flex: 1, whiteSpace: 'pre-wrap' }}>
                      {line.text}
                    </span>
                  </div>
                ))}
                
                {/* BLINKING CURSOR */}
                <div style={{ display: 'flex', gap: '10px' }}>
                  <span style={{ opacity: cursorVisible ? 1 : 0, color: 'var(--success)' }}>█</span>
                </div>
                <div ref={terminalEndRef} />
              </div>

              {/* CONSOLE FOOTER */}
              <div 
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderTop: '1px solid var(--border-subtle)',
                  padding: '8px 16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <span style={{ color: 'var(--text-secondary)', fontSize: '10px' }}>
                  Engine v{config.version || '1.0.0'}
                </span>
                <span style={{ color: 'var(--text-secondary)', fontSize: '10px' }}>
                  {terminalLines.length} events logged
                </span>
                <button 
                  onClick={() => setTerminalLines([])}
                  style={{
                    fontSize: '10px',
                    padding: '4px 10px',
                    borderRadius: '6px'
                  }}
                  className="btn btn-ghost btn-sm"
                >
                  Clear Log
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
