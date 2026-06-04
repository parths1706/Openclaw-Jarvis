import React from 'react';

const StatCard = ({ label, value, badge, badgeColor = 'green', icon: IconComponent }) => {
  // Determine badge colors based on preset options
  const colorMap = {
    blue: 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
    green: 'bg-success/10 text-success border border-success/20',
    orange: 'bg-warning/10 text-warning border border-warning/20',
    red: 'bg-danger/10 text-danger border border-danger/20',
  };

  const badgeClass = colorMap[badgeColor] || colorMap.green;

  return (
    <div className="bg-card border border-customBorder rounded-[10px] p-5 hover:border-purple-accent/30 transition-all duration-300 hover:translate-y-[-2px] group select-none shadow-md">
      <div className="flex items-start justify-between">
        <div>
          <span className="text-[10px] text-muted font-bold uppercase tracking-wider block">
            {label}
          </span>
          <h3 className="text-2xl font-bold text-white mt-2 tracking-tight group-hover:text-purple-light transition-colors">
            {value}
          </h3>
        </div>
        {IconComponent && (
          <div className="p-2 bg-secondary border border-customBorder rounded-lg text-secondary group-hover:text-purple-accent transition-colors duration-300">
            <IconComponent className="h-5 w-5" />
          </div>
        )}
      </div>

      <div className="mt-3 flex">
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide ${badgeClass}`}>
          {badge}
        </span>
      </div>
    </div>
  );
};

export default StatCard;
