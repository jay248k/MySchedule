import React, { useState, useEffect, useMemo } from 'react';
import { enqueueKeyedMutation } from '../utils/mutationQueue';
import {
  Flame,
  Plus,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Check,
  X as CloseIcon,
  Edit2,
  Trash2,
  Clock,
  Sparkles,
  Trophy,
  Target,
  Sun,
  Zap,
  Activity,
  CheckCircle2,
  BookOpen,
  Heart,
  Search,
  Filter,
  LayoutGrid,
  Maximize2,
} from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { CustomSelect } from '../components/common/CustomSelect';
import '../styles/pages/habits.css';

const HABIT_COLORS = [
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Sapphire', hex: '#3B82F6' },
  { name: 'Amber', hex: '#F59E0B' },
  { name: 'Rose', hex: '#EF4444' },
  { name: 'Purple', hex: '#8B5CF6' },
  { name: 'Cyan', hex: '#06B6D4' },
];

const HABIT_ICONS = [
  { id: 'flame', label: 'Flame', component: Flame },
  { id: 'sun', label: 'Sun', component: Sun },
  { id: 'zap', label: 'Energy', component: Zap },
  { id: 'activity', label: 'Activity', component: Activity },
  { id: 'check', label: 'Check', component: CheckCircle2 },
  { id: 'target', label: 'Target', component: Target },
  { id: 'book', label: 'Book', component: BookOpen },
  { id: 'heart', label: 'Health', component: Heart },
];

const CATEGORIES = [
  'Discipline',
  'Health & Fitness',
  'Productivity',
  'Mindset',
  'Wisdom',
];

function computeHabitStreaks(logs = [], todayStr) {
  if (!todayStr) {
    const now = new Date();
    todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  const completedDates = new Set(
    logs.filter((l) => l.completed).map((l) => l.date)
  );

  const getNextDateStr = (dateStr) => {
    const parts = dateStr.split('-').map(Number);
    const dt = new Date(parts[0], parts[1] - 1, parts[2] + 1);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };

  const getPrevDateStr = (dateStr) => {
    const parts = dateStr.split('-').map(Number);
    const dt = new Date(parts[0], parts[1] - 1, parts[2] - 1);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };

  const sortedDates = Array.from(completedDates).sort();
  const blocks = [];
  let currentBlock = null;

  for (const dStr of sortedDates) {
    if (!currentBlock) {
      currentBlock = { start: dStr, end: dStr, count: 1 };
    } else {
      const expectedNext = getNextDateStr(currentBlock.end);
      if (dStr === expectedNext) {
        currentBlock.end = dStr;
        currentBlock.count++;
      } else {
        blocks.push(currentBlock);
        currentBlock = { start: dStr, end: dStr, count: 1 };
      }
    }
  }
  if (currentBlock) {
    blocks.push(currentBlock);
  }

  let longestStreak = 0;
  for (const b of blocks) {
    if (b.count > longestStreak) {
      longestStreak = b.count;
    }
  }

  const yesterdayStr = getPrevDateStr(todayStr);
  let currentStreak = 0;

  const blockWithToday = blocks.find((b) => b.start <= todayStr && todayStr <= b.end);
  if (blockWithToday) {
    currentStreak = blockWithToday.count;
  } else {
    const blockWithYesterday = blocks.find((b) => b.start <= yesterdayStr && yesterdayStr <= b.end);
    if (blockWithYesterday) {
      currentStreak = blockWithYesterday.count;
    } else {
      const latestBlock = blocks[blocks.length - 1];
      if (latestBlock && latestBlock.start > todayStr) {
        currentStreak = latestBlock.count;
      }
    }
  }

  const [currentYear, currentMonth] = todayStr.split('-').slice(0, 2);
  const monthPrefix = `${currentYear}-${currentMonth}`;
  const thisMonthLogs = logs.filter((l) => l.date && l.date.startsWith(monthPrefix) && l.completed);

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    totalCompleted: completedDates.size,
    isCompletedToday: completedDates.has(todayStr),
    thisMonthCompleted: thisMonthLogs.length,
  };
}

export function HabitsPage() {
  const { showToast } = useApp();
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Per-habit calendar month state { [habitId]: { year, month } }
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-indexed
  const todayDateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const [calendarMonths, setCalendarMonths] = useState({});
  const [calendarDensity, setCalendarDensity] = useState('compact'); // 'compact' | 'comfortable'

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formTime, setFormTime] = useState('05:00');
  const [formCat, setFormCat] = useState('Discipline');
  const [formColor, setFormColor] = useState('#10B981');
  const [formIcon, setFormIcon] = useState('flame');
  const [submitting, setSubmitting] = useState(false);

  // Fetch habits from API
  const fetchHabits = async () => {
    try {
      setLoading(true);
      const res = await api.getHabits();
      const list = Array.isArray(res?.data) ? res.data : [];
      setHabits(list);
    } catch (err) {
      console.warn('Failed to load habits:', err);
      showToast({ type: 'danger', title: 'Error', message: 'Could not load habits.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHabits();
  }, []);

  // Filtered habits list
  const filteredHabits = useMemo(() => {
    return habits.filter((h) => {
      if (selectedCategory !== 'All' && h.category !== selectedCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return h.name?.toLowerCase().includes(q) || h.description?.toLowerCase().includes(q);
      }
      return true;
    });
  }, [habits, selectedCategory, searchQuery]);

  // Overall Stats
  const overallStats = useMemo(() => {
    const totalHabits = habits.length;
    let maxCurrentStreak = 0;
    let maxBestStreak = 0;
    let totalCheckinsThisMonth = 0;
    let totalCheckinsAll = 0;

    habits.forEach((h) => {
      const computed = computeHabitStreaks(h.logs || [], todayDateStr);
      const cur = computed.currentStreak;
      const best = Math.max(computed.longestStreak, h.longestStreak || 0);
      if (cur > maxCurrentStreak) maxCurrentStreak = cur;
      if (best > maxBestStreak) maxBestStreak = best;
      totalCheckinsThisMonth += (h.thisMonthCompleted || computed.thisMonthCompleted || 0);
      totalCheckinsAll += (h.totalCompleted || computed.totalCompleted || 0);
    });

    const daysPassed = now.getDate();
    const possible = totalHabits * daysPassed;
    const monthlyCompliance = possible > 0
      ? Math.min(100, Math.round((totalCheckinsThisMonth / possible) * 100))
      : 0;

    return {
      totalHabits,
      maxCurrentStreak,
      maxBestStreak,
      totalCheckinsThisMonth,
      totalCheckinsAll,
      monthlyCompliance,
    };
  }, [habits]);

  // Calendar Month navigation helpers
  const getHabitMonth = (habitId) => {
    return calendarMonths[habitId] || { year: currentYear, month: currentMonth };
  };

  const changeHabitMonth = (habitId, delta) => {
    setCalendarMonths((prev) => {
      const cur = prev[habitId] || { year: currentYear, month: currentMonth };
      let newM = cur.month + delta;
      let newY = cur.year;
      if (newM < 0) {
        newM = 11;
        newY -= 1;
      } else if (newM > 11) {
        newM = 0;
        newY += 1;
      }
      return {
        ...prev,
        [habitId]: { year: newY, month: newM },
      };
    });
  };

  const resetHabitMonthToToday = (habitId) => {
    setCalendarMonths((prev) => ({
      ...prev,
      [habitId]: { year: currentYear, month: currentMonth },
    }));
  };

  // Toggle single date for a habit
  const handleToggleDate = (habitId, dateStr) => {
    // Optimistic UI update
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const logs = h.logs || [];
        const existingLog = logs.find((l) => l.date === dateStr);
        let newLogs;
        if (existingLog) {
          newLogs = logs.map((l) =>
            l.date === dateStr ? { ...l, completed: !l.completed } : l
          );
        } else {
          newLogs = [...logs, { id: `temp-${Date.now()}`, date: dateStr, completed: true }];
        }
        const updatedStats = computeHabitStreaks(newLogs, todayDateStr);
        return {
          ...h,
          logs: newLogs,
          ...updatedStats,
        };
      })
    );

    enqueueKeyedMutation(
      `habit:${habitId}`,
      () => api.toggleHabitDate(habitId, { date: dateStr, today: todayDateStr }),
      {
        onSettled: (res) => {
          if (res?.data) {
            setHabits((prev) =>
              prev.map((h) => (h.id === habitId ? { ...h, ...res.data } : h))
            );
          }
        },
        onError: () => {
          showToast({ type: 'danger', title: 'Error', message: 'Failed to update habit date.' });
          fetchHabits();
        },
      }
    ).catch(() => {});
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingHabit(null);
    setFormName('');
    setFormDesc('');
    setFormTime('05:00');
    setFormCat('Discipline');
    setFormColor('#10B981');
    setFormIcon('flame');
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (habit) => {
    setEditingHabit(habit);
    setFormName(habit.name || '');
    setFormDesc(habit.description || '');
    setFormTime(habit.targetTime || '05:00');
    setFormCat(habit.category || 'Discipline');
    setFormColor(habit.color || '#10B981');
    setFormIcon(habit.icon || 'flame');
    setIsModalOpen(true);
  };

  // Submit Habit (Create / Update)
  const handleSubmitHabit = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      showToast({ type: 'warning', title: 'Validation', message: 'Please enter a habit name.' });
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        name: formName.trim(),
        description: formDesc.trim() || null,
        targetTime: formTime || null,
        category: formCat,
        color: formColor,
        icon: formIcon,
      };

      if (editingHabit) {
        const res = await api.updateHabit(editingHabit.id, payload);
        if (res?.data) {
          setHabits((prev) => prev.map((h) => (h.id === editingHabit.id ? res.data : h)));
          showToast({ type: 'success', title: 'Updated', message: `Habit "${res.data.name}" updated successfully.` });
        }
      } else {
        const res = await api.createHabit(payload);
        if (res?.data) {
          setHabits((prev) => [res.data, ...prev]);
          showToast({ type: 'success', title: 'Habit Created', message: `New habit "${res.data.name}" created!` });
        }
      }
      setIsModalOpen(false);
    } catch (err) {
      showToast({ type: 'danger', title: 'Error', message: err.message || 'Failed to save habit.' });
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Habit
  const handleDeleteHabit = async (habitId, habitName) => {
    if (!window.confirm(`Are you sure you want to delete the habit "${habitName}" and its calendar history?`)) {
      return;
    }

    try {
      await api.deleteHabit(habitId);
      setHabits((prev) => prev.filter((h) => h.id !== habitId));
      showToast({ type: 'info', title: 'Deleted', message: `Habit "${habitName}" removed.` });
    } catch (err) {
      showToast({ type: 'danger', title: 'Error', message: 'Could not delete habit.' });
    }
  };

  // Render Days Grid for a Habit's Calendar
  const renderHabitCalendarGrid = (habit) => {
    const { year, month } = getHabitMonth(habit.id);
    const monthFirstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startingDayOfWeek = monthFirstDay.getDay(); // 0 = Sunday

    // Map logs for instant lookup
    const completedMap = new Map();
    (habit.logs || []).forEach((l) => {
      if (l.completed) {
        completedMap.set(l.date, true);
      }
    });

    const cells = [];

    // Empty offset cells for days before the 1st
    for (let i = 0; i < startingDayOfWeek; i++) {
      cells.push(<div key={`empty-${i}`} className="habit-cal-day-cell is-empty" />);
    }

    // Days 1..daysInMonth
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isCompleted = completedMap.has(dateStr);
      const isToday = dateStr === todayDateStr;
      const isMissed = !isCompleted && dateStr < todayDateStr;

      cells.push(
        <div
          key={dateStr}
          onClick={() => handleToggleDate(habit.id, dateStr)}
          className={`habit-cal-day-cell ${isToday ? 'is-today' : ''} ${isCompleted ? 'is-completed' : ''} ${isMissed ? 'is-missed' : ''}`}
          style={
            isCompleted
              ? {
                  borderColor: habit.color || '#10B981',
                  backgroundColor: `${habit.color || '#10B981'}20`,
                }
              : {}
          }
          title={
            isCompleted
              ? `Completed on ${dateStr} (Click to toggle)`
              : isMissed
                ? `Missed on ${dateStr} (Click to mark completed)`
                : `Click to mark completed for ${dateStr}`
          }
        >
          <span className="habit-cal-day-num">{day}</span>
          {isCompleted ? (
            <div
              className="habit-cal-mark"
              style={{ backgroundColor: habit.color || '#10B981' }}
            >
              <Check size={11} strokeWidth={3.8} />
            </div>
          ) : isMissed ? (
            <div className="habit-cal-mark habit-cal-mark--missed">
              <CloseIcon size={10} strokeWidth={3.2} />
            </div>
          ) : (
            <div className="habit-cal-unmarked-dot" />
          )}
        </div>
      );
    }

    const monthLabel = monthFirstDay.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    return (
      <div className={`habit-calendar-section ${calendarDensity}`}>
        {/* Month Navigation */}
        <div className="habit-cal-nav">
          <div className="habit-cal-month-title">
            <Calendar size={15} color="var(--primary-color)" />
            <span>{monthLabel}</span>
          </div>

          <div className="habit-cal-nav-btns">
            <button
              type="button"
              onClick={() => changeHabitMonth(habit.id, -1)}
              className="habit-cal-nav-btn"
              title="Previous Month"
            >
              <ChevronLeft size={15} />
            </button>

            {(year !== currentYear || month !== currentMonth) && (
              <button
                type="button"
                onClick={() => resetHabitMonthToToday(habit.id)}
                className="habit-cal-today-btn"
              >
                Today
              </button>
            )}

            <button
              type="button"
              onClick={() => changeHabitMonth(habit.id, 1)}
              className="habit-cal-nav-btn"
              title="Next Month"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        {/* Constrained Compact Calendar Wrap */}
        <div className="habit-calendar-wrap">
          {/* Days of Week Header */}
          <div className="habit-calendar-grid habit-calendar-header-grid">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="habit-cal-weekday-header">
                {d}
              </div>
            ))}
          </div>

          {/* Calendar Grid Cells */}
          <div className="habit-calendar-grid habit-calendar-body-grid">{cells}</div>
        </div>
      </div>
    );
  };

  const getIconComponent = (iconId) => {
    const found = HABIT_ICONS.find((i) => i.id === iconId);
    return found ? found.component : Flame;
  };

  return (
    <div className="habits-page-container">
      {/* 1. Production Hero Header + Inline KPI Pills */}
      <div className="habits-hero-bar">
        <div className="habits-header-left">
          <div className="habits-header-badge">
            <Flame size={18} />
          </div>
          <div>
            <h1 className="habits-header-title">Habits &amp; Daily Disciplines</h1>
            <p className="habits-header-sub">
              Daily streak tracking, 1-click check-ins &amp; monthly consistency calendars
            </p>
          </div>
        </div>

        <div className="habits-hero-right">
          <div className="habits-hero-kpis">
            <div className="habits-kpi-pill">
              <Flame size={13} color="#10B981" />
              <span className="habits-kpi-val habits-kpi-val--emerald">{overallStats.maxCurrentStreak}d</span>
              <span className="habits-kpi-lbl">Streak</span>
            </div>
            <div className="habits-kpi-pill">
              <Trophy size={13} color="#F59E0B" />
              <span className="habits-kpi-val habits-kpi-val--amber">{overallStats.maxBestStreak}d</span>
              <span className="habits-kpi-lbl">Best</span>
            </div>
            <div className="habits-kpi-pill">
              <Target size={13} color="#3B82F6" />
              <span className="habits-kpi-val habits-kpi-val--blue">{overallStats.monthlyCompliance}%</span>
              <span className="habits-kpi-lbl">Rate</span>
            </div>
            <div className="habits-kpi-pill">
              <CheckCircle2 size={13} color="#8B5CF6" />
              <span className="habits-kpi-val habits-kpi-val--purple">{overallStats.totalCheckinsThisMonth}</span>
              <span className="habits-kpi-lbl">Check-Ins</span>
            </div>
          </div>

          <button onClick={handleOpenAdd} className="habits-btn-add-compact">
            <Plus size={15} /> <span>New Habit</span>
          </button>
        </div>
      </div>

      {/* 2. Unified Filter, Density & Search Toolbar */}
      <div className="habits-filter-bar">
        <div className="habits-cat-list">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`habits-cat-pill ${selectedCategory === 'All' ? 'active' : ''}`}
          >
            All ({habits.length})
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`habits-cat-pill ${selectedCategory === cat ? 'active' : ''}`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="habits-toolbar-right">
          <div className="habit-density-toggle">
            <button
              type="button"
              onClick={() => setCalendarDensity('compact')}
              className={`habit-density-btn ${calendarDensity === 'compact' ? 'active' : ''}`}
              title="Compact Calendar Mode"
            >
              <LayoutGrid size={13} />
              <span>Compact</span>
            </button>
            <button
              type="button"
              onClick={() => setCalendarDensity('comfortable')}
              className={`habit-density-btn ${calendarDensity === 'comfortable' ? 'active' : ''}`}
              title="Comfortable Calendar Mode"
            >
              <Maximize2 size={13} />
              <span>Comfortable</span>
            </button>
          </div>

          <div className="habits-search-wrap">
            <Search size={14} color="var(--text-muted)" className="habits-search-icon" />
            <input
              type="text"
              placeholder="Search habits..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="form-input habits-search-input"
            />
          </div>
        </div>
      </div>

      {/* 3. Modern Habit Cards Grid */}
      {loading ? (
        <div className="habits-loading-state">
          <Sparkles size={28} color="#10B981" />
          <div>Loading your habits &amp; streaks...</div>
        </div>
      ) : filteredHabits.length === 0 ? (
        <div className="card habits-empty-state">
          <div className="habits-empty-icon-wrap">
            <Flame size={32} color="#10B981" />
          </div>
          <h3 className="habits-empty-title">No habits found</h3>
          <p className="habits-empty-desc">
            Start building daily consistency. Create a habit like &quot;Wake up at 5:00 AM&quot;.
          </p>
          <button onClick={handleOpenAdd} className="habits-btn-add">
            <Plus size={16} /> Create First Habit
          </button>
        </div>
      ) : (
        <div className="habits-cards-grid">
          {filteredHabits.map((habit) => {
            const IconComp = getIconComponent(habit.icon);
            const habitColor = habit.color || '#10B981';
            const computedStats = computeHabitStreaks(habit.logs || [], todayDateStr);
            const currentStreak = computedStats.currentStreak;
            const bestStreak = Math.max(computedStats.longestStreak, habit.longestStreak || 0);
            const thisMonthCount = computedStats.thisMonthCompleted || habit.thisMonthCompleted || 0;
            const totalCount = computedStats.totalCompleted || habit.totalCompleted || 0;
            const isDoneToday = (habit.logs || []).some((l) => l.date === todayDateStr && l.completed);
            const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
            const monthPct = Math.min(100, Math.round((thisMonthCount / Math.max(1, daysInMonth)) * 100));

            return (
              <div
                key={habit.id}
                className="habit-pro-card"
              >
                {/* Card Header */}
                <div className="habit-pro-header">
                  <div className="habit-pro-title-wrap">
                    <div
                      className="habit-pro-icon"
                      style={{
                        backgroundColor: `${habitColor}1A`,
                        color: habitColor,
                        borderColor: `${habitColor}38`,
                      }}
                    >
                      <IconComp size={18} />
                    </div>
                    <div className="habit-pro-meta">
                      <h3 className="habit-pro-title" title={habit.name}>{habit.name}</h3>
                      <div className="habit-pro-tags">
                        <span
                          className="habit-cat-tag"
                          style={{ backgroundColor: `${habitColor}1A`, color: habitColor }}
                        >
                          {habit.category || 'Discipline'}
                        </span>
                        {habit.targetTime && (
                          <span className="habit-time-tag">
                            <Clock size={11} /> {habit.targetTime}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="habit-pro-actions">
                    <button
                      type="button"
                      onClick={() => handleToggleDate(habit.id, todayDateStr)}
                      className={`habit-checkin-btn ${isDoneToday ? 'is-done' : ''}`}
                      style={isDoneToday ? { backgroundColor: habitColor, borderColor: habitColor } : undefined}
                      title={isDoneToday ? 'Completed today! Click to undo' : 'Check in for today'}
                    >
                      {isDoneToday ? <Check size={13} strokeWidth={3} /> : <Plus size={13} />}
                      <span>{isDoneToday ? 'Done' : 'Check In'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(habit)}
                      className="habit-icon-action"
                      title="Edit Habit"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteHabit(habit.id, habit.name)}
                      className="habit-icon-action habit-icon-action--danger"
                      title="Delete Habit"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Compact Metrics + Progress Bar */}
                <div className="habit-pro-metrics">
                  <div className="habit-pro-metrics-grid">
                    <div className="habit-pro-metric-tile">
                      <span className="habit-pro-metric-label">
                        <Flame size={11} color="#10B981" /> Streak
                      </span>
                      <strong className="habit-pro-metric-value">{currentStreak}d</strong>
                    </div>
                    <div className="habit-pro-metric-tile">
                      <span className="habit-pro-metric-label">
                        <Trophy size={11} color="#F59E0B" /> Best
                      </span>
                      <strong className="habit-pro-metric-value">{bestStreak}d</strong>
                    </div>
                    <div className="habit-pro-metric-tile">
                      <span className="habit-pro-metric-label">
                        <Target size={11} color="#3B82F6" /> Month
                      </span>
                      <strong className="habit-pro-metric-value">
                        {thisMonthCount}/{daysInMonth} <span className="habit-pro-metric-pct">({monthPct}%)</span>
                      </strong>
                    </div>
                    <div className="habit-pro-metric-tile">
                      <span className="habit-pro-metric-label">
                        <CheckCircle2 size={11} color="#8B5CF6" /> Total
                      </span>
                      <strong className="habit-pro-metric-value">{totalCount}</strong>
                    </div>
                  </div>
                  <div className="habit-pro-progress-track">
                    <div
                      className="habit-pro-progress-fill"
                      style={{ width: `${monthPct}%`, backgroundColor: habitColor }}
                    />
                  </div>
                </div>

                {/* Individual Month Calendar */}
                {renderHabitCalendarGrid(habit)}
              </div>
            );
          })}
        </div>
      )}

      {/* 6. Create / Edit Habit Modal */}
      {isModalOpen && (
        <div className="habit-modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="habit-modal-card card" onClick={(e) => e.stopPropagation()}>
            <div className="habit-modal-header">
              <div className="flex items-center gap-2.5">
                <div className="habit-modal-icon-box">
                  <Flame size={18} />
                </div>
                <div>
                  <h2 className="habit-modal-title">
                    {editingHabit ? 'Edit Habit' : 'Create New Habit'}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                className="btn-icon"
                onClick={() => setIsModalOpen(false)}
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitHabit} className="habit-modal-form">
              {/* Habit Name */}
              <div className="form-group">
                <label className="form-label">
                  Habit Name<span className="required-star">*</span>
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Enter habit name"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  required
                />
              </div>

              {/* Target Time & Category */}
              <div className="habit-modal-grid-2">
                <div className="form-group">
                  <label className="form-label">
                    Target Time (Optional)
                  </label>
                  <input
                    type="time"
                    className="form-input"
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Category
                  </label>
                  <CustomSelect
                    value={formCat}
                    onChange={(val) => setFormCat(val)}
                    options={CATEGORIES}
                    showSearch={false}
                  />
                </div>
              </div>

              {/* Theme Color & Habit Icon side-by-side */}
              <div className="habit-modal-grid-2">
                <div className="form-group">
                  <label className="form-label">
                    Theme Color
                  </label>
                  <div className="habit-color-swatches">
                    {HABIT_COLORS.map((col) => (
                      <button
                        key={col.hex}
                        type="button"
                        onClick={() => setFormColor(col.hex)}
                        className={`habit-color-btn ${formColor === col.hex ? 'active' : ''}`}
                        style={{ backgroundColor: col.hex }}
                        title={col.name}
                      />
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Habit Icon
                  </label>
                  <div className="habit-icon-grid">
                    {HABIT_ICONS.map((ic) => {
                      const Comp = ic.component;
                      const isSelected = formIcon === ic.id;
                      return (
                        <button
                          key={ic.id}
                          type="button"
                          onClick={() => setFormIcon(ic.id)}
                          className="btn-icon habit-icon-picker-btn"
                          style={
                            isSelected
                              ? {
                                  borderColor: formColor,
                                  backgroundColor: `${formColor}22`,
                                  color: formColor,
                                }
                              : undefined
                          }
                          title={ic.label}
                        >
                          <Comp size={16} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Motivation / Description */}
              <div className="form-group">
                <label className="form-label">
                  Notes / Motivation Principle (Optional)
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Enter habit description"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                />
              </div>

              {/* Footer */}
              <div className="habit-modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ backgroundColor: formColor, borderColor: formColor }}
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : editingHabit ? 'Save Changes' : 'Create Habit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
export default HabitsPage;

