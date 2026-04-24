"use client";

import { useState, useRef, useEffect } from 'react';
import { Play, Settings2, ShieldCheck, Loader2 } from 'lucide-react';
import UserSpace from './UserSpace';
import DeveloperSpace from './DeveloperSpace';
import OverviewTabs from './OverviewTabs';

export default function NewWorkflowRunner() {
    const [industry, setIndustry] = useState('Quick Service Restaurants (QSR)');
    const [brands, setBrands] = useState('KFC, McDonald\'s');
    const [geography, setGeography] = useState('Global');
    const [daysBack, setDaysBack] = useState<number>(30);

    // LLM Routing State
    const [agent1Llm, setAgent1Llm] = useState('gemini');
    const [agent3Llm, setAgent3Llm] = useState('gemini');
    const [agent4Llm, setAgent4Llm] = useState('gemini');
    const [agent5Llm, setAgent5Llm] = useState('gemini');

    const [isSimulationRunning, setIsSimulationRunning] = useState(false);
    const [logs, setLogs] = useState<any[]>([]);
    const [finalReport, setFinalReport] = useState<string | null>(null);
    const [consultingAddendum, setConsultingAddendum] = useState<string | null>(null);
    const [scoredTrendsData, setScoredTrendsData] = useState<any | null>(null);

    const [viewMode, setViewMode] = useState<'user' | 'dev' | 'overview'>('user');

    const handleStartScan = async () => {
        setIsSimulationRunning(true);
        setLogs([]);
        setFinalReport(null);
        setConsultingAddendum(null);
        setScoredTrendsData(null);

        const payload = {
            industry,
            brands: brands.split(/[,;]|\.\s+/).map(b => b.trim()).filter(b => b),
            geography,
            days_back: daysBack,
            llm_providers: {
                agent1: agent1Llm,
                agent3: agent3Llm,
                agent4: agent4Llm,
                agent5: agent5Llm
            }
        };

        try {
            // Assuming Next.js runs at standard, FastAPI runs on exactly :8000
            const response = await fetch("http://127.0.0.1:8000/api/run", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (!response.body) throw new Error("No body from server");

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";

            // Stream SSEs directly manually reading since EventSource doesn't support POST natively easily
            while (true) {
                const { value, done } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });

                let lines = buffer.split('\n\n');
                buffer = lines.pop() || "";

                for (const line of lines) {
                    if (line.trim() === '') continue;
                    if (line.startsWith("data: ")) {
                        const dataStr = line.substring(6);
                        if (!dataStr) continue;
                        try {
                            const data = JSON.parse(dataStr);
                            if (data.type === 'agent_update') {
                                setLogs(prev => [...prev, ...data.logs]);
                            } else if (data.type === 'complete') {
                                setFinalReport(data.final_report);
                                setConsultingAddendum(data.consulting_addendum);
                                setScoredTrendsData(data.scored_trends);
                                setIsSimulationRunning(false);
                            } else if (data.type === 'error') {
                                console.error("Pipeline Error:", data);
                                setIsSimulationRunning(false);
                            }
                        } catch (err) { }
                    }
                }
            }
        } catch (e) {
            console.error(e);
            setIsSimulationRunning(false);
        }
    };

    return (
        <div className="flex gap-6 h-full flex-1 min-h-0 relative print:block print:h-auto">
            <aside className="w-80 flex-shrink-0 bg-white border border-gray-200 rounded-lg p-5 shadow-sm overflow-y-auto hidden md:block print:hidden">
                <h2 className="text-lg font-semibold flex items-center gap-2 mb-6 text-slate-900 border-b pb-3">
                    <Settings2 className="w-5 h-5 text-indigo-500" />
                    Intelligence Settings
                </h2>

                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Target Industry</label>
                        <input
                            disabled={isSimulationRunning}
                            value={industry} onChange={e => setIndustry(e.target.value)}
                            className="w-full text-sm border-gray-300 rounded-md shadow-sm p-2 bg-slate-50 border focus:ring-2 focus:ring-indigo-100 disabled:opacity-50"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Monitored Brands (Max 3)</label>
                        <input
                            disabled={isSimulationRunning}
                            value={brands} onChange={e => setBrands(e.target.value)}
                            className="w-full text-sm border-gray-300 rounded-md shadow-sm p-2 bg-slate-50 border focus:ring-2 focus:ring-indigo-100 disabled:opacity-50"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Geo Focus</label>
                        <input
                            disabled={isSimulationRunning}
                            value={geography} onChange={e => setGeography(e.target.value)}
                            className="w-full text-sm border-gray-300 rounded-md shadow-sm p-2 bg-slate-50 border focus:ring-2 focus:ring-indigo-100 disabled:opacity-50"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">Time Horizon (Days)</label>
                        <select
                            disabled={isSimulationRunning}
                            value={daysBack} onChange={e => setDaysBack(Number(e.target.value))}
                            className="w-full text-sm border-gray-300 rounded-md shadow-sm p-2 bg-slate-50 border focus:ring-2 focus:ring-indigo-100 disabled:opacity-50"
                        >
                            <option value={7}>Last 7 Days (Breaking)</option>
                            <option value={14}>Last 14 Days (Recent)</option>
                            <option value={30}>Last 30 Days (Standard)</option>
                        </select>
                    </div>

                    <div className="pt-4 border-t mt-4">
                        <h3 className="text-sm font-semibold text-slate-800 mb-3">AI Model Routing</h3>

                        <div className="space-y-3">
                            <div>
                                <label className="block text-[11px] font-medium text-slate-500 uppercase">Agent 1 (Query Planner)</label>
                                <select disabled={isSimulationRunning} value={agent1Llm} onChange={e => setAgent1Llm(e.target.value)} className="w-full text-sm bg-slate-50 border border-gray-300 rounded p-1">
                                    <option value="gemini">Gemini 2.5 Flash</option>
                                    <option value="groq">Groq (Llama 70b / Scout)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium text-slate-500 uppercase">Agent 3 (Gatekeeper x4)</label>
                                <select disabled={isSimulationRunning} value={agent3Llm} onChange={e => setAgent3Llm(e.target.value)} className="w-full text-sm bg-slate-50 border border-gray-300 rounded p-1">
                                    <option value="gemini">Gemini 2.5 Flash</option>
                                    <option value="groq">Groq (Llama 70b / Scout)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium text-slate-500 uppercase">Agent 4 (Scoring Module)</label>
                                <select disabled={isSimulationRunning} value={agent4Llm} onChange={e => setAgent4Llm(e.target.value)} className="w-full text-sm bg-slate-50 border border-gray-300 rounded p-1">
                                    <option value="gemini">Gemini 2.5 Flash</option>
                                    <option value="groq">Groq (Llama 70b / Scout)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium text-slate-500 uppercase">Agent 5 (Exec Strategist)</label>
                                <select disabled={isSimulationRunning} value={agent5Llm} onChange={e => setAgent5Llm(e.target.value)} className="w-full text-sm bg-slate-50 border border-gray-300 rounded p-1">
                                    <option value="gemini">Gemini 2.5 Flash</option>
                                    <option value="groq">Groq (Llama 70b / Scout)</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <div className="pt-4 border-t mt-6">
                        <button
                            onClick={handleStartScan}
                            disabled={isSimulationRunning}
                            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm font-semibold rounded-md py-2.5 flex justify-center items-center gap-2 transition disabled:bg-indigo-300"
                        >
                            {isSimulationRunning ? <><Loader2 className="w-4 h-4 animate-spin" /> Executing Scan</> : <><Play className="w-4 h-4" /> Start Global Scan</>}
                        </button>
                        <p className="text-[11px] text-center text-slate-400 mt-3 flex items-center justify-center gap-1">
                            <ShieldCheck className="w-3 h-3" /> Runs fully isolated Agent scopes
                        </p>
                    </div>
                </div>
            </aside>

            <div className="flex-1 bg-white border border-gray-200 rounded-lg shadow-sm flex flex-col min-h-0 overflow-visible print:block print:border-none print:shadow-none">
                {/* Toggle Viewer Scope */}
                <div className="border-b border-gray-200 flex px-2 bg-slate-50 print:hidden">
                    <button
                        onClick={() => setViewMode('user')}
                        className={`px-4 py-3 text-sm font-semibold transition-colors ${viewMode === 'user' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}
                    >
                        User Simulation View ✦
                    </button>
                    <button
                        onClick={() => setViewMode('overview')}
                        className={`px-4 py-3 text-sm font-semibold transition-colors ${viewMode === 'overview' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}
                    >
                        Overview 📊
                    </button>
                    <button
                        onClick={() => setViewMode('dev')}
                        className={`px-4 py-3 text-sm font-semibold transition-colors ${viewMode === 'dev' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}
                    >
                        Developer Backend View ⚙️
                    </button>
                </div>

                <div className="flex-1 overflow-visible bg-white p-6 relative print:block print:p-0">
                    {viewMode === 'user' ? (
                        <UserSpace
                            logs={logs}
                            isRunning={isSimulationRunning}
                            finalReport={finalReport}
                            consultingAddendum={consultingAddendum}
                            scoredTrendsData={scoredTrendsData}
                            daysBack={daysBack}
                        />
                    ) : viewMode === 'overview' ? (
                        <OverviewTabs
                            scoredTrendsData={scoredTrendsData}
                            consultingAddendum={consultingAddendum}
                            daysBack={daysBack}
                        />
                    ) : (
                        <DeveloperSpace
                            logs={logs}
                            finalReport={finalReport}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}
