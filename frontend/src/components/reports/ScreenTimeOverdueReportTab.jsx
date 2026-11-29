import React, { useState, useEffect, useMemo } from 'react';
import { AlertTriangle, Clock, Smartphone, Layers, TrendingUp } from 'lucide-react';
import { api } from '../../services/api';
import { ExcelReportTable } from './ExcelReportTable';

const formatDuration = (mins) => {
  const m = Math.max(0, Number(mins) || 0);
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
};

export function ScreenTimeOverdueReportTab() {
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
      .catch((err) => console.warn('Failed to load screen time overdue report:', err))
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const overdueRows = useMemo(() => {
    const rows = [];
    (entries || []).forEach((e) => {
      if (e.isOverLimit && Number(e.exceededMinutes) > 0) {
        rows.push({
          id: `day-${e.id || e.date}`,
          date: e.date,
          scope: 'Daily Total',
          appName: 'Total Screen Time',
          spentMinutes: Number(e.totalMinutes) || 0,
          spentFormatted: formatDuration(e.totalMinutes),
          limitFormatted: formatDuration(e.targetLimitMinutes),
          overdueMinutes: Number(e.exceededMinutes) || 0,
          overdueFormatted: `+${formatDuration(e.exceededMinutes)}`,
          notes: e.notes || '—',
        });
      }
      const apps = Array.isArray(e.apps) ? e.apps : [];
      apps.forEach((a) => {
        if (a.isExceeded && Number(a.exceededMinutes) > 0) {
          rows.push({
            id: `app-${a.id || `${e.date}-${a.appName}`}`,
            date: e.date,
            scope: 'App Limit',
            appName: a.appName || 'App',
            spentMinutes: Number(a.spentMinutes) || 0,
            spentFormatted: formatDuration(a.spentMinutes),
            limitFormatted: formatDuration(a.targetLimitMinutes),
            overdueMinutes: Number(a.exceededMinutes) || 0,
            overdueFormatted: `+${formatDuration(a.exceededMinutes)}`,
            notes: a.notes || e.notes || '—',
          });
        }
      });
    });
    return rows.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.overdueMinutes - a.overdueMinutes);
  }, [entries]);

  const summaryCards = useMemo(() => {
    const totalOverdueMins = overdueRows.reduce((acc, r) => acc + r.overdueMinutes, 0);
    const appBreaches = overdueRows.filter((r) => r.scope === 'App Limit');
    const dayBreaches = overdueRows.filter((r) => r.scope === 'Daily Total');

    const byApp = {};
    appBreaches.forEach((r) => {
      byApp[r.appName] = (byApp[r.appName] || 0) + r.overdueMinutes;
    });
    const topEntry = Object.entries(byApp).sort((a, b) => b[1] - a[1])[0];

    return [
      { label: 'Overdue Events', value: overdueRows.length, color: '#EF4444', subtext: 'Total limit breaches' },
      { label: 'Total Overdue Time', value: formatDuration(totalOverdueMins), color: '#F97316', subtext: 'Cumulative over-limit time' },
      { label: 'App Overdues', value: appBreaches.length, color: '#EC4899', subtext: 'App limits exceeded' },
      { label: 'Daily Total Overdues', value: dayBreaches.length, color: '#8B5CF6', subtext: 'Daily targets exceeded' },
      {
        label: 'Top Overdue App',
        value: topEntry ? `${topEntry[0]} (+${formatDuration(topEntry[1])})` : 'None',
        color: '#EF4444',
        subtext: 'Highest excess duration',
      },
    ];
  }, [overdueRows]);

  const columns = useMemo(() => [
    { key: 'date', label: 'Date', sortable: true },
    { key: 'scope', label: 'Type', sortable: true },
    { key: 'appName', label: 'App / Target', sortable: true },
    { key: 'spentFormatted', label: 'Used Time', sortable: true },
    { key: 'limitFormatted', label: 'Limit', sortable: true },
    {
      key: 'overdueFormatted',
      label: 'Overdue Gap',
      sortable: true,
      render: (val) => (
        <span style={{ color: '#EF4444', fontWeight: 700 }}>{val}</span>
      ),
    },
    { key: 'notes', label: 'Notes', sortable: false },
  ], []);

  if (loading && entries.length === 0) {
    return (
      <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading Screen Time Overdue Report...
      </div>
    );
  }

  return (
    <ExcelReportTable
      title="Screen Time Overdue Report"
      subtitle="All app-level and daily screen time limit breaches with exact overdue gaps"
      summaryCards={summaryCards}
      columns={columns}
      data={overdueRows}
      defaultSortKey="date"
      exportFileName="MySchedule_Screen_Time_Overdue_Report"
      sheetName="ScreenTimeOverdue"
    />
  );
}

