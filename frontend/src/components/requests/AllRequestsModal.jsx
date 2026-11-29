import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Check, Calendar, X, AlertCircle, Clock, FileText, CheckCircle2, RotateCcw, AlertTriangle } from 'lucide-react';
import CancelRemarksModal from './CancelRemarksModal';
import RescheduleRequestModal from './RescheduleRequestModal';
import '../../styles/components/all-requests-modal.css';

export default function AllRequestsModal({ isOpen, onClose, onOpenSubmitModal }) {
  const { requests, completeWorkRequest, rescheduleWorkRequest, cancelWorkRequest } = useApp();

  const [filter, setFilter] = useState('pending'); // 'pending' | 'all'
  const [cancellingRequest, setCancellingRequest] = useState(null);
  const [reschedulingRequest, setReschedulingRequest] = useState(null);

  if (!isOpen) return null;

  const pendingRequests = (requests || []).filter((r) => r.status === 'pending');
  const allRequests = requests || [];
  const displayList = filter === 'pending' ? pendingRequests : allRequests;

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
    <>
      <div
        className="all-requests-overlay"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="all-requests-modal">
          {/* Header */}
          <div className="all-requests-header">
            <div className="all-requests-header-left">
              <div className="all-requests-icon-box">
                <FileText size={20} />
              </div>
              <div>
                <h3 className="all-requests-title">
                  Work Requests ({allRequests.length})
                </h3>
                <p className="all-requests-subtitle">
                  {pendingRequests.length} pending action • Includes past and present requests
                </p>
              </div>
            </div>

            <div className="all-requests-header-actions">
              {onOpenSubmitModal && (
                <button
                  onClick={() => {
                    onClose();
                    onOpenSubmitModal();
                  }}
                  className="all-requests-new-btn"
                >
                  + New Request
                </button>
              )}
              <button
                onClick={onClose}
                className="all-requests-close-btn"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="all-requests-filter-bar">
            <button
              onClick={() => setFilter('pending')}
              className={`all-requests-filter-btn ${filter === 'pending' ? 'all-requests-filter-btn--active' : ''}`}
            >
              Pending ({pendingRequests.length})
            </button>
            <button
              onClick={() => setFilter('all')}
              className={`all-requests-filter-btn ${filter === 'all' ? 'all-requests-filter-btn--active' : ''}`}
            >
              All Requests ({allRequests.length})
            </button>
          </div>

          {/* Request List */}
          <div className="all-requests-list">
            {displayList.length === 0 ? (
              <div className="all-requests-empty">
                <CheckCircle2 size={40} color="#10B981" className="all-requests-empty-icon" />
                <h4 className="all-requests-empty-title">
                  {filter === 'pending' ? 'No pending requests!' : 'No requests recorded yet'}
                </h4>
                <p className="all-requests-empty-desc">
                  All missed work items have been addressed.
                </p>
              </div>
            ) : (
              displayList.map((req) => {
                const isPending = req.status === 'pending';
                const isCompleted = req.status === 'completed';
                const isCancelled = req.status === 'cancelled';
                const isRescheduled = req.status === 'rescheduled';
                const statusBadgeClass = isPending
                  ? 'all-requests-status-badge--pending'
                  : isCompleted
                  ? 'all-requests-status-badge--completed'
                  : isCancelled
                  ? 'all-requests-status-badge--cancelled'
                  : '';

                return (
                  <div
                    key={req.id}
                    className={`all-requests-card ${isPending ? 'all-requests-card--pending' : ''}`}
                  >
                    <div className="all-requests-card-top">
                      <div>
                        <h4 className="all-requests-card-title">
                          {req.title}
                        </h4>
                        <div className="all-requests-card-meta">
                          <span className="all-requests-meta-item">
                            <Calendar size={13} /> {req.date}
                          </span>
                          {(req.startTime || req.endTime) && (
                            <span className="all-requests-meta-item">
                              <Clock size={13} /> {req.startTime} - {req.endTime}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Status Badge */}
                      <span className={`all-requests-status-badge ${statusBadgeClass}`}>
                        {req.status}
                      </span>
                    </div>

                    {/* Reason (Mandatory) */}
                    <div className="all-requests-reason-box">
                      <div className="all-requests-reason-label">
                        Reason for request:
                      </div>
                      <div className="all-requests-reason-text">
                        {req.reason}
                      </div>
                    </div>

                    {/* Action Remarks if cancelled/rescheduled/completed */}
                    {req.actionRemarks && (
                      <div
                        className={`all-requests-remarks-box ${isCancelled ? 'all-requests-remarks-box--cancelled' : ''}`}
                      >
                        <strong>{isCancelled ? 'Cancellation Remarks:' : 'Remarks:'}</strong> {req.actionRemarks}
                        {req.rescheduledDate && (
                          <div className="all-requests-rescheduled-slot">
                            New slot: {req.rescheduledDate} {req.rescheduledStartTime ? `(${req.rescheduledStartTime} - ${req.rescheduledEndTime})` : ''}
                          </div>
                        )}
                      </div>
                    )}

                    {/* The 3 Action Buttons if Pending */}
                    {isPending && (
                      <div className="all-requests-card-actions">
                        <button
                          onClick={() => handleMarkComplete(req.id)}
                          className="all-requests-action-btn all-requests-action-btn--complete"
                        >
                          <Check size={14} /> Mark Completed
                        </button>

                        <button
                          onClick={() => setReschedulingRequest(req)}
                          className="all-requests-action-btn all-requests-action-btn--reschedule"
                        >
                          <Calendar size={14} /> Reschedule
                        </button>

                        <button
                          onClick={() => setCancellingRequest(req)}
                          className="all-requests-action-btn all-requests-action-btn--cancel"
                        >
                          <X size={14} /> Canceled
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Mandatory Remarks Modal when Canceled */}
      <CancelRemarksModal
        isOpen={!!cancellingRequest}
        requestTitle={cancellingRequest?.title || ''}
        onClose={() => setCancellingRequest(null)}
        onConfirm={handleConfirmCancel}
      />

      {/* Reschedule Modal */}
      <RescheduleRequestModal
        isOpen={!!reschedulingRequest}
        request={reschedulingRequest}
        onClose={() => setReschedulingRequest(null)}
        onConfirm={handleConfirmReschedule}
      />
    </>
  );
}
