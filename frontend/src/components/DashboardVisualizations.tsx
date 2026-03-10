import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
    BarChart, Bar, PieChart, Pie, Cell, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
    LabelList, ScatterChart, Scatter, ZAxis
} from 'recharts';

interface DashboardVisualizationsProps {
    scoredTrendsData: any;
    renderChart?: string;
    renderIndex?: number;
    daysBack?: number;
}

export default function DashboardVisualizations({ scoredTrendsData, renderChart, renderIndex = 0, daysBack = 30 }: DashboardVisualizationsProps) {
    if (!scoredTrendsData || !scoredTrendsData.industry_trends) return null;

    const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#6366f1', '#ec4899', '#8b5cf6'];

    // 1. Trend Momentum Line Chart Data (Top 5 Trends)
    const topTrends = scoredTrendsData.industry_trends.slice(0, 5);
    const momentumData = [
        { name: 'Week 1' },
        { name: 'Week 2' },
        { name: 'Week 3' },
        { name: 'Week 4' }
    ] as any[];

    const trendColorMap: Record<string, string> = {};
    topTrends.forEach((trend: any, i: number) => {
        const trendName = (trend.trend_name || trend.trend || `Trend ${i}`).substring(0, 15);
        trendColorMap[trendName] = COLORS[i % COLORS.length];
        momentumData[0][trendName] = trend.week_by_week_momentum?.Week_1 || 0;
        momentumData[1][trendName] = trend.week_by_week_momentum?.Week_2 || 0;
        momentumData[2][trendName] = trend.week_by_week_momentum?.Week_3 || 0;
        momentumData[3][trendName] = trend.week_by_week_momentum?.Week_4 || 0;
    });

    // 2. Trend Category Distribution — split multi-category strings like "Sustainability,Technology" into individual tags
    const categoryMap: Record<string, number> = {};
    scoredTrendsData.industry_trends.forEach((trend: any) => {
        const cat = trend.strategic_category || "Uncategorized";
        // Categories may be comma-separated, e.g. "Market Expansion,Pricing & Promotions"
        const parts = cat.split(',').map((s: string) => s.trim()).filter(Boolean);
        parts.forEach((part: string) => {
            categoryMap[part] = (categoryMap[part] || 0) + 1;
        });
    });
    const categoryData = Object.entries(categoryMap)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => ({ name: k, value: v }));

    // 3. Channel Distribution Pie Chart (Average over all trends to prevent >100% sums)
    const channelMap: Record<string, number> = {};
    let distCount = 0;
    scoredTrendsData.industry_trends.forEach((trend: any) => {
        const dist = trend.impact_analysis?.Channel_Distribution;
        if (dist && Object.keys(dist).length > 0) {
            distCount++;
            Object.keys(dist).forEach(k => {
                const val = parseInt(dist[k].replace('%', '')) || 0;
                channelMap[k] = (channelMap[k] || 0) + val;
            });
        }
    });
    const pieData = Object.keys(channelMap).map(k => ({
        name: k,
        value: distCount > 0 ? Math.round(channelMap[k] / distCount) : channelMap[k]
    }));

    // 4. Brand Sentiment Breakdown (Grouped Bar Chart) & Strategic Focus (Stacked)
    const brandSentimentData: any[] = [];
    const brandFocusData: any[] = [];

    if (scoredTrendsData.brand_trends) {
        Object.keys(scoredTrendsData.brand_trends).forEach(brand => {
            // Sentiment
            const counts = scoredTrendsData.brand_trends[brand]?.brand_sentiment_counts;
            if (counts) {
                brandSentimentData.push({
                    name: brand,
                    Positive: counts.Positive || 0,
                    Neutral: counts.Neutral || 0,
                    Negative: counts.Negative || 0,
                });
            }

            // Strategic Focus
            const focus = scoredTrendsData.brand_trends[brand]?.brand_category_focus;
            if (focus) {
                brandFocusData.push({
                    name: brand,
                    ...focus
                });
            }
        });
    }
    const SENTIMENT_COLORS = { Positive: '#10b981', Neutral: '#f59e0b', Negative: '#ef4444' };

    // Brand Share of Voice
    const sovPercentages = scoredTrendsData.competitive_analysis?.share_of_voice_percentages || {};
    const sovData = Object.keys(sovPercentages).length > 0
        ? Object.keys(sovPercentages).map(k => ({ name: k, value: parseInt(sovPercentages[k].replace('%', '')) || 0 }))
        : Object.keys(scoredTrendsData.brand_trends || {}).map(brand => {
            const counts = scoredTrendsData.brand_trends[brand]?.brand_sentiment_counts;
            const total = counts ? (counts.Positive || 0) + (counts.Neutral || 0) + (counts.Negative || 0) : 1;
            return { name: String(brand), value: total };
        });

    // Extract all unique strategic focus categories for stacked bar
    const allFocusCategories = new Set<string>();
    brandFocusData.forEach(item => {
        Object.keys(item).forEach(k => {
            if (k !== 'name') allFocusCategories.add(k);
        });
    });
    const focusCategoriesArray = Array.from(allFocusCategories);

    // 5. Emerging Trend Radar (Data Table)
    const emergingTrendsTable = scoredTrendsData.industry_trends.map((trend: any) => ({
        trend_name: trend.trend_name || trend.trend || "Unknown",
        growth_rate: trend.emerging_trend_data?.growth_rate || "N/A",
        early_signal: trend.emerging_trend_data?.early_signal || "Unknown"
    }));

    // 6. Brand Competency Matrix Radar Data
    const brandRadarData: any[] = [
        { metric: "Innovation" },
        { metric: "Market Presence" },
        { metric: "Resilience" }
    ];

    let hasBrandMatrix = false;
    if (scoredTrendsData.brand_trends) {
        Object.keys(scoredTrendsData.brand_trends).forEach(brand => {
            const matrix = scoredTrendsData.brand_trends[brand]?.brand_competency_matrix;
            if (matrix && matrix["Innovation"] !== undefined) {
                hasBrandMatrix = true;
                brandRadarData[0][brand] = matrix["Innovation"];
                brandRadarData[1][brand] = matrix["Market Presence"];
                brandRadarData[2][brand] = matrix["Resilience"];
            } else {
                const trends = scoredTrendsData.brand_trends[brand]?.trends || [];
                let totalOpps = 0;
                let totalRisks = 0;
                trends.forEach((t: any) => {
                    totalOpps += (t.opportunities?.length || 0);
                    totalRisks += (t.risks?.length || 0);
                });
                const unique = scoredTrendsData.competitive_overlap?.unique_trends?.[brand]?.length || 0;
                brandRadarData[0][brand] = totalOpps;
                brandRadarData[1][brand] = 10 - totalRisks;
                brandRadarData[2][brand] = unique;
                hasBrandMatrix = true;
            }
        });
    }

    // 7. Competitive Trend Data
    const sharedTrends = scoredTrendsData.competitive_analysis?.shared_trends || [];
    const uniqueTrendsMap = scoredTrendsData.competitive_analysis?.unique_trends || {};

    // 8. Trend Timeline — filter strictly to the user's selected analysis window
    // Use the most recent source publication date as the "frontier" (most recent known date)
    const allSourceDates: string[] = [];
    scoredTrendsData.industry_trends.forEach((trend: any) => {
        (trend.supporting_sources || []).forEach((src: any) => {
            if (src.date) allSourceDates.push(src.date);
        });
    });
    allSourceDates.sort();
    const frontierDate = allSourceDates.length > 0 ? allSourceDates[allSourceDates.length - 1] : new Date().toISOString().substring(0, 10);
    // Calculate window start: daysBack days before the frontier date
    const windowStartDate = new Date(frontierDate);
    windowStartDate.setDate(windowStartDate.getDate() - daysBack);
    const windowStartStr = windowStartDate.toISOString().substring(0, 10);

    const trendTimeline: { date: string; event: string; trend: string; week: number }[] = [];
    scoredTrendsData.industry_trends.forEach((trend: any) => {
        const timeline = trend.impact_analysis?.Timeline || [];
        timeline.forEach((ev: any) => {
            const dateStr = ev.date || ev.Date || '';
            // STRICT FILTER: only include events within the daysBack window
            if (dateStr && dateStr >= windowStartStr) {
                trendTimeline.push({
                    date: dateStr,
                    event: ev.event || ev.Event || '',
                    trend: (trend.trend_name || trend.trend || '').substring(0, 20),
                    week: trend.week_by_week_momentum
                        ? Math.max(
                            trend.week_by_week_momentum.Week_1 || 0,
                            trend.week_by_week_momentum.Week_2 || 0,
                            trend.week_by_week_momentum.Week_3 || 0,
                            trend.week_by_week_momentum.Week_4 || 0
                        )
                        : 1
                });
            }
        });
    });
    // Sort by date ascending
    trendTimeline.sort((a, b) => a.date.localeCompare(b.date));

    // 9. Risk vs Opportunity Bubble data (using plot_coordinates)
    const riskBubbles = (scoredTrendsData.global_signals?.global_risk_signals || []).map((r: any) => ({
        label: (r.risk || '').substring(0, 30),
        x: r.plot_coordinates?.x_impact || 5,
        y: r.plot_coordinates?.y_probability || 5,
        z: r.severity === 'High' ? 30 : 15,
        type: 'Risk',
        severity: r.severity || 'Medium'
    }));
    const oppBubbles = (scoredTrendsData.global_signals?.global_opportunity_signals || []).map((o: any) => ({
        label: (o.opportunity || '').substring(0, 30),
        x: o.plot_coordinates?.x_impact || 5,
        y: o.plot_coordinates?.y_probability || 5,
        z: o.impact === 'High' ? 30 : 15,
        type: 'Opportunity',
        impact: o.impact || 'Medium'
    }));

    // 10. Brand Risk vs Opportunity score (from brand trend arrays)
    const brandRiskOppData: any[] = [];
    if (scoredTrendsData.brand_trends) {
        Object.keys(scoredTrendsData.brand_trends).forEach(brand => {
            const trends = scoredTrendsData.brand_trends[brand]?.trends || [];
            let risks = 0, opps = 0;
            trends.forEach((t: any) => {
                risks += (t.risks?.length || 0);
                opps += (t.opportunities?.length || 0);
            });
            brandRiskOppData.push({ name: brand, Opportunities: opps, Risks: risks });
        });
    }

    // 11. Emerging Trends Radar Data
    const emergingRadarData: any[] = [
        { metric: "Growth Rate" },
        { metric: "Industry Coverage" },
        { metric: "Consumer Interest" },
        { metric: "Brand Adoption" },
    ];
    let hasEmergingRadar = false;
    const topEmergingTrends = scoredTrendsData.industry_trends.slice(0, 3);
    topEmergingTrends.forEach((trend: any, idx: number) => {
        const metrics = trend.emerging_trend_data?.radar_metrics;
        if (metrics) {
            hasEmergingRadar = true;
            emergingRadarData[0][trend.trend_name] = metrics.growth_rate || 0;
            emergingRadarData[1][trend.trend_name] = metrics.industry_coverage || 0;
            emergingRadarData[2][trend.trend_name] = metrics.consumer_interest || 0;
            emergingRadarData[3][trend.trend_name] = metrics.brand_adoption || 0;
        }
    });

    if (renderChart === 'All-In-One Executive Hook') {
        const sovDataForChart = Object.keys(sovPercentages).map(k => ({
            name: k,
            value: parseInt(sovPercentages[k].replace('%', '')) || 0
        }));

        return (
            <div className="my-8 shadow-sm border border-slate-200 rounded-xl bg-slate-50 p-6" style={{ pageBreakInside: 'avoid' }}>
                <h2 className="text-xl font-extrabold text-slate-800 mb-6 border-b pb-4 tracking-tight">Executive Visual Dashboard</h2>
                <div className="flex flex-wrap gap-6">

                    {/* 1. Trend Momentum Over Time */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex-1 min-w-[300px]" style={{ pageBreakInside: 'avoid' }}>
                        <h3 className="font-bold text-slate-800 mb-4 tracking-tight text-sm">Trend Momentum Over Time</h3>
                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={momentumData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                                    <Tooltip />
                                    <Legend wrapperStyle={{ fontSize: "10px", marginTop: "10px" }} />
                                    {Object.keys(trendColorMap).map(trendName => (
                                        <Line key={trendName} type="monotone" dataKey={trendName} stroke={trendColorMap[trendName]} strokeWidth={2} dot={{ r: 3 }}>
                                        </Line>
                                    ))}
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* 2. Trend Category Distribution - horizontal bar, single categories */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex-1 min-w-[300px]" style={{ pageBreakInside: 'avoid' }}>
                        <h3 className="font-bold text-slate-800 mb-4 tracking-tight text-sm">Trend Category Distribution</h3>
                        <div style={{ height: Math.max(220, categoryData.length * 36) }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={categoryData} layout="vertical" margin={{ top: 4, right: 50, left: 8, bottom: 4 }}>
                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="#e2e8f0" />
                                    <XAxis type="number" hide />
                                    <YAxis
                                        dataKey="name"
                                        type="category"
                                        width={150}
                                        tick={{ fontSize: 10, fill: '#475569', fontWeight: 500 }}
                                        axisLine={false}
                                        tickLine={false}
                                        interval={0}
                                    />
                                    <Tooltip />
                                    <Bar dataKey="value" fill="#6366f1" radius={[0, 6, 6, 0]}>
                                        <LabelList dataKey="value" position="right" style={{ fontSize: '11px', fill: '#4f46e5', fontWeight: 'bold' }} />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* 3. Brand Trend Share (Donut) */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex-1 min-w-[300px]" style={{ pageBreakInside: 'avoid' }}>
                        <h3 className="font-bold text-slate-800 mb-4 tracking-tight text-sm">Brand Trend Share</h3>
                        <div className="h-64 flex flex-col items-center">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={sovDataForChart.length ? sovDataForChart : pieData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={45}
                                        outerRadius={75}
                                        paddingAngle={2}
                                        dataKey="value"
                                        label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                                        labelLine={true}
                                    >
                                        {(sovDataForChart.length ? sovDataForChart : pieData).map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                    <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} verticalAlign="bottom" />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* 4. Brand Strategy Heatmap */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 w-full" style={{ pageBreakInside: 'avoid' }}>
                        <h3 className="font-bold text-slate-800 mb-4 tracking-tight text-sm">Brand Strategy Heatmap</h3>
                        <div className="w-full text-[10px] sm:text-xs">
                            <table className="w-full text-left text-slate-600 border border-slate-200">
                                <thead className="bg-slate-50">
                                    <tr>
                                        <th className="px-3 py-2 font-semibold text-slate-800 border-b border-r bg-slate-100 min-w-[100px] whitespace-nowrap">Brand</th>
                                        {focusCategoriesArray.map(fc => (
                                            <th key={fc} className="px-2 py-2 font-semibold text-slate-700 border-b text-center break-words leading-tight">{fc}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {brandFocusData.map((dataItem, idx) => (
                                        <tr key={idx} className="border-b last:border-0 hover:bg-slate-50 transition-colors">
                                            <td className="px-3 py-3 font-bold text-slate-900 border-r bg-slate-50 whitespace-nowrap">{dataItem.name}</td>
                                            {focusCategoriesArray.map(fc => {
                                                const val = dataItem[fc] || 0;
                                                const opacity = Math.min(val / 10, 1) * 0.9 + 0.1;
                                                return (
                                                    <td key={fc} className="px-4 py-3 text-center border-r font-medium border-slate-100" style={{ backgroundColor: `rgba(14, 165, 233, ${val > 0 ? opacity : 0})`, color: val > 5 ? '#fff' : (val > 0 ? '#0284c7' : '#cbd5e1') }}>
                                                        {val > 0 ? val : '-'}
                                                    </td>
                                                )
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* 5. Overall Brand Sentiment Landscape */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 w-full" style={{ pageBreakInside: 'avoid' }}>
                        <h3 className="font-bold text-slate-800 mb-4 tracking-tight text-sm">Industry Sentiment Snapshot</h3>
                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={brandSentimentData} layout="vertical" margin={{ top: 0, right: 30, left: 40, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
                                    <XAxis type="number" hide />
                                    <YAxis dataKey="name" type="category" width={80} tick={{ fontSize: 11, fill: '#475569', fontWeight: 'bold' }} axisLine={false} tickLine={false} />
                                    <Tooltip />
                                    <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} verticalAlign="bottom" />
                                    <Bar dataKey="Positive" stackId="a" fill="#10b981">
                                        <LabelList dataKey="Positive" position="center" style={{ fontSize: '10px', fill: '#fff', fontWeight: 'bold' }} formatter={(v: any) => v > 0 ? v : ''} />
                                    </Bar>
                                    <Bar dataKey="Neutral" stackId="a" fill="#fcd34d">
                                        <LabelList dataKey="Neutral" position="center" style={{ fontSize: '10px', fill: '#fff', fontWeight: 'bold' }} formatter={(v: any) => v > 0 ? v : ''} />
                                    </Bar>
                                    <Bar dataKey="Negative" stackId="a" fill="#ef4444" radius={[0, 4, 4, 0]}>
                                        <LabelList dataKey="Negative" position="center" style={{ fontSize: '10px', fill: '#fff', fontWeight: 'bold' }} formatter={(v: any) => v > 0 ? v : ''} />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                </div>
            </div>
        );
    }

    if (renderChart === 'Trend Momentum Index') {
        return (
            <div className="my-8 page-break-inside-avoid">
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <h3 className="font-bold text-slate-800 mb-4 tracking-tight uppercase text-sm">Trend Momentum Velocity</h3>
                    <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={momentumData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                                <Tooltip />
                                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} verticalAlign="bottom" />
                                {Object.keys(trendColorMap).map(trendName => (
                                    <Line key={trendName} type="monotone" dataKey={trendName} stroke={trendColorMap[trendName]} strokeWidth={2} dot={{ r: 3 }}>
                                    </Line>
                                ))}
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>
        );
    }

    if (renderChart === 'Channel Distribution') {
        const trend = scoredTrendsData.industry_trends[renderIndex];
        if (!trend) return null;

        const dist = trend.impact_analysis?.Channel_Distribution || {};
        const localPieData = Object.keys(dist).map(k => {
            const v = parseInt(dist[k].replace('%', '')) || 0;
            return { name: k, value: v };
        }).filter(d => d.value > 0);

        const perception = trend.impact_analysis?.Perception || {};
        const posCount = Array.isArray(perception.Positive) ? perception.Positive.length : 0;
        const neuCount = Array.isArray(perception.Neutral) ? perception.Neutral.length : 0;
        const negCount = Array.isArray(perception.Negative) ? perception.Negative.length : 0;
        const sentimentStack = [{ name: 'Sentiment', Positive: posCount, Neutral: neuCount, Negative: negCount }];

        const mom = trend.week_by_week_momentum || {};
        const sparkData = [
            { week: 'W1', val: mom.Week_1 || 0 },
            { week: 'W2', val: mom.Week_2 || 0 },
            { week: 'W3', val: mom.Week_3 || 0 },
            { week: 'W4', val: mom.Week_4 || 0 }
        ];

        // ── Trend Score Component Breakdown ──────────────────────────────────────
        // Compute individual component scores from available Agent 4 raw data
        const totalMentions = (mom.Week_1 || 0) + (mom.Week_2 || 0) + (mom.Week_3 || 0) + (mom.Week_4 || 0);
        // Topic Frequency: based on total mentions, scaled 0–30
        const topicFreqScore = Math.min(Math.round(totalMentions * 7), 30);
        // Growth Rate: from growth_rate_percent field
        const growthRateStr = trend.emerging_trend_data?.growth_rate_percent || 'N/A';
        let growthRateScore: number;
        if (growthRateStr.includes('+') && parseInt(growthRateStr) > 100) growthRateScore = 25;
        else if (growthRateStr.includes('+')) growthRateScore = 18;
        else if (growthRateStr === '0%') growthRateScore = 10;
        else growthRateScore = 5;
        // Source Diversity: based on number of supporting sources
        const srcCount = (trend.supporting_sources || []).length;
        const sourceDiversityScore = Math.min(srcCount * 8, 25);
        // Brand Participation: back-calculate = total - the three above (clamp 0–20)
        const trendScore = trend.trend_score || 0;
        const brandParticipationScore = Math.max(trendScore - topicFreqScore - growthRateScore - sourceDiversityScore, 0);
        const scoreBreakdown = [
            { label: 'Topic Frequency', score: topicFreqScore, max: 30, color: '#6366f1' },
            { label: 'Growth Rate', score: growthRateScore, max: 25, color: '#10b981' },
            { label: 'Source Diversity', score: sourceDiversityScore, max: 25, color: '#f59e0b' },
            { label: 'Brand Participation', score: brandParticipationScore, max: 20, color: '#ec4899' },
        ];

        // Confidence score breakdown (fixed weights from methodology)
        const confidencePct = trend.confidence_score_percent || 0;
        const confFactors = [
            { label: 'Source Credibility', weight: 35, score: Math.round(confidencePct * 0.35) },
            { label: 'Topic Consistency', weight: 25, score: Math.round(confidencePct * 0.25) },
            { label: 'Cross-Platform Presence', weight: 25, score: Math.round(confidencePct * 0.25) },
            { label: 'Evidence Depth', weight: 15, score: Math.round(confidencePct * 0.15) },
        ];

        return (
            <div className="my-4 page-break-inside-avoid">
                {/* Row 1: Score Breakdown panels */}
                <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 mb-3">
                    <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-3">Trend Score Breakdown — {trendScore}/100</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                        {scoreBreakdown.map((item, i) => (
                            <div key={i} className="flex flex-col gap-1">
                                <div className="flex justify-between items-center">
                                    <span className="text-[10px] font-semibold text-slate-600 leading-tight">{item.label}</span>
                                    <span className="text-xs font-black" style={{ color: item.color }}>{item.score}/{item.max}</span>
                                </div>
                                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                    <div className="h-full rounded-full transition-all" style={{ width: `${Math.round((item.score / item.max) * 100)}%`, backgroundColor: item.color }}></div>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="border-t pt-3">
                        <div className="flex justify-between items-center mb-2">
                            <h5 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Confidence Score — {confidencePct}%</h5>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {confFactors.map((f, i) => (
                                <div key={i} className="flex flex-col gap-1">
                                    <div className="flex justify-between items-center">
                                        <span className="text-[10px] font-semibold text-slate-600 leading-tight">{f.label}</span>
                                        <span className="text-[10px] font-black text-indigo-600">{f.score}%</span>
                                    </div>
                                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                        <div className="h-full rounded-full bg-indigo-400" style={{ width: `${f.weight}%` }}></div>
                                    </div>
                                    <span className="text-[9px] text-slate-400">{f.weight}% weight</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Row 2: Channel + Sentiment + Sparkline */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row gap-6 items-center justify-between shadow-inner">
                    {/* 1. Channel Mix Pie */}
                    <div className="flex-1 w-full min-w-0 flex flex-col items-center">
                        <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Channel Mix</h4>
                        <div className="h-32 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={localPieData} cx="50%" cy="50%" innerRadius={25} outerRadius={40} paddingAngle={2} dataKey="value">
                                        {localPieData.map((entry, index) => <Cell key={`c-${index}`} fill={COLORS[index % COLORS.length]} />)}
                                    </Pie>
                                    <Tooltip />
                                    <Legend wrapperStyle={{ fontSize: "9px" }} verticalAlign="bottom" />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* 2. Sentiment Stacked Bar */}
                    <div className="flex-1 w-full min-w-0 border-t md:border-t-0 md:border-l border-slate-200 pt-4 md:pt-0 md:pl-6">
                        <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-4 text-center md:text-left">Trend Sentiment</h4>
                        <div className="h-16 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={sentimentStack} layout="vertical" margin={{ top: 0, right: 20, left: 0, bottom: 0 }}>
                                    <XAxis type="number" hide />
                                    <YAxis dataKey="name" type="category" hide />
                                    <Tooltip />
                                    <Bar dataKey="Positive" stackId="a" fill="#10b981" radius={[4, 0, 0, 4]}>
                                        <LabelList dataKey="Positive" position="center" style={{ fontSize: '10px', fill: '#fff' }} formatter={(v: any) => v > 0 ? v : ''} />
                                    </Bar>
                                    <Bar dataKey="Neutral" stackId="a" fill="#fcd34d">
                                        <LabelList dataKey="Neutral" position="center" style={{ fontSize: '10px', fill: '#fff' }} formatter={(v: any) => v > 0 ? v : ''} />
                                    </Bar>
                                    <Bar dataKey="Negative" stackId="a" fill="#ef4444" radius={[0, 4, 4, 0]}>
                                        <LabelList dataKey="Negative" position="center" style={{ fontSize: '10px', fill: '#fff' }} formatter={(v: any) => v > 0 ? v : ''} />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="flex justify-between text-[10px] text-slate-400 font-medium px-2 mt-1">
                            <span>Positive</span><span>Neutral</span><span>Negative</span>
                        </div>
                    </div>

                    {/* 3. Line Sparkline */}
                    <div className="flex-1 w-full min-w-0 border-t md:border-t-0 md:border-l border-slate-200 pt-4 md:pt-0 md:pl-6">
                        <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 text-center md:text-left">4-Week Sparkline</h4>
                        <div className="h-24 w-full px-4">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={sparkData} margin={{ top: 10, right: 10, left: 10, bottom: 15 }}>
                                    <XAxis dataKey="week" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                                    <Line type="monotone" dataKey="val" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3, fill: '#8b5cf6' }} isAnimationActive={false}>
                                        <LabelList dataKey="val" position="top" style={{ fontSize: '10px', fill: '#64748b' }} />
                                    </Line>
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (renderChart === 'Brand Sentiment & Competency') {
        // Each brand section passes a unique renderIndex (0, 1, 2...)
        // so we render ONLY that one brand, not all of them.
        const bfData = brandFocusData[renderIndex] || brandFocusData[0];
        if (!bfData) return null;

        const brand = bfData.name || "Unknown Brand";
        const sentimentRow = brandSentimentData.find(s => s.name === brand) || { Positive: 0, Neutral: 0, Negative: 0 };
        const sentimentArr = [
            { name: 'Positive', value: sentimentRow.Positive || 0, fill: '#10b981' },
            { name: 'Neutral', value: sentimentRow.Neutral || 0, fill: '#fcd34d' },
            { name: 'Negative', value: sentimentRow.Negative || 0, fill: '#ef4444' }
        ];
        const localBrandRadarData = brandRadarData.map(d => ({ ...d }));

        return (
            <div className="my-8 shadow-sm bg-white p-6 border border-slate-200 rounded-xl space-y-6" style={{ pageBreakInside: 'avoid' }}>
                <h3 className="font-bold text-slate-800 mt-2 tracking-tight uppercase text-sm">{brand} Competency Dashboard</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Radar Chart side */}
                    <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 shadow-inner flex flex-col justify-between">
                        <div>
                            <h4 className="font-bold text-indigo-900 mb-2 truncate text-center">{brand} Competency</h4>
                            <div className="h-64">
                                <ResponsiveContainer width="100%" height="100%">
                                    <RadarChart cx="50%" cy="50%" outerRadius="65%" data={localBrandRadarData}>
                                        <PolarGrid />
                                        <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fontWeight: 'bold' }} dy={4} />
                                        <PolarRadiusAxis domain={[0, 10]} angle={30} />
                                        <Radar name={brand} dataKey={brand} stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.5} />
                                    </RadarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                        {/* Static Score Cards — no hover needed for PDF */}
                        <div className="mt-6 grid grid-cols-3 gap-2">
                            {localBrandRadarData.map((d, i) => (
                                <div key={i} className="text-center p-2 bg-white rounded shadow-sm border border-slate-200">
                                    <div className="text-[10px] text-slate-500 font-semibold uppercase tracking-tight truncate">{d.metric}</div>
                                    <div className="text-sm font-black text-indigo-700">{d[brand] || 0}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Sentiment side */}
                    <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 shadow-inner">
                        <h4 className="font-bold text-indigo-900 mb-2 truncate text-center">{brand} Sentiment</h4>
                        <div className="h-64 pt-4">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={sentimentArr} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: '500', fill: '#475569' }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                                        {sentimentArr.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.fill} />
                                        ))}
                                        <LabelList dataKey="value" position="top" style={{ fontSize: '11px', fontWeight: 'bold', fill: '#334155' }} />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (renderChart === 'Emerging Trend Radar') {

        return (
            <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 my-8 page-break-inside-avoid">
                <div className="text-center mb-6">
                    <h3 className="font-bold text-slate-900 text-lg uppercase tracking-wider">Emerging Trend Indicators</h3>
                    <p className="text-sm text-slate-500 mt-1">Growth vs Industry Coverage vs Adoption metrics</p>
                </div>
                <div className="h-72 w-full mx-auto max-w-2xl bg-slate-50 border border-slate-100 rounded-lg p-4 shadow-inner">
                    <ResponsiveContainer width="100%" height="100%">
                        <RadarChart cx="50%" cy="50%" outerRadius="60%" data={emergingRadarData}>
                            <PolarGrid />
                            <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fontWeight: 'bold' }} dy={4} />
                            <PolarRadiusAxis domain={[0, 10]} angle={30} />
                            {topEmergingTrends.map((trend: any, idx: number) => (
                                <Radar
                                    key={idx}
                                    name={(trend.trend_name || trend.trend).substring(0, 15)}
                                    dataKey={trend.trend_name || trend.trend}
                                    stroke={COLORS[idx % COLORS.length]}
                                    fill={COLORS[idx % COLORS.length]}
                                    fillOpacity={0.3}
                                />
                            ))}
                            <Tooltip />
                            <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} />
                        </RadarChart>
                    </ResponsiveContainer>
                </div>
                {/* PDF Readable Static Metrics Block */}
                <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
                    {topEmergingTrends.map((trend: any, idx: number) => {
                        const metrics = trend.emerging_trend_data?.radar_metrics;
                        if (!metrics) return null;
                        return (
                            <div key={idx} className="border border-slate-200 rounded-lg p-3 bg-slate-50 shadow-sm leading-tight page-break-inside-avoid">
                                <strong className="text-xs uppercase tracking-wider block mb-2" style={{ color: COLORS[idx % COLORS.length] }}>{(trend.trend_name || trend.trend).substring(0, 25)}</strong>
                                <ul className="text-xs space-y-1 font-medium text-slate-700">
                                    <li className="flex justify-between border-b border-slate-200 pb-1"><span>Growth Rate</span><span>{metrics.growth_rate}/10</span></li>
                                    <li className="flex justify-between border-b border-slate-200 pb-1"><span>Coverage</span><span>{metrics.industry_coverage}/10</span></li>
                                    <li className="flex justify-between border-b border-slate-200 pb-1"><span>Interest</span><span>{metrics.consumer_interest}/10</span></li>
                                    <li className="flex justify-between"><span>Adoption</span><span>{metrics.brand_adoption}/10</span></li>
                                </ul>
                            </div>
                        )
                    })}
                </div>
            </div>
        );
    }

    if (renderChart === 'Competitive Trend Map') {
        return (
            <div className="my-8 page-break-inside-avoid">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Shared Trends */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <h3 className="font-bold text-slate-800 mb-4 tracking-tight uppercase text-sm border-b pb-2">Shared Industry Trends</h3>
                        <div className="flex flex-wrap gap-2">
                            {sharedTrends.map((st: any, idx: number) => (
                                <span key={idx} className="bg-slate-100 text-slate-700 px-3 py-1.5 rounded-md text-xs font-semibold border border-slate-200">
                                    {typeof st === 'string' ? st : (st.trend_name || st.name || JSON.stringify(st))}
                                </span>
                            ))}
                            {sharedTrends.length === 0 && <span className="text-slate-400 text-sm">No shared trends detected.</span>}
                        </div>
                    </div>

                    {/* Unique Trends */}
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <h3 className="font-bold text-slate-800 mb-4 tracking-tight uppercase text-sm border-b pb-2">Unique Brand Focus</h3>
                        <div className="space-y-4">
                            {Object.keys(uniqueTrendsMap).map((b, idx) => (
                                <div key={idx}>
                                    <h4 className="text-xs font-bold text-indigo-600 uppercase mb-1">{b}</h4>
                                    <div className="flex flex-wrap gap-2">
                                        {(uniqueTrendsMap[b] || []).map((ut: any, tidx: number) => (
                                            <span key={tidx} className="bg-indigo-50 text-indigo-700 px-2 py-1 rounded text-[11px] font-medium border border-indigo-100">
                                                {typeof ut === 'string' ? ut : (ut.trend_name || ut.name || JSON.stringify(ut))}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (renderChart === 'Trend Timeline') {
        if (trendTimeline.length === 0) return <div className="text-slate-400 text-sm my-4">No timeline data available.</div>;
        return (
            <div className="my-6 bg-white p-6 rounded-xl shadow-sm border border-slate-200 page-break-inside-avoid">
                <h3 className="font-bold text-slate-900 text-lg uppercase tracking-wider mb-6 text-center">Intelligence Event Timeline</h3>
                <div className="relative border-l-2 border-indigo-300 ml-4 space-y-5">
                    {trendTimeline.map((item, idx) => (
                        <div key={idx} className="relative pl-7">
                            <span className="absolute -left-[7px] top-2 w-3 h-3 rounded-full bg-indigo-500 ring-4 ring-indigo-50 shadow"></span>
                            <div className="text-xs font-bold text-indigo-600 mb-0.5">{item.date}</div>
                            <div className="text-sm text-slate-800 font-medium leading-tight mb-1">{item.event}</div>
                            <span className="inline-block text-[10px] uppercase font-bold tracking-wider text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">{item.trend}</span>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (renderChart === 'Sentiment Distribution') {
        // Aggregate sentiment across all industry trends
        const aggSentiment: Record<string, number> = { Positive: 0, Neutral: 0, Negative: 0 };
        scoredTrendsData.industry_trends.forEach((trend: any) => {
            const p = trend.impact_analysis?.Perception || {};
            aggSentiment.Positive += Array.isArray(p.Positive) ? p.Positive.length : 0;
            aggSentiment.Neutral += Array.isArray(p.Neutral) ? p.Neutral.length : 0;
            aggSentiment.Negative += Array.isArray(p.Negative) ? p.Negative.length : 0;
        });
        const sentimentDistData = [
            { name: 'Positive', value: aggSentiment.Positive, fill: '#10b981' },
            { name: 'Neutral', value: aggSentiment.Neutral, fill: '#f59e0b' },
            { name: 'Negative', value: aggSentiment.Negative, fill: '#ef4444' },
        ].filter(d => d.value > 0);
        const total = sentimentDistData.reduce((s, d) => s + d.value, 0);
        return (
            <div className="my-6 bg-white p-6 rounded-xl shadow-sm border border-slate-200 page-break-inside-avoid">
                <h3 className="font-bold text-slate-900 text-lg uppercase tracking-wider mb-4 text-center">Industry Sentiment Distribution</h3>
                <div className="flex flex-col md:flex-row gap-6 items-center">
                    <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={sentimentDistData}
                                    cx="50%" cy="50%"
                                    innerRadius={50} outerRadius={80}
                                    paddingAngle={3}
                                    dataKey="value"
                                    label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                                >
                                    {sentimentDistData.map((entry, idx) => (
                                        <Cell key={idx} fill={entry.fill} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend wrapperStyle={{ fontSize: '12px' }} />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex flex-col gap-3 min-w-[160px]">
                        {sentimentDistData.map((d, idx) => (
                            <div key={idx} className="flex items-center gap-3">
                                <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: d.fill }}></div>
                                <div className="text-sm font-semibold text-slate-700">{d.name}</div>
                                <div className="ml-auto text-sm font-bold" style={{ color: d.fill }}>{d.value}</div>
                                <div className="text-xs text-slate-400">({total > 0 ? ((d.value / total) * 100).toFixed(0) : 0}%)</div>
                            </div>
                        ))}
                        <div className="border-t pt-2 mt-1 text-xs text-slate-400">Based on {scoredTrendsData.industry_trends.length} industry trends</div>
                    </div>
                </div>
            </div>
        );
    }

    if (renderChart === 'Risk vs Opportunity Matrix') {
        const hasData = riskBubbles.length > 0 || oppBubbles.length > 0;
        if (!hasData) return null;
        return (
            <div className="my-6 bg-white p-6 rounded-xl shadow-sm border border-slate-200 page-break-inside-avoid">
                <h3 className="font-bold text-slate-900 text-lg uppercase tracking-wider mb-2 text-center">Risk vs Opportunity Impact Matrix</h3>
                <p className="text-xs text-slate-500 text-center mb-4">X = Business Impact · Y = Probability · Bubble size = severity/importance</p>
                <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart margin={{ top: 10, right: 30, left: 10, bottom: 30 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis type="number" dataKey="x" domain={[0, 10]} name="Impact" label={{ value: 'Business Impact →', position: 'insideBottom', offset: -15, fontSize: 11, fill: '#64748b' }} tick={{ fontSize: 10 }} />
                            <YAxis type="number" dataKey="y" domain={[0, 10]} name="Probability" label={{ value: 'Probability →', angle: -90, position: 'insideLeft', offset: 15, fontSize: 11, fill: '#64748b' }} tick={{ fontSize: 10 }} />
                            <ZAxis type="number" dataKey="z" range={[200, 800]} />
                            <Tooltip
                                cursor={{ strokeDasharray: '3 3' }}
                                content={({ active, payload }) => {
                                    if (active && payload && payload[0]) {
                                        const d = payload[0].payload;
                                        return (
                                            <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-lg text-sm max-w-[200px]">
                                                <div className="font-bold" style={{ color: d.type === 'Risk' ? '#ef4444' : '#10b981' }}>{d.type}</div>
                                                <div className="text-slate-700 text-xs mt-1 leading-tight">{d.label}</div>
                                                <div className="text-slate-500 text-xs mt-1">Impact: {d.x}/10 · Prob: {d.y}/10</div>
                                            </div>
                                        );
                                    }
                                    return null;
                                }}
                            />
                            <Scatter name="Risks" data={riskBubbles} fill="#ef4444" fillOpacity={0.6}>
                                <LabelList dataKey="label" position="top" style={{ fontSize: '8px', fill: '#ef4444' }} />
                            </Scatter>
                            <Scatter name="Opportunities" data={oppBubbles} fill="#10b981" fillOpacity={0.6}>
                                <LabelList dataKey="label" position="top" style={{ fontSize: '8px', fill: '#10b981' }} />
                            </Scatter>
                            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '20px' }} />
                        </ScatterChart>
                    </ResponsiveContainer>
                </div>
                {/* Static legend for PDF */}
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <div className="text-xs font-bold text-red-600 uppercase mb-2 border-b border-red-100 pb-1">🔴 Risks</div>
                        {riskBubbles.map((r: any, i: number) => (
                            <div key={i} className="text-xs text-slate-700 py-1 border-b border-slate-50 flex justify-between">
                                <span className="leading-tight pr-2">{r.label}</span>
                                <span className="font-bold text-red-500 whitespace-nowrap">{r.severity}</span>
                            </div>
                        ))}
                    </div>
                    <div>
                        <div className="text-xs font-bold text-emerald-600 uppercase mb-2 border-b border-emerald-100 pb-1">🟢 Opportunities</div>
                        {oppBubbles.map((o: any, i: number) => (
                            <div key={i} className="text-xs text-slate-700 py-1 border-b border-slate-50 flex justify-between">
                                <span className="leading-tight pr-2">{o.label}</span>
                                <span className="font-bold text-emerald-500 whitespace-nowrap">{o.impact}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    if (renderChart === 'Brand Risk-Opportunity Score') {
        if (brandRiskOppData.length === 0) return null;
        return (
            <div className="my-6 bg-white p-6 rounded-xl shadow-sm border border-slate-200 page-break-inside-avoid">
                <h3 className="font-bold text-slate-900 text-lg uppercase tracking-wider mb-2 text-center">Brand Risk vs Opportunity Balance</h3>
                <p className="text-xs text-slate-500 text-center mb-4">Number of identified risks and opportunities per brand across all trend categories</p>
                <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={brandRiskOppData} margin={{ top: 20, right: 30, left: 0, bottom: 10 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                            <XAxis dataKey="name" tick={{ fontSize: 12, fontWeight: 'bold' }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                            <Tooltip />
                            <Legend wrapperStyle={{ fontSize: '11px' }} verticalAlign="bottom" />
                            <Bar dataKey="Opportunities" fill="#10b981" radius={[4, 4, 0, 0]}>
                                <LabelList dataKey="Opportunities" position="top" style={{ fontSize: '11px', fontWeight: 'bold', fill: '#10b981' }} />
                            </Bar>
                            <Bar dataKey="Risks" fill="#ef4444" radius={[4, 4, 0, 0]}>
                                <LabelList dataKey="Risks" position="top" style={{ fontSize: '11px', fontWeight: 'bold', fill: '#ef4444' }} />
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-3">
                    {brandRiskOppData.map((d: any, i: number) => (
                        <div key={i} className="border border-slate-200 rounded-lg p-3 bg-slate-50 text-center">
                            <div className="font-bold text-slate-800 text-sm mb-2">{d.name}</div>
                            <div className="flex justify-around">
                                <div><div className="text-lg font-black text-emerald-600">{d.Opportunities}</div><div className="text-[10px] text-slate-400 uppercase">Opps</div></div>
                                <div className="border-l border-slate-200"></div>
                                <div><div className="text-lg font-black text-red-500">{d.Risks}</div><div className="text-[10px] text-slate-400 uppercase">Risks</div></div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (renderChart) {
        return <div className="p-4 rounded border-dashed border-2 border-slate-200 text-slate-400 text-center my-4">Chart not found: {renderChart}</div>;
    }


    return (
        <div className="space-y-8">
            <h2 className="text-2xl font-bold text-slate-900 border-b pb-2">1. Industry Analytics Section</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

                {/* Chart 1: Line Chart for Trend Momentum */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 lg:col-span-2">
                    <h3 className="font-bold text-slate-800 mb-4 tracking-tight">Trend Momentum Velocity (Top 5)</h3>
                    <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={momentumData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                                <YAxis />
                                <Tooltip />
                                <Legend wrapperStyle={{ fontSize: "12px" }} />
                                <Line type="monotone" dataKey="Week_1" stroke="#cbd5e1" strokeWidth={2} />
                                <Line type="monotone" dataKey="Week_2" stroke="#94a3b8" strokeWidth={2} />
                                <Line type="monotone" dataKey="Week_3" stroke="#818cf8" strokeWidth={2} />
                                <Line type="monotone" dataKey="Week_4" stroke="#4f46e5" strokeWidth={3}>
                                    <LabelList dataKey="Week_4" position="top" style={{ fontSize: '10px', fill: '#4f46e5', fontWeight: 'bold' }} />
                                </Line>
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Chart 2: Category Distribution */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <h3 className="font-bold text-slate-800 mb-4 tracking-tight">Industry Strategic Categories</h3>
                    <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={categoryData} margin={{ top: 20, right: 20, left: -20, bottom: 60 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="name" tick={{ fontSize: 10, angle: -45, textAnchor: 'end' }} />
                                <YAxis />
                                <Tooltip />
                                <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]}>
                                    <LabelList dataKey="value" position="top" style={{ fontSize: '12px', fill: '#333', fontWeight: 'bold' }} />
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Chart 3: Channel Distribution Pie Chart */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <h3 className="font-bold text-slate-800 mb-4 tracking-tight">Channel Share of Voice</h3>
                    <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                                <Pie
                                    data={pieData}
                                    cx="50%"
                                    cy="50%"
                                    outerRadius={80}
                                    dataKey="value"
                                    label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                                    labelLine={false}
                                >
                                    {pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend wrapperStyle={{ fontSize: "12px", marginTop: "10px" }} />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>

            </div>

            <h2 className="text-2xl font-bold text-slate-900 border-b pb-2 pt-6">2. Brand-Specific Analytics Section</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Chart 4: Brand Sentiment Breakdown Grouped Bar Chart */}
                {brandSentimentData.length > 0 && (
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <h3 className="font-bold text-slate-800 mb-4 tracking-tight">Brand Sentiment Breakdown</h3>
                        <div className="h-72">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={brandSentimentData} margin={{ top: 20, right: 0, left: -20, bottom: 60 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="name" tick={{ fontSize: 12, angle: -45, textAnchor: 'end' }} />
                                    <YAxis />
                                    <Tooltip />
                                    <Legend wrapperStyle={{ fontSize: "12px" }} verticalAlign="bottom" />
                                    <Bar dataKey="Positive" fill={SENTIMENT_COLORS.Positive} radius={[2, 2, 0, 0]}>
                                        <LabelList dataKey="Positive" position="top" style={{ fontSize: '10px', fill: '#10b981', fontWeight: 'bold' }} />
                                    </Bar>
                                    <Bar dataKey="Neutral" fill={SENTIMENT_COLORS.Neutral} radius={[2, 2, 0, 0]}>
                                        <LabelList dataKey="Neutral" position="top" style={{ fontSize: '10px', fill: '#f59e0b', fontWeight: 'bold' }} />
                                    </Bar>
                                    <Bar dataKey="Negative" fill={SENTIMENT_COLORS.Negative} radius={[2, 2, 0, 0]}>
                                        <LabelList dataKey="Negative" position="top" style={{ fontSize: '10px', fill: '#ef4444', fontWeight: 'bold' }} />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}

                {/* Chart 6: Brand Competency Matrix */}
                {hasBrandMatrix && (
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <h3 className="font-bold text-slate-800 mb-4 tracking-tight">Brand Competency Matrix</h3>
                        <div className="h-72">
                            <ResponsiveContainer width="100%" height="100%">
                                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={brandRadarData}>
                                    <PolarGrid />
                                    <PolarAngleAxis dataKey="metric" tick={{ fontSize: 12, fontWeight: 'bold' }} />
                                    <PolarRadiusAxis angle={30} domain={[0, 10]} />
                                    {Object.keys(scoredTrendsData.brand_trends).map((brand, idx) => (
                                        <Radar
                                            key={brand}
                                            name={brand}
                                            dataKey={brand}
                                            stroke={COLORS[idx % COLORS.length]}
                                            fill={COLORS[idx % COLORS.length]}
                                            fillOpacity={0.4}
                                        />
                                    ))}
                                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                                    <Tooltip />
                                </RadarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}

                {/* NEW: Brand Strategic Focus Stacked Bar Chart */}
                {brandFocusData.length > 0 && (
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 lg:col-span-2">
                        <h3 className="font-bold text-slate-800 mb-4 tracking-tight">Brand Strategic Focus Areas</h3>
                        <div className="h-72">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={brandFocusData} margin={{ top: 20, right: 20, left: -20, bottom: 60 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="name" tick={{ fontSize: 12, angle: -45, textAnchor: 'end' }} />
                                    <YAxis />
                                    <Tooltip />
                                    <Legend wrapperStyle={{ fontSize: "12px" }} verticalAlign="bottom" />
                                    {focusCategoriesArray.map((category, idx) => (
                                        <Bar key={category} dataKey={category} stackId="a" fill={COLORS[idx % COLORS.length]}>
                                            <LabelList dataKey={category} position="inside" style={{ fontSize: '10px', fill: '#fff', fontWeight: 'bold' }}
                                                formatter={(value: any) => Number(value) > 0 ? value : ''} />
                                        </Bar>
                                    ))}
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}

                {/* NEW Risk vs Opportunity bubble chart */}
                {(riskBubbles.length > 0 || oppBubbles.length > 0) && (
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 lg:col-span-2">
                        <h3 className="font-bold text-slate-800 mb-1 tracking-tight">Risk vs Opportunity Impact Matrix</h3>
                        <p className="text-xs text-slate-400 mb-4">X = Business Impact · Y = Probability · Size = severity</p>
                        <div className="h-72">
                            <ResponsiveContainer width="100%" height="100%">
                                <ScatterChart margin={{ top: 10, right: 30, left: 10, bottom: 30 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <XAxis type="number" dataKey="x" domain={[0, 10]} name="Impact" label={{ value: 'Business Impact →', position: 'insideBottom', offset: -15, fontSize: 10, fill: '#94a3b8' }} tick={{ fontSize: 9 }} />
                                    <YAxis type="number" dataKey="y" domain={[0, 10]} name="Probability" label={{ value: 'Probability →', angle: -90, position: 'insideLeft', offset: 10, fontSize: 10, fill: '#94a3b8' }} tick={{ fontSize: 9 }} />
                                    <ZAxis type="number" dataKey="z" range={[200, 800]} />
                                    <Tooltip formatter={(val: any, name: any, props: any) => [props.payload.label, props.payload.type]} />
                                    <Scatter name="Risks" data={riskBubbles} fill="#ef4444" fillOpacity={0.65} />
                                    <Scatter name="Opportunities" data={oppBubbles} fill="#10b981" fillOpacity={0.65} />
                                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                                </ScatterChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}

                {/* NEW Brand Risk vs Opportunity */}
                {brandRiskOppData.length > 0 && (
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <h3 className="font-bold text-slate-800 mb-1 tracking-tight">Brand Risk vs Opportunity Balance</h3>
                        <p className="text-xs text-slate-400 mb-4">Identified strategic risks and opportunities per brand</p>
                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={brandRiskOppData} margin={{ top: 20, right: 10, left: -20, bottom: 10 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: 'bold' }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 10 }} axisLine={false} />
                                    <Tooltip />
                                    <Legend wrapperStyle={{ fontSize: '11px' }} verticalAlign="bottom" />
                                    <Bar dataKey="Opportunities" fill="#10b981" radius={[4, 4, 0, 0]}>
                                        <LabelList dataKey="Opportunities" position="top" style={{ fontSize: '11px', fontWeight: 'bold', fill: '#10b981' }} />
                                    </Bar>
                                    <Bar dataKey="Risks" fill="#ef4444" radius={[4, 4, 0, 0]}>
                                        <LabelList dataKey="Risks" position="top" style={{ fontSize: '11px', fontWeight: 'bold', fill: '#ef4444' }} />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}

                {/* Chart: Brand Share of Voice Pie Chart */}
                {sovData.length > 0 && (
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <h3 className="font-bold text-slate-800 mb-4 tracking-tight">Brand Share of Voice</h3>
                        <div className="h-72">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                                    <Pie
                                        data={sovData}
                                        cx="50%"
                                        cy="50%"
                                        outerRadius={80}
                                        dataKey="value"
                                        label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                                        labelLine={false}
                                    >
                                        {sovData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                    <Legend wrapperStyle={{ fontSize: "12px", marginTop: "10px" }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}
            </div>

            <h2 className="text-2xl font-bold text-slate-900 border-b pb-2 pt-6">3. Data Tables</h2>

            {/* Chart 7: Competitive Trend Map */}
            {(sharedTrends.length > 0 || Object.keys(uniqueTrendsMap).length > 0) && (
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <h3 className="font-bold text-slate-800 mb-4 tracking-tight">Competitive Trend Analysis</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Shared Trends */}
                        <div>
                            <h4 className="font-semibold text-emerald-600 mb-2 text-sm uppercase tracking-wider">Shared Trends</h4>
                            <div className="space-y-3">
                                {sharedTrends.map((st: any, idx: number) => (
                                    <div key={idx} className="p-4 bg-slate-50 border border-slate-100 rounded-lg">
                                        <div className="font-medium text-slate-900">{st.trend_name}</div>
                                        <div className="mt-2 flex flex-wrap gap-1">
                                            {(st.brands || []).map((b: string) => (
                                                <span key={b} className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200 shadow-sm">{b}</span>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                        {/* Unique Trends */}
                        <div>
                            <h4 className="font-semibold text-indigo-600 mb-2 text-sm uppercase tracking-wider">Unique Brand Focus</h4>
                            <div className="space-y-3">
                                {Object.keys(uniqueTrendsMap).map((brandKey: string, idx: number) => {
                                    const utrends = uniqueTrendsMap[brandKey] || [];
                                    if (utrends.length === 0) return null;
                                    return (
                                        <div key={idx} className="p-4 bg-slate-50 border border-slate-100 rounded-lg">
                                            <div className="font-medium text-slate-900 mb-2 pb-1 border-b border-slate-200">{brandKey}</div>
                                            <ul className="list-disc list-inside text-xs text-slate-600 space-y-1">
                                                {utrends.map((u: string, i: number) => (
                                                    <li key={i}>{u}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Chart 5: Emerging Trend Radar (Data Table) */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <h3 className="font-bold text-slate-800 mb-4 tracking-tight">Emerging Trend Signals</h3>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-slate-600">
                        <thead className="text-xs text-slate-700 uppercase bg-slate-50 border-b border-slate-200">
                            <tr>
                                <th scope="col" className="px-6 py-3 font-semibold">Trend Name</th>
                                <th scope="col" className="px-6 py-3 font-semibold">Growth Rate</th>
                                <th scope="col" className="px-6 py-3 font-semibold">Early Signal</th>
                            </tr>
                        </thead>
                        <tbody>
                            {emergingTrendsTable.map((trend: any, idx: number) => (
                                <tr key={idx} className="bg-white border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors">
                                    <td className="px-6 py-4 font-medium text-slate-900">{trend.trend_name}</td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2 py-1 rounded text-xs font-bold shadow-sm ${trend.growth_rate.includes('+') ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-700 border border-slate-200'}`}>
                                            {trend.growth_rate}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2 py-1 rounded-full text-xs font-semibold shadow-sm ${trend.early_signal.toLowerCase().includes('explosive') || trend.early_signal.toLowerCase().includes('emerging')
                                            ? 'bg-amber-100 text-amber-700 border border-amber-200'
                                            : 'bg-indigo-100 text-indigo-700 border border-indigo-200'
                                            }`}>
                                            {trend.early_signal}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Chart 8: Timeline - use trendTimeline (not allTimelineEvents) */}
            {trendTimeline.length > 0 && (
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 page-break-before">
                    <h3 className="font-bold text-slate-800 mb-4 tracking-tight">Intelligence Event Timeline</h3>
                    <div className="relative border-l-2 border-indigo-200 ml-3 space-y-5 mt-4">
                        {trendTimeline.slice(0, 20).map((item, idx) => (
                            <div key={idx} className="relative pl-6">
                                <span className="absolute -left-[6px] top-1.5 w-3 h-3 rounded-full bg-indigo-500 ring-4 ring-indigo-50"></span>
                                <div className="text-xs font-bold text-indigo-600 mb-1">{item.date}</div>
                                <div className="text-sm text-slate-800 font-medium mb-1">{item.event}</div>
                                <div className="inline-flex items-center text-[10px] uppercase font-bold tracking-wider text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                                    {item.trend}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
