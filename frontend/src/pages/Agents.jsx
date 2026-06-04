import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Loader2, 
  AlertTriangle, 
  CheckCircle2, 
  Play, 
  Bot, 
  Clock, 
  ArrowRight, 
  TrendingUp, 
  RotateCcw, 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  MessageSquare,
  DollarSign
} from 'lucide-react';
import { Link } from 'react-router-dom';

const SEED_JOBS = [
  {
    id: 'seed-1',
    job_title: 'HR Policy Rules Context Evaluation',
    job_detail: 'Employee requested leave eligibility check. Friday loaded 20 training rules and evaluated against InheritX policy.',
    assistant_name: 'Friday',
    avatar_letter: 'F',
    avatar_color: '#059669',
    status: 'completed',
    job_type: 'hr_policy',
    triggered_by: 'discord',
    triggered_by_user: 'parth_inheritx',
    result_summary: 'Leave request validated. 3 days CL requested with sufficient balance. Approval created.',
    execution_time_ms: 1520,
    token_estimate: 2150,
    created_at: new Date(Date.now() - 3600000).toISOString()
  },
  {
    id: 'seed-2',
    job_title: 'Leave Eligibility & Approval Creation',
    job_detail: 'Parsed leave request from Discord DM. Validated advance notice requirement. Created approval record in database.',
    assistant_name: 'Friday',
    avatar_letter: 'F',
    avatar_color: '#059669',
    status: 'completed',
    job_type: 'approval_flow',
    triggered_by: 'discord',
    triggered_by_user: 'chaitanya972004',
    result_summary: 'Approval #3 created. HR manager notified. Employee informed of pending status.',
    execution_time_ms: 1240,
    token_estimate: 1420,
    created_at: new Date(Date.now() - 7200000).toISOString()
  },
  {
    id: 'seed-3',
    job_title: 'Discord DM Notification Trigger',
    job_detail: 'Employee asked about salary release date. Neo fetched policy from training rules and responded.',
    assistant_name: 'Neo',
    avatar_letter: 'N',
    avatar_color: '#7C3AED',
    status: 'completed',
    job_type: 'policy_query',
    triggered_by: 'discord',
    triggered_by_user: 'dinal_inheritx',
    result_summary: 'Salary date confirmed: 10th of each month. Policy reference provided.',
    execution_time_ms: 840,
    token_estimate: 840,
    created_at: new Date(Date.now() - 10800000).toISOString()
  },
  {
    id: 'seed-4',
    job_title: 'Invoice Reconciliation Check',
    job_detail: 'User requested invoice status verification for June batch. Neo cross-referenced available records.',
    assistant_name: 'Neo',
    avatar_letter: 'N',
    avatar_color: '#7C3AED',
    status: 'completed',
    job_type: 'accounting',
    triggered_by: 'discord',
    triggered_by_user: 'dinal_inheritx',
    result_summary: 'Invoice batch verified. No discrepancies found in available records.',
    execution_time_ms: 2100,
    token_estimate: 1680,
    created_at: new Date(Date.now() - 14400000).toISOString()
  }
];

const DiscordIcon = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 127.14 96.36" fill="currentColor" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
    <path d="M107.7,8.07A105.15,105.15,0,0,0,77.26,0a77.19,77.19,0,0,0-3.3,6.83A96.67,96.67,0,0,0,53.22,6.83,77.19,77.19,0,0,0,49.88,0,105.15,105.15,0,0,0,19.44,8.07C3.66,31.58-1.86,54.65,1,77.53A105.73,105.73,0,0,0,32,96.36a77.7,77.7,0,0,0,6.63-10.85,68.43,68.43,0,0,1-10.5-5c.88-.65,1.72-1.34,2.51-2a75.58,75.58,0,0,0,75.9,0c.79.7,1.63,1.39,2.51,2a68.43,68.43,0,0,1-10.5,5,77.7,77.7,0,0,0,6.63,10.85,105.73,105.73,0,0,0,31-18.83C129.92,50.22,123.82,27.46,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53S36.18,40.36,42.45,40.36,53.83,46,53.83,53,48.72,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.24,60,73.24,53S78.41,40.36,84.69,40.36,96.07,46,96.07,53,91,65.69,84.69,65.69Z"/>
  </svg>
);

export default function Agents() {
  const [liveJobs, setLiveJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [assistants, setAssistants] = useState([]);
  const [openClawConfig, setOpenClawConfig] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterAssistant, setFilterAssistant] = useState('all');
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);

  const timeAgo = (dateStr) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    if (diff < 60000) return 'just now';
    if (diff < 3600000) return Math.floor(diff/60000) + 'm ago';
    if (diff < 86400000) return Math.floor(diff/3600000) + 'h ago';
    return Math.floor(diff/86400000) + 'd ago';
  };

  const fetchJobs = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/agents');
      const json = await res.json();
      if (json.success) {
        const realJobs = json.data || [];
        const allJobs = realJobs.length < 3 ? [...realJobs, ...SEED_JOBS] : realJobs;
        allJobs.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        setLiveJobs(allJobs);
        
        // Keep selectedJob synchronized if it is open
        if (selectedJob) {
          const updatedSelected = allJobs.find(j => j.id === selectedJob.id);
          if (updatedSelected) {
            setSelectedJob(updatedSelected);
          }
        }
      }
    } catch (err) {
      console.error('Error fetching agent jobs:', err);
    }
  };

  const fetchData = async () => {
    try {
      // Config fetch
      const confRes = await fetch('http://localhost:5000/api/openclaw/config');
      const confJson = await confRes.json();
      if (confJson.success) {
        setOpenClawConfig(confJson.data);
      }

      // Assistants fetch
      const astRes = await fetch('http://localhost:5000/api/assistants');
      const astJson = await astRes.json();
      if (astJson.success) {
        setAssistants(astJson.data || []);
      }

      await fetchJobs();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Set up interval for auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchJobs();
    }, 15000);
    return () => clearInterval(interval);
  }, [autoRefresh, selectedJob]);

  const handleSimulateJob = async () => {
    setSimulating(true);
    try {
      const mockJobs = [
        { 
          assistant_id: 1, 
          job_type: 'hr_task', 
          job_title: 'Leave request processed', 
          job_detail: 'Employee Jan Vermeersch requested 3 days leave from June 10-12.',
          triggered_by_user: 'jan#1234',
          token_estimate: Math.floor(Math.random() * 1500) + 800,
          execution_time_ms: Math.floor(Math.random() * 2000) + 600
        },
        { 
          assistant_id: 2, 
          job_type: 'accounting_task', 
          job_title: 'SD Worx Invoice Scan', 
          job_detail: 'Compare SD Worx invoice INV-2026-908 against Odoo register.',
          triggered_by_user: 'thomas#888',
          token_estimate: Math.floor(Math.random() * 2000) + 1000,
          execution_time_ms: Math.floor(Math.random() * 2500) + 1200
        },
        { 
          assistant_id: 1, 
          job_type: 'hr_task', 
          job_title: 'Timesheet check pre-scan', 
          job_detail: 'Pre-scan compliance report generated for Schilder Vertriest operations.',
          triggered_by_user: 'thomas#888',
          token_estimate: Math.floor(Math.random() * 1000) + 400,
          execution_time_ms: Math.floor(Math.random() * 1000) + 300
        }
      ];

      const chosen = mockJobs[Math.floor(Math.random() * mockJobs.length)];

      const res = await fetch('http://localhost:5000/api/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(chosen)
      });
      const data = await res.json();
      
      if (data.success) {
        const jobId = data.data.id;
        await fetchJobs();

        // Simulate status changes in background
        setTimeout(async () => {
          await fetch(`http://localhost:5000/api/agents/${jobId}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'running' })
          });
          await fetchJobs();

          setTimeout(async () => {
            const finalStatus = Math.random() > 0.15 ? 'completed' : 'failed';
            await fetch(`http://localhost:5000/api/agents/${jobId}/status`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ 
                status: finalStatus,
                result_summary: finalStatus === 'completed' ? 'Successfully parsed inputs and executed action rules.' : 'Failed execution. Connection to destination service timed out.'
              })
            });
            await fetchJobs();
          }, 3000);
        }, 2000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSimulating(false);
    }
  };

  const filteredJobs = liveJobs.filter(j => {
    const matchStatus = filterStatus === 'all' || j.status === filterStatus;
    let matchAssistant = true;
    if (filterAssistant !== 'all') {
      const targetId = parseInt(filterAssistant);
      const assistantObj = assistants.find(a => a.id === targetId);
      const targetName = assistantObj ? assistantObj.assistant_name : '';
      matchAssistant = j.assistant_id === targetId || j.assistant_name === targetName;
    }
    return matchStatus && matchAssistant;
  });

  // Calculate aggregates from allJobs (liveJobs)
  const totalJobsCount = liveJobs.length;
  const completedJobsCount = liveJobs.filter(j => j.status === 'completed').length;
  
  const jobsWithLatency = liveJobs.filter(j => (Number(j.execution_time_ms) || 0) > 0);
  const avgMs = jobsWithLatency.length > 0 
    ? jobsWithLatency.reduce((acc, curr) => acc + (Number(curr.execution_time_ms) || 0), 0) / jobsWithLatency.length
    : 0;
  const avgLatencyStr = (avgMs / 1000).toFixed(2) + 's';

  const totalTokens = liveJobs.reduce((acc, curr) => acc + (Number(curr.token_estimate) || 0), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-purple-accent mb-4" />
          <p className="text-secondary text-sm">Loading task execution logs...</p>
        </div>
      </div>
    );
  }

  const isOpenClawConnected = openClawConfig?.status === 'connected';

  return (
    <div className="space-y-6 text-primary text-left">
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.3; transform: scale(1.1); }
        }
        .indicator-pulse {
          animation: pulse 1.5s infinite ease-in-out;
        }
      `}</style>

      {/* HEADER ROW */}
      <div className="flex justify-between items-center bg-card p-6 rounded-xl border border-customBorder">
        <div>
          <h2 style={{ fontFamily: 'Syne, sans-serif', fontSize: '20px', fontWeight: 'bold' }} className="text-primary tracking-wide">Agent Jobs</h2>
          <p className="text-xs text-muted mt-1" style={{ fontSize: '13px' }}>Task execution history from your AI workforce</p>
        </div>
        <div className="flex items-center gap-4">
          {/* Auto-refresh toggle */}
          <div className="flex items-center space-x-2">
            <span className="text-[11px] text-secondary font-semibold uppercase tracking-wider">Auto-refresh</span>
            <div 
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`toggle-track ${autoRefresh ? 'on' : ''}`}
            >
              <div className="toggle-thumb" />
            </div>
          </div>

          {/* Refresh button */}
          <button
            onClick={fetchJobs}
            className="flex items-center justify-center bg-transparent border border-customBorder hover:border-purple-accent hover:bg-purple-accent/10 text-primary p-2 rounded-lg cursor-pointer transition-all"
            title="Refresh immediately"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          {/* Simulate Job button */}
          <button
            onClick={handleSimulateJob}
            disabled={simulating}
            className="flex items-center gap-1.5 bg-transparent border border-customBorder hover:border-purple-accent hover:bg-purple-accent/10 text-primary text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer transition-all disabled:opacity-50"
          >
            {simulating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Simulate Job
          </button>
        </div>
      </div>

      {/* STATUS BANNER */}
      {!isOpenClawConnected ? (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-warning/5 border border-warning/30 p-4 rounded-lg">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
            <div>
              <p className="text-xs text-warning font-bold">OpenClaw not connected — jobs shown are from direct API calls and history</p>
              <p className="text-[11px] text-secondary mt-0.5 leading-relaxed">
                Configure connection endpoints in the OpenClaw settings panel. Real-time background tasks will sync automatically when active.
              </p>
            </div>
          </div>
          <Link 
            to="/openclaw"
            className="flex items-center gap-1 text-xs text-purple-light hover:text-purple-accent font-bold self-center shrink-0"
          >
            Setup OpenClaw →
          </Link>
        </div>
      ) : (
        <div className="flex sm:items-center sm:justify-between gap-4 bg-success/5 border border-success/30 p-4 rounded-lg">
          <div className="flex items-start gap-3">
            <span className="status-dot online mt-1" />
            <div>
              <p className="text-xs text-success font-bold">OpenClaw connected — live job tracking active</p>
              <p className="text-[11px] text-secondary mt-0.5">Tasks running dynamically across Discord listeners and scheduling queues.</p>
            </div>
          </div>
          <span className="text-xs text-muted font-mono bg-input/40 px-2 py-0.5 rounded">
            {openClawConfig?.instance_url}
          </span>
        </div>
      )}

      {/* STATS ROW */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-customBorder p-4 rounded-xl shadow flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold text-muted tracking-wider block">Total Jobs</span>
            <span className="text-xl font-bold mt-1 block text-primary">{totalJobsCount}</span>
          </div>
          <span className="badge badge-muted">All time</span>
        </div>
        <div className="bg-card border border-customBorder p-4 rounded-xl shadow flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold text-muted tracking-wider block">Completed</span>
            <span className="text-xl font-bold mt-1 block text-success">{completedJobsCount}</span>
          </div>
          <span className="badge badge-success">Completed</span>
        </div>
        <div className="bg-card border border-customBorder p-4 rounded-xl shadow flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold text-muted tracking-wider block">Avg Latency</span>
            <span className="text-xl font-bold mt-1 block text-warning">{avgLatencyStr}</span>
          </div>
          <span className="badge badge-info">Latency</span>
        </div>
        <div className="bg-card border border-customBorder p-4 rounded-xl shadow flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase font-bold text-muted tracking-wider block">Tokens Used</span>
            <span className="text-xl font-bold mt-1 block text-primary">{totalTokens.toLocaleString()}</span>
          </div>
          <span className="badge badge-accent">Tokens</span>
        </div>
      </div>

      {/* FILTER ROW */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        {/* Status filters */}
        <div className="flex gap-1.5 flex-wrap">
          {['all', 'pending', 'running', 'completed', 'failed'].map(status => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-all uppercase tracking-wider cursor-pointer ${
                filterStatus === status 
                  ? 'bg-hover text-primary border border-customBorder' 
                  : 'border border-customBorder text-secondary hover:text-primary hover:bg-hover/20'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        {/* Assistant select dropdown */}
        <div className="flex items-center space-x-2">
          <span className="text-xs text-secondary font-semibold uppercase tracking-wider">Assistant:</span>
          <select
            value={filterAssistant}
            onChange={e => setFilterAssistant(e.target.value)}
            className="bg-secondary border border-customBorder rounded-lg px-3 py-1.5 text-xs text-primary focus:outline-none focus:border-purple-accent cursor-pointer"
          >
            <option value="all">All Assistants</option>
            {assistants.map(a => (
              <option key={a.id} value={a.id}>{a.assistant_name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* TWO COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        
        {/* LEFT COLUMN — JOBS LIST (60%) */}
        <div className="lg:col-span-3 flex flex-col">
          <div style={{ maxHeight: '500px', overflowY: 'auto', paddingRight: '4px' }} className="space-y-2">
            {filteredJobs.map(job => {
              let statusDotColor = 'bg-secondary';
              let statusBadgeClass = 'bg-secondary/10 text-secondary border border-customBorder';
              let isPulsing = false;

              if (job.status === 'pending') {
                statusDotColor = 'bg-warning';
                statusBadgeClass = 'bg-warning/10 text-warning border border-warning/20';
                isPulsing = true;
              } else if (job.status === 'running') {
                statusDotColor = 'bg-blue-500';
                statusBadgeClass = 'bg-blue-500/10 text-blue-400 border border-blue-500/20';
                isPulsing = true;
              } else if (job.status === 'completed') {
                statusDotColor = 'bg-success';
                statusBadgeClass = 'bg-success/10 text-success border border-success/20';
              } else if (job.status === 'failed') {
                statusDotColor = 'bg-danger';
                statusBadgeClass = 'bg-danger/10 text-danger border border-danger/20';
              }

              const isSelected = selectedJob?.id === job.id;

              return (
                <div 
                  key={job.id}
                  onClick={() => setSelectedJob(job)}
                  style={{
                    backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-card)',
                    borderColor: isSelected ? 'var(--accent)' : 'var(--border-default)',
                    borderRadius: '10px',
                    padding: '1rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  className="border flex flex-col justify-between gap-3 shadow-sm hover:border-customBorder/80"
                >
                  {/* TOP ROW */}
                  <div className="flex justify-between items-center gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`h-2 w-2 rounded-full shrink-0 ${statusDotColor} ${isPulsing ? 'indicator-pulse' : ''}`} />
                      <h4 className="text-xs font-bold text-primary truncate" style={{ fontSize: '13px' }}>
                        {job.job_title?.length > 50 ? job.job_title.substring(0, 50) + '...' : job.job_title}
                      </h4>
                    </div>
                    <span className="text-[10px] text-muted shrink-0">
                      {timeAgo(job.created_at)}
                    </span>
                  </div>

                  {/* MIDDLE ROW */}
                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted">
                    {job.assistant_name && (
                      <div 
                        className="flex items-center space-x-1.5 px-2 py-0.5 rounded border border-customBorder/60 select-none bg-input/30"
                        style={{ color: job.avatar_color || 'var(--accent-bright)', borderColor: `${job.avatar_color || '#7C3AED'}40` }}
                      >
                        <div 
                          className="h-4 w-4 rounded-full flex items-center justify-center text-white text-[8px] font-bold font-mono"
                          style={{ backgroundColor: job.avatar_color || '#7C3AED' }}
                        >
                          {job.avatar_letter || 'A'}
                        </div>
                        <span className="font-semibold">{job.assistant_name}</span>
                      </div>
                    )}

                    {job.triggered_by === 'discord' ? (
                      <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded-full font-mono text-[9px] uppercase font-bold tracking-wider flex items-center gap-1">
                        <DiscordIcon size={10} /> #discord
                      </span>
                    ) : (
                      <span className="bg-secondary px-2 py-0.5 rounded-full font-mono text-[9px] uppercase font-bold tracking-wider text-secondary">
                        {job.triggered_by || 'system'}
                      </span>
                    )}

                    {job.job_type && (
                      <span className="bg-input border border-customBorder/50 px-2 py-0.5 rounded text-[9px] uppercase font-mono">
                        {job.job_type}
                      </span>
                    )}
                  </div>

                  {/* BOTTOM ROW */}
                  <div className="flex items-center gap-4 text-[10px] text-muted border-t border-customBorder/60 pt-2 mt-1">
                    <span className="flex items-center gap-1">
                      ⏱ {job.execution_time_ms ? (Number(job.execution_time_ms)/1000).toFixed(1) + 's' : 'N/A'}
                    </span>
                    <span className="flex items-center gap-1">
                      📊 {job.token_estimate ? Number(job.token_estimate).toLocaleString() : '—'} tokens
                    </span>
                    <span className="flex items-center gap-1 font-mono text-primary font-bold">
                      💰 ${job.token_estimate ? ((Number(job.token_estimate)/1000000)*0.30).toFixed(6) : '0.000000'}
                    </span>
                  </div>
                </div>
              );
            })}

            {filteredJobs.length === 0 && (
              <div className="bg-card border border-customBorder rounded-xl p-12 text-center text-secondary">
                <Bot className="h-8 w-8 mx-auto text-muted mb-2 animate-bounce" />
                <p className="text-sm font-semibold text-primary">No agent jobs yet</p>
                <p className="text-xs text-muted mt-1">Jobs will appear here when assistants route tasks through OpenClaw.</p>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN — DETAIL PANEL (40%) */}
        <div className="lg:col-span-2 flex flex-col">
          {!selectedJob ? (
            <div className="flex-1 bg-card border border-customBorder rounded-xl p-8 flex flex-col items-center justify-center text-center min-h-[300px] lg:h-full">
              <Bot className="h-8 w-8 text-secondary opacity-30 mb-2" />
              <p className="text-sm text-secondary font-semibold">Select a job to view details</p>
            </div>
          ) : (
            <div 
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-default)',
                borderRadius: '10px',
                padding: '1.25rem',
                height: '100%'
              }}
              className="flex flex-col justify-between space-y-4"
            >
              {/* HEADER */}
              <div className="flex justify-between items-start gap-2 border-b border-customBorder/60 pb-3">
                <div className="text-left space-y-1.5 min-w-0">
                  <span className={`text-[9px] uppercase font-mono font-bold px-2 py-0.5 rounded border ${
                    selectedJob.status === 'completed' 
                      ? 'bg-success/10 text-success border-success/20' 
                      : selectedJob.status === 'failed' 
                        ? 'bg-danger/10 text-danger border-danger/20' 
                        : selectedJob.status === 'running'
                          ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                          : 'bg-warning/10 text-warning border-warning/20'
                  }`}>
                    {selectedJob.status}
                  </span>
                  <h3 style={{ fontFamily: 'Syne, sans-serif', fontSize: '16px', fontWeight: 'bold' }} className="text-primary leading-snug truncate-none break-words">
                    {selectedJob.job_title}
                  </h3>
                </div>
                <button 
                  onClick={() => setSelectedJob(null)}
                  style={{ background: 'none', border: 'none' }}
                  className="text-secondary hover:text-primary cursor-pointer p-1 shrink-0"
                >
                  <XCircle size={18} />
                </button>
              </div>

              {/* EXECUTION DETAILS */}
              <div className="text-left space-y-3">
                <span className="text-[10px] uppercase font-bold text-muted tracking-wider block">Execution Details</span>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-secondary">Assistant</span>
                    {selectedJob.assistant_name ? (
                      <div className="flex items-center gap-1.5">
                        <div 
                          className="h-4 w-4 rounded-full flex items-center justify-center text-white text-[8px] font-bold font-mono"
                          style={{ backgroundColor: selectedJob.avatar_color || '#7C3AED' }}
                        >
                          {selectedJob.avatar_letter || 'A'}
                        </div>
                        <span className="font-semibold text-primary">{selectedJob.assistant_name}</span>
                      </div>
                    ) : (
                      <span className="text-primary font-semibold">—</span>
                    )}
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-secondary">Triggered By</span>
                    <span className="text-primary font-semibold">
                      {selectedJob.triggered_by_user || 'system'} <span className="text-secondary font-normal">via</span> {selectedJob.triggered_by || 'API'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-secondary">Duration</span>
                    <span className="text-primary font-semibold font-mono">
                      {selectedJob.execution_time_ms ? `${selectedJob.execution_time_ms}ms` : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-secondary">Token Estimate</span>
                    <span className="text-primary font-semibold">
                      {selectedJob.token_estimate ? `${Number(selectedJob.token_estimate).toLocaleString()} tokens` : '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* JOB DESCRIPTION */}
              <div className="text-left space-y-1.5 border-t border-customBorder/60 pt-3">
                <span className="text-[10px] uppercase font-bold text-muted tracking-wider block">Job Description</span>
                <p className="text-secondary leading-relaxed break-words font-mono" style={{ fontSize: '11px' }}>
                  {selectedJob.job_detail || 'No detailed log details provided.'}
                </p>
              </div>

              {/* RESULT SUMMARY */}
              {selectedJob.result_summary && (
                <div className="text-left space-y-1.5 border-t border-customBorder/60 pt-3">
                  <span className="text-[10px] uppercase font-bold text-muted tracking-wider block">Result</span>
                  <div 
                    style={{
                      backgroundColor: selectedJob.status === 'failed' ? 'var(--danger-soft)' : 'var(--success-soft)',
                      border: `1px solid ${selectedJob.status === 'failed' ? 'rgba(239,68,68,0.2)' : 'rgba(16,185,129,0.2)'}`,
                      borderRadius: '8px',
                      padding: '10px'
                    }}
                  >
                    <p style={{ fontSize: '12px' }} className="text-primary leading-normal break-words font-mono">
                      {selectedJob.result_summary}
                    </p>
                  </div>
                </div>
              )}

              {/* EXECUTION TIMELINE */}
              <div className="mt-auto border-t border-customBorder/60 pt-3">
                <span className="text-[10px] uppercase font-bold text-muted tracking-wider block text-left mb-3">Execution Timeline</span>
                <div className="flex items-center justify-between px-2 text-center">
                  {/* Step 1: Received */}
                  <div className="flex flex-col items-center">
                    <CheckCircle2 size={16} className="text-success" />
                    <span className="text-[9px] text-secondary mt-1 font-semibold">Received</span>
                  </div>

                  {/* Line 1 */}
                  <div className="flex-1 h-0.5 mx-1 bg-success" />

                  {/* Step 2: Processing */}
                  <div className="flex flex-col items-center">
                    {selectedJob.status === 'completed' || selectedJob.status === 'failed' ? (
                      <CheckCircle2 size={16} className="text-success" />
                    ) : selectedJob.status === 'running' ? (
                      <Loader2 size={16} className="text-blue-500 animate-spin" />
                    ) : (
                      <Clock size={16} className="text-warning" />
                    )}
                    <span className="text-[9px] text-secondary mt-1 font-semibold">Processing</span>
                  </div>

                  {/* Line 2 */}
                  <div className={`flex-1 h-0.5 mx-1 ${
                    selectedJob.status === 'completed' || selectedJob.status === 'failed' 
                      ? 'bg-success' 
                      : selectedJob.status === 'running' 
                        ? 'bg-blue-500' 
                        : 'bg-customBorder'
                  }`} />

                  {/* Step 3: End State */}
                  <div className="flex flex-col items-center">
                    {selectedJob.status === 'completed' ? (
                      <CheckCircle2 size={16} className="text-success" />
                    ) : selectedJob.status === 'failed' ? (
                      <XCircle size={16} className="text-danger" />
                    ) : (
                      <AlertCircle size={16} className="text-muted" />
                    )}
                    <span className="text-[9px] text-secondary mt-1 font-semibold">
                      {selectedJob.status === 'failed' ? 'Failed' : selectedJob.status === 'completed' ? 'Completed' : 'Pending'}
                    </span>
                  </div>
                </div>

                {/* Duration bar */}
                {Number(selectedJob.execution_time_ms) > 0 && (
                  <div className="mt-4 text-left">
                    <div className="flex justify-between items-center text-[9px] text-secondary mb-1">
                      <span>Execution Duration</span>
                      <span className="font-mono">{selectedJob.execution_time_ms}ms</span>
                    </div>
                    <div style={{ width: '100%', height: '6px', backgroundColor: 'var(--bg-input)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{
                        width: `${Math.min(100, (Number(selectedJob.execution_time_ms) / 3000) * 100)}%`,
                        height: '100%',
                        backgroundColor: Number(selectedJob.execution_time_ms) < 500 ? 'var(--success)' : Number(selectedJob.execution_time_ms) < 2000 ? 'var(--warning)' : 'var(--danger)'
                      }} />
                    </div>
                  </div>
                )}
              </div>

            </div>
          )}
        </div>

      </div>
    </div>
  );
}
