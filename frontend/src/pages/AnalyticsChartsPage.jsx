import React, { useState, useEffect, useMemo } from 'react';
import {
  TrendingUp,
  Target,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  Plus,
  X,
  Timer,
  Layers,
  Sparkles,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Rectangle,
  LabelList,
  Cell,
  Legend,
  CartesianGrid,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { getTodayDateString } from '../utils/dateUtils';
import { CustomSelect } from '../components/common/CustomSelect';
import '../styles/pages/dashboard.css';
import '../styles/pages/analytics-charts-page.css';

const formatAxisDate = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') return dateStr;
  if (/^\d{4}$/.test(dateStr)) return dateStr;
  if (/^\d{4}-\d{2}$/.test(dateStr)) {
    const [yr, mo] = dateStr.split('-').map(Number);
    const dt = new Date(yr, mo - 1, 1);
    return dt.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  }
  if (!dateStr.includes('-')) return dateStr;
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const formatSecondsToHMS = (totalSecondsInput) => {
  const totalSeconds = Math.max(0, Math.round(Number(totalSecondsInput) || 0));
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const formatHoursToHMS = (hoursValue, secondsValue) => {
  if (secondsValue !== undefined && secondsValue !== null) {
    return formatSecondsToHMS(secondsValue);
  }
  return formatSecondsToHMS((Number(hoursValue) || 0) * 3600);
};

const CustomLineTooltip = ({ active, payload, label, unit = '', valueFormatter }) => {
  if (!active || !payload || !payload.length) return null;
  const entry = payload[0];
  const row = entry?.payload;
  const displayLabel = row?.isYear
    ? `Year ${row.date}`
    : row?.isMonth && row?.date
      ? new Date(`${row.date}-01T00:00:00`).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      })
      : row?.date
        ? new Date(`${row.date}T00:00:00`).toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
        : label;
  const displayValue = valueFormatter ? valueFormatter(entry.value, row) : `${entry.value}${unit}`;
  return (
    <div className="acp-tooltip">
      <div className="acp-tooltip__label">
        {displayLabel}
      </div>
      <div className="acp-tooltip__row">
        <span
          className="acp-tooltip__dot"
          style={{
            backgroundColor: entry.color || '#3B82F6',
            boxShadow: `0 0 8px ${entry.color || '#3B82F6'}`,
          }}
        />
        <span className="acp-tooltip__value">
          {displayValue}
        </span>
      </div>
    </div>
  );
};

export function AnalyticsChartsPage() {
  const { showToast, tasks = [] } = useApp();
  const todayStr = getTodayDateString();

  const [analyticsData, setAnalyticsData] = useState(null);
  const [screenTimeReport, setScreenTimeReport] = useState(null);
  const [dynamicApps, setDynamicApps] = useState([]);
  const [showNewAppInline, setShowNewAppInline] = useState(false);
  const [newAppInlineName, setNewAppInlineName] = useState('');
  const [newAppInlineColor, setNewAppInlineColor] = useState('#EC4899');
  const [loading, setLoading] = useState(true);
  const [workRange, setWorkRange] = useState('month'); // 'week' | 'month' | 'year'
  const [workChartType, setWorkChartType] = useState('line'); // 'line' | 'bar'
  const [taskMonth, setTaskMonth] = useState('7d'); // '7d' | '15d' | 'this_month' | 'last_month' | '1y'
  const [dailyScreenTimes, setDailyScreenTimes] = useState([]);
  const [selectedScreenTimeFilter, setSelectedScreenTimeFilter] = useState('__total__');

  const taskMonthOptions = useMemo(
    () => [
      { value: '7d', label: 'Last 7 Days' },
      { value: '15d', label: 'Last 15 Days' },
      { value: 'this_month', label: 'This Month' },
      { value: 'last_month', label: 'Last Month' },
      { value: '1y', label: 'Last 1 Year' },
    ],
    []
  );

  // Screen Time Entry Modal & Form
  const [isScreenTimeModalOpen, setIsScreenTimeModalOpen] = useState(false);
  const [screenTimeForm, setScreenTimeForm] = useState({
    date: todayStr,
    appName: '',
    spentTime: '00:15',
    notes: '',
  });

  const parseHHMM = (val) => {
    const str = String(val || '').trim();
    if (!str) return 0;
    if (str.includes(':')) {
      const [hStr, mStr] = str.split(':');
      const h = Math.max(0, parseInt(hStr, 10) || 0);
      const m = Math.max(0, Math.min(59, parseInt(mStr, 10) || 0));
      return h * 60 + m;
    }
    return Math.max(0, parseInt(str, 10) || 0);
  };

    const fetchAnalytics = async (targetWorkRange = workRange, targetTaskMonth = taskMonth) => {
      setLoading(true);
      try {
        const [chartsRes, stRes, appsRes, dailyStRes] = await Promise.all([
          api.getAnalyticsCharts({
            workRange: targetWorkRange,
            taskMonth: targetTaskMonth,
          }).catch(() => ({ data: null })),
          api.getScreenTimeReport(todayStr).catch(() => ({ data: null })),
          api.getScreenTimeApps().catch(() => ({ data: [] })),
          api.getDailyScreenTimes().catch(() => ({ data: [] })),
        ]);
        if (chartsRes?.success && chartsRes.data) {
          setAnalyticsData(chartsRes.data);
        }
        if (stRes?.success && stRes.data) {
          setScreenTimeReport(stRes.data);
        }
        if (Array.isArray(dailyStRes?.data)) {
          setDailyScreenTimes(dailyStRes.data);
        }
        if (appsRes?.success && Array.isArray(appsRes.data)) {
          setDynamicApps(appsRes.data);
          setScreenTimeForm((prev) => ({
            ...prev,
            appName: prev.appName || appsRes.data[0]?.appName || '',
          }));
        }
      } catch (err) {
        console.warn('Failed to load analytics charts:', err);
      } finally {
        setLoading(false);
      }
    };

    const handleAddInlineApp = async () => {
      if (!newAppInlineName.trim()) return;
      try {
        const res = await api.saveScreenTimeApp({
          appName: newAppInlineName.trim(),
          color: newAppInlineColor || '#EC4899',
        });
        if (res?.success && res.data) {
          setScreenTimeForm((prev) => ({ ...prev, appName: res.data.appName }));
          setNewAppInlineName('');
          setNewAppInlineColor('#EC4899');
          setShowNewAppInline(false);
          const appsRes = await api.getScreenTimeApps().catch(() => null);
          if (appsRes?.success && Array.isArray(appsRes.data)) {
            setDynamicApps(appsRes.data);
          }
        }
      } catch (err) {
        showToast({ type: 'error', title: 'Add App Failed', message: err.message || 'Could not add app.' });
      }
    };

    useEffect(() => {
    fetchAnalytics(workRange, taskMonth);
  }, [workRange, taskMonth]);

  const handleSaveScreenTime = async (e) => {
    e.preventDefault();
    try {
      const res = await api.saveScreenTime({
        date: screenTimeForm.date,
        appName: screenTimeForm.appName.trim(),
        spentMinutes: parseHHMM(screenTimeForm.spentTime),
        notes: screenTimeForm.notes,
      });
      if (res.success) {
        showToast({
          type: 'success',
          title: 'Screen Time Logged',
          message: `Saved ${screenTimeForm.appName} screen time for ${screenTimeForm.date}!`,
        });
        setIsScreenTimeModalOpen(false);
        fetchAnalytics();
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save Failed',
        message: err.message || 'Could not save screen time.',
      });
    }
  };

  const renderChartHeader = (icon, title, subtitle, badgeText, badgeColor, badgeBg) => (
    <div className="acp-chart-header">
      <div className="acp-chart-header__left">
        <div
          className="acp-chart-header__icon"
          style={{
            background: badgeBg,
            borderColor: `${badgeColor}33`,
            color: badgeColor,
          }}
        >
          {icon}
        </div>
        <div>
          <h3 className="acp-chart-header__title">
            {title}
          </h3>
          <p className="acp-chart-header__subtitle">
            {subtitle}
          </p>
        </div>
      </div>
      <span
        className="acp-chart-header__badge"
        style={{
          background: badgeBg,
          color: badgeColor,
          borderColor: `${badgeColor}33`,
        }}
      >
        {badgeText}
      </span>
    </div>
  );

  const renderEmptyChart = (message) => (
    <div className="acp-empty-chart">
      <Activity size={28} className="acp-empty-chart__icon" />
      <span>{message}</span>
    </div>
  );

  const goalsList = analyticsData?.goals?.list || [];
  const categoryList = analyticsData?.taskSummary?.byCategory || [];
  const categoryBarPalette = ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4', '#F43F5E'];
  const tasksByDay = useMemo(() => {
    const now = new Date();
    const pad2 = (n) => String(n).padStart(2, '0');
    const fmtDate = (dt) => `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;

    if (Array.isArray(tasks) && tasks.length > 0) {
      const completedPerDay = new Map();
      const completedPerMonth = new Map();
      tasks.forEach((t) => {
        if (t?.status === 'completed' && typeof t.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date)) {
          completedPerDay.set(t.date, (completedPerDay.get(t.date) || 0) + 1);
          const ym = t.date.slice(0, 7);
          completedPerMonth.set(ym, (completedPerMonth.get(ym) || 0) + 1);
        }
      });

      if (taskMonth === '1y') {
        const months = [];
        for (let i = 11; i >= 0; i -= 1) {
          const md = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const ym = `${md.getFullYear()}-${pad2(md.getMonth() + 1)}`;
          months.push({
            date: ym,
            isMonth: true,
            label: md.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
            count: completedPerMonth.get(ym) || 0,
          });
        }
        return months;
      }

      let start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      let end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      if (taskMonth === '7d') {
        start.setDate(end.getDate() - 6);
      } else if (taskMonth === '15d') {
        start.setDate(end.getDate() - 14);
      } else if (taskMonth === 'this_month') {
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      } else if (taskMonth === 'last_month') {
        start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        end = new Date(now.getFullYear(), now.getMonth(), 0);
      }

      const days = [];
      const cur = new Date(start);
      while (cur <= end) {
        const ds = fmtDate(cur);
        days.push({
          date: ds,
          label: cur.toLocaleDateString('en-US', { weekday: 'short' }),
          count: completedPerDay.get(ds) || 0,
        });
        cur.setDate(cur.getDate() + 1);
      }
      return days;
    }

    const fallback = analyticsData?.tasksByDay || [];
    if (taskMonth === '7d' && fallback.length > 7) return fallback.slice(-7);
    if (taskMonth === '15d' && fallback.length > 15) return fallback.slice(-15);
    return fallback;
  }, [tasks, taskMonth, analyticsData?.tasksByDay]);

  const taskRangeCompletedCount = useMemo(() => {
    if (tasksByDay.length > 0) {
      return tasksByDay.reduce((sum, d) => sum + (Number(d.count) || 0), 0);
    }
    return analyticsData?.taskSummary?.monthCompletedCount ?? 0;
  }, [tasksByDay, analyticsData?.taskSummary?.monthCompletedCount]);

  const workByDay = analyticsData?.workSessions?.byDay || [];
  const screenTimeByDay = analyticsData?.screenTimeByDay || [];

  const screenTimeFilterOptions = useMemo(() => {
    const seen = new Set();
    const appOpts = [];
    dynamicApps.forEach((a) => {
      if (a.appName && !seen.has(a.appName.toLowerCase())) {
        seen.add(a.appName.toLowerCase());
        appOpts.push({ value: a.appName, label: a.appName, color: a.color || '#EC4899' });
      }
    });
    dailyScreenTimes.forEach((d) => {
      (d.apps || []).forEach((a) => {
        if (a.appName && !seen.has(a.appName.toLowerCase())) {
          seen.add(a.appName.toLowerCase());
          appOpts.push({ value: a.appName, label: a.appName, color: '#EC4899' });
        }
      });
    });
    return [{ value: '__total__', label: 'Total Screen Time' }, ...appOpts];
  }, [dynamicApps, dailyScreenTimes]);

  const appSeriesList = useMemo(() => {
    const map = new Map();
    dynamicApps.forEach((a) => {
      if (a.appName) {
        const key = a.appName.toLowerCase();
        if (!map.has(key)) {
          map.set(key, { key: `app_${key}`, rawName: a.appName, name: a.appName, color: a.color || '#EC4899' });
        }
      }
    });
    dailyScreenTimes.forEach((d) => {
      (d.apps || []).forEach((a) => {
        if (a.appName) {
          const key = a.appName.toLowerCase();
          if (!map.has(key)) {
            map.set(key, { key: `app_${key}`, rawName: a.appName, name: a.appName, color: '#EC4899' });
          }
        }
      });
    });
    return Array.from(map.values());
  }, [dynamicApps, dailyScreenTimes]);

  const selectedAppColor = useMemo(() => {
    if (selectedScreenTimeFilter === '__total__') return '#EC4899';
    const found = appSeriesList.find((a) => a.name.toLowerCase() === selectedScreenTimeFilter.toLowerCase());
    return found?.color || '#EC4899';
  }, [appSeriesList, selectedScreenTimeFilter]);

  const screenTimeChartSeries = useMemo(() => {
    const byDate = new Map();
    dailyScreenTimes.forEach((entry) => {
      if (entry.date) byDate.set(entry.date, entry);
    });

    const selectedAppObj =
      selectedScreenTimeFilter !== '__total__'
        ? dynamicApps.find((a) => a.appName?.toLowerCase() === selectedScreenTimeFilter.toLowerCase())
        : null;
    const registeredAppLimit = selectedAppObj?.dailyLimitMinutes ? Number(selectedAppObj.dailyLimitMinutes) : null;

    const baseDates = screenTimeByDay.length > 0
      ? screenTimeByDay.map((d) => d.date)
      : Array.from({ length: 30 }, (_, idx) => {
        const dt = new Date();
        dt.setDate(dt.getDate() - (29 - idx));
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      });

    return baseDates.map((ds) => {
      const entry = byDate.get(ds);
      if (selectedScreenTimeFilter === '__total__') {
        const totalMins = entry ? Number(entry.totalMinutes) || 0 : 0;
        const row = {
          date: ds,
          hours: Number((totalMins / 60).toFixed(2)),
          enteredMinutes: totalMins,
          limitHours: null,
          limitMinutes: null,
          exceededMinutes: 0,
          _breakdown: [],
        };

        let allocatedMins = 0;
        appSeriesList.forEach((appItem) => {
          const match = (entry?.apps || []).find(
            (a) => a.appName?.toLowerCase() === appItem.rawName.toLowerCase()
          );
          const mins = match ? Number(match.spentMinutes) || 0 : 0;
          allocatedMins += mins;
          row[appItem.key] = Number((mins / 60).toFixed(2));
          if (mins > 0) {
            row._breakdown.push({ name: appItem.name, color: appItem.color, minutes: mins });
          }
        });

        const remainingMins = Math.max(0, totalMins - allocatedMins);
        row.__other__ = Number((remainingMins / 60).toFixed(2));
        if (remainingMins > 0) {
          row._breakdown.push({ name: 'Other / Unattributed', color: '#64748B', minutes: remainingMins });
        }
        const stackKeys = [...appSeriesList.map((a) => a.key), '__other__'];
        row._topStackKey = [...stackKeys].reverse().find((k) => (row[k] || 0) > 0) || null;
        return row;
      }
      const appLog = (entry?.apps || []).find(
        (a) => a.appName?.toLowerCase() === selectedScreenTimeFilter.toLowerCase()
      );
      const enteredMins = appLog ? Number(appLog.spentMinutes) || 0 : 0;
      const limitMins = registeredAppLimit ?? (appLog?.targetLimitMinutes ? Number(appLog.targetLimitMinutes) : null);
      return {
        date: ds,
        hours: Number((enteredMins / 60).toFixed(2)),
        enteredMinutes: enteredMins,
        limitHours: limitMins !== null ? Number((limitMins / 60).toFixed(2)) : null,
        limitMinutes: limitMins,
        exceededMinutes: limitMins !== null && enteredMins > limitMins ? enteredMins - limitMins : 0,
      };
    });
  }, [dailyScreenTimes, screenTimeByDay, selectedScreenTimeFilter, dynamicApps, appSeriesList]);

  return (
    <div className="dashboard-container acp-page">
      {/* Header Banner */}
      <div className="acp-banner">
        <div className="acp-banner__left">
          <div className="acp-banner__icon">
            <TrendingUp size={18} />
          </div>
          <div>
            <h1 className="acp-banner__title">
              Analytics &amp; Comprehensive Charts Hub
            </h1>
            <p className="acp-banner__subtitle">
              Goals, Categories, Task completion, Work hours &amp; Mobile screen time trends.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsScreenTimeModalOpen(true)}
          className="acp-banner__cta"
        >
          <Smartphone size={14} />
          <span>Enter Mobile Screen Time</span>
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="acp-kpi-grid">
        {[
          {
            label: 'Avg Goal Progress',
            value: `${analyticsData?.goals?.averageProgress || 0}%`,
            sub: `${goalsList.length} Active Goals`,
            color: '#8B5CF6',
            icon: <Target size={18} />,
          },
          {
            label: 'Tasks Completed (30d)',
            value: analyticsData?.taskSummary?.byStatus?.completed || 0,
            sub: `${categoryList.length} Categories Tracked`,
            color: '#10B981',
            icon: <CheckCircle2 size={18} />,
          },
          {
            label: 'Work Time Logged',
            value: formatHoursToHMS(analyticsData?.workSessions?.totalHours, analyticsData?.workSessions?.totalSeconds),
            sub: '30-Day Deep Work Output',
            color: '#06B6D4',
            icon: <Timer size={18} />,
          },
          {
            label: 'Exceeded Screen Time',
            value: `${screenTimeReport?.totalExceededMinutes || 0}m`,
            sub: `${screenTimeReport?.apps?.length || 0} Apps Monitored Today`,
            color: '#EC4899',
            icon: <Smartphone size={18} />,
          },
        ].map((kpi) => (
          <div key={kpi.label} className="acp-kpi-card">
            <div
              className="acp-kpi-card__icon"
              style={{
                background: `${kpi.color}18`,
                color: kpi.color,
              }}
            >
              {kpi.icon}
            </div>
            <div>
              <div className="acp-kpi-card__label">
                {kpi.label}
              </div>
              <div className="acp-kpi-card__value">
                {kpi.value}
              </div>
              <div className="acp-kpi-card__sub">{kpi.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {loading && !analyticsData ? (
        <div className="acp-loading">
          <Sparkles size={36} className="acp-loading__icon" />
          <p className="acp-loading__text">Loading analytics line charts...</p>
        </div>
      ) : (
        <div className="acp-charts-grid">
          {/* 1. Goals Progress Bar Chart */}
          <div className="card acp-chart-card">
            {renderChartHeader(
              <Target size={19} />,
              'Goals Progression Trend',
              'Completion percentage across all tracked goals',
              `Avg: ${analyticsData?.goals?.averageProgress || 0}%`,
              '#8B5CF6',
              'rgba(139, 92, 246, 0.14)'
            )}
            {goalsList.length === 0 ? (
              renderEmptyChart('No goals tracked yet.')
            ) : (
              <div className="acp-chart-body">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={goalsList} margin={{ top: 24, right: 16, left: -12, bottom: 8 }} barCategoryGap="24%">
                    <defs>
                      <linearGradient id="acpGoalsBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#A78BFA" stopOpacity={1} />
                        <stop offset="55%" stopColor="#8B5CF6" stopOpacity={0.95} />
                        <stop offset="100%" stopColor="#6D28D9" stopOpacity={0.85} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.4} vertical={false} />
                    <XAxis
                      dataKey="title"
                      stroke="#94A3B8"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => (v && v.length > 14 ? `${v.slice(0, 14)}…` : v)}
                    />
                    <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} unit="%" />
                    <Tooltip cursor={{ fill: 'rgba(139, 92, 246, 0.07)', radius: 8 }} content={<CustomLineTooltip unit="%" />} />
                    <Bar
                      dataKey="progress"
                      fill="url(#acpGoalsBarGrad)"
                      radius={[8, 8, 2, 2]}
                      maxBarSize={32}
                    >
                      <LabelList
                        dataKey="progress"
                        position="top"
                        fill="#8B5CF6"
                        fontSize={11}
                        fontWeight={700}
                        formatter={(val) => `${val ?? 0}%`}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 2. Categories Task Distribution Bar Chart */}
          <div className="card acp-chart-card">
            {renderChartHeader(
              <Layers size={19} />,
              'Categories Task Distribution',
              'Task volume profile across each category',
              `${categoryList.length} Categories`,
              '#3B82F6',
              'rgba(59, 130, 246, 0.14)'
            )}
            {categoryList.length === 0 ? (
              renderEmptyChart('No category task data available.')
            ) : (
              <div className="acp-chart-body">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryList} margin={{ top: 24, right: 16, left: -12, bottom: 8 }} barCategoryGap="24%">
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.4} vertical={false} />
                    <XAxis
                      dataKey="category"
                      stroke="#94A3B8"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => (v && v.length > 12 ? `${v.slice(0, 12)}…` : v)}
                    />
                    <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'rgba(59, 130, 246, 0.07)', radius: 8 }} content={<CustomLineTooltip unit=" tasks" />} />
                    <Bar
                      dataKey="taskCount"
                      radius={[8, 8, 2, 2]}
                      maxBarSize={32}
                    >
                      {categoryList.map((entry, idx) => (
                        <Cell
                          key={`cat-bar-${entry.category || idx}`}
                          fill={entry.color || categoryBarPalette[idx % categoryBarPalette.length]}
                        />
                      ))}
                      <LabelList
                        dataKey="taskCount"
                        position="top"
                        content={({ x, y, width, value, index }) => {
                          const entry = categoryList[index] || {};
                          const labelColor = entry.color || categoryBarPalette[index % categoryBarPalette.length];
                          return (
                            <text
                              x={x + width / 2}
                              y={y - 7}
                              textAnchor="middle"
                              fill={labelColor}
                              fontSize={11}
                              fontWeight={700}
                            >
                              {value}
                            </text>
                          );
                        }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 3. Task Completion Rate Line Chart */}
          <div className="card acp-chart-card">
            <div className="acp-chart-header--nowrap">
              <div className="acp-chart-header__left--min0">
                <div className="acp-chart-header__icon acp-chart-header__icon--emerald">
                  <CheckCircle2 size={19} />
                </div>
                <h3 className="acp-chart-header__title acp-chart-header__title--ellipsis">
                  Task Completion Rate
                </h3>
              </div>
              <div className="acp-chart-header__controls">
                <CustomSelect
                  value={taskMonth}
                  onChange={(val) => setTaskMonth(val)}
                  options={taskMonthOptions}
                  showSearch={false}
                  ariaLabel="Task Completion Month"
                  className="acp-select--month"
                />
                <span className="acp-chart-header__badge acp-chart-header__badge--emerald">
                  {`${taskRangeCompletedCount} Completed`}
                </span>
              </div>
            </div>
            {tasksByDay.length === 0 ? (
              renderEmptyChart('No daily task completion records yet.')
            ) : (
              <div className="acp-chart-body">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={tasksByDay} margin={{ top: 10, right: 16, left: -12, bottom: 8 }}>
                    <defs>
                      <linearGradient id="acpTaskCompletedGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10B981" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.5} vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={formatAxisDate}
                      stroke="#94A3B8"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={26}
                      interval={tasksByDay.length <= 12 ? 0 : 'preserveStartEnd'}
                    />
                    <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip content={<CustomLineTooltip unit=" completed" />} />
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke="#10B981"
                      strokeWidth={3}
                      fill="url(#acpTaskCompletedGrad)"
                      dot={false}
                      activeDot={{ r: 5, fill: '#10B981', stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 4. Work Tracker Hours Line Chart (Week / Month / 7-Year Dropdown) */}
          <div className="card acp-chart-card">
            <div className="acp-chart-header--nowrap">
              <div className="acp-chart-header__left--flex1">
                <div className="acp-chart-header__icon acp-chart-header__icon--cyan">
                  <Timer size={19} />
                </div>
                <div className="acp-min-w-0">
                  <h3 className="acp-chart-header__title acp-chart-header__title--ellipsis">
                    Work Tracker Time
                  </h3>
                </div>
              </div>
              <div className="acp-chart-header__controls--wrap">
                <div
                  role="group"
                  aria-label="Work Tracker Chart View"
                  className="acp-chart-toggle"
                >
                  {[
                    { value: 'line', label: 'Line' },
                    { value: 'bar', label: 'Bar' },
                  ].map((mode) => {
                    const active = workChartType === mode.value;
                    return (
                      <button
                        key={mode.value}
                        type="button"
                        onClick={() => setWorkChartType(mode.value)}
                        className={`acp-chart-toggle__btn ${active ? 'acp-chart-toggle__btn--active' : ''}`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
                <CustomSelect
                  value={workRange}
                  onChange={(val) => setWorkRange(val)}
                  options={[
                    { value: 'week', label: 'Week' },
                    { value: 'month', label: 'Month' },
                    { value: 'year', label: 'Year' },
                  ]}
                  showSearch={false}
                  ariaLabel="Work Tracker Time Range"
                  className="acp-select--range"
                />
              </div>
            </div>
            {workByDay.length === 0 ? (
              renderEmptyChart('No work sessions logged yet.')
            ) : (
              <div className="acp-chart-body">
                <ResponsiveContainer width="100%" height="100%">
                  {workChartType === 'bar' ? (
                    <BarChart data={workByDay} margin={{ top: 10, right: 16, left: -12, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.5} vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={formatAxisDate}
                        stroke="#94A3B8"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        interval={workRange === 'month' ? 4 : 0}
                      />
                      <YAxis
                        domain={workRange === 'year' ? [0, 'auto'] : [0, (dataMax) => Math.min(24, Math.max(4, Math.ceil(dataMax)))]}
                        stroke="#94A3B8"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                        unit="h"
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(6, 182, 212, 0.08)' }}
                        content={
                          <CustomLineTooltip
                            valueFormatter={(val, row) => formatHoursToHMS(val, row?.seconds)}
                          />
                        }
                      />
                      <Bar
                        dataKey="hours"
                        fill="#06B6D4"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                    </BarChart>
                  ) : (
                    <AreaChart data={workByDay} margin={{ top: 10, right: 16, left: -12, bottom: 8 }}>
                      <defs>
                        <linearGradient id="acpWorkHoursGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#06B6D4" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.5} vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={formatAxisDate}
                        stroke="#94A3B8"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        interval={workRange === 'month' ? 4 : 0}
                      />
                      <YAxis
                        domain={workRange === 'year' ? [0, 'auto'] : [0, (dataMax) => Math.min(24, Math.max(4, Math.ceil(dataMax)))]}
                        stroke="#94A3B8"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                        unit="h"
                      />
                      <Tooltip
                        content={
                          <CustomLineTooltip
                            valueFormatter={(val, row) => formatHoursToHMS(val, row?.seconds)}
                          />
                        }
                      />
                      <Area
                        type="monotone"
                        dataKey="hours"
                        stroke="#06B6D4"
                        strokeWidth={3}
                        fill="url(#acpWorkHoursGrad)"
                        dot={false}
                        activeDot={{ r: 5, fill: '#06B6D4', stroke: '#FFFFFF', strokeWidth: 2 }}
                      />
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 5. Mobile Screen Time Line Chart & Report */}
          <div className="card acp-chart-card acp-chart-card--full">
            <div className="acp-chart-header--nowrap">
              <div className="acp-chart-header__left--min0">
                <div className="acp-chart-header__icon acp-chart-header__icon--pink">
                  <Smartphone size={19} />
                </div>
                <h3 className="acp-chart-header__title acp-chart-header__title--ellipsis">
                  Mobile Screen Time Trend &amp; Exceeded Limits
                </h3>
              </div>
              <div className="acp-chart-header__controls">
                <CustomSelect
                  value={selectedScreenTimeFilter}
                  onChange={(val) => setSelectedScreenTimeFilter(val)}
                  options={screenTimeFilterOptions}
                  showSearch={screenTimeFilterOptions.length > 5}
                  ariaLabel="Screen Time Filter"
                  className="acp-select--screentime"
                />
                <span className="acp-chart-header__badge acp-chart-header__badge--danger">
                  {(() => {
                    const total = Number(screenTimeReport?.totalExceededMinutes) || 0;
                    if (total <= 0) return '0h';
                    const h = Math.floor(total / 60);
                    const rem = total % 60;
                    if (h === 0) return `${(total / 60).toFixed(1)}h`;
                    return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
                  })()} Total Exceeded
                </span>
              </div>
            </div>

            {/* Screen time bar chart (App-colored stacked bars / single app bar) */}
            {screenTimeChartSeries.length === 0 ? (
              renderEmptyChart('No mobile screen time history available yet.')
            ) : (
              <div className="acp-chart-body--tall">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={screenTimeChartSeries} margin={{ top: 10, right: 16, left: -12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.5} vertical={false} />
                    <XAxis dataKey="date" tickFormatter={formatAxisDate} stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} interval={4} />
                    <YAxis domain={[0, (dataMax) => Math.min(24, Math.max(2, Math.ceil(dataMax)))]} stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} unit="h" />
                    <Tooltip
                      cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const row = payload[0]?.payload;
                        if (!row) return null;
                        const fmtMin = (m) => {
                          const h = Math.floor(m / 60);
                          const rem = m % 60;
                          if (h === 0) return `${rem}m`;
                          return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
                        };
                        const displayDate = new Date(`${row.date}T00:00:00`).toLocaleDateString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        });
                        return (
                          <div className="acp-st-tooltip">
                            <div className="acp-st-tooltip__date">{displayDate}</div>
                            <div className="acp-st-tooltip__entered">
                              Total: {fmtMin(row.enteredMinutes)}
                            </div>
                            {Array.isArray(row._breakdown) && row._breakdown.length > 0 && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 4 }}>
                                {row._breakdown.map((b) => (
                                  <div key={b.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: '0.74rem' }}>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--text-secondary)' }}>
                                      <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: b.color, display: 'inline-block' }} />
                                      {b.name}
                                    </span>
                                    <strong style={{ color: b.color }}>{fmtMin(b.minutes)}</strong>
                                  </div>
                                ))}
                              </div>
                            )}
                            {row.limitMinutes !== null && (
                              <div className="acp-st-tooltip__limit">
                                Limit: {fmtMin(row.limitMinutes)}
                              </div>
                            )}
                            {row.exceededMinutes > 0 && (
                              <div className="acp-st-tooltip__exceeded">
                                Over by +{fmtMin(row.exceededMinutes)}
                              </div>
                            )}
                          </div>
                        );
                      }}
                    />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{ fontSize: '0.76rem', paddingTop: '4px' }}
                    />
                    {selectedScreenTimeFilter === '__total__' ? (
                      <>
                        {appSeriesList.map((appItem) => (
                          <Bar
                            key={appItem.key}
                            dataKey={appItem.key}
                            name={appItem.name}
                            stackId="screenTime"
                            fill={appItem.color}
                            maxBarSize={26}
                            shape={(barProps) => {
                              if (!barProps.width || !barProps.height || barProps.height <= 0) return null;
                              const isTop = barProps.payload?._topStackKey === appItem.key;
                              return (
                                <Rectangle
                                  x={barProps.x}
                                  y={barProps.y}
                                  width={barProps.width}
                                  height={barProps.height}
                                  fill={barProps.fill}
                                  radius={isTop ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                                />
                              );
                            }}
                          />
                        ))}
                        <Bar
                          dataKey="__other__"
                          name="Other Screen Time"
                          stackId="screenTime"
                          fill="#64748B"
                          maxBarSize={26}
                          shape={(barProps) => {
                            if (!barProps.width || !barProps.height || barProps.height <= 0) return null;
                            const isTop = barProps.payload?._topStackKey === '__other__';
                            return (
                              <Rectangle
                                x={barProps.x}
                                y={barProps.y}
                                width={barProps.width}
                                height={barProps.height}
                                fill={barProps.fill}
                                radius={isTop ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                              />
                            );
                          }}
                        />
                      </>
                    ) : (
                      <Bar
                        dataKey="hours"
                        name={`${selectedScreenTimeFilter} Entered`}
                        fill={selectedAppColor}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={26}
                      />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Screen Time Entry Modal */}
      {isScreenTimeModalOpen && (
        <div
          className="acp-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsScreenTimeModalOpen(false);
          }}
        >
          <div className="card acp-modal-card">
            <div className="acp-modal-header">
              <div className="acp-modal-header__left">
                <div className="acp-modal-header__icon">
                  <Smartphone size={20} />
                </div>
                <div>
                  <h3 className="acp-modal-header__title">
                    Enter Mobile Screen Time
                  </h3>
                  <p className="acp-modal-header__subtitle">
                    Log daily usage per app (e.g. Instagram 15m)
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setIsScreenTimeModalOpen(false)} className="acp-modal-close">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveScreenTime} className="acp-modal-form">
              <div>
                <label className="acp-modal-label">Date:</label>
                <input
                  type="date"
                  className="form-input acp-modal-input"
                  value={screenTimeForm.date}
                  onChange={(e) => setScreenTimeForm({ ...screenTimeForm, date: e.target.value })}
                  required
                />
              </div>

              <div>
                <div className="acp-modal-app-row">
                  <label className="acp-modal-label--inline">
                    Select App:
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewAppInline((v) => !v)}
                    className="acp-modal-add-app-btn"
                  >
                    {showNewAppInline ? 'Close' : '+ Add New App'}
                  </button>
                </div>

                {showNewAppInline && (
                  <div className="acp-modal-inline-app">
                    <input
                      type="text"
                      placeholder="New app name..."
                      value={newAppInlineName}
                      onChange={(e) => setNewAppInlineName(e.target.value)}
                      className="acp-modal-inline-input"
                    />
                    <input
                      type="color"
                      value={newAppInlineColor}
                      onChange={(e) => setNewAppInlineColor(e.target.value)}
                      title="Choose App Color"
                      style={{
                        width: 36,
                        height: 36,
                        padding: 2,
                        borderRadius: 8,
                        border: '1px solid var(--border-color)',
                        background: 'var(--page-bg)',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleAddInlineApp}
                      className="acp-modal-inline-save"
                    >
                      Save
                    </button>
                  </div>
                )}

                <CustomSelect
                  value={screenTimeForm.appName}
                  onChange={(val) => setScreenTimeForm({ ...screenTimeForm, appName: val })}
                  options={dynamicApps.map((appObj) => ({
                    value: appObj.appName,
                    label: appObj.appName,
                    color: appObj.color || '#EC4899',
                  }))}
                  placeholder="-- Select an App --"
                  searchPlaceholder="Search saved apps..."
                  showSearch={dynamicApps.length > 4}
                />
              </div>

              <div>
                <label className="acp-modal-label">Time Spent (HH:MM):</label>
                <input
                  type="time"
                  className="form-input acp-modal-input"
                  value={screenTimeForm.spentTime}
                  onChange={(e) => setScreenTimeForm({ ...screenTimeForm, spentTime: e.target.value })}
                  title="Enter time in HH:MM format (e.g. 00:15 or 01:30)"
                  required
                />
              </div>

              <div>
                <label className="acp-modal-label">Notes / Remarks (Optional):</label>
                <textarea
                  rows={2}
                  className="form-input acp-modal-textarea"
                  placeholder="e.g. Saw reels for 15m instead of 10m target..."
                  value={screenTimeForm.notes}
                  onChange={(e) => setScreenTimeForm({ ...screenTimeForm, notes: e.target.value })}
                />
              </div>

              <div className="acp-modal-footer">
                <button type="button" onClick={() => setIsScreenTimeModalOpen(false)} className="btn btn-secondary acp-modal-cancel-btn">
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary acp-modal-submit-btn">
                  Save Screen Time
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AnalyticsChartsPage;
