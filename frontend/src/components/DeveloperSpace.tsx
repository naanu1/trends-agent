export default function DeveloperSpace({ logs, finalReport }: { logs: any[], finalReport: string | null }) {
    if (logs.length === 0 && !finalReport) {
        return (
            <div className="h-full flex items-center justify-center flex-col text-slate-400 gap-3">
                <p className="font-mono text-sm">System idle, awaiting execution trigger.</p>
            </div>
        );
    }

    return (
        <div className="font-mono text-[13px] bg-slate-900 text-slate-300 p-6 rounded-lg overflow-x-auto min-h-full">
            <div className="flex border-b border-slate-700 pb-3 mb-6 text-slate-500 uppercase tracking-widest text-xs font-semibold">
                <div className="w-1/4">Agent Node</div>
                <div className="w-1/4">Execution Time</div>
                <div className="w-1/4">Input Tokens</div>
                <div className="w-1/4">Output Tokens</div>
            </div>

            {logs.map((log, i) => (
                <div key={i} className="mb-6 border-b border-slate-800 pb-6">
                    <div className="flex items-center text-indigo-400 mb-3">
                        <div className="w-1/4 break-words pe-4">{log.agent}</div>
                        <div className="w-1/4 text-emerald-400">{log.time_taken}s</div>
                        <div className="w-1/4 text-sky-400">{log.input_tokens || 'Native'}</div>
                        <div className="w-1/4 text-purple-400">{log.output_tokens || 'Native'}</div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-black/50 p-4 rounded border border-slate-800 break-words whitespace-pre-wrap max-h-64 overflow-y-auto">
                            <span className="text-slate-500 mb-2 block">// Node Input Payload Buffer</span>
                            <span className="text-slate-200">
                                {typeof log.prompt_snippet === 'string' ? log.prompt_snippet : JSON.stringify(log.prompt_snippet, null, 2)}
                            </span>
                        </div>
                        <div className="bg-black/50 p-4 rounded border border-slate-800 break-words whitespace-pre-wrap max-h-64 overflow-y-auto">
                            <span className="text-slate-500 mb-2 block">// Node Output Object Buffer</span>
                            <span className="text-emerald-200">
                                {typeof log.response_snippet === 'string' ? log.response_snippet : JSON.stringify(log.response_snippet, null, 2)}
                            </span>
                        </div>
                    </div>
                </div>
            ))}

            {finalReport && (
                <div className="mt-8 border-t-2 border-slate-700 pt-6">
                    <span className="text-indigo-400 block mb-4">// System Exit: Success Rendered Vector Buffer</span>
                    <div className="bg-black/50 p-4 rounded border border-slate-800 break-words whitespace-pre-wrap">
                        {finalReport}
                    </div>
                </div>
            )}
        </div>
    );
}
