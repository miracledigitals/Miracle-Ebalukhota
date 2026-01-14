
import React from 'react';
import { Layers3 } from 'lucide-react';

const Header: React.FC = () => {
  return (
    <header className="bg-slate-900/80 backdrop-blur-sm border-b border-slate-700 sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <Layers3 className="h-8 w-8 text-blue-500" />
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">AI Document Hub</h1>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
