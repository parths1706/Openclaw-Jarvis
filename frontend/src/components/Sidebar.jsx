import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Bot,
  Users,
  Zap,
  Plug,
  MessageSquare,
  Server,
  CheckSquare,
  BookOpen,
  CreditCard,
  FileText,
  BarChart2,
  Shield,
  UserCog,
  Building,
  Search,
  Briefcase
} from 'lucide-react';

const Sidebar = () => {
  const [serverOnline, setServerOnline] = useState(false);

  useEffect(() => {
    const check = () => {
      fetch('http://localhost:5000/health')
        .then(() => setServerOnline(true))
        .catch(() => setServerOnline(false));
    };
    check();
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
  }, []);

  const sections = [
    {
      title: 'AI & Automation',
      items: [
        { name: 'Jarvis AI', path: '/', icon: Bot },
        { name: 'Agents', path: '/agents', icon: Users },
        { name: 'Skills', path: '/skills', icon: Zap },
        { name: 'Integrations', path: '/integrations', icon: Plug },
        { name: 'Assistants', path: '/assistants', icon: MessageSquare },
        { name: 'OpenClaw', path: '/openclaw', icon: Server },
        { name: 'Approvals', path: '/approvals', icon: CheckSquare },
        { name: 'Training', path: '/training', icon: BookOpen },
      ],
    },
    {
      title: 'Finance',
      items: [
        { name: 'Billing', path: '/billing', icon: CreditCard },
        { name: 'CRM', icon: Briefcase, path: '/crm' },
        { name: 'Invoices', path: '/invoices', icon: FileText },
        { name: 'Reporting', path: '/reporting', icon: BarChart2 },
      ],
    },
    {
      title: 'Platform Admin',
      items: [
        { name: 'Employees', icon: Users, path: '/employees' },
        { name: 'Roles & Permissions', path: '/roles', icon: Shield },
        { name: 'Platform Users', path: '/users', icon: UserCog },
        { name: 'Tenants', path: '/tenants', icon: Building },
        { name: 'Platform Agents', path: '/platform-agents', icon: Bot },
        { name: 'OpenClaw Instances', path: '/openclaw-instances', icon: Server },
        { name: 'Audit Trail', path: '/audit', icon: Search },
      ],
    },
  ];

  return (
    <aside 
      className="fixed top-0 left-0 h-screen w-[200px] flex flex-col z-30 select-none"
      style={{
        background: 'var(--sidebar-bg)',
        borderRight: '1px solid var(--sidebar-border)',
        fontFamily: "'Inter', sans-serif"
      }}
    >
      {/* LOGO area */}
      <div className="pt-5 px-4 pb-4 flex flex-col shrink-0">
        <div className="flex items-center gap-2">
          {/* Animated gear/sparkle icon */}
          <svg 
            className="w-4 h-4 animate-spin-slow shrink-0" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="var(--accent)" 
            strokeWidth="2.5" 
            strokeLinecap="round" 
            strokeLinejoin="round"
          >
            <path d="M12 3v4M12 17v4M3 12h4M17 12h4M18.36 5.64l-2.82 2.82M8.46 15.54l-2.82 2.82M18.36 18.36l-2.82-2.82M8.46 8.46L5.64 5.64" />
          </svg>
          <span 
            className="text-[16px] font-bold tracking-wider leading-none"
            style={{ fontFamily: "'Syne', sans-serif", color: 'var(--text-primary)' }}
          >
            JARVIS
          </span>
        </div>
        <span 
          className="text-[9px] font-bold tracking-[0.15em] mt-1 text-left"
          style={{ color: 'var(--text-tertiary)' }}
        >
          AI PLATFORM
        </span>
        <div 
          className="mt-3" 
          style={{ borderBottom: '1px solid var(--border-subtle)' }}
        />
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 space-y-5 overflow-y-auto scrollbar-thin">
        {sections.map((section, idx) => {
          return (
            <div className="space-y-1" key={idx}>
              <h3 
                className="px-4 text-[9px] font-bold uppercase tracking-[0.12em] pb-1 pt-2 text-left"
                style={{ color: 'var(--text-tertiary)' }}
              >
                {section.title}
              </h3>
              <ul className="space-y-[2px]">
                {section.items.map((item, itemIdx) => {
                  const IconComponent = item.icon;
                  return (
                    <li key={itemIdx}>
                      <NavLink
                        to={item.path}
                        className={({ isActive }) =>
                          `flex items-center gap-[10px] mx-2 py-[7px] px-3 rounded-lg transition-all duration-150 cursor-pointer text-decoration-none ${
                            isActive
                              ? 'pl-[10px] border-l-2'
                              : ''
                          }`
                        }
                        style={({ isActive }) => ({
                          background: isActive ? 'var(--sidebar-item-active-bg)' : 'transparent',
                          borderLeftColor: isActive ? 'var(--sidebar-item-active-border)' : 'transparent',
                          color: isActive ? 'var(--accent-bright)' : 'var(--text-secondary)'
                        })}
                        end={item.path === '/'}
                      >
                        {({ isActive }) => (
                          <>
                            <IconComponent 
                              size={15} 
                              className="shrink-0"
                              style={{ color: isActive ? 'var(--accent-bright)' : 'var(--text-secondary)' }}
                            />
                            <span 
                              className="text-[12.5px]"
                              style={{ fontWeight: isActive ? 500 : 400 }}
                            >
                              {item.name}
                            </span>
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Health check strip at bottom */}
      <div 
        className="p-3 mt-auto flex items-center justify-between shrink-0 text-[11px]"
        style={{ borderTop: '1px solid var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2">
          <span 
            className="status-dot online" 
            style={{ 
              backgroundColor: serverOnline ? 'var(--success)' : 'var(--danger)',
              animation: serverOnline ? 'pulse-dot 2s infinite' : 'none'
            }}
          />
          <span style={{ color: serverOnline ? 'var(--text-tertiary)' : 'var(--danger)' }}>Backend</span>
        </div>
        <span 
          className="font-semibold"
          style={{ color: serverOnline ? 'var(--success)' : 'var(--danger)' }}
        >
          {serverOnline ? 'Online' : 'Offline'}
        </span>
      </div>
    </aside>
  );
};

export default Sidebar;
