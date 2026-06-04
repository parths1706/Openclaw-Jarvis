import React from 'react';
import { 
  TrendingUp, 
  Users, 
  Activity, 
  AlertTriangle, 
  CreditCard,
  Settings,
  DollarSign,
  FileCheck
} from 'lucide-react';
import StatCard from '../components/StatCard';

const Billing = () => {
  // Mock Data for Client Invoicing
  const clients = [
    {
      initials: 'SV',
      name: 'Schilder Vertriest BV',
      plan: 'Growth Plan · 6 assistants',
      tokens: '2.4M',
      amount: '€214.80',
      status: 'Active',
      statusColor: 'success',
    },
    {
      initials: 'KM',
      name: 'KM Interieur',
      plan: 'Starter Plan · 3 assistants',
      tokens: '1.1M',
      amount: '€98.50',
      status: 'Active',
      statusColor: 'success',
    },
    {
      initials: 'CP',
      name: 'CertiPoint',
      plan: 'Starter Plan · 3 assistants',
      tokens: '0.8M',
      amount: '€18.20',
      status: 'Low balance',
      statusColor: 'orange',
    },
    {
      initials: 'HM',
      name: 'Heartbeat Media',
      plan: 'Starter Plan · 3 assistants',
      tokens: '0.6M',
      amount: '€145.00',
      status: 'Active',
      statusColor: 'success',
    },
    {
      initials: 'BV',
      name: 'BVK Security',
      plan: 'Starter Plan · 3 assistants',
      tokens: '0.4M',
      amount: '€8.40',
      status: 'Alert sent',
      statusColor: 'red',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-customBorder/40">
        <div>
          <h2 className="text-xl font-bold text-primary tracking-wide">Billing & Revenue</h2>
          <p className="text-xs text-secondary mt-1">Monitor monthly recurring revenue, client token consumptions, and invoice disbursements.</p>
        </div>
        <div className="flex items-center space-x-2 bg-secondary/50 border border-customBorder px-3.5 py-1.5 rounded-lg select-none">
          <span className="text-xs text-muted font-bold uppercase tracking-wider">Month:</span>
          <span className="text-xs text-primary font-semibold">May 2026</span>
        </div>
      </div>

      {/* 4 Stat Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard
          label="Total MRR"
          value="€6,800"
          badge="+12% vs April"
          badgeColor="green"
          icon={TrendingUp}
        />
        <StatCard
          label="Active Clients"
          value="9"
          badge="All paying"
          badgeColor="green"
          icon={Users}
        />
        <StatCard
          label="Token Revenue (May)"
          value="€1,240"
          badge="Auto-billed"
          badgeColor="blue"
          icon={Activity}
        />
        <StatCard
          label="Low Balance Alerts"
          value="2"
          badge="Action needed"
          badgeColor="red"
          icon={AlertTriangle}
        />
      </div>

      {/* Two Column Invoicing Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-10 gap-6">
        {/* Left Column (70% / 7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Client Invoicing Card */}
          <div className="bg-card border border-customBorder rounded-xl overflow-hidden shadow-lg">
            <div className="p-5 border-b border-customBorder bg-secondary/50">
              <h3 className="text-sm font-bold text-primary tracking-wider flex items-center">
                <FileCheck className="mr-2 h-4 w-4 text-purple-accent" />
                CLIENT BILLING & TOKEN DISBURSEMENTS
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-secondary/70 border-b border-customBorder text-muted font-bold select-none uppercase tracking-wider">
                    <th className="py-3.5 px-5">Client</th>
                    <th className="py-3.5 px-4">Tokens (May)</th>
                    <th className="py-3.5 px-4">Amount</th>
                    <th className="py-3.5 px-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-customBorder/40">
                  {clients.map((client, idx) => (
                    <tr key={idx} className="hover:bg-hover/20 transition-colors">
                      <td className="py-4 px-5">
                        <div className="flex items-center space-x-3">
                          <div className="h-8 w-8 rounded-full bg-input border border-customBorder flex items-center justify-center font-bold text-xs text-primary">
                            {client.initials}
                          </div>
                          <div>
                            <h4 className="text-sm font-semibold text-primary leading-tight">{client.name}</h4>
                            <p className="text-[10px] text-secondary leading-none mt-1">{client.plan}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 font-mono font-medium text-primary">{client.tokens}</td>
                      <td className="py-4 px-4 font-semibold text-primary">{client.amount}</td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-full select-none uppercase ${
                            client.statusColor === 'success'
                              ? 'bg-success/15 text-success border border-success/20'
                              : client.statusColor === 'orange'
                              ? 'bg-warning/15 text-warning border border-warning/20'
                              : 'bg-danger/15 text-danger border border-danger/20'
                          }`}
                        >
                          {client.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Billing Settings Card */}
          <div className="bg-card border border-customBorder rounded-xl p-5 shadow-lg space-y-4">
            <h3 className="text-sm font-bold text-primary tracking-wider pb-2 border-b border-customBorder/40 flex items-center">
              <Settings className="mr-2 h-4 w-4 text-purple-accent" />
              GLOBAL BILLING CONFIGURATIONS
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-3 bg-secondary/40 border border-customBorder/30 rounded-lg space-y-1">
                <span className="text-[9px] text-muted font-bold uppercase tracking-wider block">Auto-billing</span>
                <span className="text-xs text-primary font-semibold flex items-center">
                  <span className="h-1.5 w-1.5 rounded-full bg-success mr-1.5"></span>
                  Enabled (Stripe)
                </span>
              </div>

              <div className="p-3 bg-secondary/40 border border-customBorder/30 rounded-lg space-y-1">
                <span className="text-[9px] text-muted font-bold uppercase tracking-wider block">Low balance alert</span>
                <span className="text-xs text-primary font-semibold">Below €20.00</span>
              </div>

              <div className="p-3 bg-secondary/40 border border-customBorder/30 rounded-lg space-y-1">
                <span className="text-[9px] text-muted font-bold uppercase tracking-wider block">Invoicing schedule</span>
                <span className="text-xs text-primary font-semibold">1st of every month</span>
              </div>

              <div className="p-3 bg-secondary/40 border border-customBorder/30 rounded-lg space-y-1">
                <span className="text-[9px] text-muted font-bold uppercase tracking-wider block">Billing currency</span>
                <span className="text-xs text-primary font-semibold">EUR (€)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (30% / 3 cols) */}
        <div className="lg:col-span-3 space-y-6">
          {/* Token Usage by Model (May) */}
          <div className="bg-card border border-customBorder rounded-xl p-5 shadow-lg space-y-5">
            <h3 className="text-sm font-bold text-primary tracking-wider pb-2 border-b border-customBorder/40">
              TOKEN REVENUE BY MODEL
            </h3>

            <div className="space-y-4">
              {/* Claude Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-primary">Claude <span className="text-muted font-normal">(58%)</span></span>
                  <span className="text-claude">€720.00</span>
                </div>
                <div className="w-full bg-secondary h-2 rounded-full overflow-hidden border border-customBorder/40">
                  <div className="bg-claude h-full rounded-full" style={{ width: '58%' }}></div>
                </div>
              </div>

              {/* Gemini Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-primary">Gemini <span className="text-muted font-normal">(27%)</span></span>
                  <span className="text-gemini">€335.00</span>
                </div>
                <div className="w-full bg-secondary h-2 rounded-full overflow-hidden border border-customBorder/40">
                  <div className="bg-gemini h-full rounded-full" style={{ width: '27%' }}></div>
                </div>
              </div>

              {/* GPT-4 Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-primary">GPT-4 <span className="text-muted font-normal">(15%)</span></span>
                  <span className="text-gpt">€185.00</span>
                </div>
                <div className="w-full bg-secondary h-2 rounded-full overflow-hidden border border-customBorder/40">
                  <div className="bg-gpt h-full rounded-full" style={{ width: '15%' }}></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Billing;
