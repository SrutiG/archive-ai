import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button } from '../design-system';
import { checkMissingFields } from '../utils/checkMissingFields';
import type { RoundQuestion } from '../utils/detailRound';
import CompletenessBar from './CompletenessBar';
import DetailQuestion from './DetailQuestion';
import QuizDialog, { QuizProgress } from './QuizDialog';
import StockPhotoImage from './StockPhotoImage';
import WarmthQuestion from './WarmthQuestion';

const incompleteIds = (items: WardrobeItem[]) => checkMissingFields(items).map(({ item }) => item.id);

/** Pieces are numbered in the order they joined the wardrobe. */
const archiveNumber = (items: WardrobeItem[], { createdAt }: WardrobeItem) =>
  items.filter(item => item.createdAt <= createdAt).length;

interface DetailRoundProps {
  items: WardrobeItem[];
  questions: RoundQuestion[];
  onItemUpdated: (updatedItem: WardrobeItem) => void;
  /** Called with each question that is behind the user, answered or skipped. */
  onPassed: (question: RoundQuestion) => void;
  /** Missing when there is nothing left to ask. */
  onNextRound?: () => void;
  onClose: () => void;
  apiUrl: string;
}

/** A few quick questions, and then what the answers finished. */
const DetailRound: React.FC<DetailRoundProps> = ({ items, questions, onItemUpdated, onPassed, onNextRound, onClose, apiUrl }) => {
  const [startedIncomplete] = useState(() => incompleteIds(items));
  const [currentIndex, setCurrentIndex] = useState(0);
  const question = questions[currentIndex];

  if (!question) {
    const stillIncomplete = incompleteIds(items);
    const finished = items.filter(({ id }) => startedIncomplete.includes(id) && !stillIncomplete.includes(id));
    return (
      <QuizDialog label="Missing details" onClose={onClose}>
        <div className="missing-fields-quiz-question">
          {finished.length > 0 ? `${finished.length} more complete` : 'Thanks, that helps'}
        </div>
        <div className="missing-fields-quiz-description">Outfits can now match these pieces better.</div>
        <ul className="DetailRound__finished">
          {finished.map(item => (
            <li key={item.id}>
              <StockPhotoImage item={item} apiUrl={apiUrl} />
              <span><strong>No. {archiveNumber(items, item)}</strong>{item.title}</span>
              <small>Complete</small>
            </li>
          ))}
        </ul>
        <CompletenessBar items={items} />
        <div className="missing-fields-quiz-actions">
          {onNextRound && <Button onClick={onNextRound}>Keep going</Button>}
          <button className="skip-button" onClick={onClose}>Done for now</button>
        </div>
      </QuizDialog>
    );
  }

  const showNext = () => {
    onPassed(question);
    setCurrentIndex(currentIndex + 1);
  };

  return (
    <QuizDialog label="Missing details" step={currentIndex} onClose={onClose}>
      <QuizProgress step={currentIndex + 1} total={questions.length} />
      {question.kind === 'warmth' ? (
        <WarmthQuestion
          items={items.filter(({ id }) => question.itemIds.includes(id))}
          onItemUpdated={onItemUpdated}
          onNext={showNext}
          apiUrl={apiUrl}
        />
      ) : (
        <DetailQuestion
          key={question.key}
          item={items.find(({ id }) => id === question.itemId)!}
          field={question.field}
          onItemUpdated={onItemUpdated}
          onNext={showNext}
          apiUrl={apiUrl}
        />
      )}
    </QuizDialog>
  );
};

export default DetailRound;
