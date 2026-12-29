import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Tag,
  Edit2,
  Trash2,
  CheckCircle2,
  ListTodo,
  TrendingUp,
  BarChart3,
  PieChart as PieIcon,
  LayoutGrid,
  BarChart2,
  Layers,
  Award,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LabelList,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { ProgressBar } from '../components/common/ProgressRing';
import { CustomSelect } from '../components/common/CustomSelect';
import '../styles/pages/categories.css';

function TrajectoryTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    const completed = payload.find((p) => p.dataKey === 'completed')?.value ?? 0;
    const pending = payload.find((p) => p.dataKey === 'pending')?.value ?? 0;
    const total = completed + pending;
    return (
      <div className="categories-tooltip">
        <div className="categories-tooltip__label">{label}</div>
        <div className="categories-tooltip__list">
          {payload.map((entry, index) => {
            const isCompleted = entry.dataKey === 'completed';
            return (
              <div key={index} className="categories-tooltip__row">
                <span className="categories-tooltip__name">
                  <span
                    className={`categories-tooltip__dot ${
                      isCompleted ? 'categories-tooltip__dot--completed' : 'categories-tooltip__dot--pending'
                    }`}
                  />
                  {entry.name}:
                </span>
                <strong
                  className={`categories-tooltip__value ${
                    isCompleted ? 'categories-tooltip__value--completed' : 'categories-tooltip__value--pending'
                  }`}
                >
                  {entry.value}
                </strong>
              </div>
            );
          })}
          <div className="categories-tooltip__row" style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 4, marginTop: 2 }}>
            <span className="categories-tooltip__name">Total:</span>
            <strong className="categories-tooltip__value">{total}</strong>
          </div>
        </div>
      </div>
    );
  }
  return null;
}

function WorkloadPieTooltip({ active, payload, totalTasksCount }) {
  if (active && payload && payload.length) {
    const item = payload[0]?.payload || {};
    const pct = totalTasksCount > 0 ? Math.round((item.total / totalTasksCount) * 100) : 0;
    return (
      <div className="categories-tooltip">
        <div className="categories-tooltip__label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: item.color,
              display: 'inline-block',
            }}
          />
          <span>{item.name}</span>
        </div>
        <div className="categories-tooltip__list">
          <div className="categories-tooltip__row">
            <span className="categories-tooltip__name">Tasks:</span>
            <strong className="categories-tooltip__value">{item.total}</strong>
          </div>
          <div className="categories-tooltip__row">
            <span className="categories-tooltip__name">Share:</span>
            <strong className="categories-tooltip__value" style={{ color: item.color }}>{pct}%</strong>
          </div>
        </div>
      </div>
    );
  }
  return null;
}

function CategoryBarTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    const row = payload[0]?.payload || {};
    return (
      <div className="categories-tooltip">
        <div className="categories-tooltip__label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {row.color && (
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                backgroundColor: row.color,
                display: 'inline-block',
              }}
            />
          )}
          <span>{label}</span>
          {typeof row.rate === 'number' && (
            <span style={{ marginLeft: 'auto', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {row.rate}% done
            </span>
          )}
        </div>
        <div className="categories-tooltip__list">
          {payload.map((entry, index) => {
            const isCompleted = entry.dataKey === 'completed';
            return (
              <div key={index} className="categories-tooltip__row">
                <span className="categories-tooltip__name">
                  <span
                    className={`categories-tooltip__dot ${
                      isCompleted ? 'categories-tooltip__dot--completed' : 'categories-tooltip__dot--pending'
                    }`}
                  />
                  {entry.name}:
                </span>
                <strong
                  className={`categories-tooltip__value ${
                    isCompleted ? 'categories-tooltip__value--completed' : 'categories-tooltip__value--pending'
                  }`}
                >
                  {entry.value}
                </strong>
              </div>
            );
          })}
          {typeof row.total === 'number' && (
            <div className="categories-tooltip__row" style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 4, marginTop: 2 }}>
              <span className="categories-tooltip__name">Total Tasks:</span>
              <strong className="categories-tooltip__value">{row.total}</strong>
            </div>
          )}
        </div>
      </div>
    );
  }
  return null;
}

function CategoryXAxisTick({ x, y, payload, data }) {
  const item = data.find((d) => d.name === payload.value);
  const dotColor = item?.color || '#3B82F6';
  const labelText = payload.value?.length > 16 ? `${payload.value.slice(0, 15)}…` : payload.value;
  return (
    <g transform={`translate(${x},${y})`}>
      <circle cx={-labelText.length * 3 - 8} cy={14} r={3.5} fill={dotColor} />
      <text
        x={0}
        y={18}
        textAnchor="middle"
        fill="var(--text-secondary)"
        fontSize={11.5}
        fontWeight={500}
      >
        {labelText}
      </text>
    </g>
  );
}

export function Categories() {
  const [searchParams] = useSearchParams();
  const { categories, tasks, openModal, deleteCategory } = useApp();

  // Scroll to highlighted category card from deep link (?category=<id>)
  useEffect(() => {
    const catId = searchParams.get('category');
    if (!catId) return;
    const targetId = `cat-card-${catId}`;
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      el.style.transition = 'all 0.4s ease';
      el.style.boxShadow = '0 0 0 3px var(--primary-color)';
      setTimeout(() => {
        el.style.boxShadow = '';
      }, 3000);
    }
  }, [searchParams]);
  const [viewMode, setViewMode] = useState('cards'); // 'both', 'charts', 'cards'
  const [showChartsModal, setShowChartsModal] = useState(false);
  const [selectedChartCat, setSelectedChartCat] = useState('all');
  const [trendRange, setTrendRange] = useState('7d'); // '7d', '15d', '1m', '1y'

  // Compute category stats
  const categoryStatsData = categories.map((cat) => {
    const catTasks = tasks.filter((t) => t.categoryId === cat.id);
    const completed = catTasks.filter((t) => t.status === 'completed').length;
    const total = catTasks.length;
    const pending = Math.max(0, total - completed);
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      id: cat.id,
      name: cat.name,
      color: cat.color,
      total,
      completed,
      pending,
      rate,
    };
  });

  // Filter non-zero items for Pie Chart
  const pieData = categoryStatsData.filter((c) => c.total > 0);

  // Trajectory trend for category by timeframe ('7d', '15d', '1m', '1y')
  const getTrendForCategory = (catId, range) => {
    const today = new Date();
    const points = [];
    const scopedTasks = catId === 'all' ? tasks : tasks.filter((t) => t.categoryId === catId);

    if (range === '1y') {
      for (let i = 11; i >= 0; i--) {
        const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const monthPrefix = `${year}-${month}`;
        const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });

        const monthTasks = scopedTasks.filter((t) => (t.date || '').startsWith(monthPrefix));
        const completed = monthTasks.filter((t) => t.status === 'completed').length;
        const total = monthTasks.length;

        points.push({
          day: label,
          date: monthPrefix,
          total,
          completed,
          pending: Math.max(0, total - completed),
        });
      }
      return points;
    }

    const totalDays = range === '15d' ? 15 : range === '1m' ? 30 : 7;
    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;
      const label =
        range === '7d'
          ? d.toLocaleDateString('en-US', { weekday: 'short' })
          : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      const dayTasks = scopedTasks.filter((t) => t.date === dateStr);
      const completed = dayTasks.filter((t) => t.status === 'completed').length;
      const total = dayTasks.length;

      points.push({
        day: label,
        date: dateStr,
        total,
        completed,
        pending: Math.max(0, total - completed),
      });
    }

    return points;
  };

  const trendData = getTrendForCategory(selectedChartCat, trendRange);
  const trendTitleMap = {
    '7d': 'Weekly Trajectory Trend',
    '15d': '15-Day Trajectory Trend',
    '1m': '1-Month Trajectory Trend',
    '1y': '1-Year Trajectory Trend',
  };

  // Top category with highest volume
  const topVolumeCat = categoryStatsData
    .slice()
    .sort((a, b) => b.total - a.total)[0] || { name: 'N/A', total: 0 };

  // Best completion rate category
  const bestRateCat = categoryStatsData
    .filter((c) => c.total > 0)
    .sort((a, b) => b.rate - a.rate)[0] || { name: 'N/A', rate: 0 };

  const totalTasksCount = tasks.length;

  return (
    <div className="categories-page">
      {/* 1. Page Header with View Switcher */}
      <div className="card categories-header">
        <div>
          <h1 className="categories-header__title">
            Category Management & Analytics
          </h1>
          <p className="categories-header__subtitle">
            Organize, color-code, and track trajectory trends across all domains.
          </p>
        </div>

        <div className="categories-header__controls">
          {/* View Mode Toggle */}
          <div className="categories-view-toggle">
            <button
              type="button"
              className={`btn btn-sm categories-view-toggle__btn ${viewMode === 'both' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setViewMode('both')}
            >
              <Layers size={12} /> Both
            </button>
            <button
              type="button"
              className={`btn btn-sm categories-view-toggle__btn ${viewMode === 'charts' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setViewMode('charts')}
            >
              <BarChart2 size={12} /> Charts
            </button>
            <button
              type="button"
              className={`btn btn-sm categories-view-toggle__btn ${viewMode === 'cards' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setViewMode('cards')}
            >
              <LayoutGrid size={12} /> Cards
            </button>
          </div>

          <div className="categories-header__actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm categories-action-btn"
              onClick={() => setShowChartsModal(true)}
              id="btn-view-category-charts"
            >
              <BarChart3 size={13} />
              <span>View Charts</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm categories-action-btn"
              onClick={() => openModal('bulk-import', { type: 'categories' })}
              id="btn-bulk-import-categories"
            >
              <UploadCloud size={13} />
              <span>Bulk Import</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm categories-action-btn"
              onClick={() => openModal('category')}
              id="btn-add-category"
            >
              <Plus size={13} />
              <span>Create Category</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Category Summary KPI Cards */}
      <div className="categories-kpi-grid">
        {/* Total Categories */}
        <div className="card categories-kpi-card">
          <div className="categories-kpi-icon categories-kpi-icon--primary">
            <Tag size={15} />
          </div>
          <div>
            <div className="categories-kpi-label">Total Categories</div>
            <div className="categories-kpi-value">{categories.length}</div>
          </div>
        </div>

        {/* Total Categorized Tasks */}
        <div className="card categories-kpi-card">
          <div className="categories-kpi-icon categories-kpi-icon--success">
            <ListTodo size={15} />
          </div>
          <div>
            <div className="categories-kpi-label">Logged Tasks</div>
            <div className="categories-kpi-value categories-kpi-value--success">{totalTasksCount}</div>
          </div>
        </div>

        {/* Most Active Category */}
        <div className="card categories-kpi-card">
          <div className="categories-kpi-icon categories-kpi-icon--violet">
            <Award size={15} />
          </div>
          <div>
            <div className="categories-kpi-label">Most Active Domain</div>
            <div className="categories-kpi-value categories-kpi-value--compact">
              {topVolumeCat.name} ({topVolumeCat.total})
            </div>
          </div>
        </div>

        {/* Highest Completion Rate */}
        <div className="card categories-kpi-card">
          <div className="categories-kpi-icon categories-kpi-icon--amber">
            <Sparkles size={15} />
          </div>
          <div>
            <div className="categories-kpi-label">Top Completion Rate</div>
            <div className="categories-kpi-value categories-kpi-value--amber">
              {bestRateCat.name} ({bestRateCat.rate}%)
            </div>
          </div>
        </div>
      </div>

      {/* 3. Analytics Charts Modal (All 3 Charts) */}
      {showChartsModal && (
        <div
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            background: 'rgba(5, 10, 20, 0.72)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowChartsModal(false);
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '1240px',
              maxHeight: '90vh',
              overflow: 'hidden',
              background: 'var(--page-bg)',
              border: '1px solid var(--border-color)',
              borderRadius: '18px',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: '16px 20px', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div className="categories-chart-icon categories-chart-icon--blue">
                  <BarChart3 size={16} strokeWidth={2.4} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Category Analytics &amp; Charts
                  </h2>
                  <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Trajectory trend, workload distribution, and completion volume across categories
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowChartsModal(false)}
                className="btn btn-secondary btn-sm"
                style={{ width: '32px', height: '32px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '8px' }}
                title="Close Charts"
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '0 20px 20px' }}>
              <div className="categories-charts-section">
          {/* Main 2-Column Chart Row */}
          <div className="categories-charts-row">
            {/* Chart 1: Weekly Trajectory Trend */}
            <div className="dash-col-left categories-chart-col--left">
              <div className="card categories-chart-card">
                <div className="categories-chart-header">
                  <div className="categories-chart-title-group">
                    <div className="categories-chart-icon categories-chart-icon--blue">
                      <TrendingUp size={15} strokeWidth={2.4} />
                    </div>
                    <div>
                      <h3 className="categories-chart-title">
                        {trendTitleMap[trendRange]}
                      </h3>
                    </div>
                  </div>

                  <div className="categories-chart-controls">
                    <div className="categories-bar-legend">
                      <div className="categories-bar-legend__pill">
                        <span className="categories-bar-legend__dot categories-bar-legend__dot--completed" />
                        <span className="categories-legend-text">Completed</span>
                      </div>
                      <div className="categories-bar-legend__pill">
                        <span className="categories-bar-legend__dot categories-bar-legend__dot--pending" />
                        <span className="categories-legend-text">Pending</span>
                      </div>
                    </div>

                    {/* Timeframe Filter selector */}
                    <div className="categories-chart-select categories-chart-select--range">
                      <CustomSelect
                        value={trendRange}
                        onChange={(val) => setTrendRange(val)}
                        size="sm"
                        options={[
                          { value: '7d', label: 'Last 7 Days' },
                          { value: '15d', label: 'Last 15 Days' },
                          { value: '1m', label: 'Last 1 Month' },
                          { value: '1y', label: 'Last 1 Year' },
                        ]}
                      />
                    </div>

                    {/* Themed Custom Filter selector */}
                    <div className="categories-chart-select">
                      <CustomSelect
                        value={selectedChartCat}
                        onChange={(val) => setSelectedChartCat(val)}
                        size="sm"
                        options={[
                          { value: 'all', label: 'All Categories' },
                          ...categories.map((c) => ({
                            value: c.id,
                            label: c.name,
                            color: c.color,
                          })),
                        ]}
                      />
                    </div>
                  </div>
                </div>

                <div className="categories-chart-body--line">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendData} margin={{ top: 12, right: 12, left: -18, bottom: 2 }}>
                      <defs>
                        <linearGradient id="trendCompletedArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10B981" stopOpacity={0.38} />
                          <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="trendPendingArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.32} />
                          <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.18)" />
                      <XAxis
                        dataKey="day"
                        stroke="var(--text-muted)"
                        fontSize={11}
                        axisLine={{ stroke: 'var(--border-color)' }}
                        tickLine={false}
                      />
                      <YAxis
                        stroke="var(--text-muted)"
                        fontSize={11}
                        axisLine={false}
                        tickLine={false}
                        allowDecimals={false}
                      />
                      <Tooltip
                        content={<TrajectoryTooltip />}
                        cursor={{ stroke: 'var(--border-color)', strokeWidth: 1, strokeDasharray: '4 4' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="completed"
                        stroke="#10B981"
                        strokeWidth={2.5}
                        fill="url(#trendCompletedArea)"
                        dot={{ r: 3.5, fill: '#10B981', stroke: 'var(--card-bg)', strokeWidth: 1.5 }}
                        activeDot={{ r: 5.5, fill: '#34D399', stroke: 'var(--card-bg)', strokeWidth: 2 }}
                        name="Completed"
                      />
                      <Area
                        type="monotone"
                        dataKey="pending"
                        stroke="#F59E0B"
                        strokeWidth={2.5}
                        fill="url(#trendPendingArea)"
                        dot={{ r: 3.5, fill: '#F59E0B', stroke: 'var(--card-bg)', strokeWidth: 1.5 }}
                        activeDot={{ r: 5.5, fill: '#FBBF24', stroke: 'var(--card-bg)', strokeWidth: 2 }}
                        name="Pending"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Chart 2: Category Workload Share (Donut Chart) */}
            <div className="dash-col-right categories-chart-col--right">
              <div className="card categories-chart-card">
                <div className="categories-chart-header--pie">
                  <div className="categories-chart-title-group--pie">
                    <div className="categories-chart-icon categories-chart-icon--violet">
                      <PieIcon size={15} strokeWidth={2.4} />
                    </div>
                    <div>
                      <div className="categories-chart-title-row">
                        <h3 className="categories-chart-title">
                          Workload Distribution
                        </h3>
                        <span className="badge badge-primary categories-chart-badge">
                          {totalTasksCount} Tasks
                        </span>
                      </div>
                      <p className="categories-chart-subtitle">
                        Share of total tasks by category
                      </p>
                    </div>
                  </div>
                </div>

                <div className="categories-chart-body--pie">
                  {pieData.length === 0 ? (
                    <div className="categories-chart-empty">
                      No tasks assigned to categories yet.
                    </div>
                  ) : (
                    <div className="categories-pie-layout">
                      <div className="categories-pie-ring-wrap">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={pieData}
                              cx="50%"
                              cy="50%"
                              innerRadius={56}
                              outerRadius={84}
                              paddingAngle={4}
                              cornerRadius={6}
                              stroke="none"
                              dataKey="total"
                            >
                              {pieData.map((entry) => (
                                <Cell key={`cell-${entry.id}`} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip content={<WorkloadPieTooltip totalTasksCount={totalTasksCount} />} />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="categories-pie-center">
                          <span className="categories-pie-center__value">{totalTasksCount}</span>
                          <span className="categories-pie-center__label">Tasks</span>
                        </div>
                      </div>

                      <div className="categories-pie-legend">
                        {pieData.map((entry) => {
                          const pct = totalTasksCount > 0 ? Math.round((entry.total / totalTasksCount) * 100) : 0;
                          return (
                            <div key={entry.id} className="categories-pie-legend__item">
                              <div className="categories-pie-legend__top">
                                <span className="categories-pie-legend__name">
                                  <span
                                    className="categories-pie-legend__dot"
                                    style={{
                                      backgroundColor: entry.color,
                                      boxShadow: `0 0 8px ${entry.color}88`,
                                    }}
                                  />
                                  <span>{entry.name}</span>
                                </span>
                                <span className="categories-pie-legend__meta">
                                  <strong>{entry.total}</strong>
                                  <span style={{ color: entry.color }}>· {pct}%</span>
                                </span>
                              </div>
                              <div className="categories-pie-legend__bar-bg">
                                <div
                                  className="categories-pie-legend__bar-fill"
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor: entry.color,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Chart 3: Category Completion & Volume Comparison Bar Chart */}
          <div className="card categories-chart-card">
            <div className="card-header-flex">
              <div>
                <h3 className="card-title categories-bar-title">
                  <BarChart3 size={17} color="var(--primary-color)" />
                  Category Task Volume & Completion Status
                </h3>
                <span className="card-subtitle categories-bar-subtitle">Completed tasks vs pending tasks per category</span>
              </div>

              <div className="categories-bar-legend">
                <div className="categories-bar-legend__pill">
                  <span className="categories-bar-legend__dot categories-bar-legend__dot--completed" />
                  <span className="categories-legend-text">Completed Tasks</span>
                </div>
                <div className="categories-bar-legend__pill">
                  <span className="categories-bar-legend__dot categories-bar-legend__dot--pending" />
                  <span className="categories-legend-text">Pending Tasks</span>
                </div>
              </div>
            </div>

            <div className="categories-chart-body--bar">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryStatsData}
                  margin={{ top: 22, right: 16, left: -16, bottom: 10 }}
                  barGap={8}
                  barCategoryGap="24%"
                >
                  <defs>
                    <linearGradient id="barCompletedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#34D399" stopOpacity={1} />
                      <stop offset="55%" stopColor="#10B981" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#059669" stopOpacity={0.85} />
                    </linearGradient>
                    <linearGradient id="barPendingGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FBBF24" stopOpacity={1} />
                      <stop offset="55%" stopColor="#F59E0B" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#EA580C" stopOpacity={0.85} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(226, 232, 240, 0.1)" />
                  <XAxis
                    dataKey="name"
                    axisLine={{ stroke: 'rgba(226, 232, 240, 0.12)' }}
                    tickLine={false}
                    tick={(props) => <CategoryXAxisTick {...props} data={categoryStatsData} />}
                    height={36}
                  />
                  <YAxis
                    stroke="var(--text-muted)"
                    fontSize={11}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    content={<CategoryBarTooltip />}
                    cursor={{ fill: 'rgba(255, 255, 255, 0.035)', radius: 10 }}
                  />
                  <Bar
                    dataKey="completed"
                    name="Completed Tasks"
                    fill="url(#barCompletedGrad)"
                    radius={[8, 8, 2, 2]}
                    maxBarSize={28}
                  >
                    <LabelList
                      dataKey="completed"
                      position="top"
                      fill="#34D399"
                      fontSize={11}
                      fontWeight={600}
                      formatter={(val) => (val > 0 ? val : '')}
                    />
                  </Bar>
                  <Bar
                    dataKey="pending"
                    name="Pending Tasks"
                    fill="url(#barPendingGrad)"
                    radius={[8, 8, 2, 2]}
                    maxBarSize={28}
                  >
                    <LabelList
                      dataKey="pending"
                      position="top"
                      fill="#FBBF24"
                      fontSize={11}
                      fontWeight={600}
                      formatter={(val) => (val > 0 ? val : '')}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Categories Cards Grid */}
      {(viewMode === 'both' || viewMode === 'cards') && (
        <div>
          <div className="categories-section-header">
            <h2 className="categories-section-title">
              Configured Categories ({categories.length})
            </h2>
            <span className="categories-section-hint">
              Click any category card to focus trajectory trends
            </span>
          </div>

          <div className="categories-grid">
            {categories.map((cat) => {
              const catTasks = tasks.filter((t) => t.categoryId === cat.id);
              const completedCount = catTasks.filter((t) => t.status === 'completed').length;
              const totalCount = catTasks.length;
              const percentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
              const isChartSelected = selectedChartCat === cat.id;

              return (
                <div
                  id={`cat-card-${cat.id}`}
                  key={cat.id}
                  className={`card categories-card ${isChartSelected ? 'categories-card--selected' : ''}`}
                  style={{ '--cat-color': cat.color || '#3B82F6' }}
                  onClick={() => {
                    setSelectedChartCat(cat.id);
                    setShowChartsModal(true);
                  }}
                  title="Click to view analytics for this category"
                >
                  <div className="categories-card__header">
                    <div className="categories-card__title-group">
                      <div
                        className="categories-card__icon"
                        style={{
                          backgroundColor: `${cat.color}1A`,
                          color: cat.color,
                        }}
                      >
                        <Tag size={15} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <h3 className="categories-card__name">
                          {cat.name}
                        </h3>
                        <p className="categories-card__description">
                          {cat.description || 'No description added'}
                        </p>
                      </div>
                    </div>

                    {/* Edit & Delete Action Buttons */}
                    <div className="categories-card__actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn-icon categories-card__action-btn"
                        onClick={() => openModal('category', cat)}
                        title="Edit Category"
                      >
                        <Edit2 size={13} />
                      </button>
                      {cat.id !== 'cat-other' && (
                        <button
                          type="button"
                          className="btn-icon categories-card__action-btn categories-card__action-btn--danger"
                          onClick={() => deleteCategory(cat.id)}
                          title="Delete Category"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Compact Metrics & Progress */}
                  <div className="categories-card__metrics">
                    <div className="categories-card__stats-line">
                      <div className="categories-card__stat-pills">
                        <span className="categories-card__stat-pill">
                          <ListTodo size={12} />
                          <strong>{totalCount}</strong> Tasks
                        </span>
                        <span className="categories-card__stat-pill categories-card__stat-pill--done">
                          <CheckCircle2 size={12} color="#10B981" />
                          <strong>{completedCount}</strong> Done
                        </span>
                      </div>
                      <span
                        className="categories-card__rate-badge"
                        style={{
                          backgroundColor: `${cat.color}18`,
                          color: cat.color,
                        }}
                      >
                        {percentage}%
                      </span>
                    </div>
                    <ProgressBar progress={percentage} color={cat.color} height={6} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
