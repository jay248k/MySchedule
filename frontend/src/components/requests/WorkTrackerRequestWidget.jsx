import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Check, Calendar, X, AlertCircle, Clock, FileText, ArrowRight, PlusCircle, Layers } from 'lucide-react';
import CancelRemarksModal from './CancelRemarksModal';
import RescheduleRequestModal from './RescheduleRequestModal';
import AllRequestsModal from './AllRequestsModal';
import SubmitRequestModal from './SubmitRequestModal';
import '../../styles/components/work-tracker-request-widget.css';

export default function WorkTrackerRequestWidget() {
  const { requests, completeWorkRequest, rescheduleWorkRequest, cancelWorkRequest } = useApp();

  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isAllModalOpen, setIsAllModalOpen] = useState(false);
  const [cancellingRequest, setCancellingRequest] = useState(null);
  const [reschedulingRequest, setReschedulingRequest] = useState(null);

  const pendingRequests = (requests || []).filter((r) => r.status === 'pending');
  const singleRequest = pendingRequests.length === 1 ? pendingRequests[0] : null;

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
      <div className={`wtr-widget ${pendingRequests.length > 0 ? 'wtr-widget--has-pending' : ''}`}>
        {/* Header */}
        <div className="wtr-widget-header">
          <div className="wtr-widget-header-left">
            <div className="wtr-widget-icon">
              <FileText size={16} />
            </div>
            <div>
              <div className="wtr-widget-title">
                Missed Work Requests
              </div>
              <div className="wtr-widget-subtitle">
                {pendingRequests.length === 0
                  ? 'No pending requests'
                  : pendingRequests.length === 1
                  ? '1 pending request requires action'
                  : `${pendingRequests.length} pending requests`}
              </div>
            </div>
          </div>

          <button
            onClick={() => setIsSubmitModalOpen(true)}
            title="Submit Missed Work Request"
            className="wtr-widget-submit-btn"
          >
            <PlusCircle size={13} color="var(--accent-primary, #1769FF)" /> + Submit
          </button>
        </div>

        {/* Case 1: Exactly 1 Pending Request -> Show the request with the 3 options directly */}
        {pendingRequests.length === 1 && singleRequest && (
          <div className="wtr-single-card">
            <div className="wtr-single-top">
              <div className="wtr-single-title">
                {singleRequest.title}
              </div>
              <span className="wtr-pending-badge">
                Pending
              </span>
            </div>

            <div className="wtr-single-meta">
              <span className="wtr-single-meta-item">
                <Calendar size={12} /> {singleRequest.date}
              </span>
              {(singleRequest.startTime || singleRequest.endTime) && (
                <span className="wtr-single-meta-item">
                  <Clock size={12} /> {singleRequest.startTime} - {singleRequest.endTime}
                </span>
              )}
            </div>

            {/* Mandatory Reason */}
            <div className="wtr-single-reason">
              <strong>Reason:</strong> {singleRequest.reason}
            </div>

            {/* The 3 Action Buttons */}
            <div className="wtr-actions-grid">
              <button
                onClick={() => handleMarkComplete(singleRequest.id)}
                title="Mark this missed work as completed"
                className="wtr-action-btn wtr-action-btn--complete"
              >
                <Check size={12} /> Completed
              </button>

              <button
                onClick={() => setReschedulingRequest(singleRequest)}
                title="Reschedule to another time"
                className="wtr-action-btn wtr-action-btn--reschedule"
              >
                <Calendar size={12} /> Reschedule
              </button>

              <button
                onClick={() => setCancellingRequest(singleRequest)}
                title="Cancel with mandatory remarks"
                className="wtr-action-btn wtr-action-btn--cancel"
              >
                <X size={12} /> Canceled
              </button>
            </div>
          </div>
        )}

        {/* Case 2: More Than 1 Pending Request -> Show button to open modal with all requests */}
        {pendingRequests.length > 1 && (
          <div className="wtr-multi-card">
            <div className="wtr-multi-top">
              <div className="wtr-multi-count">
                {pendingRequests.length}
              </div>
              <div className="wtr-multi-title">
                {pendingRequests.length} Pending Requests To Review
              </div>
            </div>

            <p className="wtr-multi-desc">
              Multiple missed work entries require review. Open the request manager to mark complete, reschedule, or cancel with remarks.
            </p>

            <button
              onClick={() => setIsAllModalOpen(true)}
              className="wtr-review-all-btn"
            >
              <Layers size={14} /> Review All ({pendingRequests.length}) Requests <ArrowRight size={14} />
            </button>
          </div>
        )}

        {/* Case 3: 0 Pending Requests */}
        {pendingRequests.length === 0 && (
          <div className="wtr-empty-card">
            <p className="wtr-empty-desc">
              All missed work items are up-to-date. If you missed marking any past work, submit a request with reason below.
            </p>
            <button
              onClick={() => setIsSubmitModalOpen(true)}
              className="wtr-empty-submit-btn"
            >
              <PlusCircle size={14} /> + Submit Missed Work Request
            </button>
          </div>
        )}
      </div>

      {/* Submit Modal */}
      <SubmitRequestModal
        isOpen={isSubmitModalOpen}
        onClose={() => setIsSubmitModalOpen(false)}
      />

      {/* All Requests Modal */}
      <AllRequestsModal
        isOpen={isAllModalOpen}
        onClose={() => setIsAllModalOpen(false)}
        onOpenSubmitModal={() => setIsSubmitModalOpen(true)}
      />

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
