import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import '../../styles/components/cancel-remarks-modal.css';

export default function CancelRemarksModal({ isOpen, onClose, onConfirm, requestTitle = '' }) {
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!remarks.trim()) {
      setError('Remarks are strictly required to cancel this request.');
      return;
    }
    onConfirm(remarks.trim());
    setRemarks('');
    setError('');
  };

  const handleClose = () => {
    setRemarks('');
    setError('');
    onClose();
  };

  return (
    <div
      className="cancel-remarks-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="cancel-remarks-modal">
        {/* Header */}
        <div className="cancel-remarks-header">
          <div className="cancel-remarks-header-left">
            <div className="cancel-remarks-icon-box">
              <AlertTriangle size={20} />
            </div>
            <div>
              <h3 className="cancel-remarks-title">
                Cancellation Remarks Required
              </h3>
              <p className="cancel-remarks-subtitle">
                {requestTitle ? `For: "${requestTitle}"` : 'Please state why this request is being cancelled'}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="cancel-remarks-close-btn"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="cancel-remarks-form">
          <div className="cancel-remarks-field">
            <label className="cancel-remarks-label">
              Why are you cancelling this?<span className="required-star">*</span> <span className="cancel-remarks-mandatory">(Mandatory)</span>
            </label>
            <textarea
              autoFocus
              rows={4}
              value={remarks}
              onChange={(e) => {
                setRemarks(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter remarks for cancellation"
              className={`cancel-remarks-textarea ${error ? 'cancel-remarks-textarea--error' : ''}`}
            />
            {error && (
              <p className="cancel-remarks-error">
                {error}
              </p>
            )}
          </div>

          <div className="cancel-remarks-actions">
            <button
              type="button"
              onClick={handleClose}
              className="cancel-remarks-keep-btn"
            >
              Keep Request
            </button>
            <button
              type="submit"
              className="cancel-remarks-confirm-btn"
            >
              Confirm Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
