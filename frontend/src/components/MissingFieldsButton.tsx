import React, { useState, useMemo } from 'react';
import { WardrobeItem, WardrobeColorOption, WardrobeSilhouetteOption } from '../App';
import { checkMissingFields } from '../utils/checkMissingFields';
import { COLOR_OPTIONS, SILHOUETTE_OPTIONS } from '../constants/wardrobeAttributes';
import { apiPut } from '../utils/api';
import StockPhotoImage from './StockPhotoImage';
import './MissingFieldsButton.css';

interface QuizQuestion {
  itemId: string;
  field: string;
}

interface MissingFieldsButtonProps {
  items: WardrobeItem[];
  onItemUpdated: (updatedItem: WardrobeItem) => void;
  apiUrl: string;
}

const MissingFieldsButton: React.FC<MissingFieldsButtonProps> = ({ items, onItemUpdated, apiUrl }) => {
  const [showQuiz, setShowQuiz] = useState(false);
  // Listed once, when the quiz opens, so that answers do not shift the questions still to come
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const missingFields = useMemo(() => checkMissingFields(items), [items]);

  if (missingFields.length === 0) {
    return null;
  }

  const question = questions[currentIndex];
  const questionItem = items.find(item => item.id === question?.itemId);
  const currentQuestion = questionItem && { item: questionItem, field: question.field };

  const openQuiz = () => {
    setQuestions(
      missingFields.flatMap(({ item, missingFields: fields }) => fields.map(field => ({ itemId: item.id, field })))
    );
    setCurrentIndex(0);
    setSaveFailed(false);
    setShowQuiz(true);
  };

  const showNextQuestion = () => {
    setSaveFailed(false);
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setShowQuiz(false);
    }
  };

  const getOptions = (): Array<{ value: string; label: string }> => {
    if (!currentQuestion) return [];
    
    const { field, item } = currentQuestion;
    
    if (field === 'color') {
      return COLOR_OPTIONS;
    } else if (field === 'neckline') {
      // Check if this is outerwear
      if (item.category === 'Outerwear') {
        // Simplified neckline options for outerwear
        const outerwearNecklineOptions = [
          'hooded', 'collared', 'lapel', 'v-neck', 'collarless'
        ];
        return SILHOUETTE_OPTIONS.filter(opt => outerwearNecklineOptions.includes(opt.value));
      } else {
        // Standard neckline options for tops
        const necklineOptions = [
          'v-neck', 'boat-neck', 'mock-neck', 'turtleneck', 'crew-neck',
          'scoop-neck', 'scoop', 'square-neck', 'sweetheart', 'off-the-shoulder',
          'halter-neck', 'cowl-neck', 'hooded', 'collared', 'collarless'
        ];
        return SILHOUETTE_OPTIONS.filter(opt => necklineOptions.includes(opt.value));
      }
    } else if (field === 'length') {
      // Filter to length options based on category
      if (item.category === 'Bottoms') {
        const bottomLengths = [
          'cropped', 'ankle-length', 'full-length', 'capri', '7/8-length',
          '3/4-length', 'mini', 'midi', 'maxi', 'tea-length', 'floor-length'
        ];
        return SILHOUETTE_OPTIONS.filter(opt => bottomLengths.includes(opt.value));
      } else {
        // Tops or Outerwear
        const topLengths = ['cropped', 'hip-length', 'mid-thigh', 'waist-length', 'knee-length', 'long'];
        return SILHOUETTE_OPTIONS.filter(opt => topLengths.includes(opt.value));
      }
    } else if (field === 'rise') {
      // Rise options for bottoms only
      const riseOptions = ['high-rise', 'mid-rise', 'low-rise'];
      return SILHOUETTE_OPTIONS.filter(opt => riseOptions.includes(opt.value));
    }
    return [];
  };
  
  const handleAnswer = async (value: string) => {
    if (!currentQuestion) return;
    const { item, field } = currentQuestion;
    const answer: Partial<WardrobeItem> =
      field === 'color'
        ? { colors: [value as WardrobeColorOption] }
        : {
            silhouettes: [
              ...(item.silhouettes ?? (item.silhouette ? [item.silhouette] : [])),
              value as WardrobeSilhouetteOption,
            ],
          };

    setSaving(true);
    setSaveFailed(false);
    try {
      const response = await apiPut(`/api/items/${item.id}`, answer);
      if (!response.ok) {
        throw new Error(`Saving the answer failed with status ${response.status}`);
      }
      onItemUpdated({ ...item, ...answer });
      showNextQuestion();
    } catch (error) {
      console.error('Could not save a missing detail:', error);
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        className="missing-fields-button"
        onClick={openQuiz}
        title="Fill in missing details to help generate better outfits"
      >
        <span className="missing-fields-icon">!</span>
        <span className="missing-fields-text">
          Fill in missing details ({missingFields.reduce((sum, { missingFields: fields }) => sum + fields.length, 0)})
        </span>
      </button>
      
      {showQuiz && (
        <>
          <div className="missing-fields-overlay" onClick={() => setShowQuiz(false)} />
          <div className="missing-fields-quiz">
            <div className="missing-fields-quiz-header">
              <button className="close-button" onClick={() => setShowQuiz(false)}>×</button>
            </div>
            <div className="missing-fields-quiz-content">
              <div className="missing-fields-quiz-description">
                Help us generate better outfits by filling in a few details about your wardrobe items.
              </div>
              <div className="missing-fields-quiz-progress">
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }} />
                </div>
                <div className="progress-text">
                  {currentIndex + 1} of {questions.length}
                </div>
              </div>
              {currentQuestion && (
                <>
                  <div className="missing-fields-quiz-item-image">
                    <StockPhotoImage item={currentQuestion.item} apiUrl={apiUrl} />
                  </div>
                  <div className="missing-fields-quiz-question">
                    What's the {currentQuestion.field} of {currentQuestion.item.title}?
                  </div>
                  <div className="missing-fields-quiz-options">
                    {getOptions().map(option => (
                      <button
                        key={option.value}
                        className="quiz-option-button"
                        onClick={() => handleAnswer(option.value)}
                        disabled={saving}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {saveFailed && <p role="alert">That answer wasn't saved. Please try again.</p>}
              <div className="missing-fields-quiz-actions">
                <button className="skip-button" onClick={showNextQuestion} disabled={saving}>
                  Skip
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
};

export default MissingFieldsButton;

