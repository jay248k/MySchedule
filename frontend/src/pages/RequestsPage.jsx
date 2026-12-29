import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { formatTime } from '../utils/dateUtils';
import {
  FileText,
  PlusCircle,
  Check,
  Calendar,
  X,
  Search,
  Filter,
  Clock,
  AlertCircle,
  AlertTriangle,
  RotateCcw,
  ArrowRight,
  CheckCircle2,
  Trash2,
  HelpCircle,
} from 'lucide-react';
import SubmitRequestModal from '../components/requests/SubmitRequestModal';
import CancelRemarksModal from '../components/requests/CancelRemarksModal';
import RescheduleRequestModal from '../components/requests/RescheduleRequestModal';
import '../styles/pages/requests.css';

export default function RequestsPage() {
  const [searchParams] = useSearchParams();
  const { requests, completeWorkRequest, rescheduleWorkRequest, cancelWorkRequest, deleteWorkRequest } = useApp();

  useEffect(() => {
    const reqId = searchParams.get('request');
    if (reqId && requests && requests.length > 0) {
      const el = document.getElementById(`request-card-${reqId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.style.transition = 'all 0.3s ease';
        el.style.boxShadow = '0 0 0 3px var(--primary-color)';
        setTimeout(() => {
          el.style.boxShadow = '';
        }, 3000);
      }
    }
  }, [searchParams, requests]);

  const [activeTab, setActiveTab] = useState('rescheduled'); // 'all' | 'pending' | 'completed' | 'rescheduled' | 'cancelled'
  const [searchQuery, setSearchQuery] = useState('');
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [cancellingRequest, setCancellingRequest] = useState(null);
  const [reschedulingRequest, setReschedulingRequest] = useState(null);

  const allRequests = requests || [];

  // KPIs
  const pendingCount = allRequests.filter((r) => r.status === 'pending').length;
  const completedCount = allRequests.filter((r) => r.status === 'completed').length;
  const rescheduledCount = allRequests.filter((r) => r.status === 'rescheduled').length;
  const cancelledCount = allRequests.filter((r) => r.status === 'cancelled').length;

  // Filter & Search
  const filteredRequests = allRequests.filter((req) => {
    if (activeTab !== 'all' && req.status !== activeTab) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (req.title || '').toLowerCase().includes(q);
      const matchReason = (req.reason || '').toLowerCase().includes(q);
      const matchRemarks = (req.actionRemarks || '').toLowerCase().includes(q);
      const matchDate = (req.date || '').toLowerCase().includes(q);
      return matchTitle || matchReason || matchRemarks || matchDate;
    }
    return true;
  });

  const handleMarkComplete = (id) => {
    completeWorkRequest(id);
  };

  const handleConfirmCancel = (remarks) => {
    if (cancellingRequest) {
      cancelWorkRequest(cancellingRequest.id, remarks);
      setCancellingRequest(null);
    }
  };

  const handleConfirmReschedule = ({ date, startTime, endTime, remarks }) => {
    if (reschedulingRequest) {
      rescheduleWorkRequest(reschedulingRequest.id, { date, startTime, endTime, remarks });
      setReschedulingRequest(null);
    }
  };

  return (
    <div className="requests-page-container">
      {/* Header */}
      <div className="requests-header">
        <div>
          <div className="flex items-center gap-2">
            <div className="requests-header-icon-box">
              <FileText size={22} />
            </div>
            <div>
              <h1 className="requests-header-title">
                Work & Missed Work Requests
              </h1>
              <p className="requests-header-sub">
                Complete records of all past and current requests with mandatory reasons and action audit logs
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={() => setIsSubmitModalOpen(true)}
          className="requests-btn-submit"
        >
          <PlusCircle size={18} /> Submit Missed Work Request
        </button>
      </div>

      {/* KPI Cards (All 5 in One Line & Compact Design) */}
      <div className="requests-kpi-grid">
        {/* Total */}
        <div
          onClick={() => setActiveTab('all')}
          className={`requests-kpi-card card ${activeTab === 'all' ? 'is-active-all' : ''}`}
        >
          <div className="requests-kpi-title-row">
            <span className="requests-kpi-label text-secondary">
              Total Requests
            </span>
            <FileText size={13} color="var(--accent-primary, #1769FF)" className="shrink-0" />
          </div>
          <div className="requests-kpi-value text-primary">
            {allRequests.length}
          </div>
        </div>

        {/* Pending */}
        <div
          onClick={() => setActiveTab('pending')}
          className={`requests-kpi-card card ${activeTab === 'pending' ? 'is-active-pending' : ''}`}
        >
          <div className="requests-kpi-title-row">
            <span className="requests-kpi-label text-amber-500">
              Pending Action
            </span>
            <Clock size={13} color="#F59E0B" className="shrink-0" />
          </div>
          <div className="requests-kpi-value text-amber-500">
            {pendingCount}
          </div>
        </div>

        {/* Completed */}
        <div
          onClick={() => setActiveTab('completed')}
          className={`requests-kpi-card card ${activeTab === 'completed' ? 'is-active-completed' : ''}`}
        >
          <div className="requests-kpi-title-row">
            <span className="requests-kpi-label text-emerald-500">
              Completed
            </span>
            <CheckCircle2 size={13} color="#10B981" className="shrink-0" />
          </div>
          <div className="requests-kpi-value text-emerald-500">
            {completedCount}
          </div>
        </div>

        {/* Rescheduled */}
        <div
          onClick={() => setActiveTab('rescheduled')}
          className={`requests-kpi-card card ${activeTab === 'rescheduled' ? 'is-active-rescheduled' : ''}`}
        >
          <div className="requests-kpi-title-row">
            <span className="requests-kpi-label text-blue-500">
              Rescheduled
            </span>
            <RotateCcw size={13} color="#3B82F6" className="shrink-0" />
          </div>
          <div className="requests-kpi-value text-blue-500">
            {rescheduledCount}
          </div>
        </div>

        {/* Cancelled */}
        <div
          onClick={() => setActiveTab('cancelled')}
          className={`requests-kpi-card card ${activeTab === 'cancelled' ? 'is-active-cancelled' : ''}`}
        >
          <div className="requests-kpi-title-row">
            <span className="requests-kpi-label text-red-500">
              Cancelled
            </span>
            <AlertCircle size={13} color="#EF4444" className="shrink-0" />
          </div>
          <div className="requests-kpi-value text-red-500">
            {cancelledCount}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="requests-filter-bar card">
        {/* Status Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `All (${allRequests.length})` },
            { id: 'pending', label: `Pending (${pendingCount})` },
            { id: 'completed', label: `Completed (${completedCount})` },
            { id: 'rescheduled', label: `Rescheduled (${rescheduledCount})` },
            { id: 'cancelled', label: `Cancelled (${cancelledCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`requests-filter-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="requests-search-box">
          <Search size={15} color="var(--text-secondary)" className="requests-search-icon" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, reason, remarks, date..."
            className="requests-search-input"
          />
        </div>
      </div>

      {/* Requests Grid: Compact multi-column grid, no full-width stretching or empty dead spaces */}
      <div
        className={`requests-grid ${filteredRequests.length === 0 ? 'requests-grid--empty' : 'requests-grid--populated'}`}
      >
        {filteredRequests.length === 0 ? (
          <div className="card p-8 text-center shadow-sm">
            <CheckCircle2 size={40} color="#10B981" className="mx-auto mb-3" />
            <h3 className="m-0 mb-1 text-base text-primary font-extrabold">
              No requests matching your criteria
            </h3>
            <p className="m-0 text-sm text-secondary">
              {activeTab === 'pending'
                ? 'All work requests have been resolved!'
                : 'No missed work request records found.'}
            </p>
            <button
              onClick={() => setIsSubmitModalOpen(true)}
              className="btn btn-primary btn-sm mt-3 inline-flex items-center gap-1"
            >
              <PlusCircle size={14} /> Submit New Request
            </button>
          </div>
        ) : (
          filteredRequests.map((req) => {
            const isPending = req.status === 'pending';
            const isCompleted = req.status === 'completed';
            const isCancelled = req.status === 'cancelled';
            const isRescheduled = req.status === 'rescheduled';

            return (
              <div
                key={req.id}
                id={`request-card-${req.id}`}
                className={`requests-card-item card ${
                  isPending ? 'status-pending' : isCompleted ? 'status-completed' : isCancelled ? 'status-cancelled' : 'status-rescheduled'
                }`}
              >
                {/* Header: Icon + Title + Pill Status Badge & Actions */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        background: isPending
                          ? 'rgba(245, 158, 11, 0.14)'
                          : isCompleted
                          ? 'rgba(16, 185, 129, 0.14)'
                          : isCancelled
                          ? 'rgba(239, 68, 68, 0.14)'
                          : 'rgba(59, 130, 246, 0.14)',
                        color: isPending
                          ? '#D97706'
                          : isCompleted
                          ? '#059669'
                          : isCancelled
                          ? '#DC2626'
                          : '#2563EB',
                      }}
                    >
                      {isRescheduled ? (
                        <RotateCcw size={14} />
                      ) : isCompleted ? (
                        <CheckCircle2 size={14} />
                      ) : isCancelled ? (
                        <X size={14} />
                      ) : (
                        <Clock size={14} />
                      )}
                    </div>
                    <h3 className="m-0 text-sm font-extrabold text-primary truncate" title={req.title}>
                      {req.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 uppercase ${
                        isPending
                          ? 'requests-status-badge--pending'
                          : isCompleted
                          ? 'requests-status-badge--completed'
                          : isCancelled
                          ? 'requests-status-badge--cancelled'
                          : 'requests-status-badge--rescheduled'
                      }`}
                      style={{ borderRadius: 999, fontSize: '0.66rem', letterSpacing: '0.04em' }}
                    >
                      {req.status}
                    </span>

                    {!isPending && (
                      <button
                        onClick={() => deleteWorkRequest(req.id)}
                        title="Delete request"
                        className="btn-icon p-1 text-secondary opacity-60 hover:opacity-100"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Metadata (Connected From -> To Shift Timeline for Rescheduled) */}
                {isRescheduled ? (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: 'var(--page-bg)',
                      border: '1px solid var(--border-color)',
                      fontSize: '0.75rem',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.64rem', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 3 }}>
                        From
                      </div>
                      <div className="flex items-center gap-1 text-secondary" style={{ fontWeight: 600 }}>
                        <Calendar size={11} />
                        <span>{req.date}</span>
                      </div>
                      {(req.startTime || req.endTime) && (
                        <div className="text-secondary mt-0.5" style={{ fontSize: '0.72rem', textDecoration: 'line-through', opacity: 0.75 }}>
                          {req.startTime ? formatTime(req.startTime, true) : ''}
                          {req.endTime ? ` – ${formatTime(req.endTime, true)}` : ''}
                        </div>
                      )}
                    </div>

                    <div
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        background: 'rgba(59, 130, 246, 0.14)',
                        color: '#2563EB',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <ArrowRight size={13} strokeWidth={2.5} />
                    </div>

                    <div style={{ minWidth: 0, flex: 1, textAlign: 'right' }}>
                      <div style={{ color: '#2563EB', fontWeight: 800, fontSize: '0.64rem', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 3 }}>
                        Rescheduled To
                      </div>
                      <div className="flex items-center justify-end gap-1 text-primary" style={{ fontWeight: 700 }}>
                        <Calendar size={11} color="#3B82F6" />
                        <span>{req.rescheduledDate || req.date}</span>
                      </div>
                      {(req.rescheduledStartTime || req.rescheduledEndTime) && (
                        <div className="mt-0.5" style={{ fontSize: '0.73rem', fontWeight: 700, color: '#2563EB' }}>
                          {req.rescheduledStartTime ? formatTime(req.rescheduledStartTime, true) : ''}
                          {req.rescheduledEndTime ? ` – ${formatTime(req.rescheduledEndTime, true)}` : ''}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-secondary">
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={12} color="var(--primary-color)" />
                      <strong>{req.date}</strong>
                    </span>
                    {(req.startTime || req.endTime) && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} color="#38BDF8" />
                        <span>
                          {req.startTime ? formatTime(req.startTime, true) : ''}
                          {req.endTime ? ` – ${formatTime(req.endTime, true)}` : ''}
                        </span>
                      </span>
                    )}
                  </div>
                )}

                {/* Compact Reason Line */}
                {req.reason && (
                  <div
                    className="requests-card-reason"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '2px 0',
                      fontSize: '0.76rem',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <FileText size={12} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                    <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>Reason:</span>
                    <span className="text-primary truncate" style={{ fontWeight: 500 }} title={req.reason}>
                      {req.reason}
                    </span>
                  </div>
                )}

                {/* Audit remarks for non-rescheduled cards */}
                {!isRescheduled && (req.actionRemarks || req.rescheduledDate) && (
                  <div
                    className={`requests-card-audit ${
                      isCancelled
                        ? 'requests-card-audit--cancelled'
                        : isCompleted
                        ? 'requests-card-audit--completed'
                        : 'requests-card-audit--default'
                    }`}
                  >
                    Audit: {req.actionRemarks || `Rescheduled to ${req.rescheduledDate}`}
                  </div>
                )}

                {/* Action Buttons for Pending Requests */}
                {isPending && (
                  <div className="requests-action-btn-row">
                    <button
                      onClick={() => handleMarkComplete(req.id)}
                      title="Complete"
                      className="requests-btn-complete"
                    >
                      <Check size={12} strokeWidth={2.5} /> Completed
                    </button>
                    <button
                      onClick={() => setReschedulingRequest(req)}
                      title="Reschedule"
                      className="requests-btn-resched"
                    >
                      <Calendar size={12} /> Reschedule
                    </button>
                    <button
                      onClick={() => setCancellingRequest(req)}
                      title="Cancel"
                      className="requests-btn-cancel"
                    >
                      <X size={12} strokeWidth={2.5} /> Cancel
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Submit Modal */}
      <SubmitRequestModal
        isOpen={isSubmitModalOpen}
        onClose={() => setIsSubmitModalOpen(false)}
      />

      {/* Mandatory Cancel Remarks Modal */}
      <CancelRemarksModal
        isOpen={!!cancellingRequest}
        requestTitle={cancellingRequest?.title || ''}
        onClose={() => setCancellingRequest(null)}
        onConfirm={handleConfirmCancel}
      />

      {/* Reschedule Request Modal */}
      <RescheduleRequestModal
        isOpen={!!reschedulingRequest}
        request={reschedulingRequest}
        onClose={() => setReschedulingRequest(null)}
        onConfirm={handleConfirmReschedule}
      />
    </div>
  );
}
