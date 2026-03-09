"use client";

import { useState } from 'react';
import NewWorkflowRunner from '@/components/NewWorkflowRunner';
import HistoryView from '@/components/HistoryView';
import { History, PlayCircle } from 'lucide-react';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'run' | 'history'>('run');

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans text-slate-800">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between print:hidden">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 flex items-center gap-2">
          <span className="bg-indigo-600 text-white rounded p-1">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
          </span>
          Agentic Trend Intelligence
        </h1>
        <nav className="flex gap-4">
          <button
            onClick={() => setActiveTab('run')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${activeTab === 'run' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-gray-100'}`}
          >
            <PlayCircle className="w-4 h-4" />
            New Scan
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${activeTab === 'history' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-gray-100'}`}
          >
            <History className="w-4 h-4" />
            History
          </button>
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 flex flex-col overflow-visible">
        {activeTab === 'run' ? <NewWorkflowRunner /> : <HistoryView />}
      </main>
    </div>
  );
}
