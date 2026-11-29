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
  LineChart,
  Line,
  BarChart,
  Bar,
  Legend,
  CartesianGrid,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { getTodayDateString } from '../utils/dateUtils';
import { CustomSelect } from '../components/common/CustomSelect';
import '../styles/pages/dashboard.css';

const formatAxisDate = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') return dateStr;
  if (/^\d{4}$/.test(dateStr)) return dateStr;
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
    <div
      style={{
        background: 'var(--card-bg)',
        border: '1px solid var(--border-color)',
        borderRadius: '12px',
        padding: '10px 14px',
        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.28)',
        backdropFilter: 'blur(8px)',
        minWidth: '140px',
      }}
    >
      <div
        style={{
          fontSize: '0.75rem',
          fontWeight: 700,
          color: 'var(--text-secondary)',
          marginBottom: '4px',
        }}
      >
        {displayLabel}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span
          style={{
            width: '9px',
            height: '9px',
            borderRadius: '50%',
            backgroundColor: entry.color || '#3B82F6',
            boxShadow: `0 0 8px ${entry.color || '#3B82F6'}`,
            flexShrink: 0,
          }}
        />
        <span style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>
          {displayValue}
        </span>
      </div>
    </div>
  );
};

export function AnalyticsChartsPage() {
  const { showToast } = useApp();
  const todayStr = getTodayDateString();

  const [analyticsData, setAnalyticsData] = useState(null);
  const [screenTimeReport, setScreenTimeReport] = useState(null);
  const [dynamicApps, setDynamicApps] = useState([]);
  const [showNewAppInline, setShowNewAppInline] = useState(false);
  const [newAppInlineName, setNewAppInlineName] = useState('');
  const [loading, setLoading] = useState(true);
  const [workRange, setWorkRange] = useState('month'); // 'week' | 'month' | 'year'
  const [workChartType, setWorkChartType] = useState('line'); // 'line' | 'bar'
  const [taskMonth, setTaskMonth] = useState('last30'); // 'last30' | 'YYYY-MM'
  const [dailyScreenTimes, setDailyScreenTimes] = useState([]);
  const [selectedScreenTimeFilter, setSelectedScreenTimeFilter] = useState('__total__');

  const taskMonthOptions = useMemo(() => {
    const opts = [{ value: 'last30', label: 'Last 30 Days' }];
    const now = new Date();
    for (let i = 0; i < 12; i += 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      opts.push({ value: val, label });
    }
    return opts;
  }, []);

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
            ...(targetTaskMonth && targetTaskMonth !== 'last30' ? { taskMonth: targetTaskMonth } : {}),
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
        const res = await api.saveScreenTimeApp({ appName: newAppInlineName.trim() });
        if (res?.success && res.data) {
          setScreenTimeForm((prev) => ({ ...prev, appName: res.data.appName }));
          setNewAppInlineName('');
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

  const chartCardStyle = {
    padding: '14px 16px',
    borderRadius: '12px',
    background: 'var(--card-bg)',
    border: '1px solid var(--border-color)',
    boxShadow: '0 2px 12px rgba(0, 0, 0, 0.06)',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  };

  const renderChartHeader = (icon, title, subtitle, badgeText, badgeColor, badgeBg) => (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            background: badgeBg,
            border: `1px solid ${badgeColor}33`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: badgeColor,
            flexShrink: 0,
          }}
        >
          {icon}
        </div>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            {title}
          </h3>
          <p style={{ margin: '2px 0 0 0', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
            {subtitle}
          </p>
        </div>
      </div>
      <span
        style={{
          fontSize: '0.76rem',
          fontWeight: 800,
          padding: '5px 11px',
          borderRadius: '8px',
          background: badgeBg,
          color: badgeColor,
          border: `1px solid ${badgeColor}33`,
          whiteSpace: 'nowrap',
        }}
      >
        {badgeText}
      </span>
    </div>
  );

  const renderEmptyChart = (message) => (
    <div
      style={{
        height: '260px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--text-muted)',
        border: '1px dashed var(--border-color)',
        borderRadius: '12px',
        fontSize: '0.84rem',
      }}
    >
      <Activity size={28} style={{ opacity: 0.4, marginBottom: '8px' }} />
      <span>{message}</span>
    </div>
  );

  const goalsList = analyticsData?.goals?.list || [];
  const categoryList = analyticsData?.taskSummary?.byCategory || [];
  const tasksByDay = analyticsData?.tasksByDay || [];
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
        const enteredMins = entry ? Number(entry.totalMinutes) || 0 : 0;
        const limitMins = entry?.targetLimitMinutes ? Number(entry.targetLimitMinutes) : null;
        return {
          date: ds,
          hours: Number((enteredMins / 60).toFixed(2)),
          enteredMinutes: enteredMins,
          limitHours: limitMins !== null ? Number((limitMins / 60).toFixed(2)) : null,
          limitMinutes: limitMins,
          exceededMinutes: limitMins !== null && enteredMins > limitMins ? enteredMins - limitMins : 0,
        };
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
  }, [dailyScreenTimes, screenTimeByDay, selectedScreenTimeFilter, dynamicApps]);

  return (
    <div className="dashboard-container" style={{ padding: '16px 20px', maxWidth: '1440px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {/* Header Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          padding: '12px 16px',
          borderRadius: '12px',
          background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.12) 0%, rgba(16, 185, 129, 0.08) 100%)',
          border: '1px solid rgba(59, 130, 246, 0.25)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'rgba(59, 130, 246, 0.18)',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#3B82F6',
              flexShrink: 0,
            }}
          >
            <TrendingUp size={18} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              Analytics &amp; Comprehensive Charts Hub
            </h1>
            <p style={{ margin: '1px 0 0 0', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
              Goals, Categories, Task completion, Work hours &amp; Mobile screen time trends.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsScreenTimeModalOpen(true)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 14px',
            borderRadius: '8px',
            background: '#10B981',
            color: '#FFFFFF',
            fontWeight: 700,
            fontSize: '0.8rem',
            border: 'none',
            cursor: 'pointer',
            boxShadow: '0 2px 10px rgba(16, 185, 129, 0.28)',
          }}
        >
          <Smartphone size={14} />
          <span>Enter Mobile Screen Time</span>
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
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
          <div
            key={kpi.label}
            style={{
              padding: '11px 14px',
              borderRadius: '11px',
              background: 'var(--card-bg)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              gap: '11px',
            }}
          >
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '9px',
                background: `${kpi.color}18`,
                color: kpi.color,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {kpi.icon}
            </div>
            <div>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                {kpi.label}
              </div>
              <div style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                {kpi.value}
              </div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{kpi.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {loading && !analyticsData ? (
        <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
          <Sparkles size={36} style={{ animation: 'pulse 1.5s infinite', margin: '0 auto 12px' }} />
          <p style={{ fontWeight: 600 }}>Loading analytics line charts...</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(460px, 1fr))', gap: '14px' }}>
          {/* 1. Goals Progress Bar Chart */}
          <div className="card" style={chartCardStyle}>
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
              <div style={{ height: '215px', width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={goalsList} margin={{ top: 10, right: 16, left: -12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.5} vertical={false} />
                    <XAxis
                      dataKey="title"
                      stroke="#94A3B8"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => (v && v.length > 14 ? `${v.slice(0, 14)}…` : v)}
                    />
                    <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} unit="%" />
                    <Tooltip cursor={{ fill: 'rgba(139, 92, 246, 0.08)' }} content={<CustomLineTooltip unit="%" />} />
                    <Bar
                      dataKey="progress"
                      fill="#8B5CF6"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={42}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 2. Categories Task Distribution Bar Chart */}
          <div className="card" style={chartCardStyle}>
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
              <div style={{ height: '215px', width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryList} margin={{ top: 10, right: 16, left: -12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.5} vertical={false} />
                    <XAxis
                      dataKey="category"
                      stroke="#94A3B8"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => (v && v.length > 12 ? `${v.slice(0, 12)}…` : v)}
                    />
                    <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip cursor={{ fill: 'rgba(59, 130, 246, 0.08)' }} content={<CustomLineTooltip unit=" tasks" />} />
                    <Bar
                      dataKey="taskCount"
                      fill="#3B82F6"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={42}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 3. Task Completion Rate Line Chart */}
          <div className="card" style={chartCardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'nowrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '10px',
                    background: 'rgba(16, 185, 129, 0.14)',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#10B981',
                    flexShrink: 0,
                  }}
                >
                  <CheckCircle2 size={19} />
                </div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  Task Completion Rate
                </h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, marginLeft: 'auto' }}>
                <CustomSelect
                  value={taskMonth}
                  onChange={(val) => setTaskMonth(val)}
                  options={taskMonthOptions}
                  showSearch={false}
                  ariaLabel="Task Completion Month"
                  style={{ width: '135px', flexShrink: 0 }}
                />
                <span
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    padding: '5px 11px',
                    borderRadius: '8px',
                    background: 'rgba(16, 185, 129, 0.14)',
                    color: '#10B981',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {taskMonth !== 'last30'
                    ? `${analyticsData?.taskSummary?.monthCompletedCount ?? 0} Completed`
                    : `${analyticsData?.taskSummary?.byStatus?.completed || 0} Completed`}
                </span>
              </div>
            </div>
            {tasksByDay.length === 0 ? (
              renderEmptyChart('No daily task completion records yet.')
            ) : (
              <div style={{ height: '215px', width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={tasksByDay} margin={{ top: 10, right: 16, left: -12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.5} vertical={false} />
                    <XAxis dataKey="date" tickFormatter={formatAxisDate} stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} interval={4} />
                    <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip content={<CustomLineTooltip unit=" completed" />} />
                    <Line
                      type="monotone"
                      dataKey="count"
                      stroke="#10B981"
                      strokeWidth={3}
                      dot={false}
                      activeDot={{ r: 5, fill: '#10B981', stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 4. Work Tracker Hours Line Chart (Week / Month / 7-Year Dropdown) */}
          <div className="card" style={chartCardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'nowrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '10px',
                    background: 'rgba(6, 182, 212, 0.14)',
                    border: '1px solid rgba(6, 182, 212, 0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#06B6D4',
                    flexShrink: 0,
                  }}
                >
                  <Timer size={19} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    Work Tracker Time
                  </h3>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, flexWrap: 'wrap' }}>
                <div
                  role="group"
                  aria-label="Work Tracker Chart View"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '3px',
                    borderRadius: '9px',
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid var(--border-color)',
                  }}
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
                        style={{
                          padding: '4px 10px',
                          borderRadius: '6px',
                          border: 'none',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          background: active ? 'rgba(6, 182, 212, 0.18)' : 'transparent',
                          color: active ? '#06B6D4' : 'var(--text-secondary)',
                        }}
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
                  style={{ width: '110px', flexShrink: 0 }}
                />
              </div>
            </div>
            {workByDay.length === 0 ? (
              renderEmptyChart('No work sessions logged yet.')
            ) : (
              <div style={{ height: '215px', width: '100%' }}>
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
                    <LineChart data={workByDay} margin={{ top: 10, right: 16, left: -12, bottom: 8 }}>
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
                      <Line
                        type="monotone"
                        dataKey="hours"
                        stroke="#06B6D4"
                        strokeWidth={3}
                        dot={false}
                        activeDot={{ r: 5, fill: '#06B6D4', stroke: '#FFFFFF', strokeWidth: 2 }}
                      />
                    </LineChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* 5. Mobile Screen Time Line Chart & Report */}
          <div className="card" style={{ ...chartCardStyle, gridColumn: '1 / -1' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'nowrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '10px',
                    background: 'rgba(236, 72, 153, 0.14)',
                    border: '1px solid rgba(236, 72, 153, 0.3)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#EC4899',
                    flexShrink: 0,
                  }}
                >
                  <Smartphone size={19} />
                </div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  Mobile Screen Time Trend &amp; Exceeded Limits
                </h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'nowrap', flexShrink: 0, marginLeft: 'auto' }}>
                <CustomSelect
                  value={selectedScreenTimeFilter}
                  onChange={(val) => setSelectedScreenTimeFilter(val)}
                  options={screenTimeFilterOptions}
                  showSearch={screenTimeFilterOptions.length > 5}
                  ariaLabel="Screen Time Filter"
                  style={{ width: '175px', flexShrink: 0 }}
                />
                <span
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    padding: '5px 11px',
                    borderRadius: '8px',
                    background: 'rgba(239, 68, 68, 0.14)',
                    color: '#EF4444',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {screenTimeReport?.totalExceededMinutes || 0}m Total Exceeded
                </span>
                <button
                  type="button"
                  onClick={() => setIsScreenTimeModalOpen(true)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '8px',
                    background: 'rgba(236, 72, 153, 0.15)',
                    border: '1px solid rgba(236, 72, 153, 0.4)',
                    color: '#EC4899',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Plus size={14} /> Add Screen Time
                </button>
              </div>
            </div>

            {/* Screen time line chart (Entered Time vs Limit Time) */}
            {screenTimeChartSeries.length === 0 ? (
              renderEmptyChart('No mobile screen time history available yet.')
            ) : (
              <div style={{ height: '240px', width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={screenTimeChartSeries} margin={{ top: 10, right: 16, left: -12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" opacity={0.5} vertical={false} />
                    <XAxis dataKey="date" tickFormatter={formatAxisDate} stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} interval={4} />
                    <YAxis domain={[0, (dataMax) => Math.min(24, Math.max(2, Math.ceil(dataMax)))]} stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} unit="h" />
                    <Tooltip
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
                          <div
                            style={{
                              background: 'var(--card-bg)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '10px',
                              padding: '9px 12px',
                              boxShadow: '0 10px 28px rgba(0,0,0,0.28)',
                              fontSize: '0.78rem',
                            }}
                          >
                            <div style={{ fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>{displayDate}</div>
                            <div style={{ color: '#EC4899', fontWeight: 800 }}>
                              Entered: {fmtMin(row.enteredMinutes)}
                            </div>
                            {row.limitMinutes !== null && (
                              <div style={{ color: '#F59E0B', fontWeight: 700, marginTop: '2px' }}>
                                Limit: {fmtMin(row.limitMinutes)}
                              </div>
                            )}
                            {row.exceededMinutes > 0 && (
                              <div style={{ color: '#EF4444', fontWeight: 800, marginTop: '2px' }}>
                                Over by +{fmtMin(row.exceededMinutes)}
                              </div>
                            )}
                          </div>
                        );
                      }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '0.76rem', paddingTop: '4px' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="hours"
                      name={selectedScreenTimeFilter === '__total__' ? 'Total Entered Time' : `${selectedScreenTimeFilter} Entered`}
                      stroke="#EC4899"
                      strokeWidth={3}
                      dot={false}
                      activeDot={{ r: 5, fill: '#EC4899', stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="limitHours"
                      name="Limit Time"
                      stroke="#F59E0B"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={false}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Screen Time Entry Modal */}
      {isScreenTimeModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsScreenTimeModalOpen(false);
          }}
        >
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: '460px',
              background: 'var(--card-bg)',
              border: '1px solid var(--border-color)',
              borderRadius: '20px',
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'rgba(236, 72, 153, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#EC4899' }}>
                  <Smartphone size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Enter Mobile Screen Time
                  </h3>
                  <p style={{ margin: '2px 0 0 0', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Log daily usage per app (e.g. Instagram 15m)
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setIsScreenTimeModalOpen(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveScreenTime} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '6px' }}>Date:</label>
                <input
                  type="date"
                  className="form-input"
                  value={screenTimeForm.date}
                  onChange={(e) => setScreenTimeForm({ ...screenTimeForm, date: e.target.value })}
                  required
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', background: 'var(--surface-bg)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Select App:
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewAppInline((v) => !v)}
                    style={{
                      background: 'rgba(16, 185, 129, 0.12)',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      color: '#10B981',
                      borderRadius: '6px',
                      padding: '2px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {showNewAppInline ? 'Close' : '+ Add New App'}
                  </button>
                </div>

                {showNewAppInline && (
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                    <input
                      type="text"
                      placeholder="New app name..."
                      value={newAppInlineName}
                      onChange={(e) => setNewAppInlineName(e.target.value)}
                      style={{ flex: 1, padding: '8px 10px', borderRadius: '8px', background: 'var(--surface-bg)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', fontSize: '0.82rem' }}
                    />
                    <button
                      type="button"
                      onClick={handleAddInlineApp}
                      style={{ padding: '8px 12px', borderRadius: '8px', background: '#10B981', color: '#fff', fontWeight: 700, fontSize: '0.78rem', border: 'none', cursor: 'pointer' }}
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
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '6px' }}>Time Spent (HH:MM):</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="HH:MM (e.g. 00:15 or 01:30)"
                  value={screenTimeForm.spentTime}
                  onChange={(e) => setScreenTimeForm({ ...screenTimeForm, spentTime: e.target.value })}
                  pattern="^(\d{1,2}:[0-5]\d|\d+)$"
                  title="Enter time in HH:MM format (e.g. 00:15 or 01:30)"
                  required
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', background: 'var(--surface-bg)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '6px' }}>Notes / Remarks (Optional):</label>
                <textarea
                  rows={2}
                  className="form-input"
                  placeholder="e.g. Saw reels for 15m instead of 10m target..."
                  value={screenTimeForm.notes}
                  onChange={(e) => setScreenTimeForm({ ...screenTimeForm, notes: e.target.value })}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', background: 'var(--surface-bg)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '8px' }}>
                <button type="button" onClick={() => setIsScreenTimeModalOpen(false)} className="btn btn-secondary" style={{ padding: '8px 16px', borderRadius: '8px' }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ padding: '8px 20px', borderRadius: '8px', background: '#EC4899', color: '#fff', fontWeight: 700, border: 'none', cursor: 'pointer' }}>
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
