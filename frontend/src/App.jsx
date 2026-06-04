import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import { Hammer, Wrench, Sparkles, Cpu } from 'lucide-react';

// Import Pages
import Dashboard from './pages/Dashboard';
import Assistants from './pages/Assistants';
import Training from './pages/Training';
import Billing from './pages/Billing';
import Communications from './pages/Communications';
import CRM from './pages/CRM';
import Audit from './pages/Audit';
import Skills from './pages/Skills';
import Integrations from './pages/Integrations';
import Agents from './pages/Agents';
import OpenClaw from './pages/OpenClaw';
import Approvals from './pages/Approvals';
import Employees from './pages/Employees';

// Export ThemeContext
export const ThemeContext = React.createContext({
  theme: 'dark',
  setTheme: () => {}
});

// General Stub Page for unconfigured routes
const StubPage = ({ title }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6 space-y-6 select-none animate-fade-in text-primary">
      {/* Premium Under Construction Animation */}
      <div className="relative flex items-center justify-center">
        {/* Animated outer glowing ring */}
        <div className="absolute h-24 w-24 rounded-full border-2 border-dashed border-purple-accent/40 animate-spin-slow" />
        
        {/* Animated inner glowing circle with ambient shadow */}
        <div className="absolute h-20 w-20 rounded-full bg-purple-accent/10 border border-purple-accent/20 animate-pulse" />
        
        {/* Main Icon Container */}
        <div className="relative h-16 w-16 rounded-full bg-card border border-customBorder flex items-center justify-center shadow-lg">
          <div className="relative">
            {/* Spinning/wobbling tools icon */}
            <Hammer className="h-7 w-7 text-purple-accent animate-bounce" />
            <Wrench className="h-4.5 w-4.5 text-purple-light absolute -top-1 -right-2 animate-spin-slow" />
          </div>
        </div>

        {/* Small floating sparkles */}
        <Sparkles className="h-4 w-4 text-purple-light absolute top-0 -left-6 animate-pulse" />
        <Cpu className="h-4.5 w-4.5 text-purple-accent absolute bottom-0 -right-6 animate-bounce" />
      </div>

      <div className="space-y-2 max-w-md">
        {/* Under Construction Badge */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-accent/10 border border-purple-accent/20 text-purple-light text-[10px] uppercase font-bold tracking-wider mx-auto">
          <span className="h-1.5 w-1.5 rounded-full bg-purple-accent animate-pulse" />
          Under Construction
        </div>

        <h2 className="text-xl font-bold text-primary tracking-wide pt-1">{title}</h2>
        
        <p className="text-xs text-secondary max-w-sm mx-auto leading-relaxed">
          This system administrative module is currently being built. The corresponding API endpoints and action pipelines will be activated in the next integration cycle.
        </p>
      </div>

      {/* Sleek Infinite Progress bar */}
      <div className="w-48 h-1.5 bg-input border border-customBorder rounded-full overflow-hidden relative">
        <div className="absolute top-0 bottom-0 left-0 bg-gradient-to-r from-purple-accent to-purple-light rounded-full w-24" 
             style={{
               animation: 'progress-infinite 2s infinite ease-in-out'
             }}
        />
      </div>

      <style>{`
        @keyframes progress-infinite {
          0% { left: -50%; }
          100% { left: 100%; }
        }
      `}</style>
    </div>
  );
};

// Layout Wrapper to dynamically resolve TopBar title
const AppLayout = ({ children }) => {
  const location = useLocation();
  const [backendOnline, setBackendOnline] = useState(true);

  const checkHealth = () => {
    fetch('http://localhost:5000/health')
      .then(r => r.json())
      .then(() => setBackendOnline(true))
      .catch(() => setBackendOnline(false));
  };

  useEffect(() => {
    checkHealth();
  }, []);

  // Mapping paths to titles
  const pathTitles = {
    '/': 'Jarvis AI Dashboard',
    '/agents': 'Platform Agents List',
    '/skills': 'Custom Skills Directory',
    '/integrations': 'Platform Integrations',
    '/assistants': 'Configure Assistants',
    '/openclaw': 'OpenClaw Engine Settings',
    '/approvals': 'Action & Execution Approvals',
    '/training': 'LLM Training Rules',
    '/billing': 'Billing & Financial Ledger',
    '/invoices': 'Client Invoices Log',
    '/reporting': 'Financial Performance Reporting',
    '/roles': 'Roles & Global Permissions',
    '/users': 'Platform System Users',
    '/tenants': 'Multi-Tenant Accounts',
    '/platform-agents': 'Global Core Agents',
    '/openclaw-instances': 'OpenClaw Deployment Nodes',
    '/audit': 'Security Audit Trails',
    '/comms': 'Communication Portals',
    '/crm': 'CRM & Client Estimates',
    '/employees': 'Employee Management Portal',
  };

  const title = pathTitles[location.pathname] || 'AI Platform';

  return (
    <div className="min-h-screen bg-primary text-primary flex flex-col">
      {!backendOnline && (
        <div style={{ backgroundColor: '#7f1d1d', color: '#fca5a5', padding: '0.5rem 1.5rem', fontSize: '13px' }} className="flex justify-between items-center w-full z-[9999] text-left">
          <span>Backend server offline — start with: <code>cd ai-platform-backend && npm run dev</code></span>
          <button 
            onClick={checkHealth}
            className="bg-[#b91c1c] hover:bg-[#991b1b] text-white px-3 py-1 rounded text-xs cursor-pointer font-semibold transition-all"
          >
            Retry
          </button>
        </div>
      )}
      <div className="flex-1 flex">
        {/* Sidebar - Fixed (200px) */}
        <Sidebar />

        {/* Main Container */}
        <div className="flex-1 ml-[200px] flex flex-col min-h-screen">
          {/* TopBar - Fixed (64px) */}
          <TopBar title={title} />

          {/* Dynamic Page Content */}
          <main className="flex-1 mt-[64px] p-6 overflow-y-auto">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
};

function App() {
  // Theme system
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('jarvis-theme') || 'dark';
    } catch { 
      return 'dark'; 
    }
  });

  const applyTheme = (t) => {
    const root = document.documentElement;
    if (t === 'auto') {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.setAttribute('data-theme', isDark ? 'dark' : 'light');
    } else {
      root.setAttribute('data-theme', t);
    }
  };

  useEffect(() => {
    applyTheme(theme);
    try { 
      localStorage.setItem('jarvis-theme', theme); 
    } catch {}
    
    if (theme === 'auto') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => applyTheme('auto');
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <Router>
        <AppLayout>
          <Routes>
            {/* Main Configured Routes */}
            <Route path="/" element={<Dashboard />} />
            <Route path="/assistants" element={<Assistants />} />
            <Route path="/training" element={<Training />} />
            <Route path="/billing" element={<Billing />} />
            <Route path="/comms" element={<Communications />} />
            <Route path="/crm" element={<CRM />} />

            {/* Platform & Stub Routes */}
            <Route path="/agents" element={<Agents />} />
            <Route path="/skills" element={<Skills />} />
            <Route path="/integrations" element={<Integrations />} />
            <Route path="/openclaw" element={<OpenClaw />} />
            <Route path="/approvals" element={<Approvals />} />
            <Route path="/employees" element={<Employees />} />
            <Route path="/invoices" element={<StubPage title="Client Invoices Log" />} />
            <Route path="/reporting" element={<StubPage title="Financial Performance Reporting" />} />
            <Route path="/roles" element={<StubPage title="Roles & Global Permissions" />} />
            <Route path="/users" element={<StubPage title="Platform System Users" />} />
            <Route path="/tenants" element={<StubPage title="Multi-Tenant Accounts" />} />
            <Route path="/platform-agents" element={<StubPage title="Global Core Agents" />} />
            <Route path="/openclaw-instances" element={<StubPage title="OpenClaw Deployment Nodes" />} />
            <Route path="/audit" element={<Audit />} />

            {/* Fallback */}
            <Route path="*" element={<StubPage title="Not Found" />} />
          </Routes>
        </AppLayout>
      </Router>
    </ThemeContext.Provider>
  );
}

export default App;
