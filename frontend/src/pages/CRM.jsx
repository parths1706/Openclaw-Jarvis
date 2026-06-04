import React, { useState } from 'react';
import { MessageSquare, FileText, Settings, Rocket, CheckCircle, Circle, Briefcase } from 'lucide-react';

const CRM = () => {
  const [showComingSoon, setShowComingSoon] = useState(false);

  const checklist = [
    { label: 'Discovery interview completed', done: true },
    { label: 'Contract signed', done: true },
    { label: 'Discord server configured', done: true },
    { label: 'Friday (HR) assistant deployed', done: true },
    { label: 'Neo (Accounting) assistant', done: false }
  ];
  const progressPercent = Math.round(
    (checklist.filter(i => i.done).length / checklist.length) * 100
  );
  return (
    <div className="space-y-8 animate-fade-in pb-10 text-primary">
      <style>{`
        @keyframes spin { 
          from { transform: rotate(0deg); } 
          to { transform: rotate(360deg); } 
        }
        .animate-spin-custom {
          animation: spin 4s linear infinite;
        }
      `}</style>

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-customBorder/40">
        <div>
          <h2 className="text-xl font-bold text-primary tracking-wide">CRM — Client Pipeline</h2>
          <p className="text-xs text-secondary mt-1">Track client onboarding from first contact to live deployment</p>
        </div>
      </div>

      {/* PIPELINE STAGES HEADER */}
      <div className="bg-card border border-customBorder rounded-xl p-6 shadow-lg">
        <div className="flex items-center justify-between relative max-w-4xl mx-auto px-4">
          
          {/* Stage 1: Interview */}
          <div className="flex flex-col items-center z-10">
            <div className="h-10 w-10 rounded-full bg-success/15 border-2 border-success flex items-center justify-center text-success mb-2 font-bold shadow-md shadow-success/10">
              <CheckCircle className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-bold text-primary">Interview</span>
            <span className="text-[9px] text-success font-bold mt-0.5">Completed</span>
          </div>

          {/* Connection Line 1 to 2 */}
          <div className="flex-1 h-[2px] bg-success mx-2"></div>

          {/* Stage 2: Contract Signed */}
          <div className="flex flex-col items-center z-10">
            <div className="h-10 w-10 rounded-full bg-success/15 border-2 border-success flex items-center justify-center text-success mb-2 font-bold shadow-md shadow-success/10">
              <CheckCircle className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-bold text-primary">Contract Signed</span>
            <span className="text-[9px] text-success font-bold mt-0.5">Completed</span>
          </div>

          {/* Connection Line 2 to 3 */}
          <div className="flex-1 h-[2px] bg-success mx-2"></div>

          {/* Stage 3: Implementation */}
          <div className="flex flex-col items-center z-10">
            <div className="h-10 w-10 rounded-full bg-purple-accent/20 border-2 border-purple-accent flex items-center justify-center text-purple-light mb-2 font-bold shadow-lg shadow-purple-accent/15">
              <Settings className="h-5 w-5 animate-spin-custom" />
            </div>
            <span className="text-[11px] font-bold text-purple-light">Implementation</span>
            <span className="text-[9px] text-purple-light font-bold mt-0.5">In Progress</span>
          </div>

          {/* Connection Line 3 to 4 */}
          <div className="flex-1 h-[2px] border-t-2 border-dashed border-customBorder mx-2"></div>

          {/* Stage 4: Live Deployment */}
          <div className="flex flex-col items-center z-10">
            <div className="h-10 w-10 rounded-full bg-input border-2 border-customBorder flex items-center justify-center text-muted mb-2 font-bold">
              <Rocket className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-bold text-muted">Live Deployment</span>
            <span className="text-[9px] text-muted font-bold mt-0.5">Pending</span>
          </div>

        </div>
      </div>

      {/* ACTIVE CLIENT CARD */}
      <div className="bg-card border-2 border-purple-accent rounded-xl p-6 shadow-xl space-y-6">
        
        {/* Top Row */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="h-11 w-11 rounded-full bg-purple-accent flex items-center justify-center text-white text-sm font-bold font-mono shadow-md shadow-purple-accent/25">
              SV
            </div>
            <div>
              <h3 className="text-base font-bold text-primary leading-tight">Schilder Vertriest BV</h3>
              <p className="text-xs text-secondary font-medium mt-0.5">OFF-2026-0005 · Growth Plan</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold px-3 py-1.5 bg-card border border-purple-accent text-purple-light rounded-full">
              Week 3 of 8
            </span>
            <span className="text-[10px] font-bold px-3 py-1.5 bg-purple-accent text-white rounded-full shadow-md shadow-purple-accent/20">
              Implementation
            </span>
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-customBorder w-full"></div>

        {/* Two Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* Left Column: Active Assistants */}
          <div className="space-y-4 text-left">
            <h4 className="text-[10px] font-bold text-muted uppercase tracking-wider">Active Assistants</h4>
            
            <div className="space-y-3">
              {/* Friday */}
              <div className="flex items-center justify-between p-3.5 bg-secondary/20 border border-customBorder rounded-lg">
                <div className="flex items-center space-x-3">
                  <span className="h-2 w-2 rounded-full bg-success"></span>
                  <div className="h-7 w-7 rounded-full bg-success flex items-center justify-center text-white font-bold text-xs font-mono">
                    F
                  </div>
                  <div>
                    <span className="text-sm font-bold text-primary block">Friday</span>
                    <span className="text-[11px] text-muted block">HR Coordinator</span>
                  </div>
                </div>
                <span className="text-[9px] font-bold px-2 py-0.5 bg-success/10 border border-success/30 text-success rounded">
                  ● Live
                </span>
              </div>

              {/* Neo */}
              <div className="flex items-center justify-between p-3.5 bg-secondary/20 border border-customBorder rounded-lg">
                <div className="flex items-center space-x-3">
                  <span className="h-2 w-2 rounded-full bg-purple-accent"></span>
                  <div className="h-7 w-7 rounded-full bg-purple-accent flex items-center justify-center text-white font-bold text-xs font-mono">
                    N
                  </div>
                  <div>
                    <span className="text-sm font-bold text-primary block">Neo</span>
                    <span className="text-[11px] text-muted block">Accountancy Specialist</span>
                  </div>
                </div>
                <span className="text-[9px] font-bold px-2 py-0.5 bg-warning/10 border border-warning/30 text-warning rounded">
                  ⚙ Configuring
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Implementation Checklist */}
          <div className="space-y-4 text-left">
            <h4 className="text-[10px] font-bold text-muted uppercase tracking-wider">Checklist</h4>
            
            <div className="space-y-2.5 text-xs text-secondary font-medium">
              {checklist.map((item, idx) => (
                <div key={idx} className="flex items-center space-x-2.5">
                  {item.done ? (
                    <CheckCircle className="h-4 w-4 text-success shrink-0" />
                  ) : (
                    <Circle className="h-4 w-4 text-muted shrink-0" />
                  )}
                  <span className={item.done ? '' : 'text-warning'}>
                    {item.label}{!item.done && ' — In Progress'}
                  </span>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Divider */}
        <div className="border-t border-customBorder w-full"></div>

        {/* Bottom Progress Row */}
        <div className="space-y-2">
          <div className="flex justify-between items-center text-xs font-semibold">
            <span className="text-muted">Implementation Progress</span>
            <span className="text-primary">{progressPercent}%</span>
          </div>
          <div className="w-full bg-input rounded-full h-2 overflow-hidden border border-customBorder/40">
            <div 
              className="h-full rounded-full bg-gradient-to-r from-purple-accent to-success transition-all duration-700 ease-out" 
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>
          <div className="flex justify-end text-[10px] text-muted">
            <span>Estimated completion: June 15, 2026</span>
          </div>
        </div>

      </div>

      {/* PIPELINE OVERVIEW ROW */}
      <div className="space-y-3 text-left">
        <h4 className="text-xs font-bold text-muted uppercase tracking-wider">Pipeline Overview</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          
          {/* Interview */}
          <div className="bg-card border border-customBorder rounded-xl p-4 text-center">
            <span className="text-[11px] text-muted block uppercase font-bold">Interview</span>
            <span className="text-2xl font-bold text-primary block mt-1">0</span>
            <span className="text-[9px] text-muted block mt-1">No clients</span>
          </div>

          {/* Contract */}
          <div className="bg-card border border-customBorder rounded-xl p-4 text-center">
            <span className="text-[11px] text-muted block uppercase font-bold">Contract</span>
            <span className="text-2xl font-bold text-primary block mt-1">0</span>
            <span className="text-[9px] text-muted block mt-1">No clients</span>
          </div>

          {/* Implementation */}
          <div className="bg-card border-2 border-purple-accent rounded-xl p-4 text-center shadow-lg shadow-purple-accent/5">
            <span className="text-[11px] text-purple-light block uppercase font-bold">Implementation</span>
            <span className="text-2xl font-bold text-primary block mt-1">1</span>
            <span className="text-[9px] text-purple-light font-bold block mt-1">Active deployment</span>
          </div>

          {/* Live */}
          <div className="bg-card border border-customBorder rounded-xl p-4 text-center">
            <span className="text-[11px] text-muted block uppercase font-bold">Live</span>
            <span className="text-2xl font-bold text-primary block mt-1">0</span>
            <span className="text-[9px] text-muted block mt-1">No clients</span>
          </div>

        </div>
      </div>

      {/* BOTTOM ACTION ROW */}
      <div className="flex justify-end gap-3 pt-2">
        <button 
          onClick={() => console.log('Export pipeline clicked')}
          className="bg-transparent border border-customBorder hover:bg-hover text-secondary hover:text-primary text-xs font-bold py-2.5 px-6 rounded-lg transition-colors cursor-pointer"
        >
          Export Pipeline Report
        </button>
        <button 
          onClick={() => {
            setShowComingSoon(true);
            setTimeout(() => setShowComingSoon(false), 3000);
          }}
          className="bg-purple-accent hover:bg-purple-light text-white text-xs font-bold py-2.5 px-6 rounded-lg transition-colors cursor-pointer shadow-md border-none"
        >
          + Onboard New Client
        </button>
      </div>

      {showComingSoon && (
        <div className="flex justify-end mt-3 animate-fade-in">
          <div className="bg-card border border-customBorder rounded-lg p-3 text-left max-w-md shadow-lg">
            <p className="font-medium text-secondary text-xs">
              Client onboarding form coming soon. Connect with your manager to add new clients.
            </p>
          </div>
        </div>
      )}

    </div>
  );
};

export default CRM;
