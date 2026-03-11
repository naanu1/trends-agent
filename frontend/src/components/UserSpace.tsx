import { useState, useEffect } from "react";
import { Loader2, CheckCircle2, ShieldCheck, ChevronDown, ChevronUp, Beaker, TrendingUp, Presentation, Download } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import DashboardVisualizations from "./DashboardVisualizations";

export default function UserSpace({ logs, isRunning, finalReport, consultingAddendum, scoredTrendsData, daysBack = 30 }: { logs: any[], isRunning: boolean, finalReport: string | null, consultingAddendum?: string | null, scoredTrendsData?: any | null, daysBack?: number }) {
    const [expandedLog, setExpandedLog] = useState<number | null>(null);
    const [activeReportTab, setActiveReportTab] = useState<number>(1);
    const [isPdfGenerating, setIsPdfGenerating] = useState(false);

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

    const handleDownloadPDF = () => {
        const reportEl = document.getElementById('executive-report-container');
        if (!reportEl) return;

        setIsPdfGenerating(true);

        // Preserve original DOM position so we can restore after printing
        const originalParent = reportEl.parentElement as HTMLElement;
        const originalNextSibling = reportEl.nextSibling;

        // Create a dedicated print root directly under <body>.
        // This lets us target ONLY this element via "body > *:not(#_pdf_root)"
        // without any html2canvas lab()/oklch() CSS parsing issues.
        const printRoot = document.createElement('div');
        printRoot.id = '_pdf_root';
        document.body.appendChild(printRoot);
        printRoot.appendChild(reportEl);

        // Inject targeted print CSS
        const style = document.createElement('style');
        style.id = '_pdf_style';
        style.textContent = `
            @media print {
                @page { margin: 12mm; size: A4 portrait; }

                /* Force color accuracy */
                * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }

                /* Hide the entire page except our isolated print root */
                body > *:not(#_pdf_root) { display: none !important; }

                #_pdf_root {
                    display: block !important;
                    width: 100% !important;
                    background: white !important;
                }

                /* Let everything inside be naturally visible */
                #_pdf_root * {
                    overflow: visible !important;
                    max-height: none !important;
                }

                /* Still hide pdf-hide elements (buttons, tab bars etc.) */
                #_pdf_root .pdf-hide,
                #_pdf_root [data-pdf-hide] {
                    display: none !important;
                }

                /* Page break hints */
                h1, h2, h3 { page-break-after: avoid !important; }
                table { page-break-inside: avoid !important; }
                tr, li, p { page-break-inside: avoid; }
            }
        `;
        document.head.appendChild(style);

        const restoreDOM = () => {
            style.remove();
            if (originalNextSibling) {
                originalParent.insertBefore(reportEl, originalNextSibling);
            } else {
                originalParent.appendChild(reportEl);
            }
            printRoot.remove();
            setIsPdfGenerating(false);
            window.removeEventListener('afterprint', restoreDOM);
        };

        // Give the browser a frame to recalculate layout before printing
        setTimeout(() => {
            window.addEventListener('afterprint', restoreDOM);
            window.print();
            // Safety fallback — afterprint may not fire in some browsers
            setTimeout(restoreDOM, 15000);
        }, 250);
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
        <div className="flex flex-col gap-8 max-w-4xl mx-auto pb-20 print:block">

            {/* Simulation Stepper Logic */}
            <div className="space-y-4 print:hidden pdf-hide">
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
                                            {log.agent.includes("Agent 8") && "Synthesized all intelligence into the final CEO-level strategic consulting addendum."}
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
                            disabled={isPdfGenerating}
                            className="bg-slate-800 hover:bg-slate-900 text-white shadow-sm font-semibold rounded-md py-2 px-4 flex justify-center items-center gap-2 transition disabled:opacity-60 disabled:cursor-wait pdf-hide print:hidden"
                            data-pdf-hide="true"
                        >
                            {isPdfGenerating ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating PDF...</> : <><Download className="w-4 h-4" /> Export PDF</>}
                        </button>
                    </div>

                    {reportTabs.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-visible print:block print:overflow-visible">

                            {/* Modern Saas Tab Bar */}
                            <div className="flex border-b border-slate-200 bg-slate-50 overflow-x-auto print:hidden pdf-hide">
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

                                // Show ALL tabs when generating PDF (so canvas captures everything)
                                const isVisible = isActive || isPdfGenerating;

                                return (
                                    <div key={idx} className={`${isVisible ? 'block' : 'hidden'} p-10 bg-white`} style={isPdfGenerating && idx > 0 ? { borderTop: '3px solid #e2e8f0', marginTop: '0' } : {}}>
                                        <div>
                                            {(() => {

                                                // CRITICAL RULE 5: FALLBACK CLEANUPS
                                                // 1. Hide messy +999% and N/A growth rates
                                                markdownContent = markdownContent.replace(/(\+999%|\+100\.0%|Inf%)/g, 'N/A');

                                                // 2. Hide Empty Competitive Signal blocks
                                                markdownContent = markdownContent.replace(/\*\*Competitive Signals:\*\*(?:(?!(\*\*Risks\*\*|###|#)).)*?(?:No competitive signals|none|N\/A|empty)(?:(?!(\*\*Risks\*\*|###|#)).)*?(?=\*\*Risks\*\*|###|#)/gi, "");

                                                // 3. Strip old score methodology text
                                                markdownContent = markdownContent.replace(/\*\(Methodology:[^)]+\)\*/g, '');
                                                markdownContent = markdownContent.replace(/\*\(Scale:[^)]+\)\*/g, '');
                                                markdownContent = markdownContent.replace(/\*\(Factors considered:[^)]+\)\*/g, '');

                                                // 4. Strip Agent-5 "Score Component | Score | Max | Basis" table
                                                // Line-by-line: handles any line ending (\r\n or \n), any whitespace.
                                                markdownContent = (() => {
                                                    const lines = markdownContent.split(/\r?\n/);
                                                    const out: string[] = [];
                                                    let inScoreTable = false;
                                                    for (const line of lines) {
                                                        const trimmed = line.trim();
                                                        if (!inScoreTable && trimmed.startsWith('|') && /score[\s_]*component/i.test(trimmed)) {
                                                            inScoreTable = true;
                                                            continue;
                                                        }
                                                        if (inScoreTable) {
                                                            if (trimmed.startsWith('|')) continue;
                                                            inScoreTable = false;
                                                        }
                                                        out.push(line);
                                                    }
                                                    return out.join('\n');
                                                })();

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
                                                                    h2: ({ node, ...props }) => <h2 className="text-2xl font-bold text-slate-800 mt-10 mb-4 tracking-tight" style={{ pageBreakAfter: 'avoid' }} {...props} />,
                                                                    h3: ({ node, ...props }) => <h3 className="text-xl font-semibold text-indigo-700 mt-10 mb-3" style={{ pageBreakAfter: 'avoid' }} {...props} />,
                                                                    p: ({ node, ...props }) => <p className="text-base text-slate-600 leading-relaxed mb-6" style={{ pageBreakInside: 'avoid' }} {...props} />,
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
                                                                    table: ({ node, ...props }) => {
                                                                        try {
                                                                            const allChildren: any[] = (node as any).children || [];
                                                                            const headerRow = allChildren[0];
                                                                            const cells: string[] = (headerRow?.children || []).map((cell: any) => {
                                                                                const inner = cell?.children?.[0];
                                                                                return String(inner?.value ?? inner?.children?.[0]?.value ?? "").toLowerCase().trim();
                                                                            });
                                                                            const h = cells.join(" ");
                                                                            if (h.includes("score component") || (h.includes("score") && h.includes("basis")) || (h.includes("score") && h.includes("max") && cells.length >= 3)) {
                                                                                return null;
                                                                            }
                                                                        } catch (_) { }
                                                                        return <div className="overflow-x-auto print:overflow-visible my-8"><table className="w-full text-sm text-left text-slate-600 border border-slate-200" {...props} /></div>;
                                                                    },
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
                                                                daysBack={daysBack}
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

                    {/* Executive Strategic Consulting Addendum — inside the main printable container */}
                    {consultingAddendum && (
                        <div className="mt-10 bg-white rounded-2xl shadow-lg border-2 border-indigo-200 overflow-visible">
                            <div className="border-b border-indigo-100 bg-gradient-to-r from-indigo-50 to-purple-50 px-6 py-5 flex items-center gap-3">
                                <div className="bg-indigo-600 text-white rounded-lg p-2">
                                    <ShieldCheck className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="font-extrabold text-lg text-indigo-900 tracking-tight">Executive Strategic Consulting Report</h3>
                                </div>
                            </div>
                            <div className="p-10">
                                <ReactMarkdown
                                    remarkPlugins={[remarkGfm]}
                                    components={{
                                        h1: ({ node, ...props }) => <h1 className="text-3xl font-extrabold text-slate-900 mt-10 mb-6 tracking-tight border-b pb-4 border-indigo-100" {...props} />,
                                        h2: ({ node, ...props }) => <h2 className="text-xl font-bold text-indigo-800 mt-10 mb-4 tracking-tight" style={{ pageBreakAfter: 'avoid' }} {...props} />,
                                        h3: ({ node, ...props }) => <h3 className="text-lg font-semibold text-indigo-600 mt-8 mb-3" style={{ pageBreakAfter: 'avoid' }} {...props} />,
                                        p: ({ node, ...props }) => <p className="text-base text-slate-600 leading-relaxed mb-6" style={{ pageBreakInside: 'avoid' }} {...props} />,
                                        ul: ({ node, ...props }) => <ul className="list-disc list-outside pl-6 space-y-3 mb-8 text-slate-600 marker:text-indigo-400" {...props} />,
                                        ol: ({ node, ...props }) => <ol className="list-decimal list-outside pl-6 space-y-3 mb-8 text-slate-600 marker:text-indigo-600 font-medium" {...props} />,
                                        li: ({ node, ...props }) => <li className="pl-1 leading-relaxed" {...props} />,
                                        strong: ({ node, ...props }) => <strong className="font-semibold text-slate-800" {...props} />,
                                        table: ({ node, ...props }) => {
                                            try {
                                                const allChildren: any[] = (node as any).children || [];
                                                const headerRow = allChildren[0];
                                                const cells: string[] = (headerRow?.children || []).map((cell: any) => {
                                                    const inner = cell?.children?.[0];
                                                    return String(inner?.value ?? inner?.children?.[0]?.value ?? "").toLowerCase().trim();
                                                });
                                                const h = cells.join(" ");
                                                if (h.includes("score component") || (h.includes("score") && h.includes("basis")) || (h.includes("score") && h.includes("max") && cells.length >= 3)) {
                                                    return null;
                                                }
                                            } catch (_) { }
                                            return <div className="overflow-x-auto print:overflow-visible my-8"><table className="w-full text-sm text-left text-slate-600 border border-slate-200" {...props} /></div>;
                                        },
                                        thead: ({ node, ...props }) => <thead className="text-xs text-slate-700 uppercase bg-indigo-50 border-b border-indigo-200" {...props} />,
                                        tbody: ({ node, ...props }) => <tbody {...props} />,
                                        tr: ({ node, ...props }) => <tr className="bg-white border-b border-slate-100 last:border-0 hover:bg-indigo-50 transition-colors" {...props} />,
                                        th: ({ node, ...props }) => <th scope="col" className="px-6 py-4 font-semibold text-slate-800 border-r border-slate-200 last:border-0" {...props} />,
                                        td: ({ node, ...props }) => <td className="px-6 py-4 border-r border-slate-100 last:border-0" {...props} />,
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
