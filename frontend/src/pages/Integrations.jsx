import React, { useState, useEffect } from 'react';
import { 
  MessageSquare, 
  Server, 
  Database, 
  HardDrive, 
  Zap, 
  Code, 
  Info, 
  Loader2, 
  Edit2, 
  Activity,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react';
import { formatISTDateTime } from '../utils/date';

const iconMap = {
  discord: { comp: MessageSquare, color: '#0D9488' },
  openclaw: { comp: Server, color: '#7C3AED' },
  odoo: { comp: Database, color: '#2563EB' },
  google_drive: { comp: HardDrive, color: '#D97706' },
  webhook: { comp: Zap, color: '#EA580C' },
  api: { comp: Code, color: '#16A34A' }
};

export default function Integrations() {
  const [integrations, setIntegrations] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [testing, setTesting] = useState(null);
  const [testResult, setTestResult] = useState(null); // { id, success, message }
  const [loading, setLoading] = useState(true);

  const fetchIntegrations = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/integrations');
      const json = await res.json();
      if (json.success) {
        setIntegrations(json.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIntegrations();
  }, []);

  const handleEdit = (integration) => {
    setEditingId(integration.id);
    setEditForm({ ...integration });
  };

  const handleSave = async (id) => {
    try {
      const res = await fetch(`http://localhost:5000/api/integrations/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });
      const json = await res.json();
      if (json.success) {
        setEditingId(null);
        fetchIntegrations();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleTest = async (id) => {
    setTesting(id);
    setTestResult(null);
    try {
      const res = await fetch(`http://localhost:5000/api/integrations/test/${id}`, {
        method: 'POST'
      });
      const json = await res.json();
      setTestResult({
        id,
        success: json.success,
        status: json.status,
        message: json.message
      });
      fetchIntegrations();

      setTimeout(() => {
        setTestResult(null);
      }, 4000);
    } catch (err) {
      console.error(err);
    } finally {
      setTesting(false);
    }
  };

  const getStatusBadge = (status) => {
    const defaultClasses = "flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full border";
    switch (status) {
      case 'connected':
        return (
          <span className={`${defaultClasses} bg-success/15 text-success border-success/20`}>
            <span className="w-1.5 h-1.5 bg-success rounded-full"></span> Connected
          </span>
        );
      case 'disconnected':
        return (
          <span className={`${defaultClasses} bg-danger/15 text-danger border-danger/20`}>
            <span className="w-1.5 h-1.5 bg-danger rounded-full"></span> Disconnected
          </span>
        );
      case 'pending':
        return (
          <span className={`${defaultClasses} bg-warning/15 text-warning border-warning/20`}>
            <span className="w-1.5 h-1.5 bg-warning rounded-full animate-pulse"></span> Pending
          </span>
        );
      case 'error':
        return (
          <span className={`${defaultClasses} bg-danger/15 text-danger border-danger/20`}>
            <span className="w-1.5 h-1.5 bg-danger rounded-full animate-bounce"></span> Error
          </span>
        );
      default:
        return (
          <span className={`${defaultClasses} bg-input text-secondary border-customBorder`}>
            Unknown
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-purple-accent mb-4" />
          <p className="text-secondary text-sm">Loading connection profiles...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-primary text-left">
      {/* HEADER */}
      <div className="bg-card p-6 rounded-xl border border-customBorder">
        <h2 className="text-xl font-bold text-primary tracking-wide">Integrations</h2>
        <p className="text-xs text-muted mt-1">Connect external services to your AI assistants</p>
      </div>

      {/* INFO BANNER */}
      <div className="flex items-start gap-3 bg-purple-accent/5 border border-purple-accent/30 p-4 rounded-lg">
        <Info className="h-5 w-5 text-purple-light shrink-0 mt-0.5" />
        <p className="text-xs text-secondary leading-relaxed">
          Integrations connect your assistants to external systems like Odoo or Discord. Configure the connection details below, and then enable corresponding skills for your assistants.
        </p>
      </div>

      {/* LIST */}
      <div className="space-y-4">
        {integrations.map(integration => {
          const isEditing = editingId === integration.id;
          const mapped = iconMap[integration.type] || { comp: Server, color: '#7C3AED' };
          const IconComponent = mapped.comp;

          return (
            <div 
              key={integration.id}
              className="bg-card border border-customBorder rounded-xl p-5 shadow-md space-y-4"
            >
              {/* TOP HEADER */}
              <div className="flex justify-between items-center">
                <div className="flex items-center space-x-3.5">
                  <div 
                    className="h-10 w-10 rounded-lg flex items-center justify-center shadow"
                    style={{ backgroundColor: `${mapped.color}20`, color: mapped.color }}
                  >
                    <IconComponent className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-primary">{integration.name}</h3>
                    <span className="text-[10px] uppercase font-bold text-muted tracking-wider font-mono">{integration.type}</span>
                  </div>
                </div>
                <div>{getStatusBadge(integration.status)}</div>
              </div>

              {/* BODY - VIEW MODE */}
              {!isEditing && (
                <div className="space-y-3 pt-1">
                  {integration.endpoint_url && (
                    <div className="text-xs">
                      <span className="text-muted block text-[10px] uppercase tracking-wider font-bold">Endpoint URL</span>
                      <span className="font-mono text-primary mt-0.5 block select-all bg-input border border-customBorder/30 px-2 py-1 rounded w-fit break-all">
                        {integration.endpoint_url}
                      </span>
                    </div>
                  )}
                  {integration.notes && (
                    <div className="text-xs">
                      <span className="text-muted block text-[10px] uppercase tracking-wider font-bold">Config Notes</span>
                      <p className="text-secondary italic mt-0.5 leading-relaxed">{integration.notes}</p>
                    </div>
                  )}
                  {integration.last_checked && (
                    <span className="text-[10px] text-muted block">
                      Last Connection Scan: {formatISTDateTime(integration.last_checked)}
                    </span>
                  )}

                  {/* BUTTONS VIEW MODE */}
                  <div className="flex items-center gap-2 pt-2 border-t border-customBorder/60">
                    <button
                      onClick={() => handleEdit(integration)}
                      className="flex items-center gap-1 bg-transparent border border-customBorder hover:border-purple-accent hover:bg-purple-accent/10 text-primary text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer transition-all"
                    >
                      <Edit2 className="h-3.5 w-3.5" /> Edit Profile
                    </button>
                    <button
                      onClick={() => handleTest(integration.id)}
                      disabled={testing === integration.id}
                      className="flex items-center gap-1 bg-purple-accent hover:bg-purple-light disabled:opacity-50 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg cursor-pointer transition-colors shadow border-none"
                    >
                      {testing === integration.id ? (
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

                  {/* INLINE TEST MESSAGE */}
                  {testResult && testResult.id === integration.id && (
                    <div className={`mt-2 flex items-center gap-1.5 p-2.5 rounded border text-xs font-bold ${
                      testResult.status === 'connected'
                        ? 'bg-success/15 border-success/20 text-success'
                        : testResult.status === 'pending'
                        ? 'bg-warning/15 border-warning/20 text-warning'
                        : 'bg-danger/15 border-danger/20 text-danger'
                    }`}>
                      {testResult.status === 'connected' && <CheckCircle className="h-4 w-4 shrink-0" />}
                      {testResult.status === 'pending' && <AlertCircle className="h-4 w-4 shrink-0" />}
                      {testResult.status === 'error' && <XCircle className="h-4 w-4 shrink-0" />}
                      <span>{testResult.message}</span>
                    </div>
                  )}
                </div>
              )}

              {/* BODY - EDIT MODE */}
              {isEditing && (
                <div className="space-y-4 pt-1 text-xs">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Endpoint URL</label>
                    <input 
                      type="text"
                      value={editForm.endpoint_url || ''}
                      onChange={e => setEditForm({ ...editForm, endpoint_url: e.target.value })}
                      placeholder="e.g. https://discord.com/api/webhooks/..."
                      className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">API Key / Token hint</label>
                    <input 
                      type="password"
                      value={editForm.api_key_hint || ''}
                      onChange={e => setEditForm({ ...editForm, api_key_hint: e.target.value })}
                      placeholder="Enter API key or credential hint"
                      className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Notes</label>
                    <textarea 
                      rows={2}
                      value={editForm.notes || ''}
                      onChange={e => setEditForm({ ...editForm, notes: e.target.value })}
                      placeholder="Enter connection details or instance restrictions..."
                      className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent resize-none"
                    />
                  </div>

                  <div className="flex gap-2 pt-2 border-t border-customBorder/60">
                    <button
                      onClick={() => handleSave(integration.id)}
                      className="bg-purple-accent hover:bg-purple-light text-white text-xs font-bold py-1.5 px-4 rounded-lg cursor-pointer border-none"
                    >
                      Save Configuration
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="bg-transparent border border-customBorder hover:bg-hover text-secondary hover:text-primary text-xs font-bold py-1.5 px-4 rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
