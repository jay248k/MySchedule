import React, { useMemo, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import '../styles/pages/dashboard.css';
import api from '../services/api';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  CheckCheck,
  Clock,
  AlertTriangle,
  ListTodo,
  CalendarCheck2,
  CircleCheckBig,
  Timer,
  CircleAlert,
  CalendarDays,
  Calendar,
  ArrowRight,
  TrendingUp,
  Zap,
  Flame,
  Sparkles,
  Target,
  Plus,
  FileText,
  CheckCircle2,
  Layers,
  RefreshCw,
  BookOpen,
  Quote,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getTodayDateString, formatDate } from '../utils/dateUtils';
import {
  calculateTaskStats,
  calculateMonthlyStats,
  getProductivityTrend,
  getWeeklyProductivityTrend,
  getCategoryDistribution,
} from '../utils/statistics';
import { ProgressRing, ProgressBar } from '../components/common/ProgressRing';
import { DailyScheduleTimeline } from '../components/tasks/DailyScheduleTimeline';
import { WorkHoursClock } from '../components/dashboard/WorkHoursClock';
import { CustomSelect } from '../components/common/CustomSelect';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.03,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

// Custom High-Contrast Tooltip for Area Chart (100% Solid Opaque, No Transparency, Stacking Fix)
function CustomTrendTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    const item = payload[0]?.payload;
    const title = item?.fullDate || label;

    // Deduplicate payload entries by name to prevent repeated categories
    const seenNames = new Set();
    const uniquePayload = [];
    payload.forEach((entry) => {
      if (entry && entry.name && !seenNames.has(entry.name)) {
        seenNames.add(entry.name);
        uniquePayload.push(entry);
      }
    });

    // Sort descending by value so active items are cleanly displayed at top
    uniquePayload.sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0));

    return (
      <div className="dash-trend-tooltip">
        <div className="dash-trend-tooltip__title">
          {title}
        </div>
        <div className="dash-trend-tooltip__list">
          {uniquePayload.map((entry, idx) => (
            <div key={idx} className="dash-trend-tooltip__row">
              <div className="dash-trend-tooltip__label-wrap">
                <span
                  className="dash-trend-tooltip__dot"
                  style={{ backgroundColor: entry.color }}
                />
                <span className="dash-trend-tooltip__label">
                  {entry.name}:
                </span>
              </div>
              <strong
                className="dash-trend-tooltip__value"
                style={{ color: entry.color || 'var(--primary-color)' }}
              >
                {entry.value || 0}
              </strong>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return null;
}

export function Dashboard() {
  const navigate = useNavigate();
  const {
    tasks = [],
    categories = [],
    goals = [],
    workSessions = [],
    activeWorkSession,
    currentLiveWorkSeconds = 0,
    requests = [],
    user,
    selectedDate,
  } = useApp();

  const todayStr = getTodayDateString();
  const activeDate = selectedDate || todayStr;
  const isToday = activeDate === todayStr;
  const formattedActiveDate = formatDate(activeDate, { month: 'short', day: 'numeric' });

  const [habits, setHabits] = useState([]);
  const [dashSummary, setDashSummary] = useState(null);
  useEffect(() => {
    let mounted = true;
    api
      .getHabits()
      .then((res) => {
        if (!mounted) return;
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        setHabits(list);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    api
      .getDashboardSummary(activeDate)
      .then((res) => {
        if (!mounted) return;
        if (res?.data) setDashSummary(res.data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [activeDate]);

  const todayTasks = useMemo(() => tasks.filter((t) => t.date === activeDate), [tasks, activeDate]);
  const todayStats = useMemo(() => calculateTaskStats(todayTasks), [todayTasks]);

  // Website-related Bento Summaries (Work Tracker, Habits, Goals, Categories, Requests)
  const focusSummary = useMemo(() => {
    const daySessions = (workSessions || []).filter((s) => s.date === activeDate);
    const recordedSecs = daySessions.reduce((acc, s) => acc + (Number(s.durationSeconds) || 0), 0);
    const isRunningToday = Boolean(activeWorkSession?.isRunning && (activeWorkSession.date || todayStr) === activeDate);
    const totalSecs = isRunningToday ? Math.max(recordedSecs, currentLiveWorkSeconds || 0) : recordedSecs;
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    return {
      totalSecs,
      label: hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`,
      blocks: daySessions.length,
      isRunningToday,
    };
  }, [workSessions, activeWorkSession, currentLiveWorkSeconds, activeDate, todayStr]);

  const habitsSummary = useMemo(() => {
    const items = (habits || []).map((h) => {
      const logs = Array.isArray(h.logs) ? h.logs : [];
      const doneToday = logs.some((l) => l.date === activeDate && l.completed);
      const streak = h.currentStreak ?? h.streak ?? logs.filter((l) => l.completed).length;
      return { ...h, doneToday, streak };
    });
    const doneCount = items.filter((h) => h.doneToday).length;
    const bestStreak = items.reduce((max, h) => Math.max(max, h.streak || 0), 0);
    return { total: items.length, doneCount, bestStreak, top: items.slice(0, 4) };
  }, [habits, activeDate]);

  const goalsSummary = useMemo(() => {
    const list = (goals || []).map((g) => {
      const linked = tasks.filter((t) => t.goalId === g.id);
      const done = linked.filter((t) => t.status === 'completed' || t.completed).length;
      const pct = linked.length > 0 ? Math.round((done / linked.length) * 100) : Number(g.progress) || 0;
      return { ...g, linkedCount: linked.length, doneCount: done, pct };
    });
    const completedCount = list.filter((g) => g.status === 'completed' || g.pct >= 100).length;
    return { total: list.length, completedCount, top: list.slice(0, 4) };
  }, [goals, tasks]);

  const categoryDist = useMemo(() => {
    const base = todayTasks.length > 0 ? todayTasks : tasks;
    return getCategoryDistribution(base, categories).slice(0, 4);
  }, [todayTasks, tasks, categories]);

  const requestsSummary = useMemo(() => {
    const rescheduled = (requests || []).filter((r) => r.status === 'rescheduled').length;
    const pending = (requests || []).filter((r) => r.status === 'pending').length;
    return { rescheduled, pending, total: (requests || []).length };
  }, [requests]);

  const greetingText = useMemo(() => {
    const h = new Date().getHours();
    const prefix = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    const firstName = user?.name ? user.name.split(' ')[0] : '';
    return firstName ? `${prefix}, ${firstName}` : prefix;
  }, [user]);

  const now = new Date();
  const currentMonthStats = useMemo(
    () => calculateMonthlyStats(tasks, now.getFullYear(), now.getMonth()),
    [tasks, now]
  );

  // Recharts Data
  const [trendRange, setTrendRange] = useState('month'); // default to 'month' per user request
  const [selectedTrendCategory, setSelectedTrendCategory] = useState('all');

  // Clean, unique categories deduplicated by name
  const activeCategories = useMemo(() => {
    const seenNames = new Set();
    const unique = [];
    categories.forEach((c) => {
      if (!c || !c.name) return;
      const normalized = c.name.trim().toLowerCase();
      if (seenNames.has(normalized)) return;

      const hasTasks = tasks.some(
        (t) =>
          t.categoryId === c.id ||
          (typeof t.category === 'string' && t.category.toLowerCase().trim() === normalized) ||
          (t.category && typeof t.category === 'object' && t.category.name && t.category.name.toLowerCase().trim() === normalized)
      );

      if (hasTasks) {
        seenNames.add(normalized);
        unique.push(c);
      }
    });
    return unique;
  }, [categories, tasks]);

  // All distinct categories for the dropdown filter
  const allUniqueCategories = useMemo(() => {
    const seenNames = new Set();
    const unique = [];
    categories.forEach((c) => {
      if (!c || !c.name) return;
      const normalized = c.name.trim().toLowerCase();
      if (!seenNames.has(normalized)) {
        seenNames.add(normalized);
        unique.push(c);
      }
    });
    return unique;
  }, [categories]);

  const trendData = useMemo(
    () => getProductivityTrend(tasks, trendRange, selectedTrendCategory, activeCategories),
    [tasks, trendRange, selectedTrendCategory, activeCategories]
  );

  const currentCategory = useMemo(() => {
    if (selectedTrendCategory === 'all') return null;
    return categories.find((c) => String(c.id) === String(selectedTrendCategory) || c.name === selectedTrendCategory);
  }, [categories, selectedTrendCategory]);

  // Aggregate Total and Missed/Pending tasks per category over the selected trend window
  const categoryTrendTotals = useMemo(() => {
    const result = {};
    activeCategories.forEach((cat) => {
      let catTotal = 0;
      let catCompleted = 0;
      trendData.forEach((dp) => {
        catTotal += dp[`cat_${cat.id}_total`] || 0;
        catCompleted += dp[`cat_${cat.id}`] || 0;
      });
      result[cat.id] = {
        total: catTotal,
        completed: catCompleted,
        missed: Math.max(0, catTotal - catCompleted),
      };
    });
    return result;
  }, [activeCategories, trendData]);

  const categoryData = useMemo(() => {
    const dist = getCategoryDistribution(tasks, categories);
    return dist.filter((c) => c.value > 0);
  }, [tasks, categories]);

  // Goal filter for 365-Day Contribution Graph
  const [selectedHeatmapGoal, setSelectedHeatmapGoal] = useState('all');

  const filteredHeatmapTasks = useMemo(() => {
    if (!selectedHeatmapGoal || selectedHeatmapGoal === 'all') return tasks;
    return tasks.filter((t) => {
      if (t.goalId === selectedHeatmapGoal) return true;
      const g = goals.find((item) => item.id === selectedHeatmapGoal);
      if (g?.relatedTaskIds?.includes(t.id)) return true;
      return false;
    });
  }, [tasks, selectedHeatmapGoal, goals]);

  // 365-Day Activity Contribution Graph (Past 52 weeks = 364 days)
  const heatmapDays = useMemo(() => {
    const days = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const currentDayOfWeek = today.getDay(); // 0 is Sun, 1 is Mon...
    const daysFromMonday = (currentDayOfWeek + 6) % 7; // Mon=0, Tue=1, Wed=2, Thu=3, Fri=4, Sat=5, Sun=6

    // Monday of the current week
    const currentWeekMonday = new Date(today);
    currentWeekMonday.setDate(today.getDate() - daysFromMonday);

    // Starting Monday 51 weeks before this week
    const startDate = new Date(currentWeekMonday);
    startDate.setDate(currentWeekMonday.getDate() - 51 * 7);

    for (let i = 0; i < 52 * 7; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);

      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const dayNum = String(d.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${dayNum}`;

      days.push({
        date: d,
        dateStr,
        dayOfWeek: (d.getDay() + 6) % 7, // 0 is Mon, 6 is Sun
        month: d.getMonth(),
        year: d.getFullYear(),
        dayNumber: d.getDate(),
        isFuture: d > today,
      });
    }
    return days;
  }, []);

  // Map total & completed tasks count per date (using filteredHeatmapTasks with normalized date)
  const dailyTaskStatsByDate = useMemo(() => {
    const stats = {};
    filteredHeatmapTasks.forEach((t) => {
      if (t.date) {
        const dStr = typeof t.date === 'string' ? t.date.split('T')[0] : '';
        if (dStr) {
          if (!stats[dStr]) stats[dStr] = { total: 0, completed: 0 };
          stats[dStr].total += 1;
          if (t.status === 'completed' || t.completedAt) {
            stats[dStr].completed += 1;
          }
        }
      }
    });
    return stats;
  }, [filteredHeatmapTasks]);

  const completedTaskCountsByDate = useMemo(() => {
    const counts = {};
    Object.entries(dailyTaskStatsByDate).forEach(([dStr, st]) => {
      if (st.completed > 0) counts[dStr] = st.completed;
    });
    return counts;
  }, [dailyTaskStatsByDate]);

  // Overall heatmap streak and totals
  const heatmapStats = useMemo(() => {
    let totalCompletedYear = 0;
    heatmapDays.forEach((day) => {
      if (completedTaskCountsByDate[day.dateStr]) {
        totalCompletedYear += completedTaskCountsByDate[day.dateStr];
      }
    });

    let currentStreak = 0;
    let checkDate = new Date();
    const todayFormatted = `${checkDate.getFullYear()}-${String(checkDate.getMonth() + 1).padStart(2, '0')}-${String(checkDate.getDate()).padStart(2, '0')}`;

    if (completedTaskCountsByDate[todayFormatted]) {
      currentStreak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      checkDate.setDate(checkDate.getDate() - 1);
      const yStr = `${checkDate.getFullYear()}-${String(checkDate.getMonth() + 1).padStart(2, '0')}-${String(checkDate.getDate()).padStart(2, '0')}`;
      if (completedTaskCountsByDate[yStr]) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      }
    }
    if (currentStreak > 0) {
      while (true) {
        const dStr = `${checkDate.getFullYear()}-${String(checkDate.getMonth() + 1).padStart(2, '0')}-${String(checkDate.getDate()).padStart(2, '0')}`;
        if (completedTaskCountsByDate[dStr]) {
          currentStreak++;
          checkDate.setDate(checkDate.getDate() - 1);
        } else {
          break;
        }
      }
    }

    return { totalCompletedYear, currentStreak };
  }, [heatmapDays, completedTaskCountsByDate]);

  // Month column labels accurately positioned above starting columns with year indicator
  const monthLabels = useMemo(() => {
    const labels = [];
    let lastMonth = -1;
    let lastCol = -10;

    for (let col = 0; col < 52; col++) {
      const weekDays = heatmapDays.slice(col * 7, col * 7 + 7);
      const firstDay = weekDays[0];
      const monthStartDay = weekDays.find((d) => d.dayNumber <= 7) || firstDay;

      if (monthStartDay && monthStartDay.month !== lastMonth) {
        if (col - lastCol >= 3) {
          const isYearTransition = labels.length === 0 || monthStartDay.year !== labels[labels.length - 1].year;
          lastMonth = monthStartDay.month;
          lastCol = col;
          labels.push({
            col,
            monthIndex: monthStartDay.month,
            year: monthStartDay.year,
            shortLabel: monthStartDay.date.toLocaleDateString('en-US', { month: 'short' }),
            label: isYearTransition
              ? `${monthStartDay.date.toLocaleDateString('en-US', { month: 'short' })} '${String(monthStartDay.year).slice(-2)}`
              : monthStartDay.date.toLocaleDateString('en-US', { month: 'short' }),
            fullLabel: monthStartDay.date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
            isYearTransition,
          });
        }
      }
    }
    return labels;
  }, [heatmapDays]);

  const [heatmapTooltip, setHeatmapTooltip] = useState(null);
  const [hoveredDay, setHoveredDay] = useState(null);
  const [selectedHeatmapDay, setSelectedHeatmapDay] = useState(null);
  const [selectedHeatmapMonth, setSelectedHeatmapMonth] = useState(null);

  // Active day details for the date inspector bar (hovered > clicked > today)
  const activeInspectionDay = useMemo(() => {
    if (hoveredDay) return hoveredDay;
    if (selectedHeatmapDay) {
      const found = heatmapDays.find((d) => d.dateStr === selectedHeatmapDay);
      if (found) {
        const st = dailyTaskStatsByDate[found.dateStr] || { total: 0, completed: 0 };
        const pct = st.total > 0 ? Math.round((st.completed / st.total) * 100) : null;
        return {
          ...found,
          count: st.completed,
          total: st.total,
          pct,
          dayName: found.date.toLocaleDateString('en-US', { weekday: 'long' }),
          formattedDate: found.date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
          isSelected: true,
        };
      }
    }
    const todayMatch = heatmapDays.find((d) => d.dateStr === todayStr);
    if (todayMatch) {
      const st = dailyTaskStatsByDate[todayMatch.dateStr] || { total: 0, completed: 0 };
      const pct = st.total > 0 ? Math.round((st.completed / st.total) * 100) : null;
      return {
        ...todayMatch,
        count: st.completed,
        total: st.total,
        pct,
        dayName: todayMatch.date.toLocaleDateString('en-US', { weekday: 'long' }),
        formattedDate: todayMatch.date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
        isToday: true,
      };
    }
    return null;
  }, [hoveredDay, selectedHeatmapDay, heatmapDays, dailyTaskStatsByDate, todayStr]);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="dash-page"
    >
      {/* 1. Work Hours Live Clock Widget Card */}
      <motion.section variants={cardVariants}>
        <WorkHoursClock tasks={tasks} selectedDate={activeDate} />
      </motion.section>

      {/* 4. Production Analytics Charts Row: Productivity Trend (8 cols) + Progress Overview (4 cols) */}
      <div className="dash-analytics-grid">
        {/* Productivity Trend Area Chart (8 Columns) - Production Level Design */}
        <motion.div
          variants={cardVariants}
          className="card dash-trend-card"
        >
          <div className="dash-trend-card__header">
            <div className="dash-trend-card__title-group">
              <div className="dash-trend-card__icon">
                <TrendingUp size={17} strokeWidth={2.4} />
              </div>
              <h2 className="card-title dash-trend-card__title">
                {trendRange === 'week' ? 'Weekly' : trendRange === 'month' ? 'Monthly' : 'Yearly'} Productivity Trend
              </h2>
            </div>

            {/* Filter Controls: CustomSelect Category Filter + Week/Month/Year Toggle */}
            <div className="dash-trend-card__controls">
              <div className="dash-trend-card__select-wrap">
                <CustomSelect
                  value={selectedTrendCategory}
                  onChange={(val) => setSelectedTrendCategory(val)}
                  options={[
                    { value: 'all', label: 'All Tasks', color: '#38BDF8' },
                    ...allUniqueCategories.map((cat) => ({
                      value: cat.id,
                      label: cat.name,
                      color: cat.color,
                    })),
                  ]}
                  placeholder="Select category"
                  searchPlaceholder="Filter category..."
                  showSearch={allUniqueCategories.length > 4}
                  style={{ minWidth: '140px' }}
                />
              </div>

              {/* Time Range Filter Pill Buttons */}
              <div className="dash-trend-card__range-pills">
                {[
                  { key: 'week', label: 'Week' },
                  { key: 'month', label: 'Month' },
                  { key: 'year', label: 'Year' },
                ].map((item) => {
                  const isActive = trendRange === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setTrendRange(item.key)}
                      className={`dash-trend-card__range-btn ${isActive ? 'dash-trend-card__range-btn--active' : ''}`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Productivity Trend Chart: Total Tasks, Pending / Missed Tasks, and Completed Tasks */}
          <div className="dash-trend-card__chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 12, right: 12, left: -20, bottom: 4 }}>
                <defs>
                  <linearGradient id="totalTrendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="pendingTrendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EF4444" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#EF4444" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="completedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="catTotalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={currentCategory?.color || '#38BDF8'} stopOpacity={0.16} />
                    <stop offset="95%" stopColor={currentCategory?.color || '#38BDF8'} stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.16)" vertical={false} />
                <XAxis
                  dataKey="day"
                  stroke="#94A3B8"
                  fontSize={11}
                  tickLine={false}
                  dy={6}
                  interval={trendRange === 'month' ? 4 : trendRange === 'year' ? 0 : 0}
                />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip
                  wrapperStyle={{ zIndex: 999999, pointerEvents: 'none' }}
                  content={<CustomTrendTooltip />}
                />

                {selectedTrendCategory === 'all' ? (
                  <>
                    {/* Total Scheduled Tasks Line */}
                    <Area
                      type="monotone"
                      dataKey="total"
                      name="Total Scheduled Tasks"
                      stroke="#38BDF8"
                      strokeWidth={2.4}
                      fillOpacity={1}
                      fill="url(#totalTrendGrad)"
                      activeDot={{ r: 5, strokeWidth: 2, stroke: '#FFFFFF' }}
                    />
                    {/* Pending / Missed Tasks Line */}
                    <Area
                      type="monotone"
                      dataKey="pending"
                      name="Pending Tasks"
                      stroke="#EF4444"
                      strokeWidth={2.4}
                      fillOpacity={1}
                      fill="url(#pendingTrendGrad)"
                      activeDot={{ r: 5, strokeWidth: 2, stroke: '#FFFFFF' }}
                    />
                    {/* Completed Tasks (Dashed line) */}
                    <Area
                      type="monotone"
                      dataKey="completed"
                      name="Completed Tasks"
                      stroke="#10B981"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      fillOpacity={1}
                      fill="url(#completedGrad)"
                      activeDot={{ r: 4, strokeWidth: 2, stroke: '#FFFFFF' }}
                    />
                  </>
                ) : (
                  <>
                    {/* Category Total Line */}
                    <Area
                      type="monotone"
                      dataKey="total"
                      name={`${currentCategory?.name || 'Category'} Total`}
                      stroke={currentCategory?.color || '#38BDF8'}
                      strokeWidth={2.4}
                      fillOpacity={1}
                      fill="url(#catTotalGrad)"
                      activeDot={{ r: 5, strokeWidth: 2, stroke: '#FFFFFF' }}
                    />
                    {/* Category Missed / Pending Line */}
                    <Area
                      type="monotone"
                      dataKey="pending"
                      name={`${currentCategory?.name || 'Category'} Missed`}
                      stroke="#EF4444"
                      strokeWidth={2.4}
                      fillOpacity={1}
                      fill="url(#pendingTrendGrad)"
                      activeDot={{ r: 5, strokeWidth: 2, stroke: '#FFFFFF' }}
                    />
                    {/* Category Completed Line */}
                    <Area
                      type="monotone"
                      dataKey="completed"
                      name={`${currentCategory?.name || 'Category'} Completed`}
                      stroke="#10B981"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      fillOpacity={1}
                      fill="url(#completedGrad)"
                      activeDot={{ r: 4, strokeWidth: 2, stroke: '#FFFFFF' }}
                    />
                  </>
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Chart Line Legends */}
          <div className="dash-trend-card__legend">
            <div className="dash-trend-card__legend-item">
              <span
                className="dash-trend-card__legend-dot"
                style={{
                  backgroundColor: selectedTrendCategory === 'all' ? '#38BDF8' : currentCategory?.color || '#38BDF8',
                }}
              />
              <span className="dash-trend-card__legend-label">
                {selectedTrendCategory === 'all' ? 'Total Scheduled Tasks' : `${currentCategory?.name || 'Category'} Total`}
              </span>
            </div>
            <div className="dash-trend-card__legend-item">
              <span className="dash-trend-card__legend-dot dash-trend-card__legend-dot--missed" />
              <span className="dash-trend-card__legend-label">
                {selectedTrendCategory === 'all' ? 'Pending Tasks' : `${currentCategory?.name || 'Category'} Missed`}
              </span>
            </div>
            <div className="dash-trend-card__legend-item">
              <span className="dash-trend-card__legend-dashed" />
              <span className="dash-trend-card__legend-label--muted">Completed Tasks</span>
            </div>
          </div>

        </motion.div>

        {/* Progress Overview (4 Columns) - Compact, High-End Aesthetic */}
        <motion.div
          variants={cardVariants}
          className="card dash-progress-card"
        >
          {/* Header */}
          <div className="dash-progress-card__header">
            <div className="dash-progress-card__title-group">
              <div className="dash-progress-card__icon">
                <Zap size={17} strokeWidth={2.4} />
              </div>
              <div>
                <h2 className="card-title dash-progress-card__title">
                  Progress Overview
                </h2>
                <span className="card-subtitle dash-progress-card__subtitle">
                  Daily & monthly velocity
                </span>
              </div>
            </div>

            <span
              className={`dash-progress-card__badge ${todayStats.percentage === 100 ? 'dash-progress-card__badge--perfect' : ''}`}
            >
              {todayStats.percentage === 100 ? (
                <>
                  <Sparkles size={11} /> Perfect Day
                </>
              ) : (
                <>
                  <Zap size={11} /> {todayStats.completed}/{todayStats.total} Done
                </>
              )}
            </span>
          </div>

          {/* Dual Circular Rings - Compact & Centered */}
          <div className="dash-progress-card__rings">
            <ProgressRing
              radius={52}
              stroke={8}
              progress={todayStats.percentage}
              color="#38BDF8"
              gradientColors={todayStats.percentage === 100 ? ['#10B981', '#059669'] : ['#38BDF8', '#1D4ED8']}
              trackColor="var(--border-color, rgba(255, 255, 255, 0.08))"
              label="Today"
              subtitle={`${todayStats.completed}/${todayStats.total}`}
              animateOnMount={true}
              showPercentageInCenter={true}
            />
            <ProgressRing
              radius={52}
              stroke={8}
              progress={currentMonthStats.percentage}
              color="#10B981"
              gradientColors={['#34D399', '#059669']}
              trackColor="var(--border-color, rgba(255, 255, 255, 0.08))"
              label="This Month"
              subtitle={`${currentMonthStats.completed}/${currentMonthStats.total}`}
              animateOnMount={true}
              showPercentageInCenter={true}
            />
          </div>

          {/* Progress Bars (Compact Micro-Bars) */}
          <div className="dash-progress-card__bars">
            <div>
              <div className="dash-progress-card__bar-head">
                <span className="dash-progress-card__bar-label">Today's Tasks Done</span>
                <strong className="dash-progress-card__bar-val">
                  {todayStats.completed} / {todayStats.total} ({todayStats.percentage}%)
                </strong>
              </div>
              <ProgressBar progress={todayStats.percentage} height={5} color={todayStats.percentage === 100 ? '#10B981' : '#38BDF8'} animateOnMount={true} />
            </div>

            <div>
              <div className="dash-progress-card__bar-head">
                <span className="dash-progress-card__bar-label">Monthly Target</span>
                <strong className="dash-progress-card__bar-val">
                  {currentMonthStats.completed} / {currentMonthStats.total} ({currentMonthStats.percentage}%)
                </strong>
              </div>
              <ProgressBar progress={currentMonthStats.percentage} height={5} color="#10B981" animateOnMount={true} />
            </div>
          </div>
        </motion.div>
      </div>

      {/* 6. Today's Schedule Sequence (Full Screen Width) */}
      <motion.div
        variants={cardVariants}
        className="card dash-schedule-card"
      >
        {/* Subtle ambient lighting accent */}
        <div className="dash-schedule-card__ambient" />

        <div className="dash-schedule-card__header">
          <div className="dash-schedule-card__title-group">
            <div className="dash-schedule-card__icon">
              <CalendarDays size={18} strokeWidth={2.4} />
            </div>
            <div>
              <div className="dash-schedule-card__title-row">
                <h2 className="dash-schedule-card__title">
                  Today's Schedule Sequence
                </h2>
                <span className="dash-schedule-card__live-pill">
                  <span className="live-pulse-dot dash-schedule-card__live-dot" />
                  Live Flow
                </span>
              </div>
              <span className="dash-schedule-card__subtitle">
                Sequential timeline progression of planned tasks
              </span>
            </div>
          </div>

          <div className="dash-schedule-card__controls">
            {/* Progress Pill */}
            {todayStats.total > 0 && (
              <div className="dash-schedule-card__progress-pill">
                <span className="dash-schedule-card__progress-text">
                  {todayStats.completed}/{todayStats.total} Done
                </span>
                <div className="dash-schedule-card__progress-track">
                  <div
                    className="dash-schedule-card__progress-fill"
                    style={{ width: `${todayStats.percentage}%` }}
                  />
                </div>
                <span className="dash-schedule-card__progress-pct">
                  {todayStats.percentage}%
                </span>
              </div>
            )}

            <span className="dash-schedule-card__date">
              {formatDate(todayStr, { weekday: 'short', day: 'numeric', month: 'short' })}
            </span>

            <button
              type="button"
              className="btn btn-sm dash-schedule-card__cal-btn"
              onClick={() => navigate('/calendar')}
            >
              <span>Calendar View</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>

        {/* Daily Schedule Timeline with Sequential Cascade Animation */}
        <DailyScheduleTimeline
          date={todayStr}
          compact={true}
          showHeader={false}
          showActions={true}
          readOnly={false}
          animatedCascade={true}
          includeEvents={true}
        />
      </motion.div>

      {/* 365-Day Task Contribution Graph (Heatmap) */}
      <motion.div
        variants={cardVariants}
        className="card dash-heatmap-card"
      >
        {/* Heatmap Card Header */}
        <div className="dash-heatmap-card__header">
          <div>
            <div className="dash-heatmap-card__title-row">
              <h2 className="dash-heatmap-card__title">
                365-Day Task Contribution Graph
              </h2>
              {heatmapStats.currentStreak > 0 && (
                <span
                  className="dash-heatmap-card__streak-badge"
                  title="Consecutive daily task completion streak"
                >
                  <Flame size={12} /> {heatmapStats.currentStreak}d Streak
                </span>
              )}
            </div>
            <p className="dash-heatmap-card__subtitle">
              Overall consistency across all completed tasks over the past 52 weeks
            </p>
          </div>

          {/* Controls: Goal Filter + Legend */}
          <div className="dash-heatmap-card__controls">
            {/* Goal Filter */}
            <div className="dash-heatmap-card__goal-wrap">
              <CustomSelect
                value={selectedHeatmapGoal}
                onChange={(val) => setSelectedHeatmapGoal(val)}
                options={[
                  { value: 'all', label: '🎯 All Goals' },
                  ...goals.map((g) => ({
                    value: g.id,
                    label: g.title,
                    description: g.category || 'Goal',
                  })),
                ]}
                placeholder="Filter by goal"
                searchPlaceholder="Search goals..."
                showSearch={goals.length > 4}
              />
            </div>

            {/* Legend */}
            <div className="dash-heatmap-card__legend">
              <span className="dash-heatmap-card__legend-title">Range:</span>
              <span className="dash-heatmap-card__legend-pill" title="90% or more completed">
                <span className="dash-heatmap-card__legend-dot dash-heatmap-card__legend-dot--90" />
                <span>≥ 90%</span>
              </span>
              <span className="dash-heatmap-card__legend-pill" title="75% to 89% completed">
                <span className="dash-heatmap-card__legend-dot dash-heatmap-card__legend-dot--75" />
                <span>75% - 89%</span>
              </span>
              <span className="dash-heatmap-card__legend-pill" title="60% to 74% completed">
                <span className="dash-heatmap-card__legend-dot dash-heatmap-card__legend-dot--60" />
                <span>60% - 74%</span>
              </span>
              <span className="dash-heatmap-card__legend-pill" title="Below 60% completed">
                <span className="dash-heatmap-card__legend-dot dash-heatmap-card__legend-dot--low" />
                <span>&lt; 60%</span>
              </span>
              <span className="dash-heatmap-card__legend-pill" title="No tasks on this day">
                <span className="dash-heatmap-card__legend-dot dash-heatmap-card__legend-dot--none" />
                <span>No Data</span>
              </span>
            </div>
          </div>
        </div>

        {/* Heatmap Grid */}
        <div className="dash-heatmap-card__scroll">
          <div className="dash-heatmap-card__grid-inner">
            {/* Separate Month Slots (Each month shows only its own days starting on its exact weekday) */}
            <div className="dash-heatmap-card__months-flex">
              {/* Day labels column - Pixel-aligned with the 7 cell rows */}
              <div className="dash-heatmap-card__day-labels-col">
                <div className="dash-heatmap-card__month-spacer" />
                <div className="dash-heatmap-card__day-labels">
                  <div className="dash-heatmap-card__day-label">Mon</div>
                  <div className="dash-heatmap-card__day-label dash-heatmap-card__day-label--muted">Tue</div>
                  <div className="dash-heatmap-card__day-label">Wed</div>
                  <div className="dash-heatmap-card__day-label dash-heatmap-card__day-label--muted">Thu</div>
                  <div className="dash-heatmap-card__day-label">Fri</div>
                  <div className="dash-heatmap-card__day-label dash-heatmap-card__day-label--muted">Sat</div>
                  <div className="dash-heatmap-card__day-label">Sun</div>
                </div>
              </div>

              {(() => {
                const todayObj = new Date(`${todayStr}T00:00:00`);
                const endYear = todayObj.getFullYear();
                const endMonth = todayObj.getMonth();
                const monthsToRender = [];
                for (let offset = 11; offset >= 0; offset--) {
                  const d = new Date(endYear, endMonth - offset, 1);
                  monthsToRender.push({
                    year: d.getFullYear(),
                    monthIndex: d.getMonth(),
                    label:
                      offset === 11 || d.getMonth() === 0
                        ? `${d.toLocaleDateString('en-US', { month: 'short' })} '${String(d.getFullYear()).slice(-2)}`
                        : d.toLocaleDateString('en-US', { month: 'short' }),
                    fullLabel: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
                    isYearTransition: offset === 11 || d.getMonth() === 0,
                  });
                }

                return monthsToRender.map((m) => {
                  const daysInMonth = new Date(m.year, m.monthIndex + 1, 0).getDate();
                  const firstOffset = (new Date(m.year, m.monthIndex, 1).getDay() + 6) % 7; // Mon=0 .. Sun=6
                  const totalSlots = firstOffset + daysInMonth;
                  const numCols = Math.ceil(totalSlots / 7);
                  const isSelectedMonth = selectedHeatmapMonth === m.monthIndex;

                  return (
                    <div key={`${m.year}-${m.monthIndex}`} className="dash-heatmap-card__month-slot">
                      <div
                        onClick={() => setSelectedHeatmapMonth(isSelectedMonth ? null : m.monthIndex)}
                        className={`dash-heatmap-card__month-label ${m.isYearTransition ? 'dash-heatmap-card__month-label--year' : ''} ${isSelectedMonth ? 'dash-heatmap-card__month-label--selected' : ''}`}
                        title={`${m.fullLabel} - Click to filter month`}
                      >
                        {m.label}
                      </div>
                      <div className="dash-heatmap-card__month-weeks">
                        {Array.from({ length: numCols }).map((_, colIdx) => (
                          <div key={colIdx} className="dash-heatmap-card__week-col">
                            {Array.from({ length: 7 }).map((__, rowIdx) => {
                              const slotIdx = colIdx * 7 + rowIdx;
                              const dayNum = slotIdx - firstOffset + 1;

                              if (dayNum < 1 || dayNum > daysInMonth) {
                                return (
                                  <div
                                    key={`empty-${colIdx}-${rowIdx}`}
                                    className="dash-heatmap-card__cell dash-heatmap-card__cell--placeholder"
                                  />
                                );
                              }

                              const dateStr = `${m.year}-${String(m.monthIndex + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                              const dayDate = new Date(m.year, m.monthIndex, dayNum);
                              const isFuture = dateStr > todayStr;
                              const st = dailyTaskStatsByDate[dateStr] || { total: 0, completed: 0 };
                              const count = st.completed;
                              const total = st.total;
                              const pct = total > 0 ? Math.round((count / total) * 100) : null;
                              const isTodayDate = dateStr === todayStr;
                              const isSelected = selectedHeatmapDay === dateStr;
                              const isMonthMatch = selectedHeatmapMonth === null || m.monthIndex === selectedHeatmapMonth;

                              const levelClass = isFuture
                                ? 'dash-heatmap-card__cell--future'
                                : pct === null
                                  ? ''
                                  : pct >= 90
                                    ? 'dash-heatmap-card__cell--pct-90'
                                    : pct >= 75
                                      ? 'dash-heatmap-card__cell--pct-75'
                                      : pct >= 60
                                        ? 'dash-heatmap-card__cell--pct-60'
                                        : 'dash-heatmap-card__cell--pct-low';

                              return (
                                <div
                                  key={dateStr}
                                  onClick={() => {
                                    if (isFuture) return;
                                    setSelectedHeatmapDay(isSelected ? null : dateStr);
                                  }}
                                  onMouseEnter={(e) => {
                                    if (isFuture) return;
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    const dayName = dayDate.toLocaleDateString('en-US', { weekday: 'long' });
                                    const formattedDate = dayDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                                    setHeatmapTooltip({
                                      x: rect.left + rect.width / 2,
                                      y: rect.top - 8,
                                      dateStr,
                                      dayName,
                                      formattedDate,
                                      count,
                                      total,
                                      pct,
                                    });
                                    setHoveredDay({
                                      date: dayDate,
                                      dateStr,
                                      month: m.monthIndex,
                                      year: m.year,
                                      dayNumber: dayNum,
                                      isFuture,
                                      count,
                                      total,
                                      pct,
                                      dayName,
                                      formattedDate: dayDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
                                    });
                                  }}
                                  onMouseLeave={() => {
                                    setHeatmapTooltip(null);
                                    setHoveredDay(null);
                                  }}
                                  className={`dash-heatmap-card__cell ${levelClass} ${!isMonthMatch ? 'dash-heatmap-card__cell--dimmed' : ''} ${isTodayDate ? 'dash-heatmap-card__cell--today' : ''} ${isSelected ? 'dash-heatmap-card__cell--selected' : ''}`}
                                >
                                  {isTodayDate && (
                                    <div className="dash-heatmap-card__today-dot" />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>

        {/* Live Date, Day & Month Inspector Bar */}
        <div className="dash-heatmap-inspector">
          {/* Left: Active/Hovered Day details */}
          <div className="dash-heatmap-inspector__left">
            <div
              className={`dash-heatmap-inspector__icon ${activeInspectionDay?.count > 0 ? 'dash-heatmap-inspector__icon--active' : ''}`}
            >
              <CalendarDays size={18} />
            </div>

            <div>
              <div className="dash-heatmap-inspector__date-row">
                <span className="dash-heatmap-inspector__date">
                  {activeInspectionDay?.dayName}, {activeInspectionDay?.formattedDate}
                </span>
                {activeInspectionDay?.isToday && (
                  <span className="dash-heatmap-inspector__today-pill">
                    Today
                  </span>
                )}
                {selectedHeatmapDay && selectedHeatmapDay === activeInspectionDay?.dateStr && (
                  <span className="dash-heatmap-inspector__selected-pill">
                    Selected
                  </span>
                )}
                {selectedHeatmapMonth !== null && (
                  <button
                    onClick={() => setSelectedHeatmapMonth(null)}
                    className="dash-heatmap-inspector__reset-btn"
                  >
                    Reset Month Filter ✕
                  </button>
                )}
              </div>

              <div className="dash-heatmap-inspector__status-row">
                {activeInspectionDay?.isFuture ? (
                  <span className="dash-heatmap-inspector__status-muted">Upcoming date (future)</span>
                ) : activeInspectionDay?.total > 0 ? (
                  <span className="dash-heatmap-inspector__status-active">
                    ✓ {activeInspectionDay.count} / {activeInspectionDay.total} {activeInspectionDay.total === 1 ? 'task' : 'tasks'} completed ({activeInspectionDay.pct}%)
                  </span>
                ) : (
                  <span className="dash-heatmap-inspector__status-muted">No tasks recorded on this date</span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Year Range & Total Completed */}
          <div className="dash-heatmap-inspector__right">
            <div className="dash-heatmap-inspector__stat">
              <div className="dash-heatmap-inspector__stat-label">52-Week Range</div>
              <div className="dash-heatmap-inspector__stat-val">
                {heatmapDays[0]?.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} – {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </div>
            </div>

            <div className="dash-heatmap-inspector__divider" />

            <div className="dash-heatmap-inspector__stat">
              <div className="dash-heatmap-inspector__stat-label">Total Year Activity</div>
              <div className="dash-heatmap-inspector__stat-val--highlight">
                {heatmapStats.totalCompletedYear} completed tasks
              </div>
            </div>
          </div>
        </div>

        {/* Floating Tooltip (rendered in portal so it is never clipped by card overflow/transform) */}
        {heatmapTooltip && typeof document !== 'undefined' && createPortal(
          <div
            className="dash-heatmap-tooltip"
            style={{
              left: `${Math.min(Math.max(heatmapTooltip.x, 120), (typeof window !== 'undefined' ? window.innerWidth : 1200) - 135)}px`,
              top: `${Math.max(heatmapTooltip.y, 70)}px`,
            }}
          >
            <div className="dash-heatmap-tooltip__head">
              <span className="dash-heatmap-tooltip__date">
                {heatmapTooltip.dayName}, {heatmapTooltip.formattedDate}
              </span>
              {heatmapTooltip.dateStr === todayStr && (
                <span className="dash-heatmap-tooltip__today-badge">
                  Today
                </span>
              )}
            </div>
            <div
              className={`dash-heatmap-tooltip__count ${heatmapTooltip.total > 0 ? 'dash-heatmap-tooltip__count--active' : ''}`}
            >
              {heatmapTooltip.total > 0
                ? `${heatmapTooltip.count} / ${heatmapTooltip.total} completed (${heatmapTooltip.pct}%)`
                : 'No Data (0 tasks)'}
            </div>
          </div>,
          document.body
        )}
      </motion.div>
    </motion.div>
  );
}
