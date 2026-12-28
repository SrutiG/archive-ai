import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { checkMissingFields } from '../utils/checkMissingFields';
import DetailQuestion from './DetailQuestion';
import QuizDialog, { QuizProgress } from './QuizDialog';

const listQuestions = (items: WardrobeItem[]) =>
  checkMissingFields(items).flatMap(({ item, missingFields }) => missingFields.map(field => ({ itemId: item.id, field })));

interface MissingFieldsQuizProps {
  intro: string;
  items: WardrobeItem[];
  onItemUpdated: (updatedItem: WardrobeItem) => void;
  onClose: () => void;
  apiUrl: string;
}

/** Asks for the details that these items miss, one at a time. */
const MissingFieldsQuiz: React.FC<MissingFieldsQuizProps> = ({ intro, items, onItemUpdated, onClose, apiUrl }) => {
  // Listed once, when the quiz opens, so that answers do not shift the questions still to come
  const [questions] = useState(() => listQuestions(items));
  const [currentIndex, setCurrentIndex] = useState(0);

  const question = questions[currentIndex];
  const item = items.find(({ id }) => id === question?.itemId);

  if (!item) {
    return null;
  }

  const showNextQuestion = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex(currentIndex + 1);
    } else {
      onClose();
    }
  };

  return (
    <QuizDialog label="Missing details" step={currentIndex} onClose={onClose}>
      <div className="missing-fields-quiz-description">{intro}</div>
      <QuizProgress step={currentIndex + 1} total={questions.length} />
      <DetailQuestion
        key={currentIndex}
        item={item}
        field={question.field}
        onItemUpdated={onItemUpdated}
        onNext={showNextQuestion}
        apiUrl={apiUrl}
      />
    </QuizDialog>
  );
};

export default MissingFieldsQuiz;
