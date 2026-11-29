import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  CheckCircle2,
  CircleCheckBig,
  Timer,
  Clock,
  CircleAlert,
  AlertCircle,
  CalendarCheck2,
  ListTodo,
  Sun,
  Sunset,
  Moon,
  Calendar as CalendarIcon,
  List,
  UploadCloud,
  Wand2,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getTodayDateString,
  formatDate,
  parseDate,
} from '../utils/dateUtils';
import { calculateTaskStats } from '../utils/statistics';
import { groupTasksByPeriod, filterAndSortTasks } from '../utils/taskUtils';
import { SmartRescheduleModal } from '../components/tasks/SmartRescheduleModal';
import { TaskItem } from '../components/tasks/TaskItem';
import { EmptyState } from '../components/common/EmptyState';
import { DayGoogleCalendar } from '../components/tasks/DayGoogleCalendar';
import { CustomSelect } from '../components/common/CustomSelect';
import '../styles/pages/todays-tasks.css';

export function TodaysTasks() {
  const { tasks, categories, events, openModal, selectedDate, setSelectedDate } = useApp();

  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' (Google Calendar style) or 'list'
  const [statusFilter, setStatusFilter] = useState('all'); // all, pending, completed, overdue
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedPriority, setSelectedPriority] = useState('all');
  const [sortBy, setSortBy] = useState('time'); // time, priority, created
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);

  const overdueCount = tasks.filter(
    (t) => t.date < getTodayDateString() && t.status !== 'completed'
  ).length;

  // Navigate to previous or next day
  const changeDay = (offset) => {
    const current = parseDate(selectedDate);
    current.setDate(current.getDate() + offset);
    const y = current.getFullYear();
    const m = String(current.getMonth() + 1).padStart(2, '0');
    const d = String(current.getDate()).padStart(2, '0');
    setSelectedDate(`${y}-${m}-${d}`);
  };

  const jumpToToday = () => {
    setSelectedDate(getTodayDateString());
  };

  // Day specific tasks
  const dayTasks = tasks.filter((t) => t.date === selectedDate);
  const dayStats = calculateTaskStats(dayTasks);

  // Filtered and sorted tasks for the list & calendar
  const filteredTasks = filterAndSortTasks(dayTasks, {
    statusFilter,
    searchQuery,
    categoryId: selectedCategory,
    priority: selectedPriority,
    sortBy,
  });

  // Group by periods (Morning, Afternoon, Evening) for list view
  const groupedTasks = groupTasksByPeriod(filteredTasks);

  const isToday = selectedDate === getTodayDateString();

  return (
    <div className="todays-tasks-page">
      {/* 1. Header with Day Controls, Google Calendar View Toggle & Add Button */}
      <div className="card todays-tasks-header">
        <div>
          <div className="todays-tasks-title-row">
            <h1 className="todays-tasks-title">
              {isToday ? "Today's Schedule & Tasks" : "Day's Schedule & Tasks"}
            </h1>
            {isToday && (
              <span className="badge badge-primary todays-tasks-today-badge">
                Today
              </span>
            )}
          </div>
          <span className="todays-tasks-date-label">
            {formatDate(selectedDate, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </span>
        </div>

        {/* Date Switcher & View Mode Controls */}
        <div className="todays-tasks-controls">
          {/* Day Navigation Buttons */}
          <div className="todays-tasks-day-nav">
            <button
              type="button"
              className="btn-icon todays-tasks-nav-icon-btn"
              onClick={() => changeDay(-1)}
              title="Previous Day"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm todays-tasks-today-btn"
              onClick={jumpToToday}
            >
              Today
            </button>
            <button
              type="button"
              className="btn-icon todays-tasks-nav-icon-btn"
              onClick={() => changeDay(1)}
              title="Next Day"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          {/* Date Picker */}
          <input
            type="date"
            className="form-input todays-tasks-date-input"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />

          {/* Google Calendar vs List View Toggle */}
          <div className="todays-tasks-view-toggle">
            <button
              type="button"
              className={`btn btn-sm todays-tasks-view-btn ${viewMode === 'calendar' ? 'btn-primary todays-tasks-view-btn--active' : 'btn-ghost'}`}
              onClick={() => setViewMode('calendar')}
              title="Google Calendar Day Grid View"
            >
              <CalendarIcon size={13} />
              <span>Day Calendar</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm todays-tasks-view-btn ${viewMode === 'list' ? 'btn-primary todays-tasks-view-btn--active' : 'btn-ghost'}`}
              onClick={() => setViewMode('list')}
              title="Grouped List View"
            >
              <List size={13} />
              <span>List View</span>
            </button>
          </div>

          <div className="todays-tasks-action-group">
            <button
              type="button"
              className="btn btn-secondary btn-sm todays-tasks-bulk-btn"
              onClick={() => openModal('bulk-import', { type: 'tasks' })}
              id="btn-bulk-import-tasks"
            >
              <UploadCloud size={14} />
              <span>Bulk Import</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm todays-tasks-add-btn"
              onClick={() => openModal('task', { date: selectedDate })}
              id="btn-add-today-task"
            >
              <Plus size={14} />
              <span>Add Task</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Summary Metric Cards */}
      <div className="todays-tasks-stats-grid">
        <div className="card todays-tasks-stat-card">
          <div className="todays-tasks-stat-icon todays-tasks-stat-icon--total">
            <CalendarCheck2 size={18} strokeWidth={2.2} />
          </div>
          <div>
            <div className="todays-tasks-stat-label">Total Tasks</div>
            <div className="todays-tasks-stat-value">{dayStats.total}</div>
          </div>
        </div>

        <div className="card todays-tasks-stat-card">
          <div className="todays-tasks-stat-icon todays-tasks-stat-icon--completed">
            <CircleCheckBig size={18} strokeWidth={2.3} />
          </div>
          <div>
            <div className="todays-tasks-stat-label">Completed</div>
            <div className="todays-tasks-stat-value todays-tasks-stat-value--completed">{dayStats.completed}</div>
          </div>
        </div>

        <div className="card todays-tasks-stat-card">
          <div className="todays-tasks-stat-icon todays-tasks-stat-icon--pending">
            <Timer size={18} strokeWidth={2.2} />
          </div>
          <div>
            <div className="todays-tasks-stat-label">Pending</div>
            <div className="todays-tasks-stat-value todays-tasks-stat-value--pending">{dayStats.pending}</div>
          </div>
        </div>

        <div className="card todays-tasks-stat-card">
          <div className="todays-tasks-stat-icon todays-tasks-stat-icon--overdue">
            <CircleAlert size={18} strokeWidth={2.2} />
          </div>
          <div>
            <div className="todays-tasks-stat-label">Overdue</div>
            <div className="todays-tasks-stat-value todays-tasks-stat-value--overdue">{dayStats.overdue}</div>
          </div>
        </div>
      </div>

      {/* 3. Filters & Search Bar */}
      <div className="card todays-tasks-filters-card">
        {/* Status Filter Tabs with Counts */}
        <div className="todays-tasks-status-tabs">
          {[
            { id: 'all', label: 'All Tasks', count: dayStats.total },
            { id: 'pending', label: 'Pending', count: dayStats.pending },
            { id: 'completed', label: 'Completed', count: dayStats.completed },
            { id: 'overdue', label: 'Overdue', count: dayStats.overdue },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setStatusFilter(tab.id)}
              >
                <span>{tab.label}</span>
                <span className={`todays-tasks-tab-count ${active ? 'todays-tasks-tab-count--active' : ''}`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filter controls row: Search, Category, Priority, Sort */}
        <div className="todays-tasks-filter-row">
          {/* Search Input */}
          <div className="todays-tasks-search-wrap">
            <Search size={15} className="todays-tasks-search-icon" />
            <input
              type="text"
              className="form-input todays-tasks-search-input"
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Category Filter */}
          <CustomSelect
            value={selectedCategory}
            onChange={(val) => setSelectedCategory(val)}
            options={[
              { value: 'all', label: 'All Categories' },
              ...categories.map((c) => ({
                value: c.id,
                label: c.name,
                color: c.color,
              })),
            ]}
            placeholder="All Categories"
            searchPlaceholder="Search categories..."
            showSearch={categories.length > 5}
          />

          {/* Priority Filter */}
          <CustomSelect
            value={selectedPriority}
            onChange={(val) => setSelectedPriority(val)}
            options={[
              { value: 'all', label: 'All Priorities' },
              { value: 'high', label: '🔴 High Priority' },
              { value: 'medium', label: '🟡 Medium Priority' },
              { value: 'low', label: '🟢 Low Priority' },
            ]}
            placeholder="All Priorities"
            showSearch={false}
          />

          {/* Sort By */}
          <CustomSelect
            value={sortBy}
            onChange={(val) => setSortBy(val)}
            options={[
              { value: 'time', label: '⏰ Sort: Scheduled Time' },
              { value: 'priority', label: '🚩 Sort: Priority' },
              { value: 'created', label: '📅 Sort: Creation Date' },
            ]}
            placeholder="Sort By"
            showSearch={false}
          />
        </div>
      </div>

      {/* 4. Main Body: Google Calendar Day Grid (Default) vs Grouped List View */}
      {viewMode === 'calendar' ? (
        <DayGoogleCalendar
          selectedDate={selectedDate}
          tasks={filteredTasks}
          categories={categories}
          events={events}
        />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          title="No tasks found for this day"
          description="There are no tasks matching your selected filters. Create a new task or adjust the filters above."
          actionLabel="Add Task"
          onAction={() => openModal('task', { date: selectedDate })}
        />
      ) : (
        <div className="todays-tasks-periods">
          {/* Morning Section */}
          {groupedTasks.morning.length > 0 && (
            <div className="todays-tasks-period-group">
              <div className="todays-tasks-period-header todays-tasks-period-header--morning">
                <Sun size={18} />
                <span>Morning ({groupedTasks.morning.length})</span>
              </div>
              <div className="todays-tasks-period-list">
                {groupedTasks.morning.map((task) => (
                  <TaskItem key={task.id} task={task} />
                ))}
              </div>
            </div>
          )}

          {/* Afternoon Section */}
          {groupedTasks.afternoon.length > 0 && (
            <div className="todays-tasks-period-group">
              <div className="todays-tasks-period-header todays-tasks-period-header--afternoon">
                <Sunset size={18} />
                <span>Afternoon ({groupedTasks.afternoon.length})</span>
              </div>
              <div className="todays-tasks-period-list">
                {groupedTasks.afternoon.map((task) => (
                  <TaskItem key={task.id} task={task} />
                ))}
              </div>
            </div>
          )}

          {/* Evening Section */}
          {groupedTasks.evening.length > 0 && (
            <div className="todays-tasks-period-group">
              <div className="todays-tasks-period-header todays-tasks-period-header--evening">
                <Moon size={18} />
                <span>Evening ({groupedTasks.evening.length})</span>
              </div>
              <div className="todays-tasks-period-list">
                {groupedTasks.evening.map((task) => (
                  <TaskItem key={task.id} task={task} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Smart Schedule Auto-Balancing Modal */}
      <SmartRescheduleModal
        isOpen={isRescheduleOpen}
        onClose={() => setIsRescheduleOpen(false)}
      />
    </div>
  );
}
