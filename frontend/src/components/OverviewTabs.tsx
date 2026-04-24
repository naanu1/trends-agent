"use client";

import { useState } from "react";
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
    BarChart, Bar, PieChart, Pie, Cell, LabelList,
    RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar
} from "recharts";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { TrendingUp, Layers, ShieldCheck, Activity, Globe, ChevronRight, AlertTriangle, Lightbulb, Award } from "lucide-react";

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#6366f1', '#ec4899', '#8b5cf6'];

// ── Tiny helpers ─────────────────────────────────────────────────────────────

function MomentumBadge({ value }: { value: string }) {
    const c =
        value === 'Explosive' ? 'bg-red-100 text-red-700 border-red-200' :
            value === 'High' ? 'bg-orange-100 text-orange-700 border-orange-200' :
                value === 'Medium' ? 'bg-yellow-100 text-yellow-700 border-yellow-200' :
                    'bg-slate-100 text-slate-500 border-slate-200';
    return <span className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded border inline-block ${c}`}>{value || '—'}</span>;
}

function ScoreBar({ label, score, max, color }: { label: string; score: number; max: number; color: string }) {
    const pct = Math.min(Math.round((score / (max || 1)) * 100), 100);
    return (
        <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                <span>{label}</span><span style={{ color }}>{score}</span>
            </div>
            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
            </div>
        </div>
    );
}

// ── Industry Trend Full Card ─────────────────────────────────────────────────

function IndustryTrendCard({ trend, idx }: { trend: any; idx: number }) {
    const color = COLORS[idx % COLORS.length];
    const trendScore = trend.trend_score || 0;
    const confidence = trend.confidence_score_percent || 0;
    const momentum = trend.momentum_indicator || 'Medium';
    const category = trend.strategic_category || '';

    // 4-week sparkline
    const mom = trend.week_by_week_momentum || {};
    const sparkData = [
        { w: 'W1', v: mom.Week_1 || 0 },
        { w: 'W2', v: mom.Week_2 || 0 },
        { w: 'W3', v: mom.Week_3 || 0 },
        { w: 'W4', v: mom.Week_4 || 0 },
    ];

    // Score breakdown
    const totalMentions = sparkData.reduce((s, d) => s + d.v, 0);
    const topicFreq = Math.min(Math.round(totalMentions * 7), 30);
    const growthStr = trend.emerging_trend_data?.growth_rate_percent || 'N/A';
    let growthScore = 5;
    if (growthStr.includes('+') && parseInt(growthStr) > 100) growthScore = 25;
    else if (growthStr.includes('+')) growthScore = 18;
    else if (growthStr === '0%') growthScore = 10;
    const srcDiv = Math.min((trend.supporting_sources || []).length * 8, 25);
    const brandP = Math.max(trendScore - topicFreq - growthScore - srcDiv, 0);

    // Sentiment
    const perception = trend.impact_analysis?.Perception || {};
    const sentData = [
        { name: 'Positive', v: Array.isArray(perception.Positive) ? perception.Positive.length : 0, fill: '#10b981' },
        { name: 'Neutral', v: Array.isArray(perception.Neutral) ? perception.Neutral.length : 0, fill: '#f59e0b' },
        { name: 'Negative', v: Array.isArray(perception.Negative) ? perception.Negative.length : 0, fill: '#ef4444' },
    ].filter(d => d.v > 0);

    // Channel mix
    const dist = trend.impact_analysis?.Channel_Distribution || {};
    const chanData = Object.keys(dist).map(k => ({
        name: k, value: parseInt((dist[k] || '0').replace('%', '')) || 0
    })).filter(d => d.value > 0);

    // Brands impacted (Identify field)
    const brandsImpacted: string[] = Array.isArray(trend.impact_analysis?.Identify) ? trend.impact_analysis.Identify : [];
    const motives: string[] = Array.isArray(trend.impact_analysis?.Motive) ? trend.impact_analysis.Motive : [];

    return (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden" style={{ borderLeft: `4px solid ${color}` }}>
            {/* ── Header ── */}
            <div className="px-5 py-4 flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                        <span className="flex-shrink-0 w-6 h-6 rounded-full text-[11px] font-bold text-white flex items-center justify-center" style={{ backgroundColor: color }}>
                            {idx + 1}
                        </span>
                        <h3 className="font-bold text-slate-900 text-base leading-snug">{trend.trend_name}</h3>
                    </div>
                    {category && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full border font-semibold uppercase tracking-wider mb-2 inline-block" style={{ color, borderColor: color + '40', backgroundColor: color + '10' }}>
                            {category}
                        </span>
                    )}
                </div>
                <div className="flex-shrink-0 text-right">
                    <div className="text-3xl font-black" style={{ color }}>{trendScore}</div>
                    <div className="text-[10px] text-slate-400 font-medium mb-1">/ 100</div>
                    <MomentumBadge value={momentum} />
                    <div className="text-[10px] text-slate-400 mt-1">Confidence {confidence}%</div>
                </div>
            </div>

            {/* ── Text content ── */}
            <div className="px-5 pb-4 space-y-3 border-b border-slate-100">
                {trend.short_description && (
                    <p className="text-sm text-slate-700 leading-relaxed">{trend.short_description}</p>
                )}
                {trend.why_trending && (
                    <div>
                        <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider mb-1">Why It's Trending</p>
                        <p className="text-sm text-slate-600 leading-relaxed">{trend.why_trending}</p>
                    </div>
                )}
                {motives.length > 0 && (
                    <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Consumer Motives</p>
                        <div className="flex flex-wrap gap-1.5">
                            {motives.slice(0, 4).map((m, i) => (
                                <span key={i} className="text-[11px] bg-slate-50 border border-slate-200 px-2 py-0.5 rounded text-slate-600">{m}</span>
                            ))}
                        </div>
                    </div>
                )}
                {brandsImpacted.length > 0 && (
                    <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Brands Involved</p>
                        <div className="flex flex-wrap gap-1.5">
                            {brandsImpacted.map((b, i) => (
                                <span key={i} className="text-[11px] font-semibold bg-indigo-50 border border-indigo-100 text-indigo-700 px-2 py-0.5 rounded">{b}</span>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* ── Charts row ── */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 border-b border-slate-100">
                {/* Score breakdown */}
                <div className="space-y-2">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Score Breakdown</p>
                    <ScoreBar label="Topic Frequency" score={topicFreq} max={30} color="#6366f1" />
                    <ScoreBar label="Growth Rate" score={growthScore} max={25} color="#10b981" />
                    <ScoreBar label="Source Diversity" score={srcDiv} max={25} color="#f59e0b" />
                    <ScoreBar label="Brand Participation" score={brandP} max={Math.max(brandP, 20)} color="#ec4899" />
                </div>

                {/* 4-Week sparkline */}
                <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">4-Week Momentum</p>
                    <div className="h-28">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={sparkData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                <XAxis dataKey="w" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 9, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                                <Tooltip contentStyle={{ fontSize: 11 }} />
                                <Line type="monotone" dataKey="v" stroke={color} strokeWidth={2.5} dot={{ r: 3, fill: color }} isAnimationActive={false}>
                                    <LabelList dataKey="v" position="top" style={{ fontSize: '9px', fill: '#64748b' }} />
                                </Line>
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Sentiment + Channel */}
                <div className="space-y-2">
                    {sentData.length > 0 && (
                        <>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Sentiment</p>
                            <div className="h-16">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={sentData} margin={{ top: 0, right: 0, left: -28, bottom: 0 }}>
                                        <XAxis dataKey="name" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} />
                                        <Bar dataKey="v" radius={[3, 3, 0, 0]}>
                                            {sentData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                                            <LabelList dataKey="v" position="top" style={{ fontSize: '9px', fill: '#64748b' }} />
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </>
                    )}
                    {chanData.length > 0 && (
                        <>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1">Channel Mix</p>
                            <div className="h-14">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={chanData} cx="50%" cy="50%" outerRadius={24} dataKey="value" paddingAngle={2}>
                                            {chanData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                        </Pie>
                                        <Tooltip contentStyle={{ fontSize: 10 }} />
                                        <Legend wrapperStyle={{ fontSize: '9px' }} iconSize={6} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* ── Sources ── */}
            {(trend.supporting_sources || []).length > 0 && (
                <div className="px-5 py-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Sources</p>
                    <div className="flex flex-wrap gap-1.5">
                        {(trend.supporting_sources || []).slice(0, 5).map((src: any, i: number) => (
                            <a key={i} href={src.url} target="_blank" rel="noopener noreferrer"
                                className="text-[10px] text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 hover:bg-indigo-100 transition truncate max-w-[180px]">
                                {src.source_name || 'Source'}
                            </a>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

// ── Industry Section ──────────────────────────────────────────────────────────

function IndustrySection({ scoredTrendsData, daysBack }: { scoredTrendsData: any; daysBack: number }) {
    const top5 = (scoredTrendsData?.industry_trends || []).slice(0, 5);

    if (top5.length === 0) {
        return <div className="text-center text-slate-400 py-20">No industry trend data available.</div>;
    }

    // Category distribution
    const catMap: Record<string, number> = {};
    (scoredTrendsData?.industry_trends || []).forEach((t: any) => {
        (t.strategic_category || 'Other').split(',').map((s: string) => s.trim()).filter(Boolean).forEach((p: string) => {
            catMap[p] = (catMap[p] || 0) + 1;
        });
    });
    const catData = Object.entries(catMap).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ name: k, value: v }));

    // Aggregate sentiment
    const aggSent = { Positive: 0, Neutral: 0, Negative: 0 };
    (scoredTrendsData?.industry_trends || []).forEach((t: any) => {
        const p = t.impact_analysis?.Perception || {};
        aggSent.Positive += Array.isArray(p.Positive) ? p.Positive.length : 0;
        aggSent.Neutral += Array.isArray(p.Neutral) ? p.Neutral.length : 0;
        aggSent.Negative += Array.isArray(p.Negative) ? p.Negative.length : 0;
    });
    const sentData = [
        { name: 'Positive', value: aggSent.Positive, fill: '#10b981' },
        { name: 'Neutral', value: aggSent.Neutral, fill: '#f59e0b' },
        { name: 'Negative', value: aggSent.Negative, fill: '#ef4444' },
    ].filter(d => d.value > 0);

    // Momentum velocity top 5
    const momentumData = [{ name: 'W1' }, { name: 'W2' }, { name: 'W3' }, { name: 'W4' }] as any[];
    const trendKeys = top5.map((t: any, i: number) => {
        const name = (t.trend_name || `Trend ${i + 1}`).substring(0, 18);
        momentumData[0][name] = t.week_by_week_momentum?.Week_1 || 0;
        momentumData[1][name] = t.week_by_week_momentum?.Week_2 || 0;
        momentumData[2][name] = t.week_by_week_momentum?.Week_3 || 0;
        momentumData[3][name] = t.week_by_week_momentum?.Week_4 || 0;
        return name;
    });

    return (
        <div className="space-y-6">
            {/* Overview charts */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5" />Momentum Velocity (Top 5 Trends)
                    </p>
                    <div className="h-44">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={momentumData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                <Tooltip />
                                <Legend wrapperStyle={{ fontSize: '10px' }} />
                                {trendKeys.map((k: string, i: number) => (
                                    <Line key={k} type="monotone" dataKey={k} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
                                ))}
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Industry Sentiment</p>
                    <div className="h-44">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie data={sentData} cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={3} dataKey="value"
                                    label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}>
                                    {sentData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                                </Pie>
                                <Tooltip />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="md:col-span-3 bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5" />Trend Category Distribution
                    </p>
                    <div style={{ height: Math.max(100, catData.length * 30) }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={catData} layout="vertical" margin={{ top: 0, right: 60, left: 8, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                                <XAxis type="number" hide />
                                <YAxis dataKey="name" type="category" width={160} tick={{ fontSize: 11, fill: '#475569', fontWeight: 500 }} axisLine={false} tickLine={false} interval={0} />
                                <Tooltip />
                                <Bar dataKey="value" fill="#4f46e5" radius={[0, 6, 6, 0]}>
                                    <LabelList dataKey="value" position="right" style={{ fontSize: '11px', fill: '#4f46e5', fontWeight: 'bold' }} />
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Top 5 Trend Cards */}
            <div>
                <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-indigo-500" />Top 5 Industry Trends
                </h3>
                <div className="space-y-5">
                    {top5.map((trend: any, idx: number) => (
                        <IndustryTrendCard key={idx} trend={trend} idx={idx} />
                    ))}
                </div>
            </div>
        </div>
    );
}

// ── Brand Trend Full Card ─────────────────────────────────────────────────────

function BrandTrendCard({ brand, brandData, color }: { brand: string; brandData: any; color: string }) {
    const topTrend = (brandData?.trends || [])[0];
    const sentCounts = brandData?.brand_sentiment_counts || {};

    const sentArr = [
        { name: 'Positive', v: sentCounts.Positive || 0, fill: '#10b981' },
        { name: 'Neutral', v: sentCounts.Neutral || 0, fill: '#f59e0b' },
        { name: 'Negative', v: sentCounts.Negative || 0, fill: '#ef4444' },
    ].filter(d => d.v > 0);

    // Competency matrix
    const matrix = brandData?.brand_competency_matrix || {};
    const radarData = [
        { metric: 'Innovation' },
        { metric: 'Market Presence' },
        { metric: 'Resilience' },
    ] as any[];
    radarData[0][brand] = matrix['Innovation'] || 0;
    radarData[1][brand] = matrix['Market Presence'] || 0;
    radarData[2][brand] = matrix['Resilience'] || 0;

    // Brand risk/opp count
    const trends = brandData?.trends || [];
    const oppCount = trends.reduce((s: number, t: any) => s + (t.opportunities?.length || 0), 0);
    const riskCount = trends.reduce((s: number, t: any) => s + (t.risks?.length || 0), 0);

    // Top trend sparkline if exists
    const sparkData = topTrend?.week_by_week_momentum ? [
        { w: 'W1', v: topTrend.week_by_week_momentum?.Week_1 || 0 },
        { w: 'W2', v: topTrend.week_by_week_momentum?.Week_2 || 0 },
        { w: 'W3', v: topTrend.week_by_week_momentum?.Week_3 || 0 },
        { w: 'W4', v: topTrend.week_by_week_momentum?.Week_4 || 0 },
    ] : null;

    return (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden" style={{ borderTop: `4px solid ${color}` }}>
            {/* Brand header */}
            <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100">
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                    <h4 className="font-extrabold text-slate-800 text-base uppercase tracking-wider">{brand}</h4>
                </div>
                <div className="flex gap-2">
                    <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded font-semibold">+{sentCounts.Positive || 0} Positive</span>
                    <span className="text-xs bg-yellow-50 text-yellow-700 border border-yellow-200 px-2 py-0.5 rounded font-semibold">{sentCounts.Neutral || 0} Neutral</span>
                    <span className="text-xs bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 rounded font-semibold">-{sentCounts.Negative || 0} Negative</span>
                </div>
            </div>

            {topTrend ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
                    {/* Left: Text */}
                    <div className="p-5 space-y-4 border-r border-slate-100">
                        {/* Trend name + scores */}
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Top Trend</p>
                            <h5 className="font-bold text-slate-900 text-sm leading-snug mb-2">{topTrend.trend_name || topTrend.strategic_focus}</h5>
                            <div className="flex gap-2 flex-wrap">
                                {topTrend.TREND_SCORE && <span className="text-[11px] font-bold px-2 py-0.5 rounded" style={{ color, backgroundColor: color + '15' }}>Score: {topTrend.TREND_SCORE}</span>}
                                {topTrend.MOMENTUM && <MomentumBadge value={topTrend.MOMENTUM} />}
                                {topTrend.GROWTH_RATE && <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">↑ {topTrend.GROWTH_RATE}</span>}
                            </div>
                        </div>

                        {/* What */}
                        {topTrend.what && (
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">What</p>
                                <p className="text-sm text-slate-700 leading-relaxed">{typeof topTrend.what === 'string' ? topTrend.what : JSON.stringify(topTrend.what)}</p>
                            </div>
                        )}

                        {/* Why */}
                        {topTrend.why && (
                            <div>
                                <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider mb-1">Why It's Happening</p>
                                <p className="text-sm text-slate-600 leading-relaxed">{typeof topTrend.why === 'string' ? topTrend.why : JSON.stringify(topTrend.why)}</p>
                            </div>
                        )}

                        {/* So What */}
                        {topTrend.so_what && (
                            <div>
                                <p className="text-[10px] font-bold text-amber-500 uppercase tracking-wider mb-1">So What (Implications)</p>
                                <p className="text-sm text-slate-600 leading-relaxed">{typeof topTrend.so_what === 'string' ? topTrend.so_what : JSON.stringify(topTrend.so_what)}</p>
                            </div>
                        )}

                        {/* Now What */}
                        {topTrend.now_what && (
                            <div>
                                <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider mb-1">Now What (Action)</p>
                                <p className="text-sm text-slate-600 leading-relaxed">{typeof topTrend.now_what === 'string' ? topTrend.now_what : JSON.stringify(topTrend.now_what)}</p>
                            </div>
                        )}

                        {/* Opportunities */}
                        {Array.isArray(topTrend.opportunities) && topTrend.opportunities.length > 0 && (
                            <div>
                                <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                    <Lightbulb className="w-3 h-3" />Opportunities
                                </p>
                                <ul className="space-y-1.5">
                                    {topTrend.opportunities.map((o: any, i: number) => (
                                        <li key={i} className="flex items-start gap-1.5 text-xs text-slate-600 leading-relaxed">
                                            <ChevronRight className="w-3 h-3 text-emerald-400 flex-shrink-0 mt-0.5" />
                                            {typeof o === 'string' ? o : JSON.stringify(o)}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Risks */}
                        {Array.isArray(topTrend.risks) && topTrend.risks.length > 0 && (
                            <div>
                                <p className="text-[10px] font-bold text-red-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                                    <AlertTriangle className="w-3 h-3" />Risks
                                </p>
                                <ul className="space-y-1.5">
                                    {topTrend.risks.map((r: any, i: number) => (
                                        <li key={i} className="flex items-start gap-1.5 text-xs text-slate-600 leading-relaxed">
                                            <ChevronRight className="w-3 h-3 text-red-400 flex-shrink-0 mt-0.5" />
                                            {typeof r === 'string' ? r : JSON.stringify(r)}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Competitive signals — [{competitor, signal}] array */}
                        {Array.isArray(topTrend.competitive_signals) && topTrend.competitive_signals.length > 0 && (
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Competitive Signals</p>
                                <ul className="space-y-1.5">
                                    {topTrend.competitive_signals.map((cs: any, i: number) => (
                                        <li key={i} className="text-xs text-slate-600 leading-relaxed">
                                            {typeof cs === 'string' ? cs : (
                                                <><span className="font-semibold text-slate-800">{cs.competitor}: </span>{cs.signal}</>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        {typeof topTrend.competitive_signals === 'string' && topTrend.competitive_signals && (
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Competitive Signals</p>
                                <p className="text-xs text-slate-500 italic">{topTrend.competitive_signals}</p>
                            </div>
                        )}

                        {/* Sources */}
                        {(topTrend.supporting_sources || []).length > 0 && (
                            <div className="pt-2 border-t border-slate-100">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Sources</p>
                                <div className="flex flex-wrap gap-1.5">
                                    {(topTrend.supporting_sources || []).slice(0, 4).map((src: any, i: number) => (
                                        <a key={i} href={src.url} target="_blank" rel="noopener noreferrer"
                                            className="text-[10px] text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 hover:bg-indigo-100 transition truncate max-w-[180px]">
                                            {src.source_name || 'Source'}
                                        </a>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right: Charts */}
                    <div className="p-5 space-y-4 bg-slate-50">
                        {/* Sentiment bar */}
                        {sentArr.length > 0 && (
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Brand Sentiment Breakdown</p>
                                <div className="h-28">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={sentArr} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                            <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                                            <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} />
                                            <Bar dataKey="v" radius={[4, 4, 0, 0]}>
                                                {sentArr.map((e, i) => <Cell key={i} fill={e.fill} />)}
                                                <LabelList dataKey="v" position="top" style={{ fontSize: '10px', fill: '#64748b', fontWeight: 'bold' }} />
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        )}

                        {/* Sparkline if momentum data exists */}
                        {sparkData && (
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">4-Week Momentum</p>
                                <div className="h-24">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={sparkData} margin={{ top: 5, right: 5, left: -22, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                            <XAxis dataKey="w" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                                            <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} />
                                            <Tooltip contentStyle={{ fontSize: 11 }} />
                                            <Line type="monotone" dataKey="v" stroke={color} strokeWidth={2.5} dot={{ r: 3, fill: color }} isAnimationActive={false}>
                                                <LabelList dataKey="v" position="top" style={{ fontSize: '9px', fill: '#64748b' }} />
                                            </Line>
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        )}

                        {/* Competency radar */}
                        {(matrix['Innovation'] !== undefined || matrix['Market Presence'] !== undefined) && (
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Competency Radar</p>
                                <div className="h-36">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <RadarChart cx="50%" cy="50%" outerRadius="65%" data={radarData}>
                                            <PolarGrid />
                                            <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10 }} />
                                            <PolarRadiusAxis domain={[0, 10]} angle={30} tick={{ fontSize: 9 }} />
                                            <Radar name={brand} dataKey={brand} stroke={color} fill={color} fillOpacity={0.35} />
                                            <Tooltip contentStyle={{ fontSize: 10 }} />
                                        </RadarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        )}

                        {/* Opp vs Risk summary */}
                        <div className="grid grid-cols-2 gap-3 pt-2">
                            <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-3 text-center">
                                <p className="text-xl font-black text-emerald-600">{oppCount}</p>
                                <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider">Opportunities</p>
                            </div>
                            <div className="bg-red-50 border border-red-100 rounded-lg p-3 text-center">
                                <p className="text-xl font-black text-red-600">{riskCount}</p>
                                <p className="text-[10px] text-red-600 font-bold uppercase tracking-wider">Risks</p>
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="p-5 text-sm text-slate-400 text-center">No trend data available for this brand.</div>
            )}
        </div>
    );
}

// ── Brands Section ────────────────────────────────────────────────────────────

function BrandsSection({ scoredTrendsData }: { scoredTrendsData: any }) {
    const brandTrends = scoredTrendsData?.brand_trends || {};
    const brandNames = Object.keys(brandTrends);

    if (brandNames.length === 0) {
        return <div className="text-center text-slate-400 py-20">No brand data available.</div>;
    }

    // Share of voice
    const sovPercentages = scoredTrendsData?.competitive_analysis?.share_of_voice_percentages || {};
    const sovData = Object.keys(sovPercentages).length > 0
        ? Object.keys(sovPercentages).map(k => ({ name: k, value: parseInt(sovPercentages[k].replace('%', '')) || 0 }))
        : brandNames.map(brand => {
            const c = brandTrends[brand]?.brand_sentiment_counts || {};
            return { name: brand, value: (c.Positive || 0) + (c.Neutral || 0) + (c.Negative || 0) };
        });

    // Stacked bar for all brand sentiment
    const sentBarData = brandNames.map(brand => {
        const c = brandTrends[brand]?.brand_sentiment_counts || {};
        return { name: brand, Positive: c.Positive || 0, Neutral: c.Neutral || 0, Negative: c.Negative || 0 };
    });

    return (
        <div className="space-y-6">
            {/* Overview charts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Brand Share of Voice</p>
                    <div className="h-48">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie data={sovData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={2} dataKey="value"
                                    label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}>
                                    {sovData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                </Pie>
                                <Tooltip />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Brand Sentiment Comparison</p>
                    <div className="h-48">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={sentBarData} layout="vertical" margin={{ top: 0, right: 20, left: 50, bottom: 0 }}>
                                <XAxis type="number" hide />
                                <YAxis dataKey="name" type="category" width={60} tick={{ fontSize: 11, fontWeight: 'bold', fill: '#475569' }} axisLine={false} tickLine={false} />
                                <Tooltip />
                                <Legend wrapperStyle={{ fontSize: '10px' }} verticalAlign="bottom" />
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

            {/* One trend card per brand */}
            <div>
                <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Award className="w-4 h-4 text-indigo-500" />Top Trend Per Brand
                </h3>
                <div className="space-y-6">
                    {brandNames.map((brand, i) => (
                        <BrandTrendCard key={brand} brand={brand} brandData={brandTrends[brand]} color={COLORS[i % COLORS.length]} />
                    ))}
                </div>
            </div>
        </div>
    );
}

// ── Consultant Section ────────────────────────────────────────────────────────

function ConsultantSection({ consultingAddendum }: { consultingAddendum: string }) {
    if (!consultingAddendum) {
        return <div className="text-center text-slate-400 py-20">Strategic consulting report not available.</div>;
    }
    return (
        <div className="bg-white rounded-xl border-2 border-indigo-200 overflow-hidden shadow-sm">
            <div className="px-6 py-5 border-b border-indigo-100 bg-gradient-to-r from-indigo-50 to-purple-50 flex items-center gap-3">
                <div className="bg-indigo-600 text-white rounded-lg p-2">
                    <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="font-extrabold text-lg text-indigo-900 tracking-tight">Executive Strategic Consulting Report</h3>
            </div>
            <div className="p-8">
                <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                        h1: ({ node, ...props }) => <h1 className="text-2xl font-extrabold text-slate-900 mt-8 mb-4 tracking-tight border-b pb-3 border-indigo-100" {...props} />,
                        h2: ({ node, ...props }) => <h2 className="text-xl font-bold text-indigo-800 mt-8 mb-3 tracking-tight" {...props} />,
                        h3: ({ node, ...props }) => <h3 className="text-base font-semibold text-indigo-600 mt-6 mb-2" {...props} />,
                        p: ({ node, ...props }) => <p className="text-sm text-slate-600 leading-relaxed mb-4" {...props} />,
                        ul: ({ node, ...props }) => <ul className="list-disc list-outside pl-5 space-y-2 mb-6 text-slate-600 marker:text-indigo-400" {...props} />,
                        ol: ({ node, ...props }) => <ol className="list-decimal list-outside pl-5 space-y-2 mb-6 text-slate-600" {...props} />,
                        li: ({ node, ...props }) => <li className="text-sm leading-relaxed" {...props} />,
                        strong: ({ node, ...props }) => <strong className="font-semibold text-slate-800" {...props} />,
                        table: ({ node, ...props }) => <div className="overflow-x-auto my-6"><table className="w-full text-sm text-left text-slate-600 border border-slate-200" {...props} /></div>,
                        thead: ({ node, ...props }) => <thead className="text-xs text-slate-700 uppercase bg-indigo-50 border-b border-indigo-200" {...props} />,
                        tbody: ({ node, ...props }) => <tbody {...props} />,
                        tr: ({ node, ...props }) => <tr className="border-b border-slate-100 hover:bg-indigo-50 transition-colors" {...props} />,
                        th: ({ node, ...props }) => <th className="px-4 py-3 font-semibold text-slate-800 border-r border-slate-200 last:border-0" {...props} />,
                        td: ({ node, ...props }) => <td className="px-4 py-3 border-r border-slate-100 last:border-0" {...props} />,
                    }}
                >
                    {consultingAddendum}
                </ReactMarkdown>
            </div>
        </div>
    );
}

// ── Main Export ───────────────────────────────────────────────────────────────

interface OverviewTabsProps {
    scoredTrendsData?: any | null;
    consultingAddendum?: string | null;
    daysBack?: number;
}

export default function OverviewTabs({ scoredTrendsData, consultingAddendum, daysBack = 30 }: OverviewTabsProps) {
    const [activeTab, setActiveTab] = useState<'industry' | 'brands' | 'consultant'>('industry');

    const hasIndustry = (scoredTrendsData?.industry_trends || []).length > 0;
    const hasBrands = Object.keys(scoredTrendsData?.brand_trends || {}).length > 0;
    const hasConsultant = !!consultingAddendum;

    if (!hasIndustry && !hasBrands && !hasConsultant) {
        return (
            <div className="flex items-center justify-center py-20 text-slate-400 text-sm">
                Run an intelligence scan first to see the overview here.
            </div>
        );
    }

    const TABS = [
        { id: 'industry' as const, label: 'Industry', icon: TrendingUp, available: hasIndustry },
        { id: 'brands' as const, label: 'Brands', icon: Layers, available: hasBrands },
        { id: 'consultant' as const, label: 'Strategic Consulting', icon: ShieldCheck, available: hasConsultant },
    ];

    return (
        <div className="flex flex-col">
            {/* Tab bar */}
            <div className="border-b border-slate-200 bg-slate-50 flex overflow-x-auto">
                {TABS.map(tab => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            disabled={!tab.available}
                            className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold border-b-2 transition-all whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed
                                ${isActive ? 'border-indigo-600 text-indigo-700 bg-white' : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100'}`}
                        >
                            <Icon className="w-4 h-4" />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* Content */}
            <div className="p-5 overflow-auto">
                {activeTab === 'industry' && hasIndustry && <IndustrySection scoredTrendsData={scoredTrendsData} daysBack={daysBack} />}
                {activeTab === 'brands' && hasBrands && <BrandsSection scoredTrendsData={scoredTrendsData} />}
                {activeTab === 'consultant' && hasConsultant && <ConsultantSection consultingAddendum={consultingAddendum!} />}
            </div>
        </div>
    );
}
