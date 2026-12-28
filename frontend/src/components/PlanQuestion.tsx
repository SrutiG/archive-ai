import React, { useState } from 'react';
import './PlanQuestion.css';
import FoldToggle from './FoldToggle';

interface PlanQuestionProps {
  question: string;
  /** In words that make sense while the question is closed, also when the user has not answered. */
  answer: string;
  children: React.ReactNode;
}

/** A question about the plan on one line with its answer. Pressing it opens the choices. */
const PlanQuestion: React.FC<PlanQuestionProps> = ({ question, answer, children }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="PlanQuestion">
      <FoldToggle isOpen={isOpen} onToggle={() => setIsOpen(!isOpen)}>
        <strong>{question}</strong> <span className="PlanQuestion__answer">{answer}</span>
      </FoldToggle>
      {isOpen && <div className="PlanQuestion__choices">{children}</div>}
    </div>
  );
};

export default PlanQuestion;
