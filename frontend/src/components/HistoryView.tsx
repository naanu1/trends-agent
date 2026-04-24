"use client";

import { useEffect, useState } from 'react';
import { Loader2, ArrowRight } from 'lucide-react';
import UserSpace from './UserSpace';
import DeveloperSpace from './DeveloperSpace';
import OverviewTabs from './OverviewTabs';

export default function HistoryView() {
    const [runs, setRuns] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const [selectedRun, setSelectedRun] = useState<any | null>(null);
    const [viewMode, setViewMode] = useState<'user' | 'dev' | 'overview'>('user');

    useEffect(() => {
        fetch("http://127.0.0.1:8000/api/history")
            .then(r => r.json())
            .then(d => {
                setRuns(d.runs || []);
                setIsLoading(false);
            })
            .catch(e => {
                console.error(e);
                setIsLoading(false);
            });
    }, []);

    const loadRun = async (id: string) => {
        try {
            const resp = await fetch(`http://127.0.0.1:8000/api/history/${id}`);
            const data = await resp.json();
            setSelectedRun(data);
        } catch (e) {
            console.error(e);
        }
    };

    if (selectedRun) {
        return (
            <div className="flex-1 bg-white border border-gray-200 rounded-lg shadow-sm flex flex-col min-h-0 overflow-hidden">
                <div className="border-b border-gray-200 flex px-2 bg-slate-50 justify-between items-center print:hidden pdf-hide">
                    <div className="flex">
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
                    <button
                        onClick={() => setSelectedRun(null)}
                        className="text-sm text-slate-500 hover:text-slate-800 pe-3"
                    >
                        &times; Close Run
                    </button>
                </div>

                <div className="flex-1 overflow-auto bg-white p-6 relative">
                    {viewMode === 'user' ? (
                        <UserSpace
                            logs={selectedRun.agent_logs || []}
                            isRunning={false}
                            finalReport={selectedRun.final_report || ''}
                            consultingAddendum={selectedRun.consulting_addendum || null}
                            scoredTrendsData={selectedRun.scored_trends || null}
                        />
                    ) : viewMode === 'overview' ? (
                        <OverviewTabs
                            scoredTrendsData={selectedRun.scored_trends || null}
                            consultingAddendum={selectedRun.consulting_addendum || null}
                        />
                    ) : (
                        <DeveloperSpace
                            logs={selectedRun.agent_logs || []}
                            finalReport={selectedRun.final_report || ''}
                        />
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col border border-gray-200 rounded-lg bg-white overflow-hidden shadow-sm">
            <div className="border-b border-gray-100 p-4 bg-slate-50">
                <h2 className="text-lg font-semibold text-slate-800">Historical Scans Engine Database (MongoDB)</h2>
            </div>

            <div className="flex-1 overflow-auto p-4 space-y-3">
                {isLoading ? (
                    <div className="flex justify-center p-10 items-center">
                        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
                    </div>
                ) : runs.length === 0 ? (
                    <p className="text-center text-slate-500 py-10">No execution history found in MongoDB.</p>
                ) : (
                    runs.map(run => (
                        <div key={run._id} className="border border-gray-100 rounded-md p-4 flex justify-between items-center bg-white hover:border-indigo-200 hover:shadow-sm transition cursor-pointer" onClick={() => loadRun(run._id)}>
                            <div>
                                <span className="text-xs text-slate-400 font-medium tracking-wide block mb-1">
                                    RUN ID: {run._id} • {new Date(run.timestamp).toLocaleString()}
                                </span>
                                <h3 className="font-semibold text-slate-800">Industry Check: {run.inputs?.industry}</h3>
                                <p className="text-sm text-slate-500 mt-1 truncate max-w-2xl">{run.report_snippet}</p>
                            </div>
                            <button className="text-indigo-600 p-2 rounded-full hover:bg-indigo-50">
                                <ArrowRight className="w-5 h-5" />
                            </button>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
