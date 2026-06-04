import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, MessageSquare, Loader2, Send, Users, Zap, Plug, Server, CheckSquare, BookOpen, CreditCard, FileText, BarChart2, Shield, UserCog, Building, FileSearch, Trash2, Settings, Plus, Edit2, Upload, Activity, Bell } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

const formatCost = (cost) => {
  const n = Number(cost) || 0;
  if (n === 0) return '$0.0000';
  if (n < 0.0001) return '$' + n.toFixed(8);
  if (n < 0.01) return '$' + n.toFixed(6);
  if (n < 1) return '$' + n.toFixed(4);
  return '$' + n.toFixed(2);
};

export default function Dashboard() {
  const [activeAssistantId, setActiveAssistantId] = useState(1);
  const navigate = useNavigate();
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [assistants, setAssistants] = useState([]);
  const [stats, setStats] = useState(null);
  const [activeAssistant, setActiveAssistant] = useState(null);
  const [trainingRules, setTrainingRules] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState('today'); // 'today' | '7days' | '30days'
  const [costBreakdown, setCostBreakdown] = useState([]);
  const [chartMetric, setChartMetric] = useState('sessions'); // 'sessions' | 'tokens'
  const [activityLog, setActivityLog] = useState([]);

  const chatEndRef = useRef(null);

  const fetchStats = async (period, assistantId) => {
    const p = period || selectedPeriod;
    const aid = assistantId || activeAssistantId;
    try {
      // Fetch assistants
      const assistantsRes = await fetch('http://localhost:5000/api/assistants');
      const assistantsJson = await assistantsRes.json();
      if (assistantsJson.success) {
        setAssistants(assistantsJson.data || []);
      }

      // Fetch active assistant profile
      const assistantRes = await fetch(`http://localhost:5000/api/assistants/${aid}`);
      const assistantJson = await assistantRes.json();
      if (assistantJson.success) {
        setActiveAssistant(assistantJson.data);
      }

      // Fetch stats
      const statsRes = await fetch(`http://localhost:5000/api/dashboard/stats?assistant_id=${aid}&period=${p}`);
      const statsJson = await statsRes.json();
      if (statsJson.success) {
        setStats(statsJson);
      }

      // Fetch training rules
      const rulesRes = await fetch(`http://localhost:5000/api/training?assistant_id=${aid}`);
      const rulesJson = await rulesRes.json();
      if (rulesJson.success) {
        setTrainingRules(rulesJson.data || []);
      }

      // Fetch breakdown
      const breakdownRes = await fetch(`http://localhost:5000/api/dashboard/cost-breakdown?assistant_id=${aid}&period=${p}`);
      const breakdownJson = await breakdownRes.json();
      if (breakdownJson.success) {
        setCostBreakdown(breakdownJson.data || []);
      }

    } catch (err) {
      console.error("Dashboard fetching error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setStats(null);
    setLoading(true);
    fetchStats(selectedPeriod, activeAssistantId);
  }, [activeAssistantId, selectedPeriod]);

  // Load chat messages from sessionStorage
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('chat_' + activeAssistantId);
      if (saved) {
        setChatMessages(JSON.parse(saved));
      } else {
        setChatMessages([]);
      }
    } catch (e) {
      setChatMessages([]);
    }
  }, [activeAssistantId]);

  // Save chat messages to sessionStorage
  useEffect(() => {
    if (activeAssistantId) {
      try {
        sessionStorage.setItem('chat_' + activeAssistantId, JSON.stringify(chatMessages));
      } catch (e) {}
    }
  }, [chatMessages, activeAssistantId]);

  const fetchActivityLog = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/dashboard/activity?limit=8');
      const json = await res.json();
      if (json.success) {
        setActivityLog(json.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch activity log:", err);
    }
  };

  const fetchPendingApprovals = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/approvals/count');
      const json = await res.json();
      if (json.success) {
        setPendingApprovals(json.count || 0);
      }
    } catch (err) {
      console.error("Failed to fetch pending approvals count:", err);
    }
  };

  useEffect(() => {
    fetchActivityLog();
    fetchPendingApprovals();

    const interval = setInterval(fetchPendingApprovals, 60000);
    return () => clearInterval(interval);
  }, []);

  const handlePeriodChange = (period) => {
    setSelectedPeriod(period);
    setStats(null);
    fetchStats(period, activeAssistantId);
  };

  // Scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, chatLoading]);

  const handleSendMessage = async (overrideText) => {
    const isEvent = overrideText && typeof overrideText === 'object' && overrideText.preventDefault;
    if (isEvent) {
      overrideText.preventDefault();
    }
    const message = ((overrideText && typeof overrideText === 'string') ? overrideText : chatInput).trim();
    if (!message || chatLoading) return;
    if (!overrideText || typeof overrideText !== 'string') setChatInput('');
    setChatLoading(true);
    
    // Add user message immediately
    setChatMessages(prev => [...prev, {
      role: 'user', text: message, timestamp: Date.now()
    }]);
    
    try {
      const res = await fetch('http://localhost:5000/api/chat/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          assistant_id: activeAssistantId,
          session_id: `dashboard_${activeAssistantId}_${Date.now()}`
        })
      });
      const data = await res.json();
      
      if (data.success) {
        setChatMessages(prev => [...prev, {
          role: 'assistant',
          text: data.data.text,
          model: data.data.model,
          tokens: data.usage?.total_tokens || 0,
          cost: data.usage?.cost_usd || 0,
          rules_applied: data.rules_applied || 0,
          timestamp: Date.now()
        }]);
        
        // Refresh stats and breakdown after new message
        const statsRes = await fetch(
          `http://localhost:5000/api/dashboard/stats?assistant_id=${activeAssistantId}`
        );
        const statsData = await statsRes.json();
        if (statsData.success) setStats(statsData);

        const breakdownRes = await fetch(
          `http://localhost:5000/api/dashboard/cost-breakdown?assistant_id=${activeAssistantId}&period=${selectedPeriod}`
        );
        const breakdownData = await breakdownRes.json();
        if (breakdownData.success) setCostBreakdown(breakdownData.data || []);

        // Refresh activity feed
        fetchActivityLog();
      }
    } catch (err) {
      setChatMessages(prev => [...prev, {
        role: 'assistant',
        text: 'Connection error. Please check the backend is running.',
        model: 'error',
        tokens: 0,
        cost: 0,
        timestamp: Date.now()
      }]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleClearChat = () => {
    setChatMessages([]);
    try {
      sessionStorage.removeItem('chat_' + activeAssistantId);
    } catch (e) {}
  };

  const getSuggestions = (assistant) => {
    const role = (assistant?.role || '').toLowerCase();
    const name = (assistant?.assistant_name || '').toLowerCase();
    if (role.includes('hr') || name.includes('friday')) return [
      'How do I apply for leave?',
      'Who approves timesheets?',
      'What are the overtime rules?'
    ];
    if (role.includes('account') || name.includes('neo')) return [
      'What is our VAT rate?',
      'How does invoice reconciliation work?',
      'Explain the payroll pre-scan process'
    ];
    return [
      'What can you help me with?',
      'What rules are you following?',
      'Show me your capabilities'
    ];
  };

  const getActivityIcon = (type) => {
    const style = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', borderRadius: '50%' };
    switch (type) {
      case 'assistant_updated':
        return (
          <div style={{ ...style, backgroundColor: 'rgba(124, 58, 237, 0.1)' }}>
            <Settings size={13} className="text-[#7C3AED]" />
          </div>
        );
      case 'rule_created':
        return (
          <div style={{ ...style, backgroundColor: 'rgba(5, 150, 105, 0.1)' }}>
            <Plus size={13} className="text-[#059669]" />
          </div>
        );
      case 'rule_updated':
        return (
          <div style={{ ...style, backgroundColor: 'rgba(59, 130, 246, 0.1)' }}>
            <Edit2 size={13} className="text-[#3B82F6]" />
          </div>
        );
      case 'rule_deleted':
      case 'rule_bulk_deleted':
        return (
          <div style={{ ...style, backgroundColor: 'rgba(220, 38, 38, 0.1)' }}>
            <Trash2 size={13} className="text-[#DC2626]" />
          </div>
        );
      case 'document_uploaded':
        return (
          <div style={{ ...style, backgroundColor: 'rgba(245, 158, 11, 0.1)' }}>
            <Upload size={13} className="text-[#F59E0B]" />
          </div>
        );
      case 'chat_session':
        return (
          <div style={{ ...style, backgroundColor: 'rgba(5, 150, 105, 0.1)' }}>
            <MessageSquare size={13} className="text-[#059669]" />
          </div>
        );
      default:
        return (
          <div style={{ ...style, backgroundColor: 'rgba(71, 85, 105, 0.1)' }}>
            <Activity size={13} className="text-[#475569]" />
          </div>
        );
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 text-[#F1F5F9]">
        <style>{`
          @keyframes pulse { from { opacity: 0.4 } to { opacity: 0.7 } }
          .skeleton-pulse {
            animation: pulse 1.5s ease-in-out infinite alternate;
          }
        `}</style>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map(n => (
            <div key={n} className="bg-[#1E2130] rounded-[10px] h-[100px] skeleton-pulse" />
          ))}
        </div>
        <div className="bg-[#1E2130] rounded-[10px] h-[200px] w-full skeleton-pulse" />
      </div>
    );
  }

  // Cost status styling utilities
  const getLatencyColor = (latency) => {
    if (latency < 500) return 'text-[#059669]';
    if (latency <= 2000) return 'text-[#F59E0B]';
    return 'text-[#EF4444]';
  };

  const getLatencyBadgeClass = (latency) => {
    if (latency < 500) return 'bg-[#059669]/10 text-[#059669] border border-[#059669]/20';
    if (latency <= 2000) return 'bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/20';
    return 'bg-[#EF4444]/10 text-[#EF4444] border border-[#EF4444]/20';
  };

  const getTokenUsagePercentColor = (percent) => {
    if (percent < 10) return 'bg-[#059669]/10 text-[#059669] border border-[#059669]/20';
    if (percent <= 50) return 'bg-[#3B82F6]/10 text-[#3B82F6] border border-[#3B82F6]/20';
    if (percent <= 80) return 'bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/20';
    return 'bg-[#EF4444]/10 text-[#EF4444] border border-[#EF4444]/20';
  };

  // Recharts metric switch data checks
  const isChartDataEmpty = !stats?.chart_data || stats.chart_data.every(d => d.sessions === 0 && d.tokens === 0);

  // Total Cost from breakdown calculation
  const totalCostFromBreakdown = costBreakdown.reduce((sum, item) => sum + (Number(item.total_cost_usd) || 0), 0);

  const chartColor = (typeof window !== 'undefined') ? (getComputedStyle(document.documentElement).getPropertyValue('--text-tertiary').trim() || '#475569') : '#475569';
  const cartesianGridColor = (typeof window !== 'undefined') ? (getComputedStyle(document.documentElement).getPropertyValue('--border-default').trim() || '#2D3148') : '#2D3148';

  return (
    <div className="space-y-6 animate-fade-in" style={{ color: 'var(--text-primary)' }}>
      {/* SECTION 1 — ASSISTANT SELECTOR BAR */}
      <div 
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 rounded-xl shadow-md text-left"
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-default)'
        }}
      >
        <div className="flex items-center space-x-3">
          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>Active Assistant:</span>
          <div className="flex flex-wrap gap-2">
            {assistants.map((ast) => {
              const isSelected = activeAssistantId === ast.id;
              const hexOpacity = '20';
              return (
                <button
                  key={ast.id}
                  onClick={() => setActiveAssistantId(ast.id)}
                  className="flex items-center space-x-2 px-4 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer select-none"
                  style={{
                    backgroundColor: isSelected ? `${ast.avatar_color}${hexOpacity}` : 'transparent',
                    borderColor: isSelected ? ast.avatar_color : 'var(--border-default)',
                    color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)'
                  }}
                >
                  <div 
                    className="h-5 w-5 rounded-full flex items-center justify-center text-white font-bold font-mono text-[9px] shrink-0"
                    style={{ backgroundColor: ast.avatar_color || 'var(--accent)' }}
                  >
                    {ast.avatar_letter || ast.assistant_name?.[0]?.toUpperCase()}
                  </div>
                  <span>{ast.assistant_name}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="text-xs font-semibold self-center" style={{ color: 'var(--text-secondary)' }}>
          Schilder Vertriest BV
        </div>
      </div>

      {/* SECTION 2 — ACTIVE ASSISTANT HEADER CARD */}
      <div 
        className="flex justify-between items-center p-5 rounded-xl border-l-4 shadow-lg"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: activeAssistant?.avatar_color || 'var(--accent)',
          borderTop: '1px solid var(--border-default)',
          borderRight: '1px solid var(--border-default)',
          borderBottom: '1px solid var(--border-default)'
        }}
      >
        <div className="text-left">
          <h1 className="text-xl font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <span 
              className="w-2.5 h-2.5 rounded-full animate-pulse"
              style={{
                backgroundColor: 'var(--success)',
                boxShadow: '0 0 8px var(--success)'
              }}
            ></span>
            {activeAssistant?.assistant_name}
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {activeAssistant?.role} — Primary Language:{' '}
            <span 
              className="font-semibold"
              style={{ color: activeAssistant?.avatar_color }}
            >
              {activeAssistant?.language}
            </span>
          </p>
        </div>
        <div className="text-right flex flex-col items-end">
          <span className="text-[10px] block uppercase tracking-wider font-bold" style={{ color: 'var(--text-secondary)' }}>MODEL LAYER</span>
          <span 
            className="px-3 py-1 border rounded-md text-xs uppercase font-mono font-bold inline-block mt-1"
            style={{
              backgroundColor: 'var(--bg-void)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)'
            }}
          >
            {activeAssistant?.llm_model ? activeAssistant.llm_model.replace(/-/g, ' ') : 'GEMINI 2.5 FLASH'}
          </span>
          <div className="mt-2">
            {stats?.monthly?.api_key_status?.has_key ? (
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border select-none ${
                stats?.monthly?.api_key_status?.key_type === 'paid' 
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25' 
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/25'
              }`}>
                API KEY: {stats?.monthly?.api_key_status?.masked_key} ({stats?.monthly?.api_key_status?.key_type === 'paid' ? 'Paid' : 'Free'})
              </span>
            ) : (
              <span className="px-2 py-0.5 bg-red-500/10 text-red-400 border border-red-500/25 rounded text-[10px] font-bold select-none">
                API KEY NOT CONFIGURED
              </span>
            )}
          </div>
          <div className="text-[11px] mt-1.5 font-medium" style={{ color: 'var(--text-secondary)' }}>
            {chatMessages.length > 0 ? (
              `Last message: ${new Date(chatMessages[chatMessages.length - 1].timestamp).toLocaleTimeString('en', {hour:'2-digit', minute:'2-digit'})}`
            ) : (
              "No messages yet"
            )}
          </div>
        </div>
      </div>

      {/* SECTION 3 — FOUR STAT CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-left">
        {/* CARD 1 */}
        <div className="stat-card">
          <div>
            <span className="stat-label">Monthly Token Usage</span>
            <div className="stat-value">
              {(Number(stats?.monthly?.input_tokens || 0) + Number(stats?.monthly?.output_tokens || 0)).toLocaleString()}
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <div className="flex justify-between">
              <span>Input / Output:</span>
              <span className="font-mono" style={{ color: 'var(--text-primary)' }}>
                {(Number(stats?.monthly?.input_tokens) || 0).toLocaleString()} / {(Number(stats?.monthly?.output_tokens) || 0).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 mt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <span>Est. Cost:</span>
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                {formatCost(stats?.monthly?.cost_usd)}
              </span>
            </div>
            <div className="mt-2 pt-2 border-t flex flex-col gap-1 text-[10px]" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex justify-between items-center">
                <span>Budget Tier:</span>
                <span className={`px-1.5 py-0.5 rounded font-bold uppercase text-[9px] ${
                  stats?.monthly?.api_key_status?.key_type === 'paid'
                    ? 'bg-emerald-500/10 text-emerald-400'
                    : 'bg-amber-500/10 text-amber-400'
                }`}>
                  {stats?.monthly?.api_key_status?.key_type === 'paid' ? 'Paid (Dynamic)' : 'Free Tier'}
                </span>
              </div>
              <div className="flex justify-between mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                <span>Token Limit:</span>
                <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {stats?.monthly?.token_limit ? stats.monthly.token_limit.toLocaleString() : '50,000'}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full mt-1.5 overflow-hidden" style={{ backgroundColor: 'var(--bg-input)' }}>
                <div 
                  className={`h-full rounded-full transition-all duration-500 ${
                    Number(stats?.monthly?.token_usage_percent) > 90 
                      ? 'bg-red-500' 
                      : Number(stats?.monthly?.token_usage_percent) > 75 
                      ? 'bg-amber-500' 
                      : 'bg-violet-600'
                  }`}
                  style={{ width: `${stats?.monthly?.token_usage_percent || 0}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-[9px] mt-0.5" style={{ color: 'var(--text-tertiary)' }}>
                <span>{stats?.monthly?.token_usage_percent || 0}% Used</span>
                <span>Remaining: {(Math.max(0, (stats?.monthly?.token_limit || 50000) - (Number(stats?.monthly?.input_tokens || 0) + Number(stats?.monthly?.output_tokens || 0)))).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* CARD 2 */}
        <div className="stat-card">
          <div>
            <span className="stat-label">Sessions Today</span>
            <div className="stat-value">
              {Number(stats?.today?.sessions) || 0}
            </div>
          </div>
          <div className="mt-3">
            <span className="badge badge-success">
              Today's Sessions
            </span>
          </div>
        </div>

        {/* CARD 3 */}
        <div className="stat-card">
          <div>
            <span className="stat-label">Avg Latency</span>
            <div className={`stat-value ${getLatencyColor(Number(stats?.today?.avg_latency_ms))}`}>
              {Number(stats?.today?.avg_latency_ms) || 0}ms
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-1">
            <span className={`badge ${getLatencyBadgeClass(Number(stats?.today?.avg_latency_ms))}`}>
              Response Speed
            </span>
            <span className="text-[10px] block mt-0.5" style={{ color: 'var(--text-tertiary)' }}>
              Direct Gemini API
            </span>
          </div>
        </div>

        {/* CARD 4 */}
        <div className="stat-card">
          <div>
            <span className="stat-label">Cost Today</span>
            <div className="stat-value">
              {formatCost(stats?.today?.cost_usd)}
            </div>
          </div>
          <div className="mt-2 flex justify-between items-center text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            <span 
              className="font-mono text-[9px] uppercase tracking-wider border rounded px-1.5 py-0.5"
              style={{
                backgroundColor: 'var(--bg-void)',
                borderColor: 'var(--border-default)'
              }}
            >
              {activeAssistant?.llm_model || 'gemini-2.5-flash'}
            </span>
            <span>All time: {formatCost(stats?.all_time?.cost_usd)}</span>
          </div>
        </div>
      </div>

      {/* SECTION 4 — PERIOD SELECTOR */}
      <div className="flex justify-start items-center space-x-2">
        {['today', '7days', '30days'].map((p) => (
          <button
            key={p}
            onClick={() => handlePeriodChange(p)}
            className="px-3.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer border"
            style={{
              backgroundColor: selectedPeriod === p ? 'var(--accent)' : 'transparent',
              borderColor: selectedPeriod === p ? 'var(--accent)' : 'var(--border-default)',
              color: selectedPeriod === p ? 'var(--text-inverse)' : 'var(--text-secondary)'
            }}
          >
            {p === 'today' ? 'Today' : p === '7days' ? '7 Days' : '30 Days'}
          </button>
        ))}
      </div>

      {/* SECTION 5 — TWO COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-left">
        {/* LEFT COLUMN (65%) */}
        <div className="lg:col-span-8 space-y-6">
          {/* CARD A — Activity Chart */}
          <div 
            className="rounded-xl p-5 shadow-lg relative border"
            style={{
              backgroundColor: 'var(--bg-card)',
              backgroundImage: 'var(--gradient-glow)',
              borderColor: 'var(--border-default)'
            }}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                {selectedPeriod === 'today' ? 'ACTIVITY CHART — TODAY — HOURLY' : selectedPeriod === '7days' ? 'ACTIVITY CHART — LAST 7 DAYS' : 'ACTIVITY CHART — LAST 30 DAYS'}
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={() => setChartMetric('sessions')}
                  className="text-[10px] font-bold px-2 py-0.5 rounded transition-all cursor-pointer"
                  style={{
                    backgroundColor: chartMetric === 'sessions' ? 'var(--accent)' : 'var(--bg-void)',
                    color: chartMetric === 'sessions' ? 'var(--text-inverse)' : 'var(--text-secondary)'
                  }}
                >
                  Sessions
                </button>
                <button
                  onClick={() => setChartMetric('tokens')}
                  className="text-[10px] font-bold px-2 py-0.5 rounded transition-all cursor-pointer"
                  style={{
                    backgroundColor: chartMetric === 'tokens' ? 'var(--success)' : 'var(--bg-void)',
                    color: chartMetric === 'tokens' ? 'var(--text-inverse)' : 'var(--text-secondary)'
                  }}
                >
                  Tokens
                </button>
              </div>
            </div>

            <div className="h-[200px] w-full relative">
              {stats === null ? (
                <div className="absolute inset-0 rounded-[10px] h-[220px] opacity-50 skeleton-pulse" style={{ backgroundColor: 'var(--bg-card)' }} />
              ) : (
                <>
                  {isChartDataEmpty ? (
                    <div className="absolute inset-0 flex items-center justify-center z-10" style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}>
                      <p className="text-xs italic font-medium" style={{ color: 'var(--text-secondary)' }}>No activity yet — send a message below</p>
                    </div>
                  ) : null}

                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats?.chart_data || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke={cartesianGridColor} />
                      <XAxis dataKey="label" stroke={chartColor} tick={{ fontSize: 11 }} />
                      <YAxis stroke={chartColor} tick={{ fontSize: 11 }} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)', borderRadius: 8 }}
                        itemStyle={{ color: 'var(--text-primary)', fontSize: 12 }}
                      />
                      <Bar 
                        dataKey={chartMetric === 'sessions' ? 'sessions' : 'tokens'} 
                        fill={chartMetric === 'sessions' ? (activeAssistant?.avatar_color || 'var(--accent)') : 'var(--success)'} 
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </>
              )}
            </div>
          </div>

          {/* CARD B — Training Knowledge Base (Live DB) */}
          <div 
            className="rounded-xl overflow-hidden shadow-lg border"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-default)'
            }}
          >
            <div 
              className="p-5 border-b flex items-center justify-between"
              style={{
                backgroundColor: 'rgba(0,0,0,0.15)',
                borderColor: 'var(--border-default)'
              }}
            >
              <h3 className="text-sm font-bold tracking-wider flex items-center" style={{ color: 'var(--text-primary)' }}>
                <BookOpen className="mr-2 h-4 w-4" style={{ color: 'var(--accent)' }} />
                TRAINING — VERTRIEST KNOWLEDGE BASE (LIVE DB)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse data-table">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-default)' }}>
                    <th className="py-3.5 px-5 w-[10%]">#ID</th>
                    <th className="py-3.5 px-4 w-[30%]">Skill Name</th>
                    <th className="py-3.5 px-4 w-[40%]">Description Constraint</th>
                    <th className="py-3.5 px-4 w-[10%]">Scope</th>
                    <th className="py-3.5 px-5 w-[10%] text-right">Status</th>
                  </tr>
                </thead>
                <tbody style={{ color: 'var(--text-secondary)' }}>
                  {trainingRules.slice(0, 6).map((rule) => (
                    <tr key={rule.id} style={{ borderBottom: '1px solid var(--border-subtle)' }} className="transition-colors">
                      <td className="py-4 px-5 font-mono" style={{ color: 'var(--text-secondary)' }}>{rule.rule_id}</td>
                      <td className="py-4 px-4 font-bold font-mono break-all" style={{ color: 'var(--text-primary)' }}>{rule.skill_name}</td>
                      <td className="py-4 px-4 leading-relaxed max-w-xs truncate" style={{ color: 'var(--text-secondary)' }}>{rule.description}</td>
                      <td className="py-4 px-4">
                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                          rule.scope === 'HR' 
                            ? 'bg-purple-500/10 text-purple-400 border border-purple-500/25' 
                            : 'bg-blue-500/10 text-blue-400 border border-blue-500/25'
                        }`}>
                          {rule.scope}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right">
                        <span className="text-[9px] font-bold px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded-full border border-emerald-500/25">
                          {rule.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {trainingRules.length === 0 && (
                    <tr>
                      <td colSpan="5" className="py-6 text-center text-xs italic" style={{ color: 'var(--text-secondary)' }}>
                        No training rules configured for this assistant yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {trainingRules.length > 6 && (
              <div 
                className="p-3 border-t text-center"
                style={{
                  backgroundColor: 'rgba(0,0,0,0.1)',
                  borderColor: 'var(--border-default)'
                }}
              >
                <a href="/training" className="text-xs hover:underline font-bold" style={{ color: 'var(--accent)' }}>
                  View all {trainingRules.length} rules →
                </a>
              </div>
            )}
          </div>

          {/* Recent Activity Card */}
          <div 
            className="rounded-xl p-5 shadow-lg space-y-4 border"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-default)'
            }}
          >
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-white">Recent Activity</h3>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>Configuration and chat events</p>
              </div>
              <div 
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  border: '0.5px solid rgba(16, 185, 129, 0.3)',
                  padding: '2px 8px',
                  borderRadius: '99px'
                }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span style={{ color: 'var(--success)', fontSize: '10px' }} className="font-bold">Live</span>
              </div>
            </div>

            {pendingApprovals > 0 && (
              <div 
                style={{
                  backgroundColor: 'var(--warning-soft)',
                  borderLeft: '3px solid var(--warning)',
                  padding: '8px 12px',
                  borderRadius: '4px',
                  marginBottom: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  width: '100%'
                }}
                className="text-xs"
              >
                <div className="flex items-center gap-2 text-left" style={{ color: 'var(--text-secondary)' }}>
                  <Bell className="shrink-0" style={{ color: 'var(--warning)' }} size={13} />
                  <span>{pendingApprovals} approval request(s) waiting for action</span>
                </div>
                <button 
                  onClick={() => navigate('/approvals')}
                  style={{
                    color: 'var(--accent)',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    background: 'none',
                    border: 'none',
                    padding: 0
                  }}
                  className="hover:underline shrink-0 text-xs"
                >
                  Review now →
                </button>
              </div>
            )}

            <div className="space-y-2">
              {activityLog.length === 0 ? (
                <div className="text-center py-6 flex flex-col items-center justify-center space-y-2">
                  <Activity className="h-6 w-6 text-muted" />
                  <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>No activity yet</p>
                  <p className="text-[11px]" style={{ color: 'var(--text-tertiary)' }}>Events appear here as you use the platform</p>
                </div>
              ) : (
                activityLog.slice(0, 8).map((log, logIdx) => {
                  const isLast = logIdx === Math.min(activityLog.length, 8) - 1;
                  const detailText = log.action_detail || '';
                  const truncatedDetail = detailText.length > 45 ? detailText.substring(0, 45) + '...' : detailText;
                  
                  return (
                    <div 
                      key={log.id} 
                      style={{ borderBottom: isLast ? 'none' : '0.5px solid var(--border-subtle)' }}
                      className="flex justify-between items-center py-2 gap-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {getActivityIcon(log.action_type)}
                        <div className="min-w-0 text-left">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {log.assistant_name && (
                              <span 
                                style={{ 
                                  backgroundColor: (log.avatar_color || 'var(--accent)') + '20', 
                                  borderColor: log.avatar_color || 'var(--accent)',
                                  color: log.avatar_color || 'var(--accent)'
                                }}
                                className="text-[10px] font-bold px-1.5 py-0.5 rounded border select-none whitespace-nowrap"
                              >
                                {log.avatar_letter || log.assistant_name?.[0]?.toUpperCase() || 'A'} {log.assistant_name}
                              </span>
                            )}
                            <span className="text-[12px] font-medium truncate" style={{ color: 'var(--text-primary)' }} title={log.action_detail}>
                              {truncatedDetail}
                            </span>
                          </div>
                          <span className="text-[10px] block mt-0.5 capitalize" style={{ color: 'var(--text-tertiary)' }}>
                            {log.action_type.replace(/_/g, ' ')}
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] whitespace-nowrap text-right" style={{ color: 'var(--text-tertiary)' }}>
                        {new Date(log.created_at).toLocaleTimeString('en', {hour:'2-digit', minute:'2-digit'})}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (35%) */}
        <div className="lg:col-span-4 space-y-6">
          {/* CARD C — Cost Breakdown */}
          <div 
            className="rounded-xl p-5 shadow-lg flex flex-col justify-between min-h-[220px] border"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-default)'
            }}
          >
            <div>
              <div className="flex justify-between items-center mb-1">
                <h3 className="text-sm font-bold text-white">Cost Breakdown</h3>
                <span 
                  className="text-[10px] uppercase font-bold px-2 py-0.5 rounded border"
                  style={{
                    backgroundColor: 'var(--bg-void)',
                    borderColor: 'var(--border-default)',
                    color: 'var(--text-secondary)'
                  }}
                >
                  {selectedPeriod === 'today' ? 'Today' : selectedPeriod === '7days' ? '7 Days' : '30 Days'}
                </span>
              </div>
              <p className="text-[11px] mb-4" style={{ color: 'var(--text-secondary)' }}>API cost attribution per LLM model</p>

              <div className="space-y-3">
                {costBreakdown.map((item, idx) => {
                  const badgeColor = item.llm_provider === 'gemini' 
                    ? 'border-blue-500/20' 
                    : item.llm_provider === 'claude' 
                    ? 'border-purple-500/20' 
                    : 'border-green-500/20';

                  const providerColor = item.llm_provider === 'gemini'
                    ? 'var(--gemini)'
                    : item.llm_provider === 'claude'
                    ? 'var(--claude)'
                    : 'var(--openai)';

                  return (
                    <div key={idx} className="flex justify-between items-start text-xs pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div>
                        <div className="flex items-center space-x-1.5">
                          <span className="font-mono text-[12px]" style={{ color: 'var(--text-primary)' }}>{item.llm_model}</span>
                          <span 
                            className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded border ${badgeColor}`}
                            style={{
                              color: providerColor,
                              backgroundColor: `${providerColor}15`
                            }}
                          >
                            {item.llm_provider}
                          </span>
                        </div>
                        <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                          {(Number(item.total_input_tokens) + Number(item.total_output_tokens)).toLocaleString()} tokens
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {formatCost(item.total_cost_usd)}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {costBreakdown.length === 0 && (
                  <div className="text-center py-6">
                    <p className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>No API calls logged yet</p>
                    <p className="text-[10px] mt-1" style={{ color: 'var(--text-tertiary)' }}>Send a test message to see costs appear here</p>
                  </div>
                )}
              </div>
            </div>

            {costBreakdown.length > 0 && (
              <div className="mt-4 pt-3 border-t flex justify-between items-center text-xs" style={{ borderColor: 'var(--border-strong)' }}>
                <span className="font-bold" style={{ color: 'var(--text-secondary)' }}>Total</span>
                <span className="font-mono font-bold" style={{ color: 'var(--text-primary)' }}>
                  {formatCost(totalCostFromBreakdown)}
                </span>
              </div>
            )}
          </div>

          {/* CARD D — Live Chat — Test Assistant */}
          <div 
            className="rounded-xl p-5 shadow-lg flex flex-col justify-between border"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-default)'
            }}
          >
            <div className="flex justify-between items-start">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">Test {activeAssistant?.assistant_name}</h3>
                  {activeAssistant?.language && (
                    <span 
                      style={{
                        backgroundColor: 'var(--bg-void)',
                        borderColor: 'var(--border-default)',
                        color: 'var(--text-secondary)',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        fontSize: '10px'
                      }}
                      className="border font-mono font-bold"
                    >
                      {activeAssistant.language.match(/\(([^)]+)\)/)?.[1] || 'EN'}
                    </span>
                  )}
                </div>
                <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>Rules applied automatically from training database</p>
              </div>
              <button
                type="button"
                onClick={handleClearChat}
                style={{
                  backgroundColor: 'transparent',
                  border: '1px solid var(--border-default)',
                  color: 'var(--text-secondary)',
                  fontSize: '11px',
                  padding: '3px 10px',
                  borderRadius: '6px',
                  cursor: 'pointer'
                }}
                className="flex items-center gap-1 hover:text-white hover:border-customBorder transition-all"
              >
                <Trash2 size={12} /> Clear
              </button>
            </div>

            {/* Chat History Panel */}
            <div 
              className="h-[220px] rounded-lg p-3 overflow-y-auto flex flex-col gap-3 mt-4 border"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-default)'
              }}
            >
              {chatMessages.length === 0 ? (
                <div className="m-auto text-center space-y-2">
                  <MessageSquare className="h-8 w-8 mx-auto" style={{ color: 'var(--border-strong)' }} />
                  <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Ask {activeAssistant?.assistant_name} anything...</p>
                  <p className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>Rules from training database are automatically applied</p>
                </div>
              ) : (
                chatMessages.map((msg, i) => (
                  <div key={i} className="flex flex-col gap-1">
                    <div 
                      className="p-2.5 rounded-xl text-xs leading-relaxed max-w-[80%]"
                      style={{
                        backgroundColor: msg.role === 'user' ? 'var(--accent)' : 'var(--bg-card)',
                        color: msg.role === 'user' ? 'var(--text-inverse)' : 'var(--text-primary)',
                        border: msg.role === 'user' ? 'none' : '1px solid var(--border-default)',
                        borderTopRightRadius: msg.role === 'user' ? 0 : '12px',
                        borderTopLeftRadius: msg.role === 'user' ? '12px' : 0,
                        marginLeft: msg.role === 'user' ? 'auto' : '0',
                        marginRight: msg.role === 'user' ? '0' : 'auto'
                      }}
                    >
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                    </div>
                    {msg.role === 'assistant' && msg.model !== 'error' && (
                      <span className="text-[9px] font-mono mr-auto ml-1" style={{ color: 'var(--text-secondary)' }}>
                        {msg.model} · {msg.tokens} tokens · {formatCost(msg.cost)}
                      </span>
                    )}
                    {msg.role === 'assistant' && msg.model !== 'error' && Number(msg.rules_applied) > 0 && (
                      <span className="text-[10px] mr-auto ml-1 mt-[2px] font-semibold" style={{ color: 'var(--success)' }}>
                        ✓ {msg.rules_applied} rules applied
                      </span>
                    )}
                    {msg.timestamp && (
                      <span 
                        className={`text-[10px] mt-[3px] ${
                          msg.role === 'user' ? 'ml-auto text-right' : 'mr-auto text-left'
                        }`}
                        style={{ color: 'var(--text-tertiary)' }}
                      >
                        {new Date(msg.timestamp).toLocaleTimeString('en', {hour:'2-digit', minute:'2-digit'})}
                      </span>
                    )}
                  </div>
                ))
              )}

              {/* Chat Loading Dots */}
              {chatLoading && (
                <div 
                  className="border rounded-xl rounded-tl-none p-2.5 max-w-[50px] mr-auto flex gap-1 justify-center items-center"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-default)'
                  }}
                >
                  <div className="h-1.5 w-1.5 rounded-full animate-bounce" style={{ animationDelay: '0s', backgroundColor: 'var(--text-secondary)' }}></div>
                  <div className="h-1.5 w-1.5 rounded-full animate-bounce" style={{ animationDelay: '0.2s', backgroundColor: 'var(--text-secondary)' }}></div>
                  <div className="h-1.5 w-1.5 rounded-full animate-bounce" style={{ animationDelay: '0.4s', backgroundColor: 'var(--text-secondary)' }}></div>
                </div>
              )}
            </div>

            {/* Quick Suggestion Pills */}
            {chatMessages.length === 0 && (
              <div 
                style={{
                  display: 'flex',
                  gap: '6px',
                  overflowX: 'auto',
                  whiteSpace: 'nowrap',
                  padding: '0 0 8px 0'
                }}
                className="scrollbar-thin"
              >
                {getSuggestions(activeAssistant).map((suggestion, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSendMessage(suggestion)}
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      border: '0.5px solid var(--border-default)',
                      color: 'var(--text-secondary)',
                      fontSize: '11px',
                      padding: '5px 12px',
                      borderRadius: '99px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      flexShrink: 0
                    }}
                    className="hover:bg-hover hover:text-white hover:border-[#7C3AED] transition-all duration-150"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}

            {/* Input Row */}
            <form onSubmit={handleSendMessage} className="flex gap-2 mt-3">
              <input 
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={`Ask ${activeAssistant?.assistant_name || 'the assistant'}...`}
                className="flex-1 rounded-lg px-3 py-2 text-xs focus:outline-none transition-colors"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-default)',
                  color: 'var(--text-primary)'
                }}
                disabled={chatLoading}
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="btn btn-primary"
                style={{ padding: '8px 12px' }}
              >
                {chatLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

