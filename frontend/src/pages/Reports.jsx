import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BarChart3,
  TrendingUp,
  PieChart as PieIcon,
  Calendar,
  Clock,
  ArrowRight,
  Check,
  FileText,
  Copy,
  Save,
  Printer,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Plus,
  RefreshCw,
  Target,
  LayoutGrid,
  List,
  CalendarDays,
  Search,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Archive,
  Flag,
  FileSpreadsheet,
  Download,
  ShieldAlert,
  Timer,
  Coffee,
  Flame,
  Zap,
  X,
  CalendarCheck,
  Smartphone,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { getTodayDateString, formatDate, parseDate, formatTime } from '../utils/dateUtils';
import {
  calculateTaskStats,
  getCategoryDistribution,
  getPriorityDistribution,
  getWeeklyProductivityTrend,
  getDaysReportingData,
} from '../utils/statistics';
import { ProgressBar } from '../components/common/ProgressRing';
import { TaskItem } from '../components/tasks/TaskItem';
import { ExcelReportTable } from '../components/reports/ExcelReportTable';
import { HabitsReportTab } from '../components/reports/HabitsReportTab';
import { ScreenTimeReportTab } from '../components/reports/ScreenTimeReportTab';
import { ScreenTimeOverdueReportTab } from '../components/reports/ScreenTimeOverdueReportTab';
import { analyzeRedFlags } from '../utils/redFlagEngine';
import { getEffectiveStatus } from '../utils/taskUtils';
import { formatComprehensiveDailyReport } from '../utils/reportUtils';
import '../styles/pages/reports-archive.css';

export function Reports() {
  const navigate = useNavigate();
  const { reportType } = useParams();
  const {
    tasks = [],
    categories = [],
    goals = [],
    workSessions = [],
    activeWorkSession,
    user,
    openModal,
    toggleTaskComplete,
    dailyReports = [],
    saveDailyReport,
    deleteDailyReport,
    showToast,
    selectedDate,
    setSelectedDate,
    workChains = {},
    settings = {},
    deviations = [],
    requests = [],
  } = useApp();

  // Dynamic ordering support for Reports sub-tabs from settings.reportsOrder
  const sortedReportTabs = useMemo(() => {
    const defaultTabs = [
      { key: 'today-report', path: '/reports', label: 'Daily Standup & Work Report', shortLabel: 'Daily Standup', icon: FileText, color: '#38BDF8' },
      { key: 'habits', path: '/reports/habits', label: 'Habits & Streaks Report', shortLabel: 'Habits', icon: Flame, color: '#10B981' },
      { key: 'pending', path: '/reports/pending', label: 'Pending Tasks Report', shortLabel: 'Pending Tasks', icon: Clock, color: '#F59E0B' },
      { key: 'completed', path: '/reports/completed', label: 'Completed Tasks Report', shortLabel: 'Completed Tasks', icon: CheckCircle2, color: '#10B981' },
      { key: 'missed', path: '/reports/missed', label: 'Missed & Overdue Report', shortLabel: 'Missed & Overdue', icon: AlertTriangle, color: '#EF4444' },
      { key: 'rescheduled', path: '/reports/rescheduled', label: 'Rescheduled Tasks Audit Report', shortLabel: 'Rescheduled Tasks', icon: RefreshCw, color: '#3B82F6' },
      { key: 'goals', path: '/reports/goals', label: 'Goal Progression & Milestones', shortLabel: 'Goal Progression', icon: Target, color: '#A855F7' },
      { key: 'red-flags', path: '/reports/red-flags', label: 'Red Flag Diagnostic Report', shortLabel: 'Red Flag Report', icon: Flag, color: '#DC2626' },
      { key: 'tracker-logs', path: '/reports/tracker-logs', label: 'Tracker & Gap Logs', shortLabel: 'Tracker & Gap Logs', icon: Timer, color: '#06B6D4' },
      { key: 'screen-time', path: '/reports/screen-time', label: 'Mobile Screen Time Report', shortLabel: 'Screen Time', icon: Smartphone, color: '#EC4899' },
  { key: 'screen-time-overdue', path: '/reports/screen-time-overdue', label: 'Screen Time Overdue Report', shortLabel: 'ST Overdue', icon: AlertTriangle, color: '#EF4444' },
    ];
    let order = settings?.reportsOrder;
    if (typeof order === 'string') {
      try { order = JSON.parse(order); } catch { order = null; }
    }
    if (!Array.isArray(order) || order.length === 0) {
      return defaultTabs;
    }
    return [...defaultTabs].sort((a, b) => {
      const idxA = order.indexOf(a.path) !== -1 ? order.indexOf(a.path) : (order.indexOf(a.key) !== -1 ? order.indexOf(a.key) : 999);
      const idxB = order.indexOf(b.path) !== -1 ? order.indexOf(b.path) : (order.indexOf(b.key) !== -1 ? order.indexOf(b.key) : 999);
      return idxA - idxB;
    });
  }, [settings?.reportsOrder]);

  // Active view: sync with route param if present ('pending', 'completed', 'missed', 'goals', 'red-flags', 'tracker-logs', 'screen-time', 'screen-time-overdue', 'today-report', 'analytics', 'habits')
  const [activeTab, setActiveTab] = useState(() => {
    if (reportType && ['pending', 'completed', 'missed', 'rescheduled', 'goals', 'red-flags', 'tracker-logs', 'screen-time', 'screen-time-overdue', 'today-report', 'analytics', 'habits'].includes(reportType)) {
      return reportType;
    }
    return 'today-report';
  });

  useEffect(() => {
    if (reportType && ['pending', 'completed', 'missed', 'rescheduled', 'goals', 'red-flags', 'tracker-logs', 'screen-time', 'screen-time-overdue', 'today-report', 'analytics', 'habits'].includes(reportType)) {
      setActiveTab(reportType);
    } else if (!reportType) {
      setActiveTab('today-report');
    }
  }, [reportType]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'today-report') {
      navigate('/reports');
    } else {
      navigate(`/reports/${tab}`);
    }
  };

  // Selected date for Daily Work Reporting
  const todayStr = getTodayDateString();
  const [selectedReportDate, setSelectedReportDate] = useState(() => selectedDate || todayStr);

  useEffect(() => {
    if (selectedDate) {
      setSelectedReportDate(selectedDate);
    }
  }, [selectedDate]);

  // Completed works on selected date dropdown state
  const [isCompletedWorksDropdownOpen, setIsCompletedWorksDropdownOpen] = useState(false);
  const [selectedCompletedWorkIds, setSelectedCompletedWorkIds] = useState(new Set());

  // Completed works for selected date
  const completedWorksForDate = useMemo(() => {
    return tasks.filter((t) => t.date === selectedReportDate && (t.status === 'completed' || t.completed));
  }, [tasks, selectedReportDate]);

  // Whenever completed works change for date, select all by default
  useEffect(() => {
    setSelectedCompletedWorkIds(new Set(completedWorksForDate.map((t) => t.id)));
  }, [completedWorksForDate]);

  // Filter for tasks checklist on selected date: 'all', 'completed', 'pending'
  const [taskFilter, setTaskFilter] = useState('all');

  // Time range and mode for analytics tab
  const [timeRange, setTimeRange] = useState('week'); // 'today', 'week', 'month', 'all'
  const [daysRangeMode, setDaysRangeMode] = useState('14days'); // '7days', '14days', 'month'
  const [selectedAnalyticsDate, setSelectedAnalyticsDate] = useState(todayStr);

  // Daily Report Form State (Single Paragraph & Reporting Time)
  const [dailyReportText, setDailyReportText] = useState('');
  const [reportingTime, setReportingTime] = useState(() => {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  });
  const [accomplishments, setAccomplishments] = useState('');
  const [highlights, setHighlights] = useState('');
  const [blockers, setBlockers] = useState('');
  const [tomorrowPlan, setTomorrowPlan] = useState('');
  const [hoursLogged, setHoursLogged] = useState('7.0');
  const [mood, setMood] = useState('fire'); // 'fire', 'rocket', 'coffee', 'blocked'

  // Archive Multi-View, Search & Filter states
  const [archiveView, setArchiveView] = useState('cards'); // 'cards', 'table', 'timeline'
  const [archiveSearch, setArchiveSearch] = useState('');
  const [archiveMoodFilter, setArchiveMoodFilter] = useState('all');
  const [expandedReportIds, setExpandedReportIds] = useState(new Set());
  const [showDailyMetrics, setShowDailyMetrics] = useState(true);

  const toggleExpandReport = (id) => {
    setExpandedReportIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const parseBulletPoints = (text) => {
    if (!text) return [];
    return text
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => line.replace(/^[•\-\*\d\.\)]\s*/, ''));
  };

  const MOOD_METADATA = {
    fire: { label: 'High Velocity', emoji: '🔥', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.28)' },
    productive: { label: 'High Velocity', emoji: '🔥', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.28)' },
    rocket: { label: 'On Track', emoji: '🚀', color: '#10B981', bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.28)' },
    ontrack: { label: 'On Track', emoji: '🚀', color: '#10B981', bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.28)' },
    coffee: { label: 'Steady Pace', emoji: '☕', color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.12)', border: 'rgba(59, 130, 246, 0.28)' },
    steady: { label: 'Steady Pace', emoji: '☕', color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.12)', border: 'rgba(59, 130, 246, 0.28)' },
    blocked: { label: 'Blocked', emoji: '⚠️', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.28)' },
  };

  // Helper to calculate hours between time strings
  const calculateTaskHours = (task) => {
    if (!task.startTime || !task.endTime) return 1;
    const [sh, sm] = task.startTime.split(':').map(Number);
    const [eh, em] = task.endTime.split(':').map(Number);
    const diff = eh * 60 + em - (sh * 60 + sm);
    return diff > 0 ? Number((diff / 60).toFixed(1)) : 1;
  };

  // Function to auto-populate draft fields from scheduled tasks
  const autoGenerateDraftFromTasks = useCallback(
    (targetDate) => {
      const dayTasks = tasks.filter((t) => t.date === targetDate);
      const doneTasks = dayTasks.filter((t) => t.status === 'completed');

      // Generate accomplishments
      if (doneTasks.length > 0) {
        const bulletPoints = doneTasks
          .map((t) => {
            const cat = categories.find((c) => c.id === t.categoryId)?.name || 'General';
            const time = t.startTime ? ` (${t.startTime} - ${t.endTime})` : '';
            return `• ${t.title}${time} [${cat}]`;
          })
          .join('\n');
        setAccomplishments(bulletPoints);
      } else {
        setAccomplishments(
          dayTasks.length > 0
            ? '• Working on scheduled tasks for the day.'
            : '• No tasks were previously scheduled; logged custom work.'
        );
      }

      // Default highlights
      setHighlights(
        doneTasks.length > 0
          ? `Delivered ${doneTasks.length} task${doneTasks.length > 1 ? 's' : ''} on schedule.`
          : 'Work in progress.'
      );

      // Default blockers
      setBlockers('None. Steady progress without major impediments.');

      // Auto-generate tomorrow's plan from next day's tasks
      const nextDayObj = parseDate(targetDate);
      nextDayObj.setDate(nextDayObj.getDate() + 1);
      const y = nextDayObj.getFullYear();
      const m = String(nextDayObj.getMonth() + 1).padStart(2, '0');
      const d = String(nextDayObj.getDate()).padStart(2, '0');
      const nextDayStr = `${y}-${m}-${d}`;

      const tomorrowTasks = tasks.filter((t) => t.date === nextDayStr);
      if (tomorrowTasks.length > 0) {
        const planBullets = tomorrowTasks
          .map((t) => {
            const time = t.startTime ? ` (${t.startTime} - ${t.endTime})` : '';
            return `• ${t.title}${time}`;
          })
          .join('\n');
        setTomorrowPlan(planBullets);
      } else {
        setTomorrowPlan('• Continue development and review scheduled milestones.');
      }

      // Estimate hours
      const totalEstHours = dayTasks.reduce((acc, t) => {
        if (!t.startTime || !t.endTime) return acc + 1;
        const [sh, sm] = t.startTime.split(':').map(Number);
        const [eh, em] = t.endTime.split(':').map(Number);
        const diff = eh * 60 + em - (sh * 60 + sm);
        return acc + (diff > 0 ? Number((diff / 60).toFixed(1)) : 1);
      }, 0);
      setHoursLogged(totalEstHours > 0 ? String(totalEstHours.toFixed(1)) : '7.0');
      setMood(doneTasks.length >= 2 ? 'fire' : 'rocket');
    },
    [tasks, categories]
  );

  // Find saved report for selected date
  const savedReportForSelectedDate = dailyReports.find((r) => r.date === selectedReportDate);

  // Load report data when selectedReportDate or saved reports change
  useEffect(() => {
    if (savedReportForSelectedDate) {
      setDailyReportText(savedReportForSelectedDate.dailyReportText || savedReportForSelectedDate.accomplishments || '');
      setReportingTime(savedReportForSelectedDate.reportingTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      setAccomplishments(savedReportForSelectedDate.accomplishments || '');
      setHighlights(savedReportForSelectedDate.highlights || '');
      setBlockers(savedReportForSelectedDate.blockers || '');
      setTomorrowPlan(savedReportForSelectedDate.tomorrowPlan || '');
      setHoursLogged(String(savedReportForSelectedDate.hoursLogged || '7.0'));
      setMood(savedReportForSelectedDate.mood || 'fire');
    } else {
      // Auto-generate fresh comprehensive draft from tasks on selectedReportDate
      autoGenerateDraftFromTasks(selectedReportDate);
      const generated = formatComprehensiveDailyReport({
        targetDate: selectedReportDate,
        tasks,
        categories,
        workSessions,
        activeWorkSession,
        deviations,
        formattedDateStr: formatDate(selectedReportDate),
      });
      setDailyReportText(generated.autoReportText);
      setHoursLogged(String(generated.calculatedHours));
      setReportingTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }
  }, [selectedReportDate, savedReportForSelectedDate, autoGenerateDraftFromTasks, tasks, categories, workSessions, activeWorkSession, deviations]);

  // Quick helper to refresh accomplishments from currently completed tasks
  const handleRefreshAccomplishments = () => {
    const dayTasks = tasks.filter((t) => t.date === selectedReportDate);
    const doneTasks = dayTasks.filter((t) => t.status === 'completed');
    if (doneTasks.length > 0) {
      const bulletPoints = doneTasks
        .map((t) => {
          const cat = categories.find((c) => c.id === t.categoryId)?.name || 'General';
          const time = t.startTime ? ` (${t.startTime} - ${t.endTime})` : '';
          return `• ${t.title}${time} [${cat}]`;
        })
        .join('\n');
      setAccomplishments(bulletPoints);
      setDailyReportText(`Completed today's scheduled deliverables: ${doneTasks.map((t) => t.title).join(', ')}. Everything executed on schedule.`);
      showToast({
        type: 'info',
        title: 'Report Synced with Tasks',
        message: `Updated with ${doneTasks.length} completed task(s).`,
      });
    } else {
      showToast({
        type: 'warning',
        title: 'No Completed Tasks',
        message: 'Mark tasks as completed in the checklist to auto-populate.',
      });
    }
  };

  // Quick helper to refresh tomorrow's plan
  const handleRefreshTomorrowPlan = () => {
    const nextDayObj = parseDate(selectedReportDate);
    nextDayObj.setDate(nextDayObj.getDate() + 1);
    const y = nextDayObj.getFullYear();
    const m = String(nextDayObj.getMonth() + 1).padStart(2, '0');
    const d = String(nextDayObj.getDate()).padStart(2, '0');
    const nextDayStr = `${y}-${m}-${d}`;

    const tomorrowTasks = tasks.filter((t) => t.date === nextDayStr);
    if (tomorrowTasks.length > 0) {
      const planBullets = tomorrowTasks
        .map((t) => {
          const time = t.startTime ? ` (${t.startTime} - ${t.endTime})` : '';
          return `• ${t.title}${time}`;
        })
        .join('\n');
      setTomorrowPlan(planBullets);
      showToast({
        type: 'info',
        title: "Tomorrow's Schedule Synced",
        message: `Loaded ${tomorrowTasks.length} scheduled item(s).`,
      });
    } else {
      showToast({
        type: 'info',
        title: 'No Tomorrow Tasks',
        message: 'No tasks are currently scheduled for the next day.',
      });
    }
  };

  // Date Navigator Controls
  const handleOffsetDay = (offset) => {
    const d = parseDate(selectedReportDate);
    d.setDate(d.getDate() + offset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    setSelectedReportDate(`${y}-${m}-${day}`);
  };

  // Day calculations for the active report date
  const selectedDayTasks = tasks.filter((t) => t.date === selectedReportDate);
  const selectedDayStats = calculateTaskStats(selectedDayTasks);
  const plannedHours = selectedDayTasks
    .reduce((acc, t) => acc + calculateTaskHours(t), 0)
    .toFixed(1);
  const completedHours = selectedDayTasks
    .filter((t) => t.status === 'completed')
    .reduce((acc, t) => acc + calculateTaskHours(t), 0)
    .toFixed(1);

  // Formatted date string
  const formattedSelectedDay = formatDate(selectedReportDate, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const isSelectedToday = selectedReportDate === todayStr;

  // Save Daily Report Handler
  const handleSaveReport = () => {
    const finalReportText = dailyReportText.trim() || accomplishments || 'Today completed routine scheduled deliverables and sprint tasks.';
    saveDailyReport({
      date: selectedReportDate,
      reportingTime: reportingTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      dailyReportText: finalReportText,
      title: `Daily Work Report - ${formattedSelectedDay}`,
      accomplishments: finalReportText,
      highlights: highlights || 'Routine daily development',
      blockers: blockers || 'None',
      tomorrowPlan: tomorrowPlan || 'Continue scheduled deliverables',
      hoursLogged: parseFloat(hoursLogged) || 8.0,
      mood: mood || 'fire',
      tasksCompletedCount: selectedDayStats.completed,
      tasksTotalCount: selectedDayStats.total,
    });
    showToast({
      type: 'success',
      title: 'Daily Report Saved',
      message: `Report for ${formattedSelectedDay} saved successfully!`,
    });
  };

  // Auto-Generate & Submit Today's Work Report with Work Timers and Completed Works
  const handleAutoGenerateAndSubmitReport = (targetDate = todayStr, andSave = true) => {
    const generated = formatComprehensiveDailyReport({
      targetDate,
      tasks,
      categories,
      workSessions,
      activeWorkSession,
      deviations,
      formattedDateStr: formatDate(targetDate),
    });

    const nowTimeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Build enhanced message with completed/not completed tasks + work timer hours
    const dayTasks = tasks.filter((t) => t.date === targetDate);
    const doneTasks = dayTasks.filter((t) => t.status === 'completed' || t.completed);
    const pendingTasks = dayTasks.filter((t) => t.status !== 'completed' && !t.completed);
    const daySessions = workSessions.filter((s) => s.date === targetDate);
    const totalTimerHours = daySessions.reduce((acc, s) => acc + (Number(s.durationSeconds) || 0), 0) / 3600;
    const activeSessionHours = activeWorkSession?.isRunning && activeWorkSession?.date === targetDate
      ? (currentLiveWorkSeconds || 0) / 3600 : 0;
    const totalWorkHours = (totalTimerHours + activeSessionHours).toFixed(1);

    const enhancedMessage = `✅ Completed: ${doneTasks.length} | ⏳ Pending: ${pendingTasks.length} | ⏱️ Work Timer: ${totalWorkHours} hrs`;

    setReportingTime(nowTimeStr);
    setDailyReportText(generated.autoReportText);
    setAccomplishments(generated.completedBullets);
    setHoursLogged(String(generated.calculatedHours));
    setHighlights(enhancedMessage); // Enhanced message with work timer
    setBlockers(generated.blockers);
    setMood(generated.mood);

    if (andSave) {
      saveDailyReport({
        date: targetDate,
        reportingTime: nowTimeStr,
        dailyReportText: generated.autoReportText,
        title: `Daily Work Report - ${formatDate(targetDate)}`,
        accomplishments: generated.completedBullets,
        highlights: enhancedMessage,
        blockers: generated.blockers,
        tomorrowPlan: tomorrowPlan || 'Continue development on scheduled milestones.',
        hoursLogged: generated.calculatedHours,
        mood: generated.mood,
        tasksCompletedCount: generated.doneCount,
        tasksTotalCount: generated.totalCount,
      });

      showToast({
        type: 'success',
        title: 'Report Auto-Generated & Submitted! 🚀',
        message: `Submitted report for ${formatDate(targetDate)} — ${doneTasks.length}/${dayTasks.length} done | ${totalWorkHours} hrs tracked`,
      });
    } else {
      showToast({
        type: 'info',
        title: 'Report Draft Auto-Generated',
        message: `Populated rich draft: ${doneTasks.length} completed, ${pendingTasks.length} pending, ${totalWorkHours} hrs tracked`,
      });
    }
  };

  // Copy Standup to Clipboard (Markdown formatted)
  const handleCopyStandup = () => {
    const finalReportText = dailyReportText.trim() || accomplishments || '• No specific items listed.';
    const standupMarkdown = [
      `# 📅 Daily Work Report: ${formattedSelectedDay}`,
      `**Reporting Time:** ${reportingTime || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} | **Reporter:** ${user?.name || 'User'}`,
      `**Tasks Completed:** ${selectedDayStats.completed}/${selectedDayStats.total} (${selectedDayStats.percentage}%)`,
      '',
      `### 📝 Work Report Summary:`,
      finalReportText,
    ].join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(standupMarkdown).then(() => {
        showToast({
          type: 'success',
          title: 'Standup Copied to Clipboard',
          message: 'Formatted report ready to paste into Slack or Teams.',
        });
      });
    } else {
      showToast({
        type: 'info',
        title: 'Clipboard Unavailable',
        message: 'Could not access clipboard directly.',
      });
    }
  };

  // Filter tasks list on the left column
  const filteredDayTasks = selectedDayTasks.filter((t) => {
    if (taskFilter === 'completed') return t.status === 'completed';
    if (taskFilter === 'pending') return t.status !== 'completed';
    return true;
  });

  // Analytics tab calculations
  const getFilteredTasksForAnalytics = () => {
    if (timeRange === 'today') {
      return tasks.filter((t) => t.date === todayStr);
    }
    if (timeRange === 'week') {
      const now = new Date();
      const sevenDaysAgo = new Date(now);
      sevenDaysAgo.setDate(now.getDate() - 7);
      const minDate = sevenDaysAgo.toISOString().split('T')[0];
      return tasks.filter((t) => t.date >= minDate && t.date <= todayStr);
    }
    if (timeRange === 'month') {
      const now = new Date();
      const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      return tasks.filter((t) => t.date && t.date.startsWith(currentMonthPrefix));
    }
    return tasks;
  };

  const analyticsTasks = getFilteredTasksForAnalytics();
  const analyticsStats = calculateTaskStats(analyticsTasks);
  const categoryData = getCategoryDistribution(analyticsTasks, categories).filter((c) => c.value > 0);
  const priorityData = getPriorityDistribution(analyticsTasks);
  const weeklyTrendData = getWeeklyProductivityTrend(tasks);
  const daysReport = getDaysReportingData(tasks, daysRangeMode);
  const selectedDayAnalyticsData =
    daysReport.days.find((d) => d.dateStr === selectedAnalyticsDate) || daysReport.days[0];

  // Work Timer Chart Data - Daily timer hours for the last 30 days
  const workTimerChartData = useMemo(() => {
    const data = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateStr = `${year}-${month}-${day}`;
      const dayLabel = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      // Get work sessions for this date
      const daySessions = workSessions.filter((s) => s.date === dateStr);
      const totalSeconds = daySessions.reduce((acc, s) => acc + (Number(s.durationSeconds) || 0), 0);
      const totalHours = Number((totalSeconds / 3600).toFixed(2));

      // Format as HH:MM:SS
      const hours = Math.floor(totalHours);
      const minutes = Math.floor((totalHours % 1) * 60);
      const seconds = Math.round(((totalHours % 1) * 60 - minutes) * 60);
      const timeDisplay = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

      data.push({
        date: dateStr,
        label: dayLabel,
        hours: totalHours,
        timeDisplay,
        sessionCount: daySessions.length,
      });
    }
    return data;
  }, [workSessions]);

  // =========================================================================
  // SUB-REPORTS DATA & CONFIGURATIONS (Excel-Style Reports)
  // =========================================================================

  // Range presets: Today, Month (default), Last 6 Months, Year
  const nowInit = new Date();
  const currentYear = nowInit.getFullYear();
  const currentMonthStr = String(nowInit.getMonth() + 1).padStart(2, '0');
  const defaultMonthStart = `${currentYear}-${currentMonthStr}-01`;
  const defaultMonthEnd = `${currentYear}-${currentMonthStr}-${String(new Date(currentYear, nowInit.getMonth() + 1, 0).getDate()).padStart(2, '0')}`;

  const [reportDatePreset, setReportDatePreset] = useState('month');
  const [reportFromDate, setReportFromDate] = useState(defaultMonthStart);
  const [reportToDate, setReportToDate] = useState(defaultMonthEnd);

  const handleApplyPreset = (presetId) => {
    setReportDatePreset(presetId);
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    if (presetId === 'today') {
      setReportFromDate(today);
      setReportToDate(today);
    } else if (presetId === 'month') {
      const year = now.getFullYear();
      const mStr = String(now.getMonth() + 1).padStart(2, '0');
      const start = `${year}-${mStr}-01`;
      const end = `${year}-${mStr}-${String(new Date(year, now.getMonth() + 1, 0).getDate()).padStart(2, '0')}`;
      setReportFromDate(start);
      setReportToDate(end);
    } else if (presetId === '6months') {
      const sixAgo = new Date(now);
      sixAgo.setMonth(now.getMonth() - 6);
      setReportFromDate(sixAgo.toISOString().split('T')[0]);
      setReportToDate(today);
    } else if (presetId === 'year') {
      setReportFromDate(now.getFullYear() + '-01-01');
      setReportToDate(now.getFullYear() + '-12-31');
    }
  };

  // Filter tasks within selected date range
  const dateRangeTasks = useMemo(() => {
    return (tasks || []).filter((t) => {
      if (!t.date) return false;
      if (reportFromDate && t.date < reportFromDate) return false;
      if (reportToDate && t.date > reportToDate) return false;
      return true;
    });
  }, [tasks, reportFromDate, reportToDate]);

  // Rescheduled Tasks Report Data
  const rescheduledData = useMemo(() => {
    const list = [];
    const seenTaskIds = new Set();

    // 1. From work requests where status === 'rescheduled' or rescheduledDate exists
    const rescheduleRequests = (requests || []).filter(
      (r) => r.status === 'rescheduled' || !!r.rescheduledDate
    );

    rescheduleRequests.forEach((r) => {
      if (r.taskId) seenTaskIds.add(String(r.taskId));
      const liveTask = tasks.find((t) => String(t.id) === String(r.taskId));
      const cat = categories.find((c) => c.id === (liveTask?.categoryId || r.categoryId));
      const goal = goals.find((g) => g.id === (liveTask?.goalId || r.goalId));

      const origDate = r.date || liveTask?.originalDate || '-';
      const origStart = r.startTime || liveTask?.originalStartTime || '';
      const origEnd = r.endTime || liveTask?.originalEndTime || '';
      const newDate = r.rescheduledDate || liveTask?.date || '-';
      const newStart = r.rescheduledStartTime || liveTask?.startTime || '';
      const newEnd = r.rescheduledEndTime || liveTask?.endTime || '';

      let daysShifted = 0;
      if (origDate !== '-' && newDate !== '-') {
        try {
          const d1 = new Date(origDate);
          const d2 = new Date(newDate);
          daysShifted = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
        } catch {}
      }

      const isCompleted = liveTask ? (liveTask.status === 'completed' || liveTask.completed) : false;

      list.push({
        id: r.id || `resched-${Math.random()}`,
        taskId: r.taskId || '-',
        title: r.title || r.taskTitle || liveTask?.title || 'Rescheduled Task',
        category: cat?.name || 'General',
        categoryColor: cat?.color || '#3B82F6',
        originalDate: origDate,
        originalTime: origStart && origEnd ? `${origStart} - ${origEnd}` : (origStart || '-'),
        newDate: newDate,
        newTime: newStart && newEnd ? `${newStart} - ${newEnd}` : (newStart || '-'),
        daysShifted: daysShifted >= 0 ? `+${daysShifted}d` : `${daysShifted}d`,
        rawShift: daysShifted,
        priority: (liveTask?.priority || r.priority || 'medium').toUpperCase(),
        goal: goal?.title || 'None',
        reason: r.reason || 'Schedule adjustment / deviation',
        remarks: r.actionRemarks || `Rescheduled to ${newDate}`,
        rescheduledAt: r.createdAt ? formatDate(r.createdAt) : (r.updatedAt ? formatDate(r.updatedAt) : '-'),
        currentStatus: isCompleted ? 'Completed' : 'Pending in New Slot',
        isCompleted,
      });
    });

    // 2. From tasks that have isRescheduled or rescheduledDate and not already in requests
    (tasks || []).forEach((t) => {
      if ((t.isRescheduled || t.rescheduledDate || t.originalDate) && !seenTaskIds.has(String(t.id))) {
        seenTaskIds.add(String(t.id));
        const cat = categories.find((c) => c.id === t.categoryId);
        const goal = goals.find((g) => g.id === t.goalId);
        const origDate = t.originalDate || '-';
        const newDate = t.date || t.rescheduledDate || '-';

        let daysShifted = 0;
        if (origDate !== '-' && newDate !== '-') {
          try {
            const d1 = new Date(origDate);
            const d2 = new Date(newDate);
            daysShifted = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
          } catch {}
        }

        const isCompleted = t.status === 'completed' || t.completed;

        list.push({
          id: `task-resched-${t.id}`,
          taskId: t.id,
          title: t.title,
          category: cat?.name || 'General',
          categoryColor: cat?.color || '#3B82F6',
          originalDate: origDate,
          originalTime: t.originalStartTime ? `${t.originalStartTime} - ${t.originalEndTime || ''}` : '-',
          newDate: newDate,
          newTime: t.startTime && t.endTime ? `${t.startTime} - ${t.endTime}` : (t.startTime || '-'),
          daysShifted: daysShifted >= 0 ? `+${daysShifted}d` : `${daysShifted}d`,
          rawShift: daysShifted,
          priority: (t.priority || 'medium').toUpperCase(),
          goal: goal?.title || 'None',
          reason: t.rescheduleReason || 'Overdue reschedule',
          remarks: t.rescheduleRemarks || `Rescheduled to ${newDate}`,
          rescheduledAt: t.updatedAt ? formatDate(t.updatedAt) : (t.date || '-'),
          currentStatus: isCompleted ? 'Completed' : 'Pending in New Slot',
          isCompleted,
        });
      }
    });

    return list;
  }, [requests, tasks, categories, goals]);

  const rescheduledSummary = useMemo(() => {
    const total = rescheduledData.length;
    const completed = rescheduledData.filter((r) => r.isCompleted).length;
    const pending = total - completed;
    const avgShift = total > 0
      ? Math.round(rescheduledData.reduce((acc, r) => acc + (r.rawShift || 0), 0) / total)
      : 0;

    return [
      { label: 'Total Rescheduled Tasks', value: total, badge: 'All Logged', color: '#3B82F6' },
      { label: 'Pending in New Slot', value: pending, badge: 'Upcoming', color: '#F59E0B' },
      { label: 'Completed Deliverables', value: completed, badge: 'Delivered', color: '#10B981' },
      { label: 'Avg Timeline Shift', value: `${avgShift > 0 ? '+' : ''}${avgShift} days`, badge: 'Timeline', color: '#8B5CF6' },
    ];
  }, [rescheduledData]);

  const rescheduledColumns = useMemo(() => [
    {
      key: 'title',
      label: 'Rescheduled Task',
      sortable: true,
      width: '260px',
      render: (val, row) => (
        <div className="table-task-cell">
          <div className="reports-cell-title-row">
            <RefreshCw size={15} color="#3B82F6" />
            <span className="table-task-title">{val}</span>
          </div>
          <div className="table-task-id-badge">ID: {String(row.taskId)?.slice(0, 8) || row.id}</div>
        </div>
      ),
    },
    {
      key: 'originalDate',
      label: 'Original Schedule',
      sortable: true,
      width: '160px',
      render: (val, row) => (
        <div className="reports-cell-col">
          <span className="reports-cell-orig-date">
            📅 {val}
          </span>
          <span className="reports-cell-orig-time">
            ⏰ {row.originalTime}
          </span>
        </div>
      ),
    },
    {
      key: 'newDate',
      label: 'New Schedule Slot',
      sortable: true,
      width: '170px',
      render: (val, row) => (
        <div className="reports-cell-col">
          <span className="reports-cell-new-date">
            ➔ {val}
          </span>
          <span className="reports-cell-new-time">
            ⏰ {row.newTime}
          </span>
        </div>
      ),
    },
    {
      key: 'daysShifted',
      label: 'Shift',
      sortable: true,
      width: '85px',
      render: (val, row) => (
        <span
          className={`reports-shift-badge ${row.rawShift > 3 ? 'reports-shift-badge--high' : 'reports-shift-badge--normal'}`}
        >
          {val}
        </span>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      width: '130px',
      render: (val, row) => (
        <span
          className="table-category-badge reports-cat-badge--blue"
          style={{ color: row.categoryColor || '#3B82F6' }}
        >
          {val}
        </span>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      sortable: true,
      width: '95px',
      render: (val) => (
        <span className={`table-priority-pill ${String(val).toLowerCase()}`}>
          {val}
        </span>
      ),
    },
    {
      key: 'reason',
      label: 'Reschedule Reason & Remarks',
      sortable: true,
      width: '230px',
      render: (val, row) => (
        <div className="reports-cell-col reports-cell-col--narrow">
          <span className="reports-cell-reason" title={val}>
            {val}
          </span>
          {row.remarks && row.remarks !== val && (
            <span className="reports-cell-remarks" title={row.remarks}>
              {row.remarks}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'currentStatus',
      label: 'Current Status',
      sortable: true,
      width: '150px',
      render: (val, row) => (
        <span className={`table-status-pill ${row.isCompleted ? 'completed' : 'pending'}`}>
          {row.isCompleted ? <CheckCircle2 size={11} /> : <Clock size={11} />} {val}
        </span>
      ),
    },
    {
      key: 'rescheduledAt',
      label: 'Logged At',
      sortable: true,
      width: '120px',
      render: (val) => (
        <span className="reports-cell-logged-at">
          {val}
        </span>
      ),
    },
  ], []);

  // 1. Pending Tasks Report Data
  const pendingTasks = useMemo(() => {
    return dateRangeTasks.filter((t) => {
      const eff = getEffectiveStatus(t);
      return eff === 'pending' || (!t.completed && eff !== 'overdue');
    });
  }, [dateRangeTasks]);

  const pendingTableData = useMemo(() => {
    return pendingTasks.map((t) => {
      const cat = categories.find((c) => c.id === t.categoryId);
      const goal = goals.find((g) => g.id === t.goalId);
      return {
        id: t.id,
        title: t.title,
        category: cat?.name || 'General',
        categoryColor: cat?.color || '#38BDF8',
        date: t.date || '-',
        timeSlot: t.startTime && t.endTime ? `${t.startTime} - ${t.endTime}` : (t.startTime || 'Flexible'),
        priority: (t.priority || 'medium').toUpperCase(),
        goal: goal?.title || 'None',
        status: 'Pending',
        estimatedHours: t.estimatedHours || 1,
      };
    });
  }, [pendingTasks, categories, goals]);

  const pendingSummary = useMemo(() => {
    const highPri = pendingTasks.filter((t) => t.priority === 'high').length;
    const todayPending = pendingTasks.filter((t) => t.date === todayStr).length;
    const totalHours = pendingTasks.reduce((acc, t) => acc + (Number(t.estimatedHours) || 1), 0);
    return [
      { label: 'Pending Tasks', value: pendingTasks.length, badge: 'In Queue', color: 'var(--warning)' },
      { label: 'High Priority', value: highPri, badge: 'Urgent', color: 'var(--danger)' },
      { label: 'Due Today', value: todayPending, badge: 'Scheduled', color: 'var(--primary-color)' },
      { label: 'Est. Hours Remaining', value: `${totalHours} hrs`, badge: 'Effort', color: '#8B5CF6' },
    ];
  }, [pendingTasks, todayStr]);

  const pendingColumns = useMemo(() => [
    {
      key: 'title',
      label: 'Task Title',
      sortable: true,
      width: '280px',
      render: (val, row) => (
        <div className="table-task-cell">
          <div className="table-task-title">{val}</div>
          <div className="table-task-id-badge">ID: {row.id?.slice?.(0, 8) || row.id}</div>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      width: '160px',
      render: (val, row) => {
        const color = row.categoryColor || '#38BDF8';
        return (
          <span
            className="table-category-badge reports-cat-badge--cyan"
            style={{ color }}
          >
            <span className="table-category-dot" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
            <span>{val}</span>
          </span>
        );
      },
    },
    {
      key: 'date',
      label: 'Scheduled Date',
      sortable: true,
      width: '140px',
      render: (val) => (
        <span className="table-chip-date">
          <Calendar size={12} color="#38BDF8" />
          <span>{val || '-'}</span>
        </span>
      ),
    },
    {
      key: 'timeSlot',
      label: 'Time Slot',
      sortable: true,
      width: '140px',
      render: (val) => (
        <span className="table-chip-time">
          <Clock size={12} color="#A78BFA" />
          <span>{val || '-'}</span>
        </span>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      sortable: true,
      width: '115px',
      render: (val) => {
        const pri = (val || 'medium').toLowerCase();
        return (
          <span className={`table-priority-badge ${pri}`}>
            <span className="table-priority-dot" />
            <span>{val}</span>
          </span>
        );
      },
    },
    {
      key: 'goal',
      label: 'Linked Goal',
      sortable: true,
      width: '190px',
      render: (val) => {
        if (!val || val === 'None' || val === '-') {
          return <span className="reports-cell-muted">—</span>;
        }
        return (
          <span className="table-chip-goal" title={val}>
            <Target size={12} color="#C084FC" />
            <span>{val}</span>
          </span>
        );
      },
    },
    {
      key: 'estimatedHours',
      label: 'Est. Hours',
      sortable: true,
      width: '110px',
      render: (val) => (
        <span className="table-hours-chip">
          <Timer size={12} color="#818CF8" />
          <span>{val}h</span>
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '115px',
      render: () => (
        <span className="table-status-pill pending">
          <Clock size={11} /> Pending
        </span>
      ),
    },
  ], []);

  // 2. Completed Tasks Report Data
  const completedTasks = useMemo(() => {
    return dateRangeTasks.filter((t) => t.completed || getEffectiveStatus(t) === 'completed');
  }, [dateRangeTasks]);

  const completedTableData = useMemo(() => {
    return completedTasks.map((t) => {
      const cat = categories.find((c) => c.id === t.categoryId);
      const goal = goals.find((g) => g.id === t.goalId);
      return {
        id: t.id,
        title: t.title,
        category: cat?.name || 'General',
        categoryColor: cat?.color || '#10B981',
        date: t.date || '-',
        completedAt: t.completedAt ? formatDate(t.completedAt) : (t.date || '-'),
        timeSlot: t.startTime && t.endTime ? `${t.startTime} - ${t.endTime}` : (t.startTime || '-'),
        priority: (t.priority || 'medium').toUpperCase(),
        goal: goal?.title || 'None',
        status: 'Completed',
        hoursLogged: t.actualHours || t.estimatedHours || 1,
      };
    });
  }, [completedTasks, categories, goals]);

  const completedSummary = useMemo(() => {
    const todayCompleted = completedTasks.filter((t) => t.date === todayStr || (t.completedAt && t.completedAt.startsWith(todayStr))).length;
    const highPri = completedTasks.filter((t) => t.priority === 'high').length;
    const totalHours = completedTasks.reduce((acc, t) => acc + (Number(t.actualHours) || Number(t.estimatedHours) || 1), 0);
    return [
      { label: 'Completed Tasks', value: completedTasks.length, badge: 'Finished', color: 'var(--success)' },
      { label: 'Completed Today', value: todayCompleted, badge: 'Today', color: 'var(--primary-color)' },
      { label: 'High Priority Accomplished', value: highPri, badge: 'High Impact', color: '#10B981' },
      { label: 'Total Hours Delivered', value: `${totalHours} hrs`, badge: 'Productive', color: '#6366F1' },
    ];
  }, [completedTasks, todayStr]);

  const completedColumns = useMemo(() => [
    {
      key: 'title',
      label: 'Task Title',
      sortable: true,
      width: '280px',
      render: (val, row) => (
        <div className="table-task-cell">
          <div className="reports-cell-title-row">
            <CheckCircle2 size={16} color="#10B981" />
            <span className="table-task-title">{val}</span>
          </div>
          <div className="table-task-id-badge">ID: {row.id?.slice?.(0, 8) || row.id}</div>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      width: '160px',
      render: (val, row) => {
        const color = row.categoryColor || '#10B981';
        return (
          <span
            className="table-category-badge reports-cat-badge--emerald"
            style={{ color }}
          >
            <span className="table-category-dot" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
            <span>{val}</span>
          </span>
        );
      },
    },
    {
      key: 'date',
      label: 'Scheduled Date',
      sortable: true,
      width: '140px',
      render: (val) => (
        <span className="table-chip-date">
          <Calendar size={12} color="#38BDF8" />
          <span>{val || '-'}</span>
        </span>
      ),
    },
    {
      key: 'completedAt',
      label: 'Completed Date',
      sortable: true,
      width: '140px',
      render: (val) => (
        <span className="table-chip-date">
          <Calendar size={12} color="#10B981" />
          <span>{val || '-'}</span>
        </span>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      sortable: true,
      width: '115px',
      render: (val) => {
        const pri = (val || 'medium').toLowerCase();
        return (
          <span className={`table-priority-badge ${pri}`}>
            <span className="table-priority-dot" />
            <span>{val}</span>
          </span>
        );
      },
    },
    {
      key: 'goal',
      label: 'Linked Goal',
      sortable: true,
      width: '190px',
      render: (val) => {
        if (!val || val === 'None' || val === '-') {
          return <span className="reports-cell-muted">—</span>;
        }
        return (
          <span className="table-chip-goal" title={val}>
            <Target size={12} color="#C084FC" />
            <span>{val}</span>
          </span>
        );
      },
    },
    {
      key: 'hoursLogged',
      label: 'Hours',
      sortable: true,
      width: '100px',
      render: (val) => (
        <span className="table-hours-chip">
          <Timer size={12} color="#818CF8" />
          <span>{val}h</span>
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '120px',
      render: () => (
        <span className="table-status-pill completed">
          <CheckCircle2 size={11} /> Completed
        </span>
      ),
    },
  ], []);

  // 3. Missed / Overdue Tasks Report Data
  const missedTasks = useMemo(() => {
    return dateRangeTasks.filter((t) => {
      const eff = getEffectiveStatus(t);
      return eff === 'overdue' || (!t.completed && t.date && t.date < todayStr);
    });
  }, [dateRangeTasks, todayStr]);

  const missedTableData = useMemo(() => {
    return missedTasks.map((t) => {
      const cat = categories.find((c) => c.id === t.categoryId);
      const goal = goals.find((g) => g.id === t.goalId);
      const daysDelayed = t.date ? Math.max(1, Math.floor((new Date(todayStr) - new Date(t.date)) / (1000 * 60 * 60 * 24))) : 1;
      return {
        id: t.id,
        title: t.title,
        category: cat?.name || 'General',
        categoryColor: cat?.color || '#EF4444',
        date: t.date || '-',
        timeSlot: t.startTime && t.endTime ? `${t.startTime} - ${t.endTime}` : (t.startTime || 'Scheduled'),
        daysDelayed,
        priority: (t.priority || 'medium').toUpperCase(),
        goal: goal?.title || 'None',
        riskLevel: t.priority === 'high' || daysDelayed > 3 ? 'CRITICAL' : 'MODERATE',
        status: 'Missed / Overdue',
      };
    });
  }, [missedTasks, categories, goals, todayStr]);

  const missedSummary = useMemo(() => {
    const critical = missedTasks.filter((t) => t.priority === 'high').length;
    const maxDelay = missedTasks.reduce((max, t) => {
      if (!t.date) return max;
      const d = Math.max(0, Math.floor((new Date(todayStr) - new Date(t.date)) / (1000 * 60 * 60 * 24)));
      return d > max ? d : max;
    }, 0);
    return [
      { label: 'Missed / Overdue', value: missedTasks.length, badge: 'Action Required', color: 'var(--danger)' },
      { label: 'Critical / High Priority', value: critical, badge: 'Urgent', color: '#EF4444' },
      { label: 'Max Days Delayed', value: `+${maxDelay} days`, badge: 'Lag', color: '#F59E0B' },
      { label: 'Overdue Ratio', value: tasks.length ? `${Math.round((missedTasks.length / tasks.length) * 100)}%` : '0%', badge: 'Overall', color: '#EC4899' },
    ];
  }, [missedTasks, tasks.length, todayStr]);

  const missedColumns = useMemo(() => [
    {
      key: 'title',
      label: 'Missed Task',
      sortable: true,
      width: '280px',
      render: (val, row) => (
        <div className="table-task-cell">
          <div className="reports-cell-title-row">
            <AlertTriangle size={16} color="#EF4444" />
            <span className="table-task-title">{val}</span>
          </div>
          <div className="table-task-id-badge">ID: {row.id?.slice?.(0, 8) || row.id}</div>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      width: '160px',
      render: (val, row) => {
        const color = row.categoryColor || '#EF4444';
        return (
          <span
            className="table-category-badge reports-cat-badge--red"
            style={{ color }}
          >
            <span className="table-category-dot" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
            <span>{val}</span>
          </span>
        );
      },
    },
    {
      key: 'date',
      label: 'Due Date',
      sortable: true,
      width: '130px',
      render: (val) => (
        <span className="table-chip-date">
          <Calendar size={12} color="#EF4444" />
          <span>{val || '-'}</span>
        </span>
      ),
    },
    {
      key: 'timeSlot',
      label: 'Time Slot',
      sortable: true,
      width: '140px',
      render: (val) => (
        <span className="table-chip-time">
          <Clock size={12} color="#A78BFA" />
          <span>{val || '-'}</span>
        </span>
      ),
    },
    {
      key: 'daysDelayed',
      label: 'Days Delayed',
      sortable: true,
      width: '120px',
      render: (val) => (
        <span className="reports-days-delayed-badge">
          +{val} day{val > 1 ? 's' : ''}
        </span>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      sortable: true,
      width: '115px',
      render: (val) => {
        const pri = (val || 'medium').toLowerCase();
        return (
          <span className={`table-priority-badge ${pri}`}>
            <span className="table-priority-dot" />
            <span>{val}</span>
          </span>
        );
      },
    },
    {
      key: 'riskLevel',
      label: 'Risk Level',
      sortable: true,
      width: '120px',
      render: (val) => (
        <span className={`table-priority-badge ${val === 'CRITICAL' ? 'high' : 'medium'}`}>
          <span className="table-priority-dot" />
          <span>{val}</span>
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '125px',
      render: () => (
        <span className="table-status-pill overdue">
          <AlertTriangle size={11} /> Overdue
        </span>
      ),
    },
  ], []);

  // 4. Goal Progression Report Data
  const goalsTableData = useMemo(() => {
    return goals.map((goal) => {
      const cat = categories.find((c) => c.id === goal.categoryId);
      const linkedTasks = tasks.filter((t) => t.goalId === goal.id);
      const completedLinked = linkedTasks.filter((t) => t.completed || getEffectiveStatus(t) === 'completed');
      const pendingLinked = linkedTasks.filter((t) => !t.completed && getEffectiveStatus(t) !== 'completed');
      const progress = Math.min(100, Math.round(goal.progress ?? (linkedTasks.length ? (completedLinked.length / linkedTasks.length) * 100 : 0)));
      return {
        id: goal.id,
        title: goal.title,
        category: cat?.name || 'General',
        categoryColor: cat?.color || '#8B5CF6',
        targetDate: goal.targetDate || goal.deadline || 'Ongoing',
        progress,
        totalTasks: linkedTasks.length,
        completedTasks: completedLinked.length,
        pendingTasks: pendingLinked.length,
        status: progress >= 100 ? 'Completed' : progress < 30 ? 'Needs Attention' : 'On Track',
      };
    });
  }, [goals, categories, tasks]);

  const goalsSummary = useMemo(() => {
    const completedGoals = goalsTableData.filter((g) => g.progress >= 100).length;
    const attentionGoals = goalsTableData.filter((g) => g.progress < 30).length;
    const avgProg = goalsTableData.length ? Math.round(goalsTableData.reduce((acc, g) => acc + g.progress, 0) / goalsTableData.length) : 0;
    return [
      { label: 'Total Tracked Goals', value: goalsTableData.length, badge: 'Targets', color: 'var(--primary-color)' },
      { label: 'Average Progression', value: `${avgProg}%`, badge: 'Velocity', color: '#8B5CF6' },
      { label: 'Completed Milestones', value: completedGoals, badge: 'Achieved', color: 'var(--success)' },
      { label: 'Needs Attention', value: attentionGoals, badge: 'Behind Target', color: 'var(--danger)' },
    ];
  }, [goalsTableData]);

  const goalsColumns = useMemo(() => [
    {
      key: 'title',
      label: 'Goal Title',
      sortable: true,
      width: '270px',
      render: (val) => (
        <div className="reports-cell-title-row">
          <Target size={16} color="#A855F7" />
          <span className="reports-cell-title-bold">{val}</span>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      width: '160px',
      render: (val, row) => {
        const color = row.categoryColor || '#8B5CF6';
        return (
          <span
            className="table-category-badge"
            style={{
              '--cat-color': color,
              '--cat-bg': `${color}18`,
              '--cat-border': `${color}40`,
            }}
          >
            <span className="table-category-dot" />
            <span>{val}</span>
          </span>
        );
      },
    },
    {
      key: 'targetDate',
      label: 'Target Date',
      sortable: true,
      width: '140px',
      render: (val) => (
        <span className="table-chip-date">
          <Calendar size={12} color="#A855F7" />
          <span>{val || '-'}</span>
        </span>
      ),
    },
    {
      key: 'progress',
      label: 'Progression',
      sortable: true,
      width: '190px',
      render: (val) => (
        <div className="reports-progress-wrap">
          <div className="reports-progress-header">
            <span>Progress</span>
            <span className={val >= 100 ? 'reports-progress-pct--complete' : 'reports-progress-pct--active'}>{val}%</span>
          </div>
          <div className="reports-progress-track">
            <div
              className={`reports-progress-fill ${val >= 100 ? 'reports-progress-fill--complete' : 'reports-progress-fill--active'}`}
              style={{ width: `${val}%` }}
            />
          </div>
        </div>
      ),
    },
    { key: 'totalTasks', label: 'Tasks', sortable: true, width: '80px' },
    {
      key: 'completedTasks',
      label: 'Done',
      sortable: true,
      width: '80px',
      render: (val) => <span className="reports-cell-done-count">{val}</span>,
    },
    {
      key: 'pendingTasks',
      label: 'Pending',
      sortable: true,
      width: '80px',
      render: (val) => <span className="reports-cell-pending-count">{val}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '140px',
      render: (val) => {
        const cls = val === 'Completed' ? 'completed' : val === 'On Track' ? 'on-track' : 'attention';
        return (
          <span className={`table-status-pill ${cls}`}>
            {val === 'Completed' ? <CheckCircle2 size={11} /> : val === 'On Track' ? <Sparkles size={11} /> : <AlertTriangle size={11} />}
            <span>{val}</span>
          </span>
        );
      },
    },
  ], []);

  // 5. Red Flag Analysis Report Data
  const redFlagAnalysis = useMemo(() => {
    return analyzeRedFlags({
      tasks,
      categories,
      goals,
      workSessions,
      activeWorkSession,
      targetDate: selectedReportDate || todayStr,
    });
  }, [tasks, categories, goals, workSessions, activeWorkSession, selectedReportDate, todayStr]);

  const redFlagsTableData = useMemo(() => {
    return redFlagAnalysis.allFlags.map((flag) => ({
      id: flag.id,
      title: flag.title,
      type: flag.typeLabel,
      timeSlot: flag.timeSlot || 'N/A',
      reason: flag.reason,
      severity: flag.severity.toUpperCase(),
      recoveryProgress: flag.recoveryProgress ?? 0,
      status: flag.status === 'resolved' ? 'Recovered (Well Position)' : 'Active Red Flag',
    }));
  }, [redFlagAnalysis]);

  const redFlagsSummary = useMemo(() => {
    return [
      { label: 'Active Red Flags', value: redFlagAnalysis.activeFlags.length, badge: 'Current Lags', color: 'var(--danger)' },
      { label: 'Critical Lags', value: redFlagAnalysis.criticalCount, badge: 'Immediate Focus', color: '#DC2626' },
      { label: 'Recovered (Well Position)', value: redFlagAnalysis.recoveredFlags.length, badge: 'Resolved', color: 'var(--success)' },
      { label: 'Avg Recovery Velocity', value: `${redFlagAnalysis.activeFlags.length ? Math.round(redFlagAnalysis.activeFlags.reduce((a, f) => a + (f.recoveryProgress || 0), 0) / redFlagAnalysis.activeFlags.length) : 100}%`, badge: 'Catch-up', color: '#3B82F6' },
    ];
  }, [redFlagAnalysis]);

  const redFlagsColumns = useMemo(() => [
    {
      key: 'title',
      label: 'Lag Area / Task',
      sortable: true,
      width: '260px',
      render: (val, row) => (
        <div className="reports-cell-title-row">
          <Flag
            size={16}
            color={row.status.includes('Recovered') ? '#10B981' : '#EF4444'}
            fill={row.status.includes('Recovered') ? '#10B981' : '#EF4444'}
          />
          <span className="reports-cell-title-bold">{val}</span>
        </div>
      ),
    },
    {
      key: 'type',
      label: 'Lag Type',
      sortable: true,
      width: '140px',
      render: (val) => (
        <span className="table-category-badge reports-cat-badge--amber">
          <span className="table-category-dot" />
          <span>{val}</span>
        </span>
      ),
    },
    {
      key: 'timeSlot',
      label: 'Time Slot',
      sortable: true,
      width: '130px',
      render: (val) => (
        <span className="table-chip-time">
          <Clock size={12} color="#A78BFA" />
          <span>{val || 'N/A'}</span>
        </span>
      ),
    },
    {
      key: 'reason',
      label: 'Lag Diagnostic Reason',
      sortable: true,
      width: '280px',
      render: (val) => <span className="reports-cell-subtext">{val}</span>,
    },
    {
      key: 'severity',
      label: 'Severity',
      sortable: true,
      width: '115px',
      render: (val) => {
        const isCrit = val === 'CRITICAL' || val === 'HIGH';
        return (
          <span className={`table-priority-badge ${isCrit ? 'high' : 'medium'}`}>
            <span className="table-priority-dot" />
            <span>{val}</span>
          </span>
        );
      },
    },
    {
      key: 'recoveryProgress',
      label: 'Recovery Progress',
      sortable: true,
      width: '180px',
      render: (val) => (
        <div className="reports-progress-wrap">
          <div className="reports-progress-header">
            <span>Catch-up</span>
            <span className={val >= 100 ? 'reports-progress-pct--complete' : 'reports-progress-pct--active'}>{val}%</span>
          </div>
          <div className="reports-progress-track">
            <div
              className={`reports-progress-fill ${val >= 100 ? 'reports-progress-fill--complete' : 'reports-progress-fill--active'}`}
              style={{ width: `${val}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '170px',
      render: (val) => (
        <span className={`table-status-pill ${val.includes('Recovered') ? 'completed' : 'overdue'}`}>
          {val.includes('Recovered') ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
          <span>{val}</span>
        </span>
      ),
    },
  ], []);

  // 6. Tracker & Session Gap Logs Report Data
  const trackerLogsData = useMemo(() => {
    const targetDate = selectedReportDate || todayStr;
    const dateSessions = workSessions.filter((s) => s.date === targetDate);
    const dateChain = workChains?.[targetDate]?.chain || [];

    if (dateChain && dateChain.length > 0) {
      return dateChain.map((node, idx) => {
        const isWork = node.type === 'work';
        const taskObj = tasks.find((t) => t.id === node.taskId);
        return {
          id: node.id || `node-${idx}`,
          index: idx + 1,
          type: isWork ? 'Work Session' : 'Gap / Break',
          title: node.taskTitle || (taskObj ? taskObj.title : (isWork ? 'Focused Work Session' : (node.reason || 'Gap Interval'))),
          startTime: node.startTime || '-',
          endTime: node.endTime || '-',
          durationSeconds: node.durationSeconds || 0,
          durationFormatted: node.durationLabel || `${Math.floor((node.durationSeconds || 0) / 60)}m ${(node.durationSeconds || 0) % 60}s`,
          reason: isWork ? (node.stopReason || 'Active Work') : (node.reason || 'Break / Inactive Gap'),
          notes: node.notes || '-',
          taskAssociated: node.taskTitle || taskObj?.title || 'None',
          status: isWork ? 'Completed Work' : 'Break Logged',
        };
      });
    }

    const sorted = [...dateSessions].sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
    const rows = [];

    for (let i = 0; i < sorted.length; i++) {
      const sess = sorted[i];
      const durSec = sess.durationSeconds || 0;
      const durMin = Math.floor(durSec / 60);
      const durHr = Math.floor(durMin / 60);
      const remMin = durMin % 60;
      const durStr = durHr > 0 ? `${durHr}h ${remMin}m` : `${durMin}m ${durSec % 60}s`;

      if (i > 0 && sorted[i - 1].endTime && sess.startTime) {
        const prevEnd = sorted[i - 1].endTime;
        const curStart = sess.startTime;
        if (prevEnd < curStart) {
          rows.push({
            id: `gap-${i}`,
            index: rows.length + 1,
            type: 'Gap / Break',
            title: `Break / Idle Gap`,
            startTime: prevEnd,
            endTime: curStart,
            durationSeconds: 0,
            durationFormatted: `Interval`,
            reason: sorted[i - 1].stopReason || 'Paused Work / Intermission',
            notes: sorted[i - 1].notes || 'Interval between sessions',
            taskAssociated: '-',
            status: 'Break Interval',
          });
        }
      }

      rows.push({
        id: sess.id || `sess-${i}`,
        index: rows.length + 1,
        type: 'Work Session',
        title: sess.taskTitle || 'Focused Work Session',
        startTime: sess.startTime || '-',
        endTime: sess.endTime || '-',
        durationSeconds: durSec,
        durationFormatted: durStr,
        reason: sess.stopReason || 'Regular Work Interval',
        notes: sess.notes || '-',
        taskAssociated: sess.taskTitle || '-',
        status: 'Logged Work',
      });
    }

    return rows;
  }, [selectedReportDate, todayStr, workSessions, workChains, tasks]);

  const trackerLogsSummary = useMemo(() => {
    const workItems = trackerLogsData.filter((r) => r.type === 'Work Session');
    const gapItems = trackerLogsData.filter((r) => r.type === 'Gap / Break');
    const totalWorkSeconds = workItems.reduce((acc, r) => acc + (r.durationSeconds || 0), 0);
    const workHours = (totalWorkSeconds / 3600).toFixed(1);

    return [
      { label: 'Total Focused Work', value: `${workHours} hrs`, badge: 'Deep Focus', color: '#10B981' },
      { label: 'Work Sessions Logged', value: workItems.length, badge: 'Blocks', color: 'var(--primary-color)' },
      { label: 'Recorded Breaks & Gaps', value: gapItems.length, badge: 'Intermissions', color: '#F59E0B' },
      { label: 'Avg Session Duration', value: workItems.length ? `${Math.round((totalWorkSeconds / workItems.length) / 60)} min` : '0 min', badge: 'Efficiency', color: '#8B5CF6' },
    ];
  }, [trackerLogsData]);

  const trackerLogsColumns = useMemo(() => [
    {
      key: 'title',
      label: 'Session / Task Title',
      sortable: true,
      width: '260px',
      render: (val, row) => (
        <div className="reports-cell-title-row">
          {row.type === 'Work Session' ? (
            <Timer size={16} color="#10B981" />
          ) : (
            <Coffee size={16} color="#F59E0B" />
          )}
          <span className="reports-cell-title-bold">{val}</span>
        </div>
      ),
    },
    {
      key: 'type',
      label: 'Segment Type',
      sortable: true,
      width: '140px',
      render: (val) => (
        <span className={`table-status-pill ${val === 'Work Session' ? 'completed' : 'pending'}`}>
          {val === 'Work Session' ? <Timer size={11} /> : <Coffee size={11} />}
          <span>{val}</span>
        </span>
      ),
    },
    {
      key: 'startTime',
      label: 'Start Time',
      sortable: true,
      width: '120px',
      render: (val) => (
        <span className="table-chip-time">
          <Clock size={12} color="#38BDF8" />
          <span>{val || '-'}</span>
        </span>
      ),
    },
    {
      key: 'endTime',
      label: 'End Time',
      sortable: true,
      width: '120px',
      render: (val) => (
        <span className="table-chip-time">
          <Clock size={12} color="#A78BFA" />
          <span>{val || '-'}</span>
        </span>
      ),
    },
    {
      key: 'durationFormatted',
      label: 'Duration',
      sortable: true,
      width: '115px',
      render: (val, row) => (
        <span className={`table-hours-chip ${row.type === 'Work Session' ? 'reports-hours-chip--work' : 'reports-hours-chip--gap'}`}>
          <Timer size={12} color={row.type === 'Work Session' ? '#10B981' : '#F59E0B'} />
          <span>{val}</span>
        </span>
      ),
    },
    {
      key: 'reason',
      label: 'Stop / Gap Reason',
      sortable: true,
      width: '200px',
      render: (val) => (
        <span className="table-category-badge reports-cat-badge--slate">
          <span>{val}</span>
        </span>
      ),
    },
    {
      key: 'notes',
      label: 'Remarks / Notes',
      sortable: true,
      width: '240px',
      render: (val) => <span className="reports-cell-subtext">{val}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '130px',
      render: (val, row) => (
        <span
          className={`badge ${row.type === 'Work Session' ? 'badge-primary' : 'badge-secondary'} reports-status-badge-sm`}
        >
          {val}
        </span>
      ),
    },
  ], []);

  return (
    <div className="reports-page-root">
      {/* ========================================================================= */}
      {/* VIEW: HABITS & STREAKS COMPREHENSIVE REPORT                                */}
      {/* ========================================================================= */}
      {activeTab === 'habits' && (
        <HabitsReportTab />
      )}

      {activeTab === 'screen-time' && (
        <ScreenTimeReportTab />
      )}

      {activeTab === 'screen-time-overdue' && (
        <ScreenTimeOverdueReportTab />
      )}

      {/* ========================================================================= */}
      {activeTab === 'pending' && (
        <ExcelReportTable
          title="Pending Tasks Report"
          subtitle="All queued, scheduled, and in-progress tasks awaiting completion"
          summaryCards={pendingSummary}
          columns={pendingColumns}
          data={pendingTableData}
          defaultSortKey="date"
          exportFileName="MySchedule_Pending_Tasks"
          sheetName="PendingTasks"
        />
      )}

      {/* ========================================================================= */}
      {/* VIEW: COMPLETED TASKS EXCEL REPORT                                        */}
      {/* ========================================================================= */}
      {activeTab === 'completed' && (
        <ExcelReportTable
          title="Completed Tasks Report"
          subtitle="All accomplished tasks, milestones, and productive work output"
          summaryCards={completedSummary}
          columns={completedColumns}
          data={completedTableData}
          defaultSortKey="completedAt"
          exportFileName="MySchedule_Completed_Tasks"
          sheetName="CompletedTasks"
        />
      )}

      {/* ========================================================================= */}
      {/* VIEW: MISSED / OVERDUE TASKS EXCEL REPORT                                  */}
      {/* ========================================================================= */}
      {activeTab === 'missed' && (
        <ExcelReportTable
          title="Missed & Overdue Tasks Report"
          subtitle="Tasks that missed their scheduled deadlines or time slots requiring catch-up"
          summaryCards={missedSummary}
          columns={missedColumns}
          data={missedTableData}
          defaultSortKey="daysDelayed"
          exportFileName="MySchedule_Missed_Tasks"
          sheetName="MissedTasks"
        />
      )}

      {/* ========================================================================= */}
      {/* VIEW: RESCHEDULED TASKS AUDIT REPORT                                      */}
      {/* ========================================================================= */}
      {activeTab === 'rescheduled' && (
        <ExcelReportTable
          title="Rescheduled Tasks Report"
          subtitle="Complete audit trail of all rescheduled tasks, schedule shifts, reason logs, and deliverables"
          summaryCards={rescheduledSummary}
          columns={rescheduledColumns}
          data={rescheduledData}
          defaultSortKey="rescheduledAt"
          exportFileName="MySchedule_Rescheduled_Tasks_Report"
          sheetName="RescheduledTasks"
        />
      )}

      {/* ========================================================================= */}
      {/* VIEW: GOAL PROGRESSION EXCEL REPORT                                       */}
      {/* ========================================================================= */}
      {activeTab === 'goals' && (
        <ExcelReportTable
          title="Goal Progression & Milestones Report"
          subtitle="Comprehensive tracking of strategic goals, completion velocity, and deliverables"
          summaryCards={goalsSummary}
          columns={goalsColumns}
          data={goalsTableData}
          defaultSortKey="progress"
          exportFileName="MySchedule_Goal_Progression"
          sheetName="GoalProgression"
        />
      )}

      {/* ========================================================================= */}
      {/* VIEW: RED FLAG LAG & RECOVERY EXCEL REPORT                                */}
      {/* ========================================================================= */}
      {activeTab === 'red-flags' && (
        <div className="reports-redflag-view">
          <div className="reports-redflag-banner">
            <div className="reports-redflag-banner-left">
              <div className="reports-redflag-icon-box">
                <Flag size={20} />
              </div>
              <div>
                <h4 className="reports-redflag-title">
                  Intelligent Red Flag & Lag Assessment
                </h4>
                <p className="reports-redflag-subtitle">
                  Identifies missed time slots, inactive categories, and lagging goals with real-time recovery tracking.
                </p>
              </div>
            </div>
            {/* Internal navigation removed - navigate via sidebar */}
          </div>

          <ExcelReportTable
            title="Red Flag Diagnostic & Recovery Report"
            subtitle="Detailed analysis of lag areas with real-time recovery progression and auto-clearing"
            summaryCards={redFlagsSummary}
            columns={redFlagsColumns}
            data={redFlagsTableData}
            defaultSortKey="recoveryProgress"
            exportFileName="MySchedule_Red_Flags_Report"
            sheetName="RedFlagReport"
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW: WORK TRACKER & SESSION GAP LOGS EXCEL REPORT                        */}
      {/* ========================================================================= */}
      {activeTab === 'tracker-logs' && (
        <ExcelReportTable
          title="Today's Work Tracker & Session Logs (Gaps & Reasons)"
          subtitle={`Chronological timeline of focused work sessions, pauses, gap reasons and remarks for ${selectedReportDate || todayStr}`}
          summaryCards={trackerLogsSummary}
          columns={trackerLogsColumns}
          data={trackerLogsData}
          defaultSortKey="startTime"
          exportFileName={`MySchedule_Work_Tracker_Gaps_${selectedReportDate || todayStr}`}
          sheetName="WorkTrackerLogs"
        />
      )}

      {/* ========================================================================= */}
      {/* VIEW: TODAY'S WORK REPORT (DAILY WORK REPORTING & STANDUP LOG)             */}
      {/* ========================================================================= */}
      {activeTab === 'today-report' && (
        <>
          {/* Day Selector & Action Ribbon */}
          <div className="daily-report-header reports-daily-header">
            {/* Row 1: Selected Day Title + Primary Action Buttons */}
            <div className="reports-daily-header-row1">
              <div className="reports-daily-title-group">
                <strong className="reports-daily-title">
                  {formattedSelectedDay}
                </strong>
                {isSelectedToday && (
                  <span className="badge badge-success reports-today-badge">
                    Today
                  </span>
                )}
                {savedReportForSelectedDate ? (
                  <span className="reports-saved-pill">
                    ✓ Submitted &amp; Saved
                  </span>
                ) : (
                  <span className="reports-draft-pill">
                    Draft (Unsaved)
                  </span>
                )}
              </div>

              <div className="reports-daily-actions">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-no-print"
                  onClick={() => setShowDailyMetrics(!showDailyMetrics)}
                  title={showDailyMetrics ? 'Hide summary metric cards' : 'Show summary metric cards'}
                >
                  <TrendingUp size={14} /> {showDailyMetrics ? 'Hide Metrics' : 'Metrics'}
                </button>

                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-no-print"
                  onClick={handleCopyStandup}
                  title="Copy formatted standup markdown for Slack / Teams"
                >
                  <Copy size={14} /> Copy Standup
                </button>

                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-no-print"
                  onClick={() => window.print()}
                  title="Print daily report"
                >
                  <Printer size={14} /> Print
                </button>

                <button
                  type="button"
                  className="btn btn-primary btn-sm btn-no-print"
                  onClick={handleSaveReport}
                >
                  <Save size={14} /> Save Daily Report
                </button>
              </div>
            </div>

            {/* Row 2: Day Stepper (Left) + Compact Date Range Filter (Right) */}
            <div className="reports-daily-header-row2">
              <div className="reports-day-stepper">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleOffsetDay(-1)}
                  title="Previous Day"
                >
                  <ChevronLeft size={16} /> Prev Day
                </button>

                <button
                  type="button"
                  className={`btn btn-sm ${isSelectedToday ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setSelectedReportDate(todayStr)}
                >
                  <CalendarCheck size={14} /> Today
                </button>

                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleOffsetDay(1)}
                  title="Next Day"
                >
                  Next Day <ChevronRight size={16} />
                </button>
              </div>

              <div className="reports-date-range-group">
                <span className="reports-date-range-label">From:</span>
                <input
                  type="date"
                  className="date-input-picker reports-date-input"
                  value={reportFromDate}
                  onChange={(e) => {
                    if (e.target.value) {
                      setReportFromDate(e.target.value);
                      setSelectedReportDate(e.target.value);
                    }
                  }}
                />
                <span className="reports-date-range-label">To:</span>
                <input
                  type="date"
                  className="date-input-picker reports-date-input"
                  value={reportToDate}
                  onChange={(e) => {
                    if (e.target.value) setReportToDate(e.target.value);
                  }}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    setReportFromDate(todayStr);
                    setReportToDate(todayStr);
                    setSelectedReportDate(todayStr);
                  }}
                  title="Set both dates to today"
                >
                  <CalendarCheck size={12} /> Today
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => handleApplyPreset('month')}
                  title="Set to current month"
                >
                  <CalendarDays size={12} /> Month
                </button>
              </div>
            </div>
          </div>

          {/* Quick Real-Time Metrics for Selected Day (Ultra-Compact & Collapsible) */}
          {showDailyMetrics && (
            <div className="reports-daily-metrics-grid">
              <div className="card reports-daily-metric-card">
                <div className="reports-daily-metric-label">
                  Scheduled Tasks
                </div>
                <div className="reports-daily-metric-value">
                  {selectedDayStats.total}
                </div>
                <div className="reports-daily-metric-sub">
                  Planned for this date
                </div>
              </div>

              <div className="card reports-daily-metric-card">
                <div className="reports-daily-metric-label">
                  Tasks Completed
                </div>
                <div className="reports-daily-metric-value reports-daily-metric-value--success">
                  {selectedDayStats.completed}
                </div>
                <div className="reports-daily-metric-sub">
                  {selectedDayStats.pending} pending · {selectedDayStats.overdue} overdue
                </div>
              </div>

              <div className="card reports-daily-metric-card">
                <div className="reports-daily-metric-label">
                  Day Completion Rate
                </div>
                <div className="reports-daily-metric-value reports-daily-metric-value--primary">
                  {selectedDayStats.percentage}%
                </div>
                <div className="reports-daily-metric-bar">
                  <ProgressBar progress={selectedDayStats.percentage} color="var(--primary-color)" />
                </div>
              </div>

              <div className="card reports-daily-metric-card">
                <div className="reports-daily-metric-label">
                  Work Hours Logged
                </div>
                <div className="reports-daily-metric-value reports-daily-metric-value--text">
                  {hoursLogged} hrs
                </div>
                <div className="reports-daily-metric-sub">
                  {completedHours}h done of {plannedHours}h
                </div>
              </div>

              <div className="card reports-daily-metric-card">
                <div className="reports-daily-metric-label">
                  Productivity Velocity
                </div>
                <div className="reports-daily-velocity">
                  {mood === 'fire' && <span className="reports-velocity--fire">🔥 High Velocity</span>}
                  {mood === 'rocket' && <span className="reports-velocity--rocket">🚀 On Track</span>}
                  {mood === 'coffee' && <span className="reports-velocity--coffee">☕ Steady Pace</span>}
                  {mood === 'blocked' && <span className="reports-velocity--blocked">⚠️ Blocked</span>}
                </div>
                <div className="reports-daily-metric-sub">
                  Self-assessed momentum
                </div>
              </div>
            </div>
          )}

          {/* 2-Column Main Workspace */}
          <div className="reports-workspace-grid">
            {/* Left Column: Day Tasks & Real-Time Schedule Checklist (5 Cols) */}
            <div className="report-chart-col reports-col-5">
              <div className="card reports-tasks-card">
                <div className="reports-tasks-card-header">
                  <div>
                    <h3 className="reports-tasks-card-title">
                      Tasks for this Day
                    </h3>
                    <span className="reports-tasks-card-sub">
                      Click checkbox to mark work as done
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm btn-no-print"
                    onClick={() => openModal('task', { date: selectedReportDate })}
                  >
                    <Plus size={14} /> Add Task
                  </button>
                </div>

                {/* Filter Tabs */}
                <div className="reports-filter-tabs">
                  {[
                    { id: 'all', label: `All (${selectedDayTasks.length})` },
                    { id: 'completed', label: `Done (${selectedDayStats.completed})` },
                    { id: 'pending', label: `Pending (${selectedDayStats.pending})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`btn btn-sm ${taskFilter === f.id ? 'btn-primary' : 'btn-ghost'} reports-filter-tab-btn`}
                      onClick={() => setTaskFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Task Checklist Items */}
                <div className="reports-checklist-scroll">
                  {filteredDayTasks.length === 0 ? (
                    <div className="reports-checklist-empty">
                      No tasks found for this day under the selected filter.
                      <div className="reports-checklist-empty-action">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => openModal('task', { date: selectedReportDate })}
                        >
                          + Schedule a Task
                        </button>
                      </div>
                    </div>
                  ) : (
                    filteredDayTasks.map((task) => {
                      const isCompleted = task.status === 'completed';
                      const cat = categories.find((c) => c.id === task.categoryId);
                      const linkedGoal = goals.find((g) => g.id === task.goalId);

                      return (
                        <div
                          key={task.id}
                          className={`report-task-row ${isCompleted ? 'completed' : ''}`}
                        >
                          <div className="reports-task-row-inner">
                            <button
                              type="button"
                              className={`report-task-checkbox ${isCompleted ? 'checked' : ''}`}
                              onClick={() => toggleTaskComplete(task.id)}
                              title={isCompleted ? 'Mark Pending' : 'Mark Completed'}
                            >
                              {isCompleted && <Check size={14} />}
                            </button>

                            <div className="reports-task-content">
                              <div className={`reports-task-title ${isCompleted ? 'reports-task-title--completed' : ''}`}>
                                {task.title}
                              </div>

                              <div className="reports-task-meta">
                                {task.startTime && (
                                  <span className="reports-task-time">
                                    <Clock size={12} />
                                    {formatTime(task.startTime)} - {formatTime(task.endTime)}
                                  </span>
                                )}

                                {cat && (
                                  <span className="reports-task-cat-chip">
                                    <span
                                      className="reports-task-cat-dot"
                                      style={{ backgroundColor: cat.color }}
                                    />
                                    {cat.name}
                                  </span>
                                )}

                                {linkedGoal && (
                                  <span
                                    className="reports-task-goal-chip"
                                    title={`Linked to: ${linkedGoal.title}`}
                                  >
                                    <Target size={11} /> {linkedGoal.title.substring(0, 16)}...
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Quick Helper to Push Completed Tasks into Accomplishments */}
                <div className="reports-sync-footer">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-no-print reports-sync-btn"
                    onClick={handleRefreshAccomplishments}
                  >
                    <RefreshCw size={14} /> Sync Completed Tasks into Report
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Single-Paragraph Daily Work Report & Reporting Time */}
            <div className="report-chart-col reports-col-7">
              <div className="daily-report-studio-card">
                {/* 1. Header with Status & Top Quick Actions */}
                <div className="daily-report-studio-header">
                  <div className="flex items-center gap-3">
                    <div className="studio-icon-badge">
                      <FileText size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="studio-title">
                          Daily Work Report & Standup
                        </h3>
                        {savedReportForSelectedDate ? (
                          <span className="report-status-pill is-saved">
                            <CheckCircle2 size={12} /> Saved in Archive
                          </span>
                        ) : (
                          <span className="report-status-pill is-pending">
                            <Clock size={12} /> Ready to Submit
                          </span>
                        )}
                      </div>
                      <div className="studio-subtitle">
                        Enter your daily work summary note and reporting details
                      </div>
                    </div>
                  </div>

                  <div className="studio-header-actions">
                    <button
                      type="button"
                      className="report-btn-autocreate btn-no-print"
                      onClick={() => handleAutoGenerateAndSubmitReport(selectedReportDate, true)}
                      title="Auto-generates report with today's timer start-stops & completed works, and saves it immediately"
                    >
                      <Sparkles size={14} /> ⚡ Auto-Create Report
                    </button>

                    <button
                      type="button"
                      className="report-btn-save btn-no-print"
                      onClick={handleSaveReport}
                    >
                      <Save size={14} /> Save Report
                    </button>
                  </div>
                </div>

                {/* 2. Metadata Bar: Default Selected Date + Reporting Time */}
                <div className="daily-report-metadata-bar">
                  {/* Selected Date */}
                  <div className="metadata-field-box">
                    <div className="metadata-field-label">
                      <span className="flex items-center gap-1.5">
                        <Calendar size={13} className="text-blue-400" />
                        Selected Date
                      </span>
                    </div>
                    <input
                      type="date"
                      value={selectedReportDate}
                      onChange={(e) => e.target.value && setSelectedReportDate(e.target.value)}
                      className="metadata-input"
                    />
                  </div>

                  {/* Reporting Time */}
                  <div className="metadata-field-box">
                    <div className="metadata-field-label">
                      <span className="flex items-center gap-1.5">
                        <Clock size={13} className="text-emerald-400" />
                        Reporting Time
                      </span>
                      <button
                        type="button"
                        className="btn-set-now"
                        onClick={() => setReportingTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}
                        title="Set to current local time"
                      >
                        ⚡ Set to Now
                      </button>
                    </div>
                    <input
                      type="text"
                      value={reportingTime}
                      onChange={(e) => setReportingTime(e.target.value)}
                      placeholder="Enter time (HH:MM AM/PM)"
                      className="metadata-input"
                    />
                  </div>
                </div>

                {/* Dropdown: Completed Works on That Day */}
                <div className="completed-works-dropdown-card">
                  <div
                    className="completed-works-dropdown-header"
                    onClick={() => setIsCompletedWorksDropdownOpen((prev) => !prev)}
                  >
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 size={16} color="#10B981" />
                      <span className="font-extrabold text-sm text-primary">
                        Completed Works on this Day
                      </span>
                      <span className="completed-count-pill">
                        {completedWorksForDate.length} Completed
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted">
                        {isCompletedWorksDropdownOpen ? 'Click to collapse' : 'Click to inspect & insert completed works'}
                      </span>
                      <button type="button" className="btn-icon p-0 bg-transparent border-none">
                        {isCompletedWorksDropdownOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </button>
                    </div>
                  </div>

                  {isCompletedWorksDropdownOpen && (
                    <div className="completed-works-dropdown-body">
                      {completedWorksForDate.length === 0 ? (
                        <div className="p-3 text-xs text-muted text-center">
                          No tasks were marked as completed for {formattedSelectedDay}.
                        </div>
                      ) : (
                        <div className="completed-works-list">
                          <div className="flex justify-between items-center pb-2 border-b border-color text-xs text-secondary font-bold">
                            <span>Select works to compile into report text:</span>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className="btn btn-ghost btn-xs text-xs text-primary font-bold p-0 bg-transparent border-none cursor-pointer"
                                onClick={() => setSelectedCompletedWorkIds(new Set(completedWorksForDate.map((t) => t.id)))}
                              >
                                Select All
                              </button>
                              <span className="text-muted">·</span>
                              <button
                                type="button"
                                className="btn btn-ghost btn-xs text-xs text-muted font-bold p-0 bg-transparent border-none cursor-pointer"
                                onClick={() => setSelectedCompletedWorkIds(new Set())}
                              >
                                Clear Selection
                              </button>
                            </div>
                          </div>

                          {completedWorksForDate.map((task) => {
                            const isSelected = selectedCompletedWorkIds.has(task.id);
                            const cat = categories.find((c) => c.id === task.categoryId);
                            return (
                              <div
                                key={task.id}
                                className={`completed-work-item-row ${isSelected ? 'selected' : ''}`}
                                onClick={() => {
                                  setSelectedCompletedWorkIds((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(task.id)) next.delete(task.id);
                                    else next.add(task.id);
                                    return next;
                                  });
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => {}}
                                  className="custom-checkbox shrink-0"
                                />
                                <div className="flex-1 min-w-0">
                                  <div className="font-semibold text-xs text-primary truncate">
                                    {task.title}
                                  </div>
                                  <div className="flex items-center gap-2 text-xs text-muted mt-0.5">
                                    {task.startTime && (
                                      <span className="flex items-center gap-1">
                                        <Clock size={11} /> {task.startTime} - {task.endTime || 'Done'}
                                      </span>
                                    )}
                                    {cat && (
                                      <span className="badge badge-neutral text-xs px-1.5 py-0.2">
                                        {cat.name}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <CheckCircle2 size={14} color="#10B981" />
                              </div>
                            );
                          })}

                          <div className="pt-2 flex justify-between items-center border-t border-color mt-2 flex-wrap gap-2">
                            <span className="text-xs text-muted">
                              {selectedCompletedWorkIds.size} of {completedWorksForDate.length} works selected
                            </span>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm text-xs font-bold"
                              onClick={() => {
                                const selectedTasks = completedWorksForDate.filter((t) => selectedCompletedWorkIds.has(t.id));
                                if (selectedTasks.length === 0) {
                                  showToast({ type: 'warning', title: 'None Selected', message: 'Please select at least one completed task.' });
                                  return;
                                }
                                const bulletList = selectedTasks.map((t) => {
                                  const time = t.startTime ? ` (${t.startTime}${t.endTime ? ` - ${t.endTime}` : ''})` : '';
                                  const cat = categories.find((c) => c.id === t.categoryId)?.name || 'General';
                                  return `• ${t.title}${time} [${cat}]`;
                                }).join('\n');

                                const compiledText = `Completed ${selectedTasks.length} scheduled deliverable(s) for the day:\n${bulletList}\n\nWork executed on time with steady progress.`;
                                setDailyReportText(compiledText);
                                setAccomplishments(bulletList);
                                setIsCompletedWorksDropdownOpen(false);
                                showToast({ type: 'success', title: 'Applied to Report', message: `Inserted ${selectedTasks.length} completed work(s) into report text.` });
                              }}
                            >
                              <Sparkles size={13} /> Insert Selected Works into Report Text
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 3. The One Single Paragraph Box */}
                <div className="reports-paragraph-section">
                  <div className="reports-paragraph-header">
                    <div>
                      <div className="reports-paragraph-title">
                        Today's Work Report (Single Paragraph)
                      </div>
                      <div className="reports-paragraph-sub">
                        Write your complete daily work summary for {formattedSelectedDay} below
                      </div>
                    </div>

                    <div className="reports-paragraph-actions">
                      <button
                        type="button"
                        className="btn-auto-draft btn-no-print"
                        onClick={() => handleAutoGenerateAndSubmitReport(selectedReportDate, false)}
                        title="Auto-generate draft text with timer start-stops & completed works"
                      >
                        <Sparkles size={13} /> ⚡ Auto-Generate Report Draft
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={14}
                    className="daily-report-textarea reports-textarea-box"
                    placeholder="Enter your daily work report here..."
                    value={dailyReportText}
                    onChange={(e) => setDailyReportText(e.target.value)}
                  />
                </div>

                {/* 4. Bottom Actions & Confirmation Footer */}
                <div className="reports-studio-footer">
                  <div className="reports-studio-footer-meta">
                    <span>📅 <strong>{formattedSelectedDay}</strong></span>
                    <span>·</span>
                    <span>🕒 <strong>{reportingTime}</strong></span>
                  </div>

                  <div className="reports-studio-footer-btns">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-no-print reports-copy-btn"
                      onClick={handleCopyStandup}
                    >
                      <Copy size={14} /> Copy Standup
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm btn-no-print reports-save-btn"
                      onClick={handleSaveReport}
                    >
                      <Save size={15} /> Save Daily Report
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* 3. SUBMITTED DAILY REPORTS ARCHIVE CTA & QUICK STRIP                      */}
          {/* ========================================================================= */}
          <div className="card reports-archive-cta-card">
            <div className="reports-archive-cta-top">
              <div className="reports-archive-cta-left">
                <div className="reports-archive-cta-icon">
                  <Archive size={20} />
                </div>
                <div>
                  <div className="reports-archive-cta-title-row">
                    <h3 className="reports-archive-cta-title">
                      Submitted Daily Work Reports Archive
                    </h3>
                    <span className="badge badge-primary reports-archive-count-badge">
                      {dailyReports.length} {dailyReports.length === 1 ? 'Report' : 'Reports'}
                    </span>
                  </div>
                  <span className="reports-archive-cta-desc">
                    All past daily standup logs, velocity statuses, and accomplishments are organized on a dedicated page with Cards, Table, and Timeline views.
                  </span>
                </div>
              </div>

              {/* Internal navigation removed - navigate via sidebar */}
            </div>

            {/* Recent Reports Quick Strip */}
            {dailyReports.length > 0 && (
              <div className="reports-archive-quick-strip">
                {dailyReports.slice(0, 3).map((r) => {
                  const moodMeta = MOOD_METADATA[r.mood] || MOOD_METADATA.productive;
                  const formattedDate = formatDate(r.date, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  });

                  return (
                    <div
                      key={r.id || r.date}
                      onClick={() => navigate('/archive')}
                      className="history-report-card reports-history-card"
                    >
                      <div className="reports-history-card-left">
                        <Calendar size={13} color="var(--primary-color)" />
                        <span className="reports-history-card-date">
                          {formattedDate}
                        </span>
                      </div>

                      <div className="reports-history-card-right">
                        <span className="reports-history-card-hours">
                          {r.hoursLogged || '7.0'}h
                        </span>
                        <span
                          className="badge reports-mood-badge"
                          style={{
                            background: moodMeta.bg,
                            color: moodMeta.color,
                          }}
                        >
                          {moodMeta.emoji} {moodMeta.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: SCHEDULE ANALYTICS & TRENDS                                        */}
      {/* ========================================================================= */}
      {activeTab === 'analytics' && (
        <>
          {/* Global Time Range Selector */}
          <div className="card reports-analytics-header">
            <div>
              <h2 className="reports-analytics-title">
                Comprehensive Metrics & Distribution
              </h2>
              <span className="reports-analytics-subtitle">
                Select aggregate time range for macro analysis
              </span>
            </div>

            <div className="reports-segmented-toggle">
              {[
                { id: 'today', label: 'Today' },
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
                { id: 'all', label: 'All Time' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`btn btn-sm ${timeRange === t.id ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setTimeRange(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* KPI Summary Cards */}
          <div className="reports-kpi-grid">
            <div className="card reports-kpi-card">
              <div className="reports-kpi-label">
                Total Tasks
              </div>
              <div className="reports-kpi-value">
                {analyticsStats.total}
              </div>
            </div>

            <div className="card reports-kpi-card">
              <div className="reports-kpi-label">
                Completion Rate
              </div>
              <div className="reports-kpi-value reports-kpi-value--primary">
                {analyticsStats.percentage}%
              </div>
            </div>

            <div className="card reports-kpi-card">
              <div className="reports-kpi-label">
                Completed Tasks
              </div>
              <div className="reports-kpi-value reports-kpi-value--success">
                {analyticsStats.completed}
              </div>
            </div>

            <div className="card reports-kpi-card">
              <div className="reports-kpi-label">
                Pending Tasks
              </div>
              <div className="reports-kpi-value reports-kpi-value--warning">
                {analyticsStats.pending}
              </div>
            </div>

            <div className="card reports-kpi-card">
              <div className="reports-kpi-label">
                Overdue Tasks
              </div>
              <div className="reports-kpi-value reports-kpi-value--danger">
                {analyticsStats.overdue}
              </div>
            </div>
          </div>

          {/* DEDICATED MODULE: DAYS REPORTING (DAY-BY-DAY BREAKDOWN) */}
          <section
            className="card reports-days-module"
            id="days-reporting-module"
          >
            <div className="reports-days-module-header">
              <div>
                <div className="reports-days-badge-row">
                  <span className="badge badge-primary reports-days-badge">
                    <Calendar size={13} />
                    Days Reporting Breakdown
                  </span>
                  <span className="reports-days-badge-sub">
                    Granular Daily Performance
                  </span>
                </div>
                <h2 className="reports-days-module-title">
                  Day-by-Day Detailed Productivity
                </h2>
              </div>

              {/* Days Reporting Range Toggle */}
              <div className="reports-segmented-toggle">
                {[
                  { id: '7days', label: 'Last 7 Days' },
                  { id: '14days', label: 'Last 14 Days' },
                  { id: 'month', label: 'Month Days' },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    className={`btn btn-sm ${daysRangeMode === mode.id ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setDaysRangeMode(mode.id)}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Days Module Quick Metrics */}
            <div className="reports-days-metrics-grid">
              <div className="reports-days-metric-box">
                <div className="reports-days-metric-label">Avg. Completed / Day</div>
                <div className="reports-days-metric-val reports-days-metric-val--primary">
                  {daysReport.avgCompletedPerDay} tasks
                </div>
              </div>

              <div className="reports-days-metric-box">
                <div className="reports-days-metric-label">Most Productive Day</div>
                <div className="reports-days-metric-val reports-days-metric-val--success">
                  {daysReport.bestDay.dayName} ({daysReport.bestDay.count} done)
                </div>
              </div>

              <div className="reports-days-metric-box">
                <div className="reports-days-metric-label">Active Logged Days</div>
                <div className="reports-days-metric-val reports-days-metric-val--text">
                  {daysReport.daysWithTasksCount} of {daysReport.days.length} days
                </div>
              </div>

              <div className="reports-days-metric-box">
                <div className="reports-days-metric-label">Selected Day Focus</div>
                <div className="reports-days-metric-val reports-days-metric-val--primary">
                  {selectedDayAnalyticsData?.fullDate || 'Select a day'}
                </div>
              </div>
            </div>

            {/* Days Interactive Chart */}
            <div>
              <h3 className="reports-section-subtitle">
                Daily Tasks Breakdown (Click any bar to inspect day details)
              </h3>
              <div className="reports-chart-box-260">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={daysReport.days.slice().reverse()}
                    onClick={(e) => {
                      if (e && e.activePayload && e.activePayload[0]) {
                        setSelectedAnalyticsDate(e.activePayload[0].payload.dateStr);
                      }
                    }}
                  >
                    <XAxis dataKey="dayName" stroke="var(--text-muted)" fontSize={12} />
                    <YAxis stroke="var(--text-muted)" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--card-bg)',
                        borderColor: 'var(--border-color)',
                        borderRadius: '8px',
                      }}
                    />
                    <Legend />
                    <Bar dataKey="completed" name="Completed" stackId="a" fill="var(--success)" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="pending" name="Pending" stackId="a" fill="var(--warning)" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="overdue" name="Overdue" stackId="a" fill="var(--danger)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Day-by-Day Table & Day Inspector (2-Column Grid) */}
            <div className="reports-days-split-grid">
              {/* Left Column: Days List / Table (7 cols) */}
              <div className="report-chart-col reports-col-7">
                <h3 className="reports-section-subtitle">
                  Days Performance Log ({daysReport.days.length} Days)
                </h3>
                <div className="reports-days-list">
                  {daysReport.days.map((day) => {
                    const isSelected = selectedAnalyticsDate === day.dateStr;
                    return (
                      <div
                        key={day.dateStr}
                        onClick={() => setSelectedAnalyticsDate(day.dateStr)}
                        className={`day-report-row reports-day-row ${isSelected ? 'reports-day-row--selected' : ''}`}
                      >
                        <div>
                          <div className="reports-cell-title-row">
                            <strong
                              className={`reports-day-row-title ${isSelected ? 'reports-day-row-title--selected' : ''}`}
                            >
                              {day.dayName}, {day.fullDate}
                            </strong>
                            {day.isToday && (
                              <span className="badge badge-success reports-day-today-badge">
                                Today
                              </span>
                            )}
                          </div>
                          <div className="reports-day-row-stats">
                            <span>Total: {day.total}</span>
                            <span className="reports-day-stat-done">✓ {day.completed}</span>
                            <span className="reports-day-stat-pending">⏳ {day.pending}</span>
                            {day.overdue > 0 && <span className="reports-day-stat-overdue">⚠️ {day.overdue}</span>}
                          </div>
                        </div>

                        <div className="reports-day-row-right">
                          <div className="reports-day-grade-box">
                            <div className="reports-day-grade-pct" style={{ color: day.gradeColor }}>
                              {day.percentage}%
                            </div>
                            <div className="reports-day-grade-label">{day.grade}</div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm reports-inspect-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedAnalyticsDate(day.dateStr);
                            }}
                          >
                            Inspect <ArrowRight size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Day Detail Inspector (5 cols) */}
              <div className="report-chart-col reports-col-5">
                <div className="reports-day-inspector">
                  <div className="reports-day-inspector-header">
                    <div>
                      <div className="reports-day-inspector-eyebrow">
                        Day Inspector
                      </div>
                      <h3 className="reports-day-inspector-title">
                        {selectedDayAnalyticsData?.fullDate || 'Selected Day'}
                      </h3>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => openModal('task', { date: selectedAnalyticsDate })}
                    >
                      + Add Task
                    </button>
                  </div>

                  {/* Day Progress Summary */}
                  {selectedDayAnalyticsData && (
                    <div className="reports-day-inspector-progress">
                      <div className="reports-day-inspector-progress-row">
                        <span>Day Completion</span>
                        <strong style={{ color: selectedDayAnalyticsData.gradeColor }}>
                          {selectedDayAnalyticsData.completed} of {selectedDayAnalyticsData.total} (
                          {selectedDayAnalyticsData.percentage}%)
                        </strong>
                      </div>
                      <ProgressBar
                        progress={selectedDayAnalyticsData.percentage}
                        color="var(--primary-color)"
                      />
                    </div>
                  )}

                  {/* Day Tasks List */}
                  <div className="reports-day-inspector-tasks">
                    {!selectedDayAnalyticsData || selectedDayAnalyticsData.tasks.length === 0 ? (
                      <div className="reports-day-inspector-empty">
                        No tasks were scheduled for {selectedDayAnalyticsData?.fullDate || 'this day'}.
                      </div>
                    ) : (
                      selectedDayAnalyticsData.tasks.map((task) => (
                        <TaskItem key={task.id} task={task} compact={true} />
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Charts Section: 7-Day Trend & Priority Breakdown */}
          <div className="reports-charts-grid">
            {/* Daily Completion Trend (Line Chart - 8 cols) */}
            <div className="report-chart-col reports-col-8">
              <div className="card reports-trend-card">
                <div className="reports-chart-header">
                  <div className="reports-trend-icon-box">
                    <TrendingUp size={18} strokeWidth={2.4} />
                  </div>
                  <div>
                    <h3 className="reports-trend-title">
                      Weekly Trajectory Trend
                    </h3>
                    <p className="reports-trend-sub">
                      Daily completed vs pending tasks
                    </p>
                  </div>
                </div>

                <div className="reports-chart-box-260--mt">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={weeklyTrendData}>
                      <XAxis dataKey="day" stroke="var(--text-muted)" fontSize={12} />
                      <YAxis stroke="var(--text-muted)" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--card-bg)',
                          borderColor: 'var(--border-color)',
                          borderRadius: '8px',
                        }}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="completed"
                        stroke="var(--success)"
                        strokeWidth={3}
                        dot={{ r: 4 }}
                        name="Completed"
                      />
                      <Line
                        type="monotone"
                        dataKey="pending"
                        stroke="var(--warning)"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        dot={{ r: 3 }}
                        name="Pending"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Priority-wise Distribution (Bar Chart - 4 cols) */}
            <div className="report-chart-col reports-col-4">
              <div className="card reports-card-p24">
                <div className="card-header-flex">
                  <div>
                    <h3 className="card-title">
                      <BarChart3 size={20} color="var(--primary-color)" />
                      Tasks by Priority
                    </h3>
                    <span className="card-subtitle">Volume breakdown</span>
                  </div>
                </div>

                <div className="reports-chart-box-260--mt">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={priorityData}>
                      <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={12} />
                      <YAxis stroke="var(--text-muted)" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--card-bg)',
                          borderColor: 'var(--border-color)',
                          borderRadius: '8px',
                        }}
                      />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]} name="Count">
                        {priorityData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Category-wise Task Distribution (Pie Chart - 12 cols) */}
            <div className="reports-col-12">
              <div className="card reports-card-p24">
                <div className="card-header-flex">
                  <div>
                    <h3 className="card-title">
                      <PieIcon size={20} color="var(--primary-color)" />
                      Category-Wise Task Distribution
                    </h3>
                    <span className="card-subtitle">Effort distribution across categories</span>
                  </div>
                </div>

                <div className="reports-cat-dist-grid">
                  <div className="reports-chart-box-260">
                    {categoryData.length === 0 ? (
                      <div className="reports-cat-empty">
                        No tasks with categories in this range.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={categoryData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={90}
                            innerRadius={50}
                            paddingAngle={4}
                          >
                            {categoryData.map((entry, index) => (
                              <Cell key={`cat-cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'var(--card-bg)',
                              borderColor: 'var(--border-color)',
                              borderRadius: '8px',
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  {/* Category Legend & Completion stats */}
                  <div className="reports-cat-legend-list">
                    {categoryData.map((c) => (
                      <div
                        key={c.name}
                        className="reports-cat-legend-row"
                      >
                        <div className="reports-cell-title-row">
                          <span
                            className="reports-cat-legend-dot"
                            style={{ backgroundColor: c.color }}
                          />
                          <span className="reports-cat-legend-name">{c.name}</span>
                        </div>
                        <div className="reports-cat-legend-stats">
                          <span className="reports-cat-legend-count">{c.value} tasks</span>
                          <strong className="reports-cat-legend-rate">{c.rate}% completed</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Work Timer Chart - New Chart Showing Daily Timer Hours */}
          <div className="reports-col-12--mt">
            <div className="card reports-card-p24">
              <div className="reports-timer-header">
                <div className="reports-chart-header">
                  <div className="reports-timer-icon-box">
                    <Timer size={20} strokeWidth={2.4} />
                  </div>
                  <div>
                    <h3 className="reports-timer-title">
                      Work Timer Daily Trend (Last 30 Days)
                    </h3>
                    <p className="reports-timer-sub">
                      Daily focused work hours tracked via timer sessions — click bar to view session details
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    // Navigate to Work Tracker page or open modal with chart
                    navigate('/work-tracker');
                  }}
                >
                  <Zap size={14} /> Open Work Tracker Chart
                </button>
              </div>

              <div className="reports-chart-box-280">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={workTimerChartData}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                    onClick={(e) => {
                      if (e && e.activePayload && e.activePayload[0]) {
                        const clickedDate = e.activePayload[0].payload.date;
                        // Show toast with session details
                        const dayData = workTimerChartData.find(d => d.date === clickedDate);
                        if (dayData) {
                          showToast({
                            type: 'info',
                            title: `Work Timer — ${dayData.label}`,
                            message: `${dayData.sessionCount} session(s) • ${dayData.timeDisplay} tracked`,
                          });
                        }
                      }
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="var(--text-muted)"
                      fontSize={11}
                      tickLine={false}
                      dy={6}
                      interval={0}
                    />
                    <YAxis
                      stroke="var(--text-muted)"
                      fontSize={11}
                      tickLine={false}
                      tickFormatter={(val) => `${val}h`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--card-bg)',
                        borderColor: 'var(--border-color)',
                        borderRadius: '8px',
                      }}
                      formatter={(value, name) => [`${value}h`, 'Hours Tracked']}
                      labelFormatter={(label) => {
                        const dayData = workTimerChartData.find(d => d.label === label);
                        return dayData ? `${dayData.label} (${dayData.timeDisplay})` : label;
                      }}
                    />
                    <Legend />
                    <Bar
                      dataKey="hours"
                      name="Hours Worked"
                      radius={[6, 6, 0, 0]}
                      fill="#F59E0B"
                      activeDot={{ r: 6, strokeWidth: 2, stroke: '#FFFFFF', fill: '#F59E0B' }}
                    >
                      {workTimerChartData.map((entry, index) => (
                        <Cell key={`timer-cell-${index}`} fill={entry.hours > 0 ? '#F59E0B' : 'rgba(245, 158, 11, 0.15)'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Summary Stats */}
              <div className="reports-timer-summary-footer">
                <div className="reports-timer-summary-item">
                  <Timer size={14} color="#F59E0B" />
                  <span className="reports-timer-summary-text">
                    Total: {workTimerChartData.reduce((acc, d) => acc + d.hours, 0).toFixed(1)} hrs
                  </span>
                </div>
                <div className="reports-timer-summary-item">
                  <Zap size={14} color="#38BDF8" />
                  <span className="reports-timer-summary-text">
                    Avg/Day: {(workTimerChartData.reduce((acc, d) => acc + d.hours, 0) / 30).toFixed(1)} hrs
                  </span>
                </div>
                <div className="reports-timer-summary-item">
                  <Calendar size={14} color="#10B981" />
                  <span className="reports-timer-summary-text">
                    Active Days: {workTimerChartData.filter(d => d.hours > 0).length} / 30
                  </span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
