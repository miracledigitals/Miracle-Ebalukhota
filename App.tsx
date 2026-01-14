import React, { useState } from 'react';
import { Tab } from './types';
import Header from './components/Header';
import ConversionPanel from './components/ConversionPanel';
import ImageGenPanel from './components/ImageGenPanel';
import ThinkingModePanel from './components/ThinkingModePanel';
import PdfMergePanel from './components/PdfMergePanel';
import PdfSplitterPanel from './components/PdfSplitterPanel';
import { FileText, Image as ImageIcon, BrainCircuit, Merge, Scissors } from 'lucide-react';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.CONVERT);

  const renderTabContent = () => {
    switch (activeTab) {
      case Tab.CONVERT:
        return <ConversionPanel />;
      case Tab.PDF_MERGE:
        return <PdfMergePanel />;
      case Tab.PDF_SPLIT:
        return <PdfSplitterPanel />;
      case Tab.IMAGE_GEN:
        return <ImageGenPanel />;
      case Tab.THINKING:
        return <ThinkingModePanel />;
      default:
        return <ConversionPanel />;
    }
  };

  const NavButton = ({ tab, label, children }: { tab: Tab; label: string; children: React.ReactNode }) => (
    <button
      onClick={() => setActiveTab(tab)}
      className={`flex-1 sm:flex-none sm:w-auto flex items-center justify-center sm:justify-start gap-3 px-4 py-3 text-sm font-medium rounded-lg transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-blue-500 ${
        activeTab === tab ? 'bg-blue-600 text-white shadow-lg' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
      }`}
    >
      {children}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200">
      <Header />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row gap-4 mb-8 p-2 bg-slate-800/50 rounded-xl border border-slate-700">
          <NavButton tab={Tab.CONVERT} label="File Converter">
            <FileText size={20} />
          </NavButton>
          <NavButton tab={Tab.PDF_MERGE} label="PDF Merger">
            <Merge size={20} />
          </NavButton>
          <NavButton tab={Tab.PDF_SPLIT} label="PDF Splitter">
            <Scissors size={20} />
          </NavButton>
          <NavButton tab={Tab.IMAGE_GEN} label="Image Generation">
            <ImageIcon size={20} />
          </NavButton>
          <NavButton tab={Tab.THINKING} label="AI Thinking Mode">
            <BrainCircuit size={20} />
          </NavButton>
        </div>
        
        <div className="bg-slate-800/50 rounded-xl border border-slate-700 p-6 sm:p-8 shadow-2xl min-h-[60vh]">
          {renderTabContent()}
        </div>
      </main>
      <footer className="text-center py-6 text-slate-500 text-sm">
        <p>Powered by Gemini AI. Built by a world-class senior frontend React engineer.</p>
      </footer>
    </div>
  );
};

export default App;