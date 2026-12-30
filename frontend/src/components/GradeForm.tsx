import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import type { Grades, OutfitGrade, OutfitVerdict, PastOutfit, PictureGrade } from '../hooks/usePastOutfits';
import { reportFailure } from '../utils/errorReports';
import { findOutfitPieces } from '../utils/outfitPieces';
import ChoiceChips from './ChoiceChips';
import MultiChoiceChips from './MultiChoiceChips';
import OutfitPieces from './OutfitPieces';
import SavedOutfitNotes from './SavedOutfitNotes';
import SuggestionMarks from './SuggestionMarks';

/** The same three answers as in the grading rounds, so that all grades can be compared. */
const VERDICTS: { value: OutfitVerdict; label: string }[] = [
  { value: 'wear', label: 'Yes' },
  { value: 'style', label: 'No, not my style' },
  { value: 'anyone', label: 'No, wrong for anyone' },
];
const YES_OR_NO = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
];
const PICTURE_PROBLEMS = [
  'A piece looks wrong',
  'Worn the wrong way',
  'Something is missing',
  'Something is added',
  'The body looks wrong',
].map(value => ({ value }));

const toAnswer = (isYes?: boolean): string | undefined => (isYes === undefined ? undefined : YES_OR_NO[isYes ? 0 : 1].value);

interface GradeFormProps {
  outfit: PastOutfit;
  items: WardrobeItem[];
  onSave: (grades: Grades) => Promise<void>;
  onSkip: () => void;
  onBack?: () => void;
  apiUrl: string;
}

/** One past outfit, and the questions about it and its picture. */
const GradeForm: React.FC<GradeFormProps> = ({ outfit, items, onSave, onSkip, onBack, apiUrl }) => {
  const { picture, prompt, justification } = outfit;
  const [outfitGrade, setOutfitGrade] = useState(outfit.grade);
  const [pictureGrade, setPictureGrade] = useState(picture?.grade);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setSaveFailed(false);
    try {
      await onSave({ outfit: outfitGrade, picture: pictureGrade });
    } catch (error) {
      reportFailure('Could not save a grade', error);
      setSaveFailed(true);
      setIsSaving(false);
    }
  };

  return (
    <form className="GradeForm" onSubmit={handleSubmit}>
      {picture && <PictureQuestion imageUrl={new URL(picture.imageUrl, apiUrl).href} grade={pictureGrade} onChange={setPictureGrade} />}
      <div className="GradeForm__outfit">
        <OutfitPieces pieces={findOutfitPieces(outfit, items)} apiUrl={apiUrl} />
        <SavedOutfitNotes outfit={{ prompt, justification }} />
        <EarlierFeedback feedback={outfit.feedback} />
        {outfit.outfitId && <OutfitQuestions outfit={outfit} grade={outfitGrade} onChange={setOutfitGrade} />}
      </div>
      <div className="GradeForm__actions">
        {saveFailed && <Message tone="error" inline>We couldn't save your answers. Please try again.</Message>}
        {onBack && <Button type="button" variant="link" onClick={onBack} disabled={isSaving}>Back</Button>}
        <Button type="button" variant="secondary" onClick={onSkip} disabled={isSaving}>Skip</Button>
        <Button type="submit" disabled={isSaving || !(outfitGrade || pictureGrade)}>
          {isSaving ? 'Saving...' : 'Save and next'}
        </Button>
      </div>
    </form>
  );
};

interface OutfitQuestionsProps {
  outfit: PastOutfit;
  grade?: OutfitGrade;
  onChange: (grade: OutfitGrade) => void;
}

const OutfitQuestions: React.FC<OutfitQuestionsProps> = ({ outfit, grade, onChange }) => {
  const change = (answer: Partial<OutfitGrade>) => onChange({ unwantedSuggestions: [], ...grade, ...answer });

  return (
    <>
      <ChoiceChips
        name="verdict"
        label="Would you wear it?"
        choices={VERDICTS}
        value={grade?.verdict}
        onChange={verdict => change({ verdict: verdict as OutfitVerdict })}
      />
      {outfit.prompt && (
        <ChoiceChips
          name="fitsRequest"
          label="Does it fit what you asked for?"
          choices={YES_OR_NO}
          value={toAnswer(grade?.fitsRequest)}
          onChange={answer => change({ fitsRequest: answer === 'yes' })}
        />
      )}
      <SuggestionMarks
        suggestions={outfit.stylingSuggestions}
        unwanted={grade?.unwantedSuggestions ?? []}
        onChange={unwantedSuggestions => change({ unwantedSuggestions })}
      />
      <div>
        <label className="ds-label" htmlFor="gradeNote">Anything else?</label>
        <textarea
          id="gradeNote"
          rows={2}
          maxLength={1000}
          value={grade?.note ?? ''}
          onChange={event => change({ note: event.target.value })}
        />
      </div>
    </>
  );
};

/** So that they need not say it again. */
const EarlierFeedback: React.FC<Pick<PastOutfit, 'feedback'>> = ({ feedback }) =>
  feedback ? (
    <p className="GradeForm__feedback">
      You {feedback.type}d this outfit{feedback.feedback ? `: "${feedback.feedback}"` : '.'}
    </p>
  ) : null;

interface PictureQuestionProps {
  imageUrl: string;
  grade?: PictureGrade;
  onChange: (grade: PictureGrade) => void;
}

const PictureQuestion: React.FC<PictureQuestionProps> = ({ imageUrl, grade, onChange }) => (
  <div className="GradeForm__picture">
    <img src={imageUrl} alt="The outfit on a mannequin" />
    <ChoiceChips
      name="picture"
      label="Does the picture show the outfit right?"
      choices={YES_OR_NO}
      value={toAnswer(grade?.isRight)}
      onChange={answer => onChange({ isRight: answer === 'yes', problems: [] })}
    />
    {grade?.isRight === false && (
      <MultiChoiceChips
        label="What is wrong?"
        choices={PICTURE_PROBLEMS}
        values={grade.problems}
        onChange={problems => onChange({ isRight: false, problems })}
        otherPlaceholder="Such as: the skirt is too short"
      />
    )}
  </div>
);

export default GradeForm;
