import React from 'react';
import './MissingFieldsQuiz.css';

interface QuizDialogProps {
  label: string;
  /** Which question is shown. A new one starts at its top. */
  step?: number;
  onClose: () => void;
  children: React.ReactNode;
}

const QuizDialog: React.FC<QuizDialogProps> = ({ label, step, onClose, children }) => (
  <>
    <div className="missing-fields-overlay" onClick={onClose} />
    <div className="missing-fields-quiz" role="dialog" aria-modal="true" aria-label={label}>
      <div className="missing-fields-quiz-header">
        <button className="close-button" onClick={onClose} aria-label="Close">×</button>
      </div>
      <div key={step} className="missing-fields-quiz-content">{children}</div>
    </div>
  </>
);

export const QuizProgress: React.FC<{ step: number; total: number }> = ({ step, total }) => (
  <div className="missing-fields-quiz-progress">
    <div className="progress-bar">
      <div className="progress-fill" style={{ width: `${(step / total) * 100}%` }} />
    </div>
    <div className="progress-text">{step} of {total}</div>
  </div>
);

export default QuizDialog;
