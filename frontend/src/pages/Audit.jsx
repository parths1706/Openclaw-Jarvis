import React, { useState, useEffect } from 'react';
import { Shield, Clock, FileText, Cpu, AlertTriangle, CheckCircle, ArrowRight } from 'lucide-react';
import { formatISTDateTime } from '../utils/date';

const Audit = () => {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [limit, setLimit] = useState(20);
  const [offset, setOffset] = useState(0);

  const fetchAuditLogs = async () => {
    try {
      const res = await fetch(`http://localhost:5000/api/audit?limit=${limit}&offset=${offset}`);
      const json = await res.json();
      if (json.success) {
        setLogs(json.data);
        setTotal(json.total);
      }
    } catch (err) {
      console.error("Failed to load audit logs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditLogs();
  }, [offset, limit]);

  const handleNextPage = () => {
    if (offset + limit < total) {
      setOffset(prev => prev + limit);
    }
  };

  const handlePrevPage = () => {
    if (offset - limit >= 0) {
      setOffset(prev => prev - limit);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-primary animate-fade-in">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-accent mx-auto mb-4"></div>
          <p className="text-secondary text-sm font-medium">Syncing security audit trails...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in pb-10 text-primary text-left">
      {/* Header */}
      <div className="pb-4 border-b border-customBorder/40">
        <h2 className="text-xl font-bold text-primary tracking-wide flex items-center gap-2">
          <Shield className="h-5 w-5 text-purple-accent" />
          Security Audit Trails
        </h2>
        <p className="text-xs text-secondary mt-1">
          Real-time transaction logs, LLM calls token consumption audits, and PII scrubbing logs.
        </p>
      </div>

      {/* Main Logs Card */}
      <div className="bg-card border border-customBorder rounded-xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-input border-b border-customBorder text-muted font-bold uppercase tracking-wider select-none">
                <th className="py-3.5 px-5">Timestamp</th>
                <th className="py-3.5 px-4">Session ID</th>
                <th className="py-3.5 px-4 w-[25%]">Input Prompt (Scrubbed)</th>
                <th className="py-3.5 px-4 w-[30%]">Model Response</th>
                <th className="py-3.5 px-4">Tokens</th>
                <th className="py-3.5 px-4">Latency</th>
                <th className="py-3.5 px-5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-customBorder/40">
              {logs.length > 0 ? (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-hover/10 transition-colors">
                    {/* Timestamp */}
                    <td className="py-4 px-5 font-mono text-muted whitespace-nowrap">
                      {formatISTDateTime(log.created_at)}
                    </td>
                    
                    {/* Session ID */}
                    <td className="py-4 px-4 font-mono text-secondary">
                      {log.session_id ? log.session_id.substring(0, 8) : 'N/A'}
                    </td>
                    
                    {/* Input message */}
                    <td className="py-4 px-4 font-medium text-primary max-w-xs truncate" title={log.incoming_message}>
                      {log.incoming_message}
                    </td>

                    {/* Response message */}
                    <td className="py-4 px-4 text-secondary max-w-xs truncate" title={log.response_message || 'N/A'}>
                      {log.response_message || 'N/A'}
                    </td>

                    {/* Token Consumption */}
                    <td className="py-4 px-4 font-mono text-purple-light">
                      <div className="flex flex-col">
                        <span>In: {log.token_count_input || 150}</span>
                        <span>Out: {log.token_count_output || 280}</span>
                      </div>
                    </td>

                    {/* Execution Latency */}
                    <td className="py-4 px-4 font-mono text-primary">
                      {log.execution_time_ms}ms
                    </td>

                    {/* Execution Status */}
                    <td className="py-4 px-5 text-right">
                      <span className={`inline-flex items-center gap-1 text-[9px] font-bold px-2.5 py-1 rounded-full border ${
                        log.execution_status === 'success' 
                          ? 'bg-success/15 border-success/30 text-success' 
                          : 'bg-danger/15 border-danger/30 text-danger'
                      }`}>
                        {log.execution_status === 'success' ? (
                          <>
                            <CheckCircle className="h-3 w-3" />
                            SUCCESS
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="h-3 w-3" />
                            FAILED
                          </>
                        )}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-10 text-center select-none">
                    <Clock className="mx-auto h-8 w-8 text-muted mb-2" />
                    <p className="text-sm text-secondary font-medium">No audit logs logged in database yet.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {total > limit && (
          <div className="p-4 bg-input/20 border-t border-customBorder/60 flex items-center justify-between text-xs text-muted">
            <div>
              Showing <span className="font-bold text-primary">{offset + 1}</span> to{' '}
              <span className="font-bold text-primary">{Math.min(offset + limit, total)}</span> of{' '}
              <span className="font-bold text-primary">{total}</span> records
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={handlePrevPage}
                disabled={offset === 0}
                className="px-3 py-1.5 bg-secondary border border-customBorder rounded-lg hover:text-primary hover:bg-hover transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Previous
              </button>
              <button
                onClick={handleNextPage}
                disabled={offset + limit >= total}
                className="px-3 py-1.5 bg-secondary border border-customBorder rounded-lg hover:text-primary hover:bg-hover transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Audit;
