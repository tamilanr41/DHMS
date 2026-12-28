export function Tabs({ tabs = [], activeTab, onChange, className = '' }) {
  return (
    <div
      className={`flex items-center gap-1 overflow-x-auto border-b border-[#E7ECF2] ${className}`}
      role="tablist"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors duration-200 cursor-pointer ${
              isActive
                ? 'text-[#0B1930]'
                : 'text-[#8492A6] hover:text-[#172B4D]'
            }`}
          >
            {Icon && <Icon className={`h-4 w-4 ${isActive ? 'text-[#65B9E8]' : ''}`} />}
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`px-1.5 py-0.5 text-[11px] rounded-full font-medium ${
                  isActive
                    ? 'bg-[#EAF6FC] text-[#142B4A]'
                    : 'bg-[#F1F5F9] text-[#8492A6]'
                }`}
              >
                {tab.count}
              </span>
            )}
            {isActive && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#142B4A] rounded-t-full" />
            )}
          </button>
        );
      })}
    </div>
  );
}
