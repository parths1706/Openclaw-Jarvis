import { MessageSquare, ArrowRight } from 'lucide-react';

const Communications = () => {
  const integrations = [
    { name: 'Discord Bot', desc: 'Sync channels, message logs, and command triggers.', status: 'Active', color: 'text-blue-400' },
    { name: 'Slack Hook', desc: 'Notify team workspaces of critical events or alerts.', status: 'Coming Soon', color: 'text-pink-500' },
    { name: 'Email Daemon', desc: 'Poll invoice inboxes and auto-generate draft replies.', status: 'Coming Soon', color: 'text-purple-accent' },
    { name: 'WhatsApp API', desc: 'Direct client conversational quotes and scheduling.', status: 'Coming Soon', color: 'text-success' },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-10 text-left">
      {/* Page Header */}
      <div className="pb-4 border-b border-customBorder/40">
        <h2 className="text-xl font-bold text-primary tracking-wide">Communication Channels</h2>
        <p className="text-xs text-secondary mt-1">Configure external messaging hooks, bot integrations, and alert routing pipelines.</p>
      </div>

      {/* Main Feature Container */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Info Panel */}
        <div className="lg:col-span-2 bg-card border border-customBorder rounded-xl p-8 flex flex-col justify-between shadow-lg relative overflow-hidden group">
          <div className="space-y-5 relative z-10">
            <div className="h-10 w-10 rounded-lg bg-purple-accent/15 border border-purple-accent/30 flex items-center justify-center text-purple-light">
              <MessageSquare className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold text-primary tracking-tight">Omnichannel AI Communications</h3>
            <p className="text-xs text-secondary leading-relaxed max-w-md">
              Connect your assistants to standard chat portals. Neo, Thomas, and Sara can listen to messages in real-time, interpret intents, reference your local training rules, and respond instantly.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-customBorder/40 flex flex-col sm:flex-row gap-4 items-center justify-between z-10">
            <span className="text-[10px] text-muted font-bold uppercase tracking-wider">
              Channel Engine v1.2 — Standby
            </span>
            <button className="text-xs text-purple-light hover:text-purple-accent font-semibold flex items-center transition-colors cursor-default bg-transparent border-none p-0">
              Access credentials <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </button>
          </div>

          {/* Background Ambient Glow */}
          <div className="absolute top-0 right-0 w-48 h-48 bg-purple-accent/5 rounded-full blur-3xl group-hover:bg-purple-accent/10 transition-all duration-500"></div>
        </div>

        {/* Right Integrations Status List */}
        <div className="space-y-4">
          <h4 className="text-xs font-bold text-muted uppercase tracking-wider pl-1 select-none">PORTAL INTEGRATIONS</h4>
          {integrations.map((item, idx) => (
            <div
              key={idx}
              className="bg-card border border-customBorder rounded-xl p-4 flex items-center justify-between hover:border-purple-accent/20 transition-all duration-300 shadow-md group"
            >
              <div className="space-y-1">
                <h5 className="text-xs font-bold text-primary group-hover:text-purple-light transition-colors">
                  {item.name}
                </h5>
                <p className="text-[10px] text-secondary leading-normal max-w-[200px]">
                  {item.desc}
                </p>
              </div>

              <span
                className={`text-[9px] font-bold px-2 py-0.5 rounded-full select-none uppercase shrink-0 ${
                  item.status === 'Active'
                    ? 'bg-success/15 text-success border border-success/20'
                    : 'bg-secondary/60 text-muted border border-customBorder'
                }`}
              >
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Communications;
