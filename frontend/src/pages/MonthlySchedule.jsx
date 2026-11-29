import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getTodayDateString,
  formatDate,
  formatMonthYear,
  getMonthCalendarGrid,
  getWeekDaysGrid,
} from '../utils/dateUtils';
import { calculateMonthlyStats, calculateTaskStats } from '../utils/statistics';
import { ProgressBar } from '../components/common/ProgressRing';
import { TaskItem } from '../components/tasks/TaskItem';
import { DailyScheduleTimeline } from '../components/tasks/DailyScheduleTimeline';
import '../styles/pages/monthly-schedule.css';

export function MonthlySchedule() {
  const { tasks, categories, goals, openModal, settings, selectedDate, setSelectedDate } = useApp();

  const now = new Date();
  const [currentYear, setCurrentYear] = useState(now.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(now.getMonth());
  const [viewMode, setViewMode] = useState('month'); // 'month', 'week', 'day'
  const [selectedCategories, setSelectedCategories] = useState(['all']);
  const [dateScheduleView, setDateScheduleView] = useState('timeline'); // 'timeline', 'cards'

  // Synchronize month and year view with global selectedDate
  useEffect(() => {
    if (selectedDate) {
      const parts = selectedDate.split('-').map(Number);
      if (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
        setCurrentYear(parts[0]);
        setCurrentMonth(parts[1] - 1);
      }
    }
  }, [selectedDate]);

  // Month navigation
  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const jumpToTodayMonth = () => {
    const today = new Date();
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
    setSelectedDate(getTodayDateString());
  };

  // Toggle category multi-filter
  const toggleCategoryFilter = (catId) => {
    if (catId === 'all') {
      setSelectedCategories(['all']);
      return;
    }
    let updated = selectedCategories.filter((id) => id !== 'all');
    if (updated.includes(catId)) {
      updated = updated.filter((id) => id !== catId);
      if (updated.length === 0) updated = ['all'];
    } else {
      updated.push(catId);
    }
    setSelectedCategories(updated);
  };

  // Monthly stats
  const monthStats = calculateMonthlyStats(tasks, currentYear, currentMonth);

  // Selected date tasks
  const selectedDateTasks = tasks.filter((t) => t.date === selectedDate);
  const selectedDateStats = calculateTaskStats(selectedDateTasks);

  // Filter tasks by selected category filters
  const filterByCat = (taskList) => {
    if (selectedCategories.includes('all')) return taskList;
    return taskList.filter((t) => selectedCategories.includes(t.categoryId));
  };

  // Calendar Grids
  const calendarGrid = getMonthCalendarGrid(currentYear, currentMonth, settings.weekStartsOnSunday);
  const weekGrid = getWeekDaysGrid(selectedDate, settings.weekStartsOnSunday);

  const daysHeader = settings.weekStartsOnSunday
    ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div className="ms-page">
      {/* 1. Header with Month Navigator & View Toggles */}
      <div className="card ms-header-card">
        <div>
          <h1 className="ms-title">
            Monthly Schedule
          </h1>
          <div className="ms-subtitle-row">
            <span className="ms-month-label">
              {formatMonthYear(currentYear, currentMonth)}
            </span>
            <div className="ms-nav-group">
              <button
                type="button"
                className="btn-icon ms-nav-btn"
                onClick={prevMonth}
                title="Previous Month"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm ms-today-btn"
                onClick={jumpToTodayMonth}
              >
                Today
              </button>
              <button
                type="button"
                className="btn-icon ms-nav-btn"
                onClick={nextMonth}
                title="Next Month"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* View Options (Month, Week, Day) & Add Task */}
        <div className="ms-toolbar-actions">
          <div className="ms-view-switcher">
            {['month', 'week', 'day'].map((v) => (
              <button
                key={v}
                type="button"
                className={`btn btn-sm ms-view-btn ${viewMode === v ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setViewMode(v)}
              >
                {v} View
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openModal('task', { date: selectedDate })}
          >
            <Plus size={16} />
            Add Task
          </button>
        </div>
      </div>

      {/* 2. Monthly Summary Metrics */}
      <div className="ms-stats-grid">
        <div className="card ms-stat-card">
          <div className="ms-stat-label">Total Month Tasks</div>
          <div className="ms-stat-value">{monthStats.total}</div>
        </div>

        <div className="card ms-stat-card">
          <div className="ms-stat-label">Completed</div>
          <div className="ms-stat-value ms-stat-value--success">
            {monthStats.completed}
          </div>
        </div>

        <div className="card ms-stat-card">
          <div className="ms-stat-label">Pending</div>
          <div className="ms-stat-value ms-stat-value--warning">
            {monthStats.pending}
          </div>
        </div>

        <div className="card ms-stat-card">
          <div className="ms-stat-label">Overdue</div>
          <div className="ms-stat-value ms-stat-value--danger">
            {monthStats.overdue}
          </div>
        </div>

        <div className="card ms-stat-card">
          <div className="ms-stat-label">Monthly Progress</div>
          <div className="ms-progress-row">
            <ProgressBar progress={monthStats.percentage} color="var(--primary-color)" />
            <strong className="ms-progress-pct">{monthStats.percentage}%</strong>
          </div>
        </div>
      </div>

      {/* 3. Category Filter Pills */}
      <div className="card ms-filter-bar">
        <span className="ms-filter-label">
          Categories:
        </span>
        <button
          type="button"
          className={`btn btn-sm ${selectedCategories.includes('all') ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => toggleCategoryFilter('all')}
        >
          All
        </button>
        {categories.map((c) => {
          const isSelected = selectedCategories.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              className={`btn btn-sm ms-cat-btn ${isSelected ? 'is-selected' : ''}`}
              onClick={() => toggleCategoryFilter(c.id)}
              style={isSelected ? { backgroundColor: c.color, borderColor: c.color } : undefined}
            >
              <span
                className={`ms-cat-dot ${isSelected ? 'is-selected' : ''}`}
                style={!isSelected ? { backgroundColor: c.color } : undefined}
              />
              {c.name}
            </button>
          );
        })}
      </div>

      {/* 4. Main Calendar + Side Widgets Grid */}
      <div className="calendar-page-layout">
        {/* Calendar Board Area */}
        <div className="calendar-board">
          {/* MONTH VIEW */}
          {viewMode === 'month' && (
            <div>
              {/* Days Header Row (Sun to Sat) */}
              <div className="calendar-days-header-row">
                {daysHeader.map((d) => (
                  <div key={d} className="calendar-day-header-cell">
                    {d}
                  </div>
                ))}
              </div>

              {/* Calendar Days Grid */}
              <div className="calendar-grid-cells">
                {calendarGrid.map((cell, idx) => {
                  if (cell.isEmpty) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="cal-cell empty"
                      />
                    );
                  }

                  const dayTasks = filterByCat(tasks.filter((t) => t.date === cell.dateStr));
                  const isSelected = selectedDate === cell.dateStr;

                  return (
                    <div
                      key={cell.dateStr || idx}
                      onClick={() => setSelectedDate(cell.dateStr)}
                      className={`cal-cell ${isSelected ? 'selected' : ''} ${cell.isToday ? 'today' : ''}`}
                    >
                      {/* Day Number Header */}
                      <div className="cal-cell-header">
                        <span className={`cal-day-num ${cell.isToday ? 'is-today' : ''}`}>
                          {cell.dayNumber}
                        </span>
                        {dayTasks.length > 0 && (
                          <span className="cal-day-count-badge">
                            {dayTasks.length}
                          </span>
                        )}
                      </div>

                      {/* Task Pills */}
                      <div className="cal-items-wrapper">
                        {dayTasks.slice(0, 2).map((t) => {
                          const cat = categories.find((c) => c.id === t.categoryId) || { color: '#1769FF' };
                          return (
                            <div
                              key={t.id}
                              className="cal-event-pill ms-cal-event-pill"
                              style={{
                                backgroundColor: `${cat.color}16`,
                                borderLeftColor: cat.color,
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                openModal('task', t);
                              }}
                              title={`${t.title} (${t.startTime || 'All day'})`}
                            >
                              <span className="cal-event-dot" style={{ backgroundColor: cat.color }} />
                              <span className="cal-pill-text">{t.title}</span>
                            </div>
                          );
                        })}
                        {dayTasks.length > 2 && (
                          <span className="cal-more-badge">+{dayTasks.length - 2} more</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* WEEK VIEW */}
          {viewMode === 'week' && (
            <div className="ms-week-view">
              <div className="ms-week-grid">
                {weekGrid.map((day) => {
                  const dayTasks = filterByCat(tasks.filter((t) => t.date === day.dateStr));
                  const isSelected = selectedDate === day.dateStr;

                  return (
                    <div
                      key={day.dateStr}
                      onClick={() => setSelectedDate(day.dateStr)}
                      className={`ms-week-day-card ${isSelected ? 'is-selected' : ''}`}
                    >
                      <div className="ms-week-day-name">
                        {day.dayName}
                      </div>
                      <div className="ms-week-day-num">{day.dayNumber}</div>
                      <span className="badge badge-neutral ms-week-day-count">
                        {dayTasks.length} tasks
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Selected Day's Schedule in Week View */}
              <div className="ms-week-schedule">
                <h3 className="ms-week-schedule-title">
                  Schedule for {formatDate(selectedDate)}
                </h3>
                {selectedDateTasks.length === 0 ? (
                  <div className="ms-week-empty">
                    No tasks scheduled for this day.
                  </div>
                ) : (
                  <div className="ms-task-list">
                    {selectedDateTasks.map((t) => (
                      <TaskItem key={t.id} task={t} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* DAY VIEW */}
          {viewMode === 'day' && (
            <div className="ms-day-view">
              <div className="ms-day-header">
                <div>
                  <h3 className="ms-day-title">
                    {formatDate(selectedDate, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                  </h3>
                  <span className="ms-day-count">
                    {selectedDateTasks.length} tasks planned
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openModal('task', { date: selectedDate })}
                >
                  <Plus size={14} /> Add to this day
                </button>
              </div>

              {selectedDateTasks.length === 0 ? (
                <div className="ms-day-empty">
                  No tasks for this day.
                </div>
              ) : (
                <div className="ms-task-list">
                  {selectedDateTasks.map((t) => (
                    <TaskItem key={t.id} task={t} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Side Widgets Column */}
        <div className="ms-side-col">
          {/* Widget 1: Selected Date Schedule Timeline & Tasks */}
          <div className="calendar-side-panel">
            <div className="calendar-side-panel-header">
              <div>
                <h3 className="ms-side-title">
                  <CalendarIcon size={18} color="var(--primary-color)" />
                  {formatDate(selectedDate, { month: 'short', day: 'numeric' })} Tasks
                </h3>
                <span className="ms-side-subtitle">
                  {selectedDateStats.total} {selectedDateStats.total === 1 ? 'task' : 'tasks'} total
                </span>
              </div>

              <div className="ms-side-actions">
                {/* View toggle */}
                <div className="ms-side-view-switcher">
                  <button
                    type="button"
                    className={`btn btn-sm ms-side-view-btn ${dateScheduleView === 'timeline' ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setDateScheduleView('timeline')}
                    title="Daily Schedule Timeline"
                  >
                    Timeline
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ms-side-view-btn ${dateScheduleView === 'cards' ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setDateScheduleView('cards')}
                    title="Grid of Cards"
                  >
                    Cards
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ms-side-view-btn ${dateScheduleView === 'list' ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => setDateScheduleView('list')}
                    title="Compact Row List"
                  >
                    List
                  </button>
                </div>

                <button
                  type="button"
                  className="btn btn-primary btn-sm ms-side-add-btn"
                  onClick={() => openModal('task', { date: selectedDate })}
                >
                  <Plus size={13} /> Add
                </button>
              </div>
            </div>

            <div className="calendar-side-panel-body ms-side-panel-body">
              {dateScheduleView === 'timeline' ? (
                <DailyScheduleTimeline
                  date={selectedDate}
                  compact={true}
                  showHeader={false}
                  includeEvents={false}
                  onAddTask={() => openModal('task', { date: selectedDate })}
                  emptyMessage={`No tasks scheduled for ${formatDate(selectedDate, { month: 'short', day: 'numeric' })}.`}
                />
              ) : selectedDateTasks.length === 0 ? (
                <div className="ms-side-empty">
                  No tasks on this date.
                </div>
              ) : dateScheduleView === 'cards' ? (
                <div className="ms-side-cards-grid">
                  {selectedDateTasks.map((t) => (
                    <TaskItem key={t.id} task={t} asCard={true} />
                  ))}
                </div>
              ) : (
                <div className="ms-task-list">
                  {selectedDateTasks.map((t) => (
                    <TaskItem key={t.id} task={t} compact={true} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
