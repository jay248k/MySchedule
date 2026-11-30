import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';

export function TaskModal() {
  const { activeModal, closeModal } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (activeModal?.type === 'task') {
      const data = activeModal?.data || {};
      closeModal();
      if (data.id) {
        navigate(`/tasks/edit/${data.id}`, { state: { taskData: data } });
      } else {
        navigate('/tasks/new', { state: { taskData: data } });
      }
    }
  }, [activeModal, closeModal, navigate]);

  return null;
}
