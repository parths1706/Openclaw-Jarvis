import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Check, Trash2, Settings, MessageSquare, Shield, Sparkles, X, ToggleLeft, ToggleRight, AlertTriangle, Server, BarChart2 } from 'lucide-react';

const formatCost = (cost) => {
  const n = Number(cost) || 0;
  if (n === 0) return '$0.0000';
  if (n < 0.0001) return '$' + n.toFixed(8);
  if (n < 0.01) return '$' + n.toFixed(6);
  if (n < 1) return '$' + n.toFixed(4);
  return '$' + n.toFixed(2);
};

const Assistants = () => {
  const navigate = useNavigate();
  const [assistants, setAssistants] = useState([]);
  const [selectedAssistantId, setSelectedAssistantId] = useState(null);
  const [mode, setMode] = useState('edit'); // 'edit' or 'create'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [compareMode, setCompareMode] = useState(false);
  const [pricingData, setPricingData] = useState([]);
  const [assistantStats, setAssistantStats] = useState(null);
  const [openClawConfig, setOpenClawConfig] = useState(null);

  const [form, setForm] = useState({
    assistant_name: '',
    role: '',
    language: 'English (US)',
    personality_tone: '',
    llm_provider: 'gemini',
    llm_model: 'gemini-2.5-flash',
    llm_api_key: '',
    avatar_letter: 'A',
    avatar_color: '#7C3AED',
    permissions: { canReadOdoo: false, canWriteOdoo: false, canBrowseWeb: true, canRunShell: false },
    discord_channels: [],
    active_skills: [],
    routing_mode: 'direct'
  });

  const [allRules, setAllRules] = useState([]);

  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelPrimary, setNewChannelPrimary] = useState(false);

  const colorsPreset = ['#7C3AED', '#059669', '#DC2626', '#2563EB', '#D97706', '#0891B2'];

  const ALL_SKILLS = [
    'Invoice Check','Odoo Connector','PDF Reader','CSV Parser',
    'Web Search','/train Command','Audit Logger',
    'VAT Calculator','Exact Online','Teamleader'
  ];

  // Fetch all assistants on mount
  const fetchAssistantsList = async (selectId = null) => {
    try {
      const res = await fetch('http://localhost:5000/api/assistants');
      const json = await res.json();
      if (json.success) {
        const list = json.data || [];
        setAssistants(list);
        if (list.length > 0) {
          if (selectId) {
            setSelectedAssistantId(selectId);
          } else if (selectedAssistantId === null) {
            setSelectedAssistantId(list[0].id);
            setMode('edit');
          }
        }
      }

      try {
        const rulesRes = await fetch('http://localhost:5000/api/training?assistant_id=all');
        const rulesJson = await rulesRes.json();
        if (rulesJson.success) {
          setAllRules(rulesJson.data || []);
        }
      } catch (rulesErr) {
        console.error('Failed to load rules count:', rulesErr);
      }
    } catch (err) {
      console.error('Failed to load assistants list:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPricing = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/dashboard/pricing');
      const json = await res.json();
      if (json.success) {
        setPricingData(json.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch pricing data:', err);
    }
  };

  useEffect(() => {
    fetchAssistantsList();
    fetchPricing();
  }, []);

  // Whenever selected assistant changes, fetch detail
  useEffect(() => {
    if (selectedAssistantId && mode === 'edit') {
      const fetchAssistantDetail = async () => {
        try {
          const res = await fetch(`http://localhost:5000/api/assistants/${selectedAssistantId}`);
          const json = await res.json();
          if (json) {
            const data = json.data || json;
            
            setForm({
              assistant_name: data.assistant_name || '',
              role: data.role || '',
              language: data.language || 'English (US)',
              personality_tone: data.personality_tone || '',
              llm_provider: data.llm_provider || 'gemini',
              llm_model: data.llm_model || 'gemini-2.5-flash',
              llm_api_key: data.llm_api_key ? '••••••••' : '',
              avatar_letter: data.avatar_letter || data.assistant_name?.[0]?.toUpperCase() || 'A',
              avatar_color: data.avatar_color || '#7C3AED',
              permissions: typeof data.permissions === 'string'
                ? JSON.parse(data.permissions || '{}')
                : (data.permissions || {}),
              discord_channels: typeof data.discord_channels === 'string'
                ? JSON.parse(data.discord_channels || '[]')
                : (data.discord_channels || []),
              active_skills: typeof data.active_skills === 'string'
                ? JSON.parse(data.active_skills || '[]')
                : (data.active_skills || []),
              routing_mode: data.routing_mode || 'direct'
            });
            setLastUpdatedAt(data.updated_at || null);
            setSaveError('');

            // Fetch Stats and OpenClaw Config
            try {
              setAssistantStats(null);
              const statsRes = await fetch(`http://localhost:5000/api/dashboard/stats?assistant_id=${selectedAssistantId}`);
              const statsJson = await statsRes.json();
              if (statsJson) {
                setAssistantStats(statsJson);
              }

              const confRes = await fetch('http://localhost:5000/api/openclaw/config');
              const confJson = await confRes.json();
              if (confJson.success) {
                setOpenClawConfig(confJson.data);
              }
            } catch (err) {
              console.error('Failed to fetch stats/config:', err);
            }
          }
        } catch (err) {
          console.error('Failed to fetch assistant details:', err);
        }
      };
      fetchAssistantDetail();
    }
  }, [selectedAssistantId, mode]);

  // Update avatar_letter automatically when assistant_name changes
  useEffect(() => {
    const letter = form.assistant_name ? (form.assistant_name[0]?.toUpperCase() || 'A') : 'A';
    setForm(prev => ({ ...prev, avatar_letter: letter }));
  }, [form.assistant_name]);

  const handleTogglePermission = (key) => {
    setForm(prev => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [key]: !prev.permissions[key]
      }
    }));
  };

  const handleToggleSkill = (skill) => {
    const isEnabled = (form.active_skills || []).includes(skill);
    if (isEnabled) {
      setForm(f => ({ ...f, active_skills: (f.active_skills || []).filter(s => s !== skill) }));
    } else {
      setForm(f => ({ ...f, active_skills: [...(f.active_skills || []), skill] }));
    }
  };

  const handleAddChannel = () => {
    if (!newChannelName.trim()) return;
    const name = newChannelName.trim().startsWith('#') ? newChannelName.trim() : `#${newChannelName.trim()}`;
    const newChan = {
      channel_name: name,
      is_primary: newChannelPrimary ? 1 : 0,
      is_active: 1
    };
    setForm(prev => ({
      ...prev,
      discord_channels: [...(prev.discord_channels || []), newChan]
    }));
    setNewChannelName('');
    setNewChannelPrimary(false);
  };

  const handleRemoveChannel = (idx) => {
    setForm(prev => ({
      ...prev,
      discord_channels: prev.discord_channels.filter((_, i) => i !== idx)
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveError('');
    setSaveSuccess(false);

    try {
      const isEdit = mode === 'edit';
      const url = isEdit 
        ? `http://localhost:5000/api/assistants/${selectedAssistantId}` 
        : 'http://localhost:5000/api/assistants';
      const method = isEdit ? 'PUT' : 'POST';

      const payload = {
        assistant_name: form.assistant_name,
        role: form.role,
        language: form.language,
        personality_tone: form.personality_tone,
        llm_provider: form.llm_provider,
        llm_model: form.llm_model,
        avatar_letter: form.avatar_letter,
        avatar_color: form.avatar_color,
        permissions: JSON.stringify(form.permissions),
        discord_channels: JSON.stringify(form.discord_channels),
        active_skills: JSON.stringify(form.active_skills),
        routing_mode: form.routing_mode
      };
      if (form.llm_api_key && form.llm_api_key !== '••••••••') {
        payload.llm_api_key = form.llm_api_key;
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2500);
        if (isEdit) {
          fetchAssistantsList(selectedAssistantId);
          if (data.data && data.data.updated_at) {
            setLastUpdatedAt(data.data.updated_at);
          } else {
            setLastUpdatedAt(new Date().toISOString());
          }
        } else {
          setMode('edit');
          fetchAssistantsList(data.data.id);
        }
      } else {
        setSaveError('Failed to save. Check backend console.');
        setTimeout(() => setSaveError(''), 3000);
      }
    } catch (err) {
      console.error(err);
      setSaveError('Failed to save. Check backend console.');
      setTimeout(() => setSaveError(''), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async () => {
    if (!confirm('Are you sure you want to deactivate this assistant?')) return;
    try {
      const res = await fetch(`http://localhost:5000/api/assistants/${selectedAssistantId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: 0 })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
        fetchAssistantsList();
      }
    } catch (err) {
      console.error(err);
      alert('Failed to deactivate assistant.');
    }
  };

  const handleNewAssistantMode = () => {
    setMode('create');
    setSelectedAssistantId(null);
    setForm({
      assistant_name: '',
      role: '',
      language: 'English (US)',
      personality_tone: '',
      llm_provider: 'gemini',
      llm_model: 'gemini-2.5-flash',
      llm_api_key: '',
      avatar_letter: 'A',
      avatar_color: '#7C3AED',
      permissions: { canReadOdoo: false, canWriteOdoo: false, canBrowseWeb: true, canRunShell: false },
      discord_channels: [],
      active_skills: []
    });
    setSaveError('');
  };

  const handleCancelCreate = () => {
    setMode('edit');
    if (assistants.length > 0) {
      setSelectedAssistantId(assistants[0].id);
    }
  };

  const getMatchedPrice = () => {
    const activeModelKey = form.llm_model || '';
    let matchedPrice = pricingData.find(p => p.model_key === activeModelKey);
    if (!matchedPrice && pricingData.length > 0) {
      if (form.llm_provider === 'claude') {
        matchedPrice = pricingData.find(p => p.model_key.includes('sonnet'));
      } else if (form.llm_provider === 'gemini') {
        matchedPrice = pricingData.find(p => p.model_key.includes('flash'));
      } else if (form.llm_provider === 'openai') {
        matchedPrice = pricingData.find(p => p.model_key === 'gpt-4o');
      } else if (form.llm_provider === 'auto') {
        matchedPrice = pricingData.find(p => p.model_key === 'openclaw');
      }
    }
    return matchedPrice;
  };
  const matchedPrice = getMatchedPrice();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-primary">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-accent mx-auto mb-4"></div>
          <p className="text-secondary text-sm">Loading configuration panels...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-100px)] flex border border-customBorder rounded-xl overflow-hidden bg-card animate-fade-in text-primary">
      
      {/* LEFT PANEL: Assistant List */}
      <div className="w-[240px] shrink-0 bg-card border-r border-customBorder flex flex-col justify-between text-left">
        <div className="flex-1 flex flex-col min-h-0">
          
          {/* Header */}
          <div className="p-4 border-b border-customBorder">
            <h3 className="text-sm font-bold text-primary tracking-wide">Assistants</h3>
            <p className="text-[11px] text-muted mt-0.5">Schilder Vertriest BV</p>
          </div>

          {/* New Assistant Button */}
          <div className="p-3">
            <button
              onClick={handleNewAssistantMode}
              className="w-full flex items-center justify-center bg-purple-accent hover:bg-purple-light text-white text-xs font-semibold py-2 px-3 rounded-lg transition-colors cursor-pointer gap-1.5 shadow border-none"
            >
              <Plus className="h-4 w-4" /> New Assistant
            </button>
          </div>

          {mode === 'edit' && selectedAssistantId && (
            <div className="px-4 py-1 text-[10px] text-secondary uppercase tracking-wider font-bold">
              Currently editing:
            </div>
          )}

          {/* List scroll wrapper */}
          <div className="flex-1 overflow-y-auto space-y-1 px-2">
            {assistants.map((ast) => {
              const isSelected = selectedAssistantId === ast.id && mode === 'edit';
              const ruleCount = allRules.filter(rule => rule.assistant_id === ast.id || rule.assistant_id === null).length;
              return (
                <div
                  key={ast.id}
                  onClick={() => {
                    setMode('edit');
                    setSelectedAssistantId(ast.id);
                  }}
                  className={`flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all select-none ${
                    isSelected 
                      ? 'bg-hover border-l-2 border-purple-accent' 
                      : 'hover:bg-hover/60'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <div 
                      className="h-8 w-8 rounded-full flex items-center justify-center text-white font-bold font-mono text-xs shrink-0 shadow-md"
                      style={{ backgroundColor: ast.avatar_color || '#7C3AED' }}
                    >
                      {ast.avatar_letter || ast.assistant_name[0]?.toUpperCase() || 'A'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center">
                        <span className="text-xs font-bold text-primary block truncate">{ast.assistant_name}</span>
                        <span className="text-[10px] text-secondary bg-input border border-customBorder rounded-full px-1.5 py-[1px] ml-1.5 shrink-0">
                          {ruleCount} rules
                        </span>
                      </div>
                      <span className="text-[10px] text-muted block truncate max-w-[120px]">{ast.role}</span>
                    </div>
                  </div>

                  <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${ast.is_active === 1 ? 'bg-success' : 'bg-secondary'}`}></span>
                </div>
              );
            })}
          </div>

          {/* Compare Assistants Button */}
          <div className="px-3 pb-2">
            <button
              onClick={() => setCompareMode(true)}
              className="w-full bg-transparent border border-customBorder hover:border-purple-accent text-secondary hover:text-primary text-[11px] py-1.5 px-2 rounded-lg cursor-pointer transition-all mt-2"
            >
              Compare Assistants
            </button>
          </div>

        </div>

        {/* Footer info */}
        <div className="p-3 border-t border-customBorder text-center bg-input/30">
          <span className="text-[10px] text-muted block tracking-wide font-medium">
            {assistants.length} assistants · 1 tenant
          </span>
        </div>

      </div>

      {/* MAIN PANEL */}
      <div className="flex-1 flex flex-col min-h-0 bg-input">
        {compareMode ? (
          <div className="flex-1 flex flex-col min-h-0 bg-input">
            {/* Header row */}
            <div className="px-6 py-4 border-b border-customBorder flex justify-between items-center bg-card">
              <div className="text-left">
                <h3 className="text-lg font-bold text-primary">Assistant Comparison</h3>
                <p className="text-xs text-muted mt-0.5">Schilder Vertriest BV — all assistants</p>
              </div>
              <button
                onClick={() => setCompareMode(false)}
                className="bg-transparent border border-customBorder hover:bg-hover text-primary text-xs font-bold py-2 px-4 rounded-lg transition-colors cursor-pointer"
              >
                Exit
              </button>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div 
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                  gap: '1rem'
                }}
              >
                {assistants.map((ast) => {
                  const ruleCount = allRules.filter(rule => rule.assistant_id === ast.id || rule.assistant_id === null).length;
                  let activeSkillsCount = 0;
                  try {
                    const parsed = typeof ast.active_skills === 'string' ? JSON.parse(ast.active_skills || '[]') : (ast.active_skills || []);
                    activeSkillsCount = parsed.length;
                  } catch (e) {}

                  return (
                    <div 
                      key={ast.id}
                      style={{
                        backgroundColor: 'var(--card)',
                        border: '0.5px solid var(--custom-border)',
                        borderRadius: '10px',
                        padding: '1.25rem'
                      }}
                      className="text-left flex flex-col justify-between"
                    >
                      <div>
                        {/* Card header */}
                        <div className="flex items-center space-x-3 mb-4">
                          <div 
                            className="h-10 w-10 rounded-full flex items-center justify-center text-white font-bold font-mono text-sm shrink-0 shadow"
                            style={{ backgroundColor: ast.avatar_color || '#7C3AED' }}
                          >
                            {ast.avatar_letter || ast.assistant_name?.[0]?.toUpperCase() || 'A'}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="text-base font-bold text-primary truncate">{ast.assistant_name}</h4>
                            <p className="text-xs text-muted truncate">{ast.role}</p>
                          </div>
                          <span 
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              ast.is_active === 1 
                                ? 'bg-success/15 text-success' 
                                : 'bg-secondary/20 text-muted'
                            }`}
                          >
                            {ast.is_active === 1 ? 'Active' : 'Inactive'}
                          </span>
                        </div>

                        {/* Divider */}
                        <div style={{ borderBottom: '1px solid var(--custom-border)', marginBottom: '1rem' }} />

                        {/* Info rows */}
                        <div className="space-y-2">
                          {[
                            { label: 'LLM Model', value: ast.llm_model, mono: true },
                            { label: 'Language', value: ast.language },
                            { label: 'API Key', value: ast.llm_api_key ? '••••••••' : 'Server default', italic: !ast.llm_api_key, muted: !ast.llm_api_key },
                            { label: 'Skills', value: `${activeSkillsCount} enabled` },
                            { label: 'Rules', value: `${ruleCount} rules` },
                            { 
                              label: 'Last Updated', 
                              value: ast.updated_at 
                                ? new Date(ast.updated_at).toLocaleDateString('en', {day:'numeric', month:'short', year:'numeric'})
                                : 'N/A'
                            }
                          ].map((row, rIdx) => (
                            <div 
                              key={rIdx}
                              style={{ borderBottom: '0.5px solid var(--custom-border)', paddingBottom: '6px' }}
                              className="flex justify-between items-center text-xs"
                            >
                              <span className="text-muted text-[12px]">{row.label}</span>
                              <span 
                                className={`text-[12px] text-primary text-right ${
                                  row.mono ? 'font-mono' : ''
                                } ${
                                  row.italic ? 'italic' : ''
                                } ${
                                  row.muted ? 'text-muted' : ''
                                }`}
                              >
                                {row.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Server Key warning */}
              {assistants.some(ast => !ast.llm_api_key) && (
                <div 
                  style={{
                    backgroundColor: 'rgba(245, 158, 11, 0.08)',
                    border: '0.5px solid var(--warning)',
                    borderRadius: '8px',
                    padding: '0.75rem',
                    marginTop: '1rem'
                  }}
                  className="flex items-start space-x-2 text-left"
                >
                  <AlertTriangle className="h-4.5 w-4.5 text-warning shrink-0 mt-0.5" />
                  <span style={{ fontSize: '12px', color: 'var(--warning)' }}>
                    Some assistants use the server environment API key. Add a dedicated key in the assistant config for better cost isolation.
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Top Header Bar */}
            <div className="px-6 py-4 border-b border-customBorder flex justify-between items-center bg-card">
              <div className="text-left">
                <h3 className="text-base font-bold text-primary">
                  {mode === 'create' ? 'Create New Assistant' : `Configure Assistant · ${form.assistant_name || 'Friday'}`}
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  {mode === 'create' ? 'Registering new workflow profile' : `${form.role || 'HR Coordinator'} · Schilder Vertriest BV`}
                </p>
                {mode === 'edit' && lastUpdatedAt && (
                  <p className="text-[12px] text-secondary mt-1 font-medium">
                    Last updated: {new Date(lastUpdatedAt).toLocaleDateString('en', {day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'})}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3">
                {saveSuccess && (
                  <span className="text-xs text-success font-bold animate-pulse">
                    ✓ Changes saved successfully
                  </span>
                )}
                
                {mode === 'create' ? (
                  <>
                    <button
                      onClick={handleCancelCreate}
                      className="bg-transparent border border-customBorder hover:bg-hover text-secondary text-xs font-bold py-2 px-4 rounded-lg transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSave}
                      disabled={saving || !form.assistant_name || !form.role}
                      className="bg-purple-accent hover:bg-purple-light disabled:opacity-50 text-white text-xs font-bold py-2 px-4 rounded-lg transition-colors cursor-pointer shadow-md border-none"
                    >
                      {saving ? 'Creating...' : 'Create Assistant'}
                    </button>
                  </>
                ) : (
                  <button
                    onClick={handleSave}
                    disabled={saving || !form.assistant_name}
                    className="bg-purple-accent hover:bg-purple-light disabled:opacity-50 text-white text-xs font-bold py-2 px-5 rounded-lg transition-colors cursor-pointer shadow-md border-none"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable Layout columns */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {saveSuccess && (
                <div className="bg-success/10 border border-success/30 text-success rounded-lg p-3 text-left font-semibold text-xs">
                  Changes saved successfully
                </div>
              )}
              {saveError && (
                <div className="bg-danger/10 border border-danger/30 text-danger rounded-lg p-3 text-left font-semibold text-xs">
                  ⚠️ {saveError}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-10 gap-6">
                
                {/* Left Column (60%) */}
                <div className="lg:col-span-6 space-y-6">
                  
                  {/* CARD 1: Identity & Personality */}
                  <div className="bg-card border border-customBorder rounded-xl p-5 shadow-md space-y-5 text-left">
                    <div className="flex items-center space-x-4">
                      <div 
                        className="h-14 w-14 rounded-full flex items-center justify-center text-white font-bold text-xl font-mono shadow-md select-none transition-colors"
                        style={{ backgroundColor: form.avatar_color }}
                      >
                        {form.avatar_letter}
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-primary uppercase tracking-wider">Identity & Personality</h3>
                        <p className="text-[11px] text-muted">Configure the visual and messaging properties</p>
                      </div>
                    </div>

                    {/* Color picker preset circles */}
                    <div className="flex items-center space-x-2 pb-2">
                      <span className="text-[10px] text-muted uppercase font-bold tracking-wider mr-2">Avatar Color:</span>
                      {colorsPreset.map((color) => (
                        <div
                          key={color}
                          onClick={() => setForm({ ...form, avatar_color: color })}
                          className="h-6 w-6 rounded-full cursor-pointer transition-all border border-customBorder"
                          style={{ 
                            backgroundColor: color,
                            boxShadow: form.avatar_color === color ? '0 0 0 2px var(--bg-primary)' : 'none'
                          }}
                        />
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Assistant Name</label>
                        <input 
                          type="text"
                          value={form.assistant_name}
                          onChange={(e) => setForm({ ...form, assistant_name: e.target.value })}
                          placeholder="e.g. Friday"
                          className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent transition-colors"
                          required
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Language</label>
                        <select
                          value={form.language}
                          onChange={(e) => setForm({ ...form, language: e.target.value })}
                          className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent transition-colors cursor-pointer"
                        >
                          <option value="English (US)">English (US)</option>
                          <option value="Dutch (NL)">Dutch (NL)</option>
                          <option value="French (FR)">French (FR)</option>
                          <option value="German (DE)">German (DE)</option>
                          <option value="Spanish (ES)">Spanish (ES)</option>
                          <option value="Italian (IT)">Italian (IT)</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Role / Function</label>
                      <input 
                        type="text"
                        value={form.role}
                        onChange={(e) => setForm({ ...form, role: e.target.value })}
                        placeholder="e.g. HR Coordinator Specialist"
                        className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent transition-colors"
                        required
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Personality & Tone</label>
                      <textarea 
                        rows={4}
                        value={form.personality_tone}
                        onChange={(e) => setForm({ ...form, personality_tone: e.target.value })}
                        placeholder="Describe how this assistant should behave..."
                        className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent transition-colors resize-none leading-relaxed"
                      />
                    </div>

                  </div>

                  {/* NEW CARD A: OpenClaw Connection */}
                  <div className="bg-card border border-customBorder rounded-xl p-5 shadow-md space-y-4 text-left">
                    <div className="flex justify-between items-center pb-2 border-b border-customBorder/60">
                      <h3 className="text-sm font-bold text-primary tracking-wider flex items-center gap-2">
                        <Server className="h-4.5 w-4.5 text-purple-accent" />
                        OpenClaw Connection
                      </h3>
                      {openClawConfig?.status === 'connected' ? (
                        <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-success/10 text-success border border-success/20">
                          <span className="w-1 h-1 bg-success rounded-full"></span> Connected
                        </span>
                      ) : openClawConfig?.status === 'pending' ? (
                        <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-warning/10 text-warning border border-warning/20">
                          <span className="w-1 h-1 bg-warning rounded-full animate-pulse"></span> Pending
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-danger/10 text-danger border border-danger/20">
                          <span className="w-1 h-1 bg-danger rounded-full"></span> Not Connected
                        </span>
                      )}
                    </div>

                    {openClawConfig?.status !== 'connected' ? (
                      <div className="space-y-3">
                        <p className="text-xs text-secondary leading-relaxed">
                          This assistant will route tasks through OpenClaw once connected. Configure the connection in the OpenClaw page.
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate('/openclaw')}
                          className="text-purple-light hover:text-purple-accent text-xs font-bold bg-transparent border-none p-0 cursor-pointer"
                        >
                          Go to OpenClaw Setup →
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between items-center py-1.5 border-b border-customBorder/30">
                          <span className="text-muted">Instance URL</span>
                          <span className="font-mono text-primary max-w-[180px] truncate">{openClawConfig.instance_url}</span>
                        </div>
                        <div className="flex justify-between items-center py-1.5 border-b border-customBorder/30">
                          <span className="text-muted">Status</span>
                          <span className="text-[10px] font-bold px-1.5 py-[1px] bg-success/10 text-success border border-success/20 rounded uppercase">Live</span>
                        </div>
                      </div>
                    )}

                    <div className="pt-2 space-y-2 text-xs">
                      <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">
                        OpenClaw Model Routing
                      </label>
                      <select
                        value={form.routing_mode || 'direct'}
                        onChange={(e) => setForm({ ...form, routing_mode: e.target.value })}
                        className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent cursor-pointer"
                      >
                        <option value="openclaw">Route via OpenClaw (recommended)</option>
                        <option value="direct">Direct Gemini API (bypass OpenClaw)</option>
                        <option value="claude">Direct Claude API (bypass OpenClaw)</option>
                      </select>
                      <p className="text-[10px] text-muted leading-relaxed">
                        OpenClaw routing enables skills, memory, and multi-channel execution.
                      </p>
                    </div>
                  </div>

                  {/* NEW CARD B: Quick Stats */}
                  <div className="bg-card border border-customBorder rounded-xl p-5 shadow-md space-y-4 text-left">
                    <div>
                      <h3 className="text-sm font-bold text-primary tracking-wider flex items-center gap-2">
                        <BarChart2 className="h-4.5 w-4.5 text-purple-accent" />
                        Assistant Performance
                      </h3>
                      <p className="text-[11px] text-muted mt-1">Based on all-time audit logs</p>
                    </div>

                    {assistantStats === null ? (
                      <p className="text-xs text-muted italic">Loading performance statistics...</p>
                    ) : (
                      <div className="space-y-1">
                        {[
                          { label: 'Total Sessions', value: Number(assistantStats?.all_time?.sessions) || 0 },
                          { label: 'Total Tokens Used', value: (Number(assistantStats?.all_time?.input_tokens || 0) + Number(assistantStats?.all_time?.output_tokens || 0)).toLocaleString() },
                          { label: 'Total API Cost', value: formatCost(assistantStats?.all_time?.cost_usd) },
                          { label: 'Training Rules', value: Number(assistantStats?.training_rules_count) || 0 }
                        ].map((stat, sIdx) => (
                          <div key={sIdx} className="flex justify-between items-center py-2 border-b border-customBorder last:border-b-0 text-xs">
                            <span className="text-secondary">{stat.label}</span>
                            <span className="font-mono text-primary font-semibold">{stat.value}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                </div>

                {/* Right Column (40%) */}
                <div className="lg:col-span-4 space-y-6">
                  
                  {/* CARD 3: AI Model Routing */}
                  <div className="bg-card border border-customBorder rounded-xl p-5 shadow-md space-y-4 text-left">
                    <h3 className="text-sm font-bold text-primary tracking-wider pb-2 border-b border-customBorder/60">
                      AI Model Routing
                    </h3>
                    <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">Primary Model</span>

                    <div className="space-y-2">
                      {[
                        { id: 'gemini', provider: 'gemini', model: 'gemini-2.5-flash', title: 'Gemini (Google)', desc: 'Best for data & documents', dot: 'bg-blue-400', accentBorder: 'border-blue-500', selectedBg: 'bg-blue-950/15' },
                        { id: 'claude', provider: 'claude', model: 'claude-3-5-sonnet-20241022', title: 'Claude (Anthropic)', desc: 'Best for reasoning & writing', dot: 'bg-purple-accent', accentBorder: 'border-purple-accent', selectedBg: 'bg-purple-accent/15' },
                        { id: 'openai', provider: 'openai', model: 'gpt-4o', title: 'GPT-4 (OpenAI)', desc: 'Best for code & technical', dot: 'bg-green-400', accentBorder: 'border-green-500', selectedBg: 'bg-green-950/15' },
                        { id: 'auto', provider: 'auto', model: 'auto-route', title: 'Auto-route', desc: 'AI selects best model per task', dot: 'bg-slate-400', accentBorder: 'border-slate-500', selectedBg: 'bg-slate-900/20' }
                      ].map((m) => {
                        const isSelected = form.llm_provider === m.provider;
                        return (
                          <div
                            key={m.id}
                            onClick={() => setForm({ ...form, llm_provider: m.provider, llm_model: m.model })}
                            className={`p-3.5 border rounded-xl cursor-pointer select-none transition-all ${
                              isSelected
                                ? `${m.selectedBg} ${m.accentBorder} border-2 shadow-lg opacity-100 scale-[1.01]`
                                : 'bg-input border-customBorder opacity-60 hover:opacity-100'
                            }`}
                          >
                            <div className="flex items-center space-x-3">
                              {/* Visual Radio Indicator */}
                              <div className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                                isSelected ? `${m.accentBorder} bg-transparent` : 'border-customBorder bg-transparent'
                              }`}>
                                {isSelected && <div className={`h-2 w-2 rounded-full ${m.dot}`} />}
                              </div>
                              <span className="text-xs font-bold text-primary">{m.title}</span>
                            </div>
                            <p className="text-[10px] text-muted mt-1.5 pl-7">{m.desc}</p>
                          </div>
                        );
                      })}
                    </div>

                    {/* API Key */}
                    <div className="pt-2 space-y-1">
                      <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">
                        API Key for {form.llm_provider.toUpperCase()}
                      </label>
                      <input
                        type="password"
                        value={form.llm_api_key}
                        onChange={(e) => setForm({ ...form, llm_api_key: e.target.value })}
                        placeholder="Enter API key or leave blank to use server default"
                        className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent transition-colors"
                      />
                      <span className="text-[9px] text-muted block">Leave blank to use server environment key</span>
                    </div>

                    {/* CURRENT PRICING Reference Board */}
                    {matchedPrice && (
                      <div className="mt-3 p-3 bg-secondary/30 border border-customBorder rounded-lg space-y-2 text-left">
                        <div className="flex justify-between items-center border-b border-customBorder/60 pb-1.5 mb-1.5">
                          <span className="text-[10px] font-bold text-primary uppercase tracking-wider">
                            Current Pricing: {matchedPrice.display_name}
                          </span>
                          <span className="text-[9px] uppercase font-bold text-secondary font-mono">
                            {matchedPrice.currency || 'USD'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <span className="text-secondary block text-[9px] uppercase tracking-wider">Input Rate:</span>
                            <span className="font-mono text-primary">${matchedPrice.input_per_million.toFixed(2)} / 1M</span>
                          </div>
                          <div>
                            <span className="text-secondary block text-[9px] uppercase tracking-wider">Output Rate:</span>
                            <span className="font-mono text-primary">${matchedPrice.output_per_million.toFixed(2)} / 1M</span>
                          </div>
                          {matchedPrice.cached_input_per_million > 0 && (
                            <div className="col-span-2">
                              <span className="text-secondary block text-[9px] uppercase tracking-wider">Cached Input Rate:</span>
                              <span className="font-mono text-success">${matchedPrice.cached_input_per_million.toFixed(2)} / 1M</span>
                            </div>
                          )}
                        </div>
                        {matchedPrice.notes && (
                          <div className="text-[10px] text-secondary italic pt-1 border-t border-customBorder/40">
                            {matchedPrice.notes}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* CARD 4: Discord Channels */}
                  <div className="bg-card border border-customBorder rounded-xl p-5 shadow-md space-y-4 text-left">
                    <div>
                      <h3 className="text-sm font-bold text-primary tracking-wider">Discord Channels</h3>
                      <p className="text-[11px] text-muted">Map channels to this assistant</p>
                    </div>

                    {/* Mapped Channels List */}
                    <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                      {(form.discord_channels || []).map((chan, idx) => (
                        <div key={idx} className="flex items-center justify-between p-2 bg-secondary/30 border border-customBorder/60 rounded-lg">
                          <span className="text-xs font-mono font-bold text-primary">{chan.channel_name}</span>
                          <div className="flex items-center space-x-2">
                            <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${chan.is_primary === 1 ? 'bg-purple-accent/20 border border-purple-accent/40 text-purple-light' : 'bg-success/20 border border-success/40 text-success'}`}>
                              {chan.is_primary === 1 ? 'Primary' : 'Active'}
                            </span>
                            <button
                              onClick={() => handleRemoveChannel(idx)}
                              className="text-muted hover:text-red-400 p-0.5 transition-colors cursor-pointer bg-transparent border-none"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                      {(form.discord_channels || []).length === 0 && (
                        <span className="text-xs text-secondary italic">No channels mapped.</span>
                      )}
                    </div>

                    {/* Add channel row */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center border-t border-customBorder/60 pt-3">
                      <input
                        type="text"
                        value={newChannelName}
                        onChange={(e) => setNewChannelName(e.target.value)}
                        placeholder="#channel-name"
                        className="sm:col-span-6 bg-secondary border border-customBorder rounded px-2.5 py-1.5 text-xs text-primary focus:outline-none focus:border-purple-accent"
                      />
                      <div className="sm:col-span-4 flex items-center justify-center space-x-1 text-[11px] text-muted font-bold uppercase select-none">
                        <input
                          type="checkbox"
                          checked={newChannelPrimary}
                          onChange={(e) => setNewChannelPrimary(e.target.checked)}
                          className="rounded border-customBorder"
                        />
                        <span>Primary</span>
                      </div>
                      <button
                        onClick={handleAddChannel}
                        className="sm:col-span-2 border border-purple-accent hover:bg-purple-accent/15 text-purple-light text-xs font-bold py-1.5 rounded cursor-pointer transition-colors bg-transparent"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  {/* CARD 5: Permissions */}
                  <div className="bg-card border border-customBorder rounded-xl p-5 shadow-md space-y-4 text-left">
                    <h3 className="text-sm font-bold text-primary tracking-wider pb-2 border-b border-customBorder/60 flex items-center">
                      <Shield className="mr-2 h-4 w-4 text-purple-accent" />
                      Permissions
                    </h3>

                    <div className="space-y-4">
                      {[
                        { key: 'canReadOdoo', label: 'Can read from Odoo', sub: 'Permission to fetch databases' },
                        { key: 'canWriteOdoo', label: 'Can write to Odoo', sub: 'Allow records modification' },
                        { key: 'canBrowseWeb', label: 'Can browse web', sub: 'Web search & page retrieval' },
                        { key: 'canRunShell', label: 'Can run shell commands', sub: 'Execute code locally (Danger)', danger: true }
                      ].map((p) => {
                        const isON = form.permissions?.[p.key];
                        return (
                          <div key={p.key} className="flex items-center justify-between">
                            <div>
                              <span className="text-xs font-bold text-primary block">{p.label}</span>
                              <span className="text-[10px] text-muted block mt-0.5">{p.sub}</span>
                            </div>
                            <button
                              onClick={() => handleTogglePermission(p.key)}
                              className="focus:outline-none cursor-pointer bg-transparent border-none"
                            >
                              {isON ? (
                                <ToggleRight 
                                  className={`h-7 w-7 transition-colors ${p.danger ? 'text-danger' : 'text-purple-accent'}`} 
                                />
                              ) : (
                                <ToggleLeft className="h-7 w-7 text-muted transition-colors" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Danger Zone */}
                  {mode === 'edit' && (
                    <div className="border border-danger bg-danger/5 rounded-xl p-5 shadow-md space-y-3 text-left">
                      <h4 className="text-sm font-bold text-danger uppercase tracking-wider">Danger Zone</h4>
                      <p className="text-[11px] text-muted">Assistant will stop responding. Rules are preserved.</p>
                      <button
                        onClick={handleDeactivate}
                        className="border border-danger hover:bg-danger/15 text-danger text-xs font-bold py-2 px-4 rounded-lg transition-colors cursor-pointer w-full text-center bg-transparent"
                      >
                        Deactivate Assistant
                      </button>
                    </div>
                  )}

                </div>

              </div>
            </div>
          </>
        )}
      </div>

    </div>
  );
};

export default Assistants;
