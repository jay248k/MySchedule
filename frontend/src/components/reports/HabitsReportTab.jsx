import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Flame,
  Trophy,
  Target,
  CheckCircle2,
  Calendar,
  Sparkles,
  ArrowRight,
  Clock,
  Activity,
  Layers,
} from 'lucide-react';
import { api } from '../../services/api';
import { ExcelReportTable } from './ExcelReportTable';
import '../../styles/components/habits-report-tab.css';

export function HabitsReportTab() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState(null);

  const fetchReport = async () => {
    try {
      setLoading(true);
      const res = await api.getHabitsReport();
      if (res?.data) {
        setReportData(res.data);
      }
    } catch (err) {
      console.warn('Failed to load habits report:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const summary = reportData?.summary || {};
  const habitsList = reportData?.habits || [];
  const categoriesList = reportData?.categories || [];

  const summaryCards = [
    {
      title: 'Active Habits',
      value: summary.totalHabits || 0,
      icon: Target,
      color: '#3B82F6',
      subtitle: 'Configured routines',
    },
    {
      title: 'Current Max Streak',
      value: `${summary.maxCurrentStreak || 0}d`,
      icon: Flame,
      color: '#10B981',
      subtitle: 'Unbroken daily streak',
    },
    {
      title: 'All-Time Best Streak',
      value: `${summary.maxBestStreak || 0}d`,
      icon: Trophy,
      color: '#F59E0B',
      subtitle: 'Personal record',
    },
    {
      title: 'Monthly Compliance',
      value: `${summary.overallMonthlyCompliance || 0}%`,
      icon: Activity,
      color: '#8B5CF6',
      subtitle: 'All habits adherence rate',
    },
    {
      title: 'Month Check-Ins',
      value: summary.totalCheckinsThisMonth || 0,
      icon: CheckCircle2,
      color: '#06B6D4',
      subtitle: 'Total completed days',
    },
  ];

  const columns = [
    {
      key: 'name',
      label: 'Habit Name',
      sortable: true,
      render: (val, row) => (
        <div className="habits-rep-name-cell">
          <div
            className="habits-rep-dot"
            style={{ '--habit-color': row.color || '#10B981' }}
          />
          <span className="habits-rep-name-text">{val}</span>
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      render: (val, row) => (
        <span
          className="habits-rep-category-badge"
          style={{
            '--habit-bg': `${row.color || '#10B981'}1A`,
            '--habit-color': row.color || '#10B981',
          }}
        >
          {val || 'Discipline'}
        </span>
      ),
    },
    {
      key: 'targetTime',
      label: 'Target Time',
      sortable: true,
      render: (val) => (
        val ? (
          <span className="habits-rep-time">
            <Clock size={12} /> {val}
          </span>
        ) : (
          <span className="habits-rep-anytime">Anytime</span>
        )
      ),
    },
    {
      key: 'currentStreak',
      label: 'Current Streak',
      sortable: true,
      render: (val) => (
        <span className="habits-rep-streak-current">
          <Flame size={14} /> {val} {val === 1 ? 'day' : 'days'}
        </span>
      ),
    },
    {
      key: 'longestStreak',
      label: 'Best Streak',
      sortable: true,
      render: (val) => (
        <span className="habits-rep-streak-best">
          <Trophy size={14} /> {val} {val === 1 ? 'day' : 'days'}
        </span>
      ),
    },
    {
      key: 'thisMonthCompleted',
      label: 'Month Check-Ins',
      sortable: true,
      render: (val) => (
        <span className="habits-rep-checkins">
          {val} days
        </span>
      ),
    },
    {
      key: 'monthlyRate',
      label: 'Monthly Compliance %',
      sortable: true,
      render: (val, row) => (
        <div className="habits-rep-compliance-wrap">
          <div className="habits-rep-progress-track">
            <div
              className="habits-rep-progress-fill"
              style={{
                width: `${Math.min(100, val || 0)}%`,
                backgroundColor: row.color || '#10B981',
              }}
            />
          </div>
          <span className="habits-rep-compliance-val">
            {val || 0}%
          </span>
        </div>
      ),
    },
    {
      key: 'isCompletedToday',
      label: 'Status Today',
      sortable: true,
      render: (val) => (
        val ? (
          <span className="habits-rep-status-badge habits-rep-status-badge--done">
            ✓ Done Today
          </span>
        ) : (
          <span className="habits-rep-status-badge habits-rep-status-badge--pending">
            Pending
          </span>
        )
      ),
    },
  ];

  if (loading) {
    return (
      <div className="habits-rep-loading">
        <Sparkles size={28} color="#10B981" className="mx-auto mb-2 animate-spin" />
        <div>Computing habits performance metrics and compliance history...</div>
      </div>
    );
  }

  return (
    <div className="habits-rep-container">
      {/* Category Performance Cards */}
      {categoriesList.length > 0 && (
        <div className="habits-rep-categories-grid">
          {categoriesList.map((cat) => (
            <div
              key={cat.category}
              className="card habits-rep-cat-card"
            >
              <div>
                <span className="habits-rep-cat-label">
                  Category
                </span>
                <div className="habits-rep-cat-name">
                  {cat.category}
                </div>
              </div>
              <div className="habits-rep-cat-right">
                <div className="habits-rep-cat-count">
                  {cat.totalCheckins}
                </div>
                <span className="habits-rep-cat-sub">
                  {cat.totalHabits} {cat.totalHabits === 1 ? 'habit' : 'habits'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Excel Data Grid */}
      <ExcelReportTable
        title="Habits & Daily Disciplines Report"
        subtitle="Full compliance audit, active streak analytics, and daily adherence records"
        summaryCards={summaryCards}
        columns={columns}
        data={habitsList}
        defaultSortKey="currentStreak"
        exportFileName="MySchedule_Habits_Report"
        sheetName="HabitsReport"
      />

      {/* Action banner to view individual calendars */}
      <div className="card habits-rep-banner">
        <div className="habits-rep-banner-left">
          <Flame size={20} color="#10B981" />
          <div>
            <div className="habits-rep-banner-title">
              Looking for individual habit calendars and check-in grids?
            </div>
            <div className="habits-rep-banner-sub">
              View and toggle individual month calendars for each habit directly on the Habits Dashboard.
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/habits')}
          className="btn btn-primary btn-sm habits-rep-banner-btn"
        >
          Open Habits Dashboard <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}
export default HabitsReportTab;

