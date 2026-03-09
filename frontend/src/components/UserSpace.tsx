import { useState, useEffect } from "react";
import { Loader2, CheckCircle2, ShieldCheck, ChevronDown, ChevronUp, Beaker, TrendingUp, Presentation, Download } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import DashboardVisualizations from "./DashboardVisualizations";

export default function UserSpace({ logs, isRunning, finalReport, consultingAddendum, scoredTrendsData }: { logs: any[], isRunning: boolean, finalReport: string | null, consultingAddendum?: string | null, scoredTrendsData?: any | null }) {
    const [expandedLog, setExpandedLog] = useState<number | null>(null);
    const [activeReportTab, setActiveReportTab] = useState<number>(1);

    // Automatically expand the most recent log as it streams in!
    useEffect(() => {
        if (logs.length > 0) {
            setExpandedLog(logs.length - 1);
        }
    }, [logs.length]);

    if (logs.length === 0 && !isRunning && !finalReport && !scoredTrendsData && !consultingAddendum) {
        return (
            <div className="h-full flex items-center justify-center flex-col text-slate-400 gap-3">
                <ShieldCheck className="w-12 h-12 text-slate-200" />
                <p>Awaiting Intelligence Scan Configuration...</p>
            </div>
        );
    }

    const toggleExpand = (index: number) => {
        setExpandedLog(expandedLog === index ? null : index);
    };

    const handleDownloadPDF = async () => {
        window.print();
    };

    // Parse the markdown string into highly aesthetic sections so the user doesn't get a huge wall of text!
    const parseReportSections = () => {
        if (!finalReport) return [];

        const s1 = finalReport.indexOf("# Section 1:");
        const s2 = finalReport.indexOf("# Section 2:");
        const s3 = finalReport.indexOf("# Section 3:");

        if (s1 !== -1 && s2 !== -1 && s3 !== -1) {
            // Keep the Executive Intro (if Gemini added one) and merge it gracefully into the first tab
            const execIntro = finalReport.substring(0, s1).trim();
            const part1 = finalReport.substring(s1, s2).trim();
            const part2 = finalReport.substring(s2, s3).trim();
            const part3 = finalReport.substring(s3).trim();

            return [
                { title: "Industry Analysis", content: (execIntro ? execIntro + "\n\n" : "") + part1, icon: TrendingUp },
                { title: "Brand Breakdown", content: part2, icon: Beaker },
                { title: "Structured Strategy", content: part3, icon: Presentation }
            ];
        }

        // Complete fallback if the LLM completely ignored the section numbers
        return [{ title: "Complete Strategy Report", content: finalReport, icon: Presentation }];
    };

    const reportTabs = parseReportSections();

    return (
        <div className="flex flex-col gap-8 max-w-4xl mx-auto pb-20">

            {/* Simulation Stepper Logic */}
            <div className="space-y-4 print:hidden">
                {logs.map((log, index) => {
                    const isAgent2 = log.agent.includes("Agent 2");
                    const isExpanded = expandedLog === index;

                    return (
                        <div key={index} className="flex gap-4 p-5 bg-white border border-slate-200 rounded-xl shadow-sm transition-all animate-in fade-in slide-in-from-bottom-2">
                            <div className="mt-0.5 flex-shrink-0">
                                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                            </div>

                            <div className="flex-1 min-w-0">
                                <div
                                    className={`flex justify-between items-center ${!isAgent2 ? 'cursor-pointer group' : ''}`}
                                    onClick={() => !isAgent2 && toggleExpand(index)}
                                >
                                    <div className="flex-1">
                                        <h4 className={`font-semibold tracking-tight text-base ${!isAgent2 ? 'group-hover:text-indigo-600' : 'text-slate-800'}`}>
                                            {log.agent}
                                        </h4>

                                        <p className="text-sm text-slate-500 mt-1">
                                            {log.agent.includes("Agent 1") && "Generated strict queries for GNews and Tavily across target entities."}
                                            {log.agent.includes("Agent 2") && "Simultaneously scraped deep web pages and collected raw global metric volumes."}
                                            {log.agent.includes("Agent 3") && "Extracted intelligence, filtered noise, and removed irrelevant data and links."}
                                            {log.agent.includes("Agent 4") && "Cross-analyzed data to construct structured trends with momentum."}
                                            {log.agent.includes("Agent 5") && "Transformed verified data into the executive report framework."}
                                        </p>
                                    </div>

                                    {!isAgent2 && (
                                        <div className="text-slate-400 p-2 rounded-full group-hover:bg-slate-100 transition">
                                            {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5 text-indigo-400" />}
                                        </div>
                                    )}
                                </div>

                                {/* Collapsible Content - Realtime Groq/DeepSeek style thinking exposure */}
                                {!isAgent2 && isExpanded && (
                                    <div className="mt-4 pt-4 border-t border-slate-100">
                                        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-500 mb-2 block">◆ Agent Output Buffer</span>
                                        <div className="bg-slate-900 border border-slate-700 p-4 rounded-lg overflow-x-auto text-[13px] font-mono text-emerald-300 max-h-80 overflow-y-auto shadow-inner">
                                            <pre className="whitespace-pre-wrap leading-relaxed">{typeof log.response_snippet === 'string' ? log.response_snippet : JSON.stringify(log.response_snippet, null, 2)}</pre>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}

                {isRunning && (
                    <div className="flex gap-4 p-5 bg-white border border-slate-200 rounded-xl shadow-sm animate-pulse border-l-4 border-l-indigo-500">
                        <div className="mt-0.5 flex-shrink-0">
                            <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />
                        </div>
                        <div>
                            <h4 className="font-semibold text-indigo-700 tracking-tight text-base">
                                Agent Engine Processing...
                            </h4>
                            <p className="text-sm text-slate-500 mt-1">Executing deep web tools and waiting for Agent's response...</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Render Final Aesthetic Report inside Interactive Web Tabs */}
            {(finalReport || scoredTrendsData || consultingAddendum) && (
                <div className="pt-8 mt-4 animate-in fade-in" id="executive-report-container">
                    <div className="flex justify-between items-end mb-4 pr-1">
                        <h2 className="text-2xl font-bold text-slate-800">Executive Consulting Report</h2>
                        <button
                            onClick={handleDownloadPDF}
                            className="bg-slate-800 hover:bg-slate-900 text-white shadow-sm font-semibold rounded-md py-2 px-4 flex justify-center items-center gap-2 transition print:hidden"
                        >
                            <Download className="w-4 h-4" /> Export as PDF
                        </button>
                    </div>

                    {reportTabs.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">

                            {/* Modern Saas Tab Bar */}
                            <div className="flex border-b border-slate-200 bg-slate-50 overflow-x-auto print:hidden">
                                {reportTabs.map((tab, idx) => {
                                    const Icon = tab.icon;
                                    const isActive = activeReportTab === idx;
                                    return (
                                        <button
                                            key={idx}
                                            onClick={() => setActiveReportTab(idx)}
                                            className={`flex-1 flex items-center justify-center gap-2 py-4 px-6 text-sm font-bold transition-all border-b-2 ${isActive ? 'border-indigo-600 text-indigo-700 bg-white' : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100'}`}
                                        >
                                            <Icon className="w-4 h-4" />
                                            {tab.title}
                                        </button>
                                    )
                                })}
                            </div>

                            {/* Tab Content rendering standard Markdown gracefully */}
                            {reportTabs.map((tab, idx) => {
                                const isActive = activeReportTab === idx;
                                let markdownContent = tab.content;
                                if (!markdownContent) return null;

                                return (
                                    <div key={idx} className={`${isActive ? 'block' : 'hidden print:block'} p-10 bg-white`}>
                                        <div>
                                            {(() => {

                                                // CRITICAL RULE 5: FALLBACK CLEANUPS
                                                // 1. Hide messy +999% and N/A growth rates (Render just the string, which styling will catch as badge)
                                                markdownContent = markdownContent.replace(/(\+999%|\+100\.0%|Inf%)/g, 'N/A');

                                                // 2. Hide Empty Competitive Signal blocks entirely off the page
                                                markdownContent = markdownContent.replace(/\*\*Competitive Signals:\*\*(?:(?!(\*\*Risks\*\*|###|#)).)*?(?:No competitive signals|none|N\/A|empty)(?:(?!(\*\*Risks\*\*|###|#)).)*?(?=\*\*Risks\*\*|###|#)/gi, "");

                                                const regex = /\[RENDER_CHART:\s*(.*?)\]/g;
                                                const blocks = [];
                                                let lastIndex = 0;
                                                let match;

                                                while ((match = regex.exec(markdownContent)) !== null) {
                                                    if (match.index > lastIndex) {
                                                        blocks.push({ type: 'markdown', content: markdownContent.substring(lastIndex, match.index) });
                                                    }
                                                    blocks.push({ type: 'chart', chartName: match[1] });
                                                    lastIndex = match.index + match[0].length;
                                                }

                                                if (lastIndex < markdownContent.length) {
                                                    blocks.push({ type: 'markdown', content: markdownContent.substring(lastIndex) });
                                                }

                                                const renderCounts: Record<string, number> = {};

                                                return blocks.map((block, idx) => {
                                                    if (block.type === 'markdown') {
                                                        return (
                                                            <ReactMarkdown
                                                                key={`md-${idx}`}
                                                                remarkPlugins={[remarkGfm]}
                                                                components={{
                                                                    h1: ({ node, ...props }) => <h1 className="text-3xl font-extrabold text-slate-900 mt-10 mb-6 tracking-tight border-b pb-4" {...props} />,
                                                                    h2: ({ node, ...props }) => <h2 className="text-2xl font-bold text-slate-800 mt-10 mb-4 tracking-tight" {...props} />,
                                                                    h3: ({ node, ...props }) => <h3 className="text-xl font-semibold text-indigo-700 mt-10 mb-3" {...props} />,
                                                                    p: ({ node, ...props }) => <p className="text-base text-slate-600 leading-relaxed mb-6" {...props} />,
                                                                    ul: ({ node, ...props }) => <ul className="list-disc list-outside pl-6 space-y-3 mb-8 text-slate-600 marker:text-indigo-400" {...props} />,
                                                                    ol: ({ node, ...props }) => <ol className="list-decimal list-outside pl-6 space-y-3 mb-8 text-slate-600 marker:text-indigo-600 font-medium" {...props} />,
                                                                    li: ({ node, ...props }) => <li className="pl-1 leading-relaxed" {...props} />,
                                                                    a: ({ node, ...props }) => <a className="text-indigo-600 font-medium hover:text-indigo-800 underline decoration-indigo-300 hover:decoration-indigo-600 transition-colors" target="_blank" rel="noopener noreferrer" {...props} />,
                                                                    strong: ({ node, ...props }) => {
                                                                        // Bold display for Emerging badges
                                                                        if (typeof props.children === 'string' && ['Emerging', 'Declining', 'Stable'].includes(props.children)) {
                                                                            return <strong className={`font-bold uppercase tracking-wider text-[10px] px-2 py-1 rounded-sm ${props.children === 'Emerging' ? 'bg-emerald-100 text-emerald-700' : (props.children === 'Declining' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700')}`} {...props} />;
                                                                        }
                                                                        return <strong className="font-semibold text-slate-800" {...props} />;
                                                                    },
                                                                    table: ({ node, ...props }) => <div className="overflow-x-auto my-8"><table className="w-full text-sm text-left text-slate-600 border border-slate-200" {...props} /></div>,
                                                                    thead: ({ node, ...props }) => <thead className="text-xs text-slate-700 uppercase bg-slate-50 border-b border-slate-200" {...props} />,
                                                                    tbody: ({ node, ...props }) => <tbody {...props} />,
                                                                    tr: ({ node, ...props }) => <tr className="bg-white border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors" {...props} />,
                                                                    th: ({ node, ...props }) => <th scope="col" className="px-6 py-4 font-semibold text-slate-800 border-r border-slate-200 last:border-0" {...props} />,
                                                                    td: ({ node, ...props }) => {
                                                                        // Hide N/A completely inside tables
                                                                        if (props.children === 'N/A') return <td className="px-6 py-4 border-r border-slate-100 last:border-0" {...props}>-</td>;
                                                                        return <td className="px-6 py-4 border-r border-slate-100 last:border-0" {...props} />
                                                                    },
                                                                }}
                                                            >
                                                                {block.content}
                                                            </ReactMarkdown>
                                                        );
                                                    } else {
                                                        const blockName = block.chartName || '';
                                                        renderCounts[blockName] = (renderCounts[blockName] || 0) + 1;
                                                        const currentIndex = renderCounts[blockName] - 1;

                                                        return (
                                                            <DashboardVisualizations
                                                                key={`chart-${idx}`}
                                                                scoredTrendsData={scoredTrendsData}
                                                                renderChart={block.chartName}
                                                                renderIndex={currentIndex}
                                                            />
                                                        );
                                                    }
                                                });
                                            })()}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}

                    {consultingAddendum && (
                        <div className="mt-8 bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden text-slate-300">
                            <div className="border-b border-slate-800 bg-slate-950 px-6 py-4">
                                <h3 className="font-bold text-lg text-emerald-400 flex items-center gap-2">
                                    <ShieldCheck className="w-5 h-5" /> McKinsey Action Plan (Agent 8)
                                </h3>
                            </div>
                            <div className="p-10">
                                <ReactMarkdown
                                    remarkPlugins={[remarkGfm]}
                                    components={{
                                        h1: ({ node, ...props }) => <h1 className="text-2xl font-extrabold text-white mt-10 mb-6 tracking-tight border-b border-slate-700 pb-4" {...props} />,
                                        h2: ({ node, ...props }) => <h2 className="text-xl font-bold text-emerald-300 mt-10 mb-4 tracking-tight" {...props} />,
                                        h3: ({ node, ...props }) => <h3 className="text-lg font-semibold text-emerald-500 mt-8 mb-3" {...props} />,
                                        p: ({ node, ...props }) => <p className="text-base text-slate-300 leading-relaxed mb-6" {...props} />,
                                        ul: ({ node, ...props }) => <ul className="list-disc list-outside pl-6 space-y-3 mb-8 text-slate-400 marker:text-emerald-500" {...props} />,
                                        strong: ({ node, ...props }) => <strong className="font-semibold text-white" {...props} />,
                                        table: ({ node, ...props }) => <div className="overflow-x-auto my-8"><table className="w-full text-sm text-left text-slate-300 border border-slate-700" {...props} /></div>,
                                        thead: ({ node, ...props }) => <thead className="text-xs text-emerald-400 uppercase bg-slate-900 border-b border-slate-700" {...props} />,
                                        tbody: ({ node, ...props }) => <tbody {...props} />,
                                        tr: ({ node, ...props }) => <tr className="bg-slate-900 border-b border-slate-800 last:border-0 hover:bg-slate-800 transition-colors" {...props} />,
                                        th: ({ node, ...props }) => <th scope="col" className="px-6 py-4 font-semibold border-r border-slate-700 last:border-0" {...props} />,
                                        td: ({ node, ...props }) => <td className="px-6 py-4 border-r border-slate-800 last:border-0" {...props} />,
                                    }}
                                >
                                    {consultingAddendum}
                                </ReactMarkdown>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
