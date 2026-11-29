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
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { ProgressBar } from '../components/common/ProgressRing';
import { CustomSelect } from '../components/common/CustomSelect';
import '../styles/pages/categories.css';

function CategoryBarTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    return (
      <div className="categories-tooltip">
        <div className="categories-tooltip__label">
          {label}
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
        </div>
      </div>
    );
  }
  return null;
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
  const [viewMode, setViewMode] = useState('both'); // 'both', 'charts', 'cards'
  const [selectedChartCat, setSelectedChartCat] = useState('all');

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

  // Weekly trend for category
  const getWeeklyTrendForCategory = (catId) => {
    const today = new Date();
    const days = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });

      let dayTasks = tasks.filter((t) => t.date === dateStr);
      if (catId !== 'all') {
        dayTasks = dayTasks.filter((t) => t.categoryId === catId);
      }
      const completed = dayTasks.filter((t) => t.status === 'completed').length;
      const total = dayTasks.length;

      days.push({
        day: dayName,
        date: dateStr,
        total,
        completed,
        pending: Math.max(0, total - completed),
      });
    }

    return days;
  };

  const trendData = getWeeklyTrendForCategory(selectedChartCat);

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

      {/* 3. Dedicated Charts Section (Compact, Sleek & Space-Efficient) */}
      {(viewMode === 'both' || viewMode === 'charts') && (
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
                        Weekly Trajectory Trend
                      </h3>
                      <p className="categories-chart-subtitle">
                        Daily completed vs pending tasks{' '}
                        {selectedChartCat !== 'all'
                          ? `for ${categories.find((c) => c.id === selectedChartCat)?.name || 'Category'}`
                          : 'across all categories'}
                      </p>
                    </div>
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

                <div className="categories-chart-body--line">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(226, 232, 240, 0.15)" />
                      <XAxis dataKey="day" stroke="var(--text-muted)" fontSize={11} tickLine={false} />
                      <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--card-bg)',
                          borderColor: 'var(--border-color)',
                          borderRadius: '8px',
                          boxShadow: 'var(--shadow-md)',
                          fontSize: '0.75rem',
                          padding: '6px 10px',
                        }}
                      />
                      <Legend
                        wrapperStyle={{ paddingTop: '4px' }}
                        formatter={(value) => (
                          <span className="categories-legend-text">
                            {value}
                          </span>
                        )}
                      />
                      <Line
                        type="monotone"
                        dataKey="completed"
                        stroke="#10B981"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: '#10B981' }}
                        activeDot={{ r: 5 }}
                        name="Completed"
                      />
                      <Line
                        type="monotone"
                        dataKey="pending"
                        stroke="#F59E0B"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        dot={{ r: 3, fill: '#F59E0B' }}
                        activeDot={{ r: 5 }}
                        name="Pending"
                      />
                    </LineChart>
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
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={44}
                          outerRadius={70}
                          paddingAngle={3}
                          dataKey="total"
                        >
                          {pieData.map((entry) => (
                            <Cell key={`cell-${entry.id}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value, name, props) => [
                            `${value} tasks (${Math.round((value / totalTasksCount) * 100)}%)`,
                            props.payload.name,
                          ]}
                          contentStyle={{
                            backgroundColor: 'var(--card-bg)',
                            borderColor: 'var(--border-color)',
                            borderRadius: '8px',
                            fontSize: '0.75rem',
                            padding: '6px 10px',
                          }}
                        />
                        <Legend
                          wrapperStyle={{ paddingTop: '6px' }}
                          formatter={(value, entry) => {
                            const total = entry.payload.total || 0;
                            const pct = totalTasksCount > 0 ? Math.round((total / totalTasksCount) * 100) : 0;
                            return (
                              <span className="categories-legend-text--pie">
                                {entry.payload.name} ({total} · {pct}%)
                              </span>
                            );
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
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
                  <BarChart3 size={16} color="var(--primary-color)" />
                  Category Task Volume & Completion Status
                </h3>
                <span className="card-subtitle categories-bar-subtitle">Completed tasks vs pending tasks per category</span>
              </div>
            </div>

            <div className="categories-chart-body--bar">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryStatsData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="barCompletedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#059669" stopOpacity={0.8} />
                    </linearGradient>
                    <linearGradient id="barPendingGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#D97706" stopOpacity={0.8} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(226, 232, 240, 0.15)" />
                  <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={11} tickLine={false} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<CategoryBarTooltip />} cursor={{ fill: 'rgba(23, 105, 255, 0.06)' }} />
                  <Legend
                    wrapperStyle={{ paddingTop: '6px' }}
                    content={({ payload }) => (
                      <div className="categories-bar-legend">
                        {payload && payload.map((entry, index) => {
                          const isCompleted = entry.dataKey === 'completed';
                          return (
                            <div key={`legend-item-${index}`} className="categories-bar-legend__item">
                              <span
                                className={`categories-bar-legend__dot ${
                                  isCompleted ? 'categories-bar-legend__dot--completed' : 'categories-bar-legend__dot--pending'
                                }`}
                              />
                              <span className="categories-legend-text">
                                {entry.value}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  />
                  <Bar dataKey="completed" name="Completed Tasks" fill="url(#barCompletedGrad)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="Pending Tasks" fill="url(#barPendingGrad)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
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
                  onClick={() => {
                    setSelectedChartCat(cat.id);
                    if (viewMode === 'cards') setViewMode('both');
                  }}
                  title="Click to view weekly trend for this category"
                >
                  {/* Category Color Accent Header Bar */}
                  <div
                    className="categories-card__accent"
                    style={{ backgroundColor: cat.color }}
                  />

                  <div className="categories-card__header">
                    <div className="categories-card__title-group">
                      <div
                        className="categories-card__icon"
                        style={{
                          backgroundColor: `${cat.color}18`,
                          color: cat.color,
                        }}
                      >
                        <Tag size={16} />
                      </div>
                      <div>
                        <h3 className="categories-card__name">
                          {cat.name}
                        </h3>
                        <div className="categories-card__color-meta">
                          <span
                            className="categories-card__color-dot"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span className="categories-card__color-hex">
                            {cat.color}
                          </span>
                        </div>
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

                  {cat.description && (
                    <p className="categories-card__description">
                      {cat.description}
                    </p>
                  )}

                  {/* Metrics & Progress */}
                  <div className="categories-card__metrics">
                    <div className="categories-card__metric-row">
                      <span className="categories-card__metric-label">
                        <ListTodo size={13} /> Total Tasks
                      </span>
                      <strong>{totalCount}</strong>
                    </div>

                    <div className="categories-card__metric-row">
                      <span className="categories-card__metric-label">
                        <CheckCircle2 size={13} color="var(--success)" /> Completed
                      </span>
                      <strong className="categories-card__completed-count">{completedCount}</strong>
                    </div>

                    <div>
                      <div className="categories-card__progress-header">
                        <span className="categories-card__progress-label">Completion Rate</span>
                        <strong>{percentage}%</strong>
                      </div>
                      <ProgressBar progress={percentage} color={cat.color} height={6} />
                    </div>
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
