import React, { useState, useEffect, useMemo } from 'react';
import { Smartphone, Clock, AlertTriangle, CheckCircle2, Layers } from 'lucide-react';
import { api } from '../../services/api';
import { ExcelReportTable } from './ExcelReportTable';
import '../../styles/components/screen-time-report-tab.css';

const formatDuration = (mins) => {
  const m = Math.max(0, Number(mins) || 0);
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
};

export function ScreenTimeReportTab() {
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState([]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    api
      .getDailyScreenTimes()
      .then((res) => {
        if (mounted && Array.isArray(res?.data)) {
          setEntries(res.data);
        }
      })
      .catch((err) => console.warn('Failed to load screen time report:', err))
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const tableData = useMemo(() => {
    return entries.map((e) => {
      const apps = Array.isArray(e.apps) ? e.apps : [];
      const appsBreakdown = apps.length > 0
        ? apps
            .map((a) => {
              const over = a.isExceeded && a.exceededMinutes > 0 ? ` · +${a.exceededMinutes}m over` : '';
              return `${a.appName} (${formatDuration(a.spentMinutes)}${over})`;
            })
            .join(', ')
        : '—';
      const limitText = e.targetLimitMinutes
        ? e.isOverLimit
          ? `Exceeded (+${e.exceededMinutes}m)`
          : `Within ${formatDuration(e.targetLimitMinutes)}`
        : 'No Limit';
      return {
        id: e.id || e.date,
        date: e.date,
        totalFormatted: formatDuration(e.totalMinutes),
        appsCount: apps.length,
        appsBreakdown,
        limitStatus: limitText,
        isOverLimit: Boolean(e.isOverLimit),
        notes: e.notes || '—',
      };
    });
  }, [entries]);

  const summaryCards = useMemo(() => {
    const totalDays = entries.length;
    const totalMins = entries.reduce((acc, e) => acc + (Number(e.totalMinutes) || 0), 0);
    const avgMins = totalDays > 0 ? Math.round(totalMins / totalDays) : 0;
    const overLimitDays = entries.filter((e) => e.isOverLimit).length;
    const totalApps = entries.reduce((acc, e) => acc + (Array.isArray(e.apps) ? e.apps.length : 0), 0);

    return [
      { label: 'Days Logged', value: totalDays, color: '#EC4899', subtext: 'Tracked daily totals' },
      { label: 'Total Screen Time', value: formatDuration(totalMins), color: '#8B5CF6', subtext: 'Cumulative logged time' },
      { label: 'Daily Average', value: formatDuration(avgMins), color: '#10B981', subtext: 'Average per logged day' },
      { label: 'Days Over Limit', value: overLimitDays, color: '#EF4444', subtext: 'Exceeded daily target' },
      { label: 'App Breakdowns', value: totalApps, color: '#3B82F6', subtext: 'Individual app logs' },
    ];
  }, [entries]);

  const columns = useMemo(() => [
    { key: 'date', label: 'Date', sortable: true },
    { key: 'totalFormatted', label: 'Total Time', sortable: true },
    { key: 'appsCount', label: 'Apps', sortable: true },
    { key: 'appsBreakdown', label: 'App Breakdown', sortable: false },
    { key: 'limitStatus', label: 'Limit Status', sortable: true },
    { key: 'notes', label: 'Notes', sortable: false },
  ], []);

  if (loading && entries.length === 0) {
    return (
      <div className="card st-report-loading">
        Loading Mobile Screen Time Report...
      </div>
    );
  }

  return (
    <ExcelReportTable
      title="Mobile Screen Time Report"
      subtitle="Daily screen time totals, app breakdowns, and target limit compliance"
      summaryCards={summaryCards}
      columns={columns}
      data={tableData}
      defaultSortKey="date"
      exportFileName="MySchedule_Screen_Time_Report"
      sheetName="ScreenTime"
    />
  );
}

