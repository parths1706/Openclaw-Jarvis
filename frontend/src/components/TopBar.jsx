import React, { useContext } from 'react';
import { ThemeContext } from '../App';

const TopBar = ({ title }) => {
  const { theme, setTheme } = useContext(ThemeContext);

  const cycleTheme = () => {
    const next = theme === 'dark' ? 'light' : theme === 'light' ? 'auto' : 'dark';
    setTheme(next);
  };

  const themeIcon = theme === 'dark' ? '🌙' : theme === 'light' ? '☀️' : '💻';
  const themeLabel = theme === 'dark' ? 'Dark' : theme === 'light' ? 'Light' : 'Auto';

  return (
    <header 
      className="fixed top-0 right-0 left-[200px] h-[64px] flex items-center justify-between px-6 z-20 select-none"
      style={{
        background: 'var(--topbar-bg)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid var(--border-subtle)'
      }}
    >
      {/* Left: Dynamic Title */}
      <div>
        {title === 'Jarvis AI Dashboard' ? (
          <div className="flex items-center gap-2.5">
            <h2 
              className="text-lg font-bold tracking-wide"
              style={{ fontFamily: "'IBM Plex Serif', Georgia, serif", color: 'var(--text-primary)' }}
            >
              Jarvis AI Dashboard
            </h2>
            <span className="text-[9px] bg-success/15 border border-success/30 text-success font-bold px-2 py-0.5 rounded-full select-none uppercase tracking-wider">
              Active
            </span>
          </div>
        ) : (
          <h2 
            className="text-lg font-bold tracking-wide"
            style={{ fontFamily: "'IBM Plex Serif', Georgia, serif", color: 'var(--text-primary)' }}
          >
            {title}
          </h2>
        )}
      </div>

      {/* Right: Status and Actions */}
      <div className="flex items-center gap-[10px]">
        {/* Theme Toggle Button */}
        <button 
          onClick={cycleTheme}
          className="flex items-center gap-1.5 cursor-pointer select-none transition-all"
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-default)',
            borderRadius: '99px',
            padding: '4px 10px',
            fontSize: '11px',
            color: 'var(--text-primary)'
          }}
        >
          <span>{themeIcon}</span>
          <span>{themeLabel}</span>
        </button>

        {/* Heartbeat Timestamp */}
        <span 
          className="font-medium"
          style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}
        >
          Last heartbeat: May 28, 2026 — 11:25
        </span>

        {/* Online Status Badge */}
        <div 
          className="flex items-center gap-2 select-none"
          style={{
            background: 'var(--success-soft)',
            border: '1px solid rgba(16,185,129,0.2)',
            padding: '3px 10px',
            borderRadius: '99px',
            fontSize: '11px',
            color: 'var(--success)'
          }}
        >
          <span className="status-dot online" />
          <span className="font-semibold">Online</span>
        </div>

        {/* Configure Button */}
        <button 
          className="btn btn-primary btn-sm"
          style={{ padding: '6px 14px', fontSize: '12px' }}
        >
          Configure
        </button>
      </div>
    </header>
  );
};

export default TopBar;
