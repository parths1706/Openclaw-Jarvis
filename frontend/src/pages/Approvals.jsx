import React, { useState, useEffect } from 'react';
import { 
  Check, 
  X, 
  Loader2, 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  Clock,
  Calendar,
  DollarSign,
  FileText,
  User,
  Inbox,
  Trash2
} from 'lucide-react';
import { formatISTDateTime } from '../utils/date';

const avatarColors = [
  'bg-emerald-600',
  'bg-blue-600',
  'bg-indigo-600',
  'bg-amber-600',
  'bg-rose-600',
  'bg-cyan-600'
];

const getAvatarBg = (name = '') => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const idx = Math.abs(hash) % avatarColors.length;
  return avatarColors[idx];
};

const requestTypeColors = {
  leave: 'badge-type-leave',
  expense: 'badge-type-expense',
  document: 'badge-type-document',
  overtime: 'badge-type-overtime',
  other: 'badge-type-other'
};

const requestTypeIcons = {
  leave: Calendar,
  expense: DollarSign,
  document: FileText,
  overtime: Clock,
  other: User
};

export default function Approvals() {
  const [approvals, setApprovals] = useState([]);
  const [filter, setFilter] = useState('pending');
  const [actioning, setActioning] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [toast, setToast] = useState(null); // { type: 'success' | 'error', text }

  const fetchApprovals = async (statusFilter = filter) => {
    try {
      const res = await fetch(`http://localhost:5000/api/approvals?status=${statusFilter}`);
      const json = await res.json();
      if (json.success) {
        setApprovals(json.data || []);
      }

      // Always fetch pending count separately for badge
      const countRes = await fetch('http://localhost:5000/api/approvals?status=pending');
      const countJson = await countRes.json();
      if (countJson.success) {
        setPendingCount(countJson.data?.length || 0);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApprovals();
  }, [filter]);

  const handleAction = async (id, action) => {
    setActioning(id);
    setToast(null);
    try {
      const res = await fetch(`http://localhost:5000/api/approvals/${id}/action`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          actioned_by: 'Admin Manager'
        })
      });
      const json = await res.json();
      if (json.success) {
        setToast({
          type: action === 'approved' ? 'success' : 'error',
          text: action === 'approved' 
            ? 'Approved — Discord notification pending' 
            : 'Rejected — Discord notification pending'
        });
        fetchApprovals();
        
        setTimeout(() => {
          setToast(null);
        }, 3000);
      }
    } catch (err) {
      console.error(err);
      setToast({ type: 'error', text: 'Failed to action request' });
    } finally {
      setActioning(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this approval request? This action cannot be undone and will revert any associated leave balance deductions.")) {
      return;
    }
    
    setActioning(id);
    setToast(null);
    try {
      const res = await fetch(`http://localhost:5000/api/approvals/${id}`, {
        method: 'DELETE'
      });
      const json = await res.json();
      if (json.success) {
        setToast({
          type: 'success',
          text: 'Request deleted successfully — balances reverted if applicable'
        });
        fetchApprovals();
        
        setTimeout(() => {
          setToast(null);
        }, 3000);
      } else {
        setToast({ type: 'error', text: json.message || 'Failed to delete request' });
      }
    } catch (err) {
      console.error(err);
      setToast({ type: 'error', text: 'Failed to delete request' });
    } finally {
      setActioning(null);
    }
  };

  // Stats computation
  const totalCount = approvals.length;
  const approvedToday = approvals.filter(a => a.status === 'approved').length; // Mock simplified
  const rejectedToday = approvals.filter(a => a.status === 'rejected').length;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-[#7C3AED] mb-4" />
          <p className="text-secondary text-sm">Loading approvals queue...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-primary text-left">
      {/* HEADER */}
      <div className="bg-card p-6 rounded-xl border border-customBorder">
        <h2 className="text-xl font-bold text-primary tracking-wide">Approvals</h2>
        <p className="text-xs text-muted mt-1">Review and action employee requests from your AI assistants</p>
      </div>

      {/* FILTER TABS */}
      <div className="border-b border-customBorder/60 flex gap-6 text-xs font-bold uppercase tracking-wider select-none">
        {[
          { key: 'pending', label: 'Pending' },
          { key: 'approved', label: 'Approved' },
          { key: 'rejected', label: 'Rejected' },
          { key: 'all', label: 'All' }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => {
              setLoading(true);
              setFilter(tab.key);
            }}
            className={`pb-3 transition-all relative cursor-pointer ${
              filter === tab.key 
                ? 'border-b-2 border-purple-accent text-primary' 
                : 'text-secondary hover:text-primary'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <span>{tab.label}</span>
              {tab.key === 'pending' && pendingCount > 0 && (
                <span className="h-4.5 min-w-4.5 px-1 bg-[#DC2626] text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {pendingCount}
                </span>
              )}
            </div>
          </button>
        ))}
      </div>

      {/* STATS ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Pending Requests', val: pendingCount, icon: Clock, color: 'text-warning' },
          { label: 'Approved Today', val: approvedToday, icon: CheckCircle, color: 'text-success' },
          { label: 'Rejected Today', val: rejectedToday, icon: XCircle, color: 'text-danger' }
        ].map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div key={idx} className="bg-card border border-customBorder p-5 rounded-xl shadow flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-muted tracking-wider block">{stat.label}</span>
                <span className={`text-xl font-bold mt-1 block ${stat.color}`}>{stat.val}</span>
              </div>
              <Icon className={`h-5 w-5 ${stat.color} opacity-40`} />
            </div>
          );
        })}
      </div>

      {/* LIST */}
      <div className="space-y-4">
        {approvals.map(approval => {
          const typeColor = requestTypeColors[approval.request_type] || 'bg-slate-700';
          const TypeIcon = requestTypeIcons[approval.request_type] || User;
          const bgAvatar = getAvatarBg(approval.employee_name);

          let leftBorderColor = 'border-l-[#F59E0B]';
          if (approval.status === 'approved') leftBorderColor = 'border-l-[#059669]';
          if (approval.status === 'rejected') leftBorderColor = 'border-l-[#DC2626]';

          return (
            <div 
              key={approval.id}
              className={`bg-card border-y border-r border-customBorder border-l-4 ${leftBorderColor} rounded-xl p-5 shadow flex flex-col gap-4 text-left`}
            >
              {/* TOP HEADER */}
              <div className="flex justify-between items-start gap-4">
                <div className="flex items-center space-x-3.5">
                  <div className={`h-10 w-10 rounded-full flex items-center justify-center text-white font-bold text-sm ${bgAvatar} shadow`}>
                    {approval.employee_name?.[0]?.toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-primary">{approval.employee_name}</h3>
                    <span className="text-[10px] text-muted block mt-0.5">{approval.employee_discord_id}</span>
                  </div>
                </div>
                
                <div className="flex gap-2">
                  <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${typeColor}`}>
                    <TypeIcon className="h-3 w-3" /> {approval.request_type}
                  </span>
                  <span className={`text-[9px] uppercase font-bold px-2.5 py-0.5 rounded-full border ${
                    approval.status === 'pending'
                      ? 'bg-warning/10 text-warning border-warning/20'
                      : approval.status === 'approved'
                      ? 'bg-success/10 text-success border-success/20'
                      : 'bg-danger/10 text-danger border-danger/20'
                  }`}>
                    {approval.status}
                  </span>
                </div>
              </div>

              {/* MIDDLE DETAIL */}
              <div className="space-y-3.5">
                <p className="text-xs text-primary leading-relaxed whitespace-pre-wrap select-text">
                  {approval.request_detail}
                </p>
                <div className="flex flex-wrap items-center gap-2.5 text-[10px] text-muted">
                  {approval.assistant_name && (
                    <span 
                      className="px-2 py-0.5 rounded border select-none font-bold"
                      style={{ color: approval.avatar_color, borderColor: `${approval.avatar_color}40`, backgroundColor: `${approval.avatar_color}08` }}
                    >
                      {approval.assistant_name}
                    </span>
                  )}
                  {approval.discord_channel && (
                    <span className="font-mono">{approval.discord_channel}</span>
                  )}
                  <span>•</span>
                  <span>{formatISTDateTime(approval.created_at)}</span>
                </div>
              </div>

              {/* BOTTOM ACTIONS */}
              {approval.status === 'pending' && (
                <div className="border-t border-customBorder/60 pt-4 flex justify-between items-center">
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAction(approval.id, 'approved')}
                      disabled={actioning === approval.id}
                      className="flex items-center gap-1 bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-xs font-bold py-1.5 px-4 rounded-lg cursor-pointer transition-colors shadow"
                    >
                      {actioning === approval.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      Approve
                    </button>
                    <button
                      onClick={() => handleAction(approval.id, 'rejected')}
                      disabled={actioning === approval.id}
                      className="flex items-center gap-1 bg-transparent border border-[#DC2626] hover:bg-[#DC2626]/10 text-[#EF4444] text-xs font-bold py-1.5 px-4 rounded-lg cursor-pointer transition-colors"
                    >
                      {actioning === approval.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                      Reject
                    </button>
                  </div>
                  <button
                    onClick={() => handleDelete(approval.id)}
                    disabled={actioning === approval.id}
                    className="flex items-center gap-1 bg-transparent hover:bg-red-500/10 text-red-500 hover:text-red-600 text-xs font-bold py-1.5 px-3 rounded-lg cursor-pointer transition-colors"
                    title="Delete Request"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              )}

              {/* ACTIONED FOOTER */}
              {approval.status !== 'pending' && (
                <div className="border-t border-customBorder/60 pt-3 flex justify-between items-center text-[11px] text-[#94A3B8] italic">
                  <span>✓ Actioned by {approval.actioned_by || 'Admin'} on {formatISTDateTime(approval.actioned_at)}</span>
                  <button
                    onClick={() => handleDelete(approval.id)}
                    disabled={actioning === approval.id}
                    className="flex items-center gap-1 bg-transparent hover:bg-red-500/10 text-red-400 hover:text-red-500 text-[10px] font-bold py-1 px-2.5 rounded transition-colors cursor-pointer not-italic shadow-none"
                    title="Delete Request"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {approvals.length === 0 && (
          <div className="bg-card border border-customBorder rounded-xl p-12 text-center text-secondary">
            <Inbox className="h-8 w-8 mx-auto text-muted mb-2 animate-bounce" />
            <p className="text-sm font-semibold">No approvals found</p>
            <p className="text-xs text-muted mt-1">Pending requests from employee channels will display here.</p>
          </div>
        )}
      </div>

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div className={`fixed bottom-5 right-5 z-[9999] p-4 rounded-lg shadow-2xl border flex items-center gap-2.5 animate-slide-in text-xs font-bold ${
          toast.type === 'success'
            ? 'bg-[#059669]/10 border-[#059669]/20 text-[#34D399]'
            : 'bg-[#DC2626]/10 border-[#DC2626]/20 text-[#F87171]'
        }`}>
          {toast.type === 'success' ? <CheckCircle className="h-4.5 w-4.5" /> : <XCircle className="h-4.5 w-4.5" />}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
