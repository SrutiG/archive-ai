import React from 'react';
import type { SuggestedKind } from '../hooks/usePieceSuggestions';
import type { KindAnswer } from '../utils/suggestedPieces';
import PieceDrawing from './PieceDrawing';

interface SuggestedKindChoicesProps {
  kind: SuggestedKind;
  answer: KindAnswer;
  onChange: (changes: Partial<KindAnswer>) => void;
  onNotOwned: (isNotOwned: boolean) => void;
  disabled: boolean;
}

/** One kind of piece, such as scarves, with a picture to tap for each style. */
const SuggestedKindChoices: React.FC<SuggestedKindChoicesProps> = ({ kind, answer, onChange, onNotOwned, disabled }) => {
  const { pickedTitles, isDescribing, description, isNotOwned } = answer;
  const toggle = (title: string) =>
    onChange({
      pickedTitles: pickedTitles.includes(title) ? pickedTitles.filter(picked => picked !== title) : [...pickedTitles, title],
    });

  return (
    <div className="SuggestedKind" role="group" aria-label={kind.name}>
      <div className="SuggestedKind__header">
        <h3>{kind.name}</h3>
        <span>
          {isNotOwned && "We won't ask again. "}
          <button
            type="button"
            className="SuggestionCard__link"
            onClick={() => onNotOwned(!isNotOwned)}
            aria-label={isNotOwned ? `Undo for ${kind.name}` : `Don't own any ${kind.name}`}
            disabled={disabled}
          >
            {isNotOwned ? 'Undo' : "Don't own any"}
          </button>
        </span>
      </div>
      {!isNotOwned && (
        <div className="SuggestedKind__tiles">
          {kind.pieces.map(({ label, drawing, item }) => (
            <button
              key={item.title}
              type="button"
              aria-pressed={pickedTitles.includes(item.title)}
              onClick={() => toggle(item.title)}
              disabled={disabled}
            >
              <PieceDrawing drawing={drawing} color={item.colors?.[0]} />
              {label}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={isDescribing}
            onClick={() => onChange({ isDescribing: !isDescribing })}
            disabled={disabled}
          >
            <PieceDrawing drawing="pencil" />
            Something else
          </button>
        </div>
      )}
      {!isNotOwned && isDescribing && (
        <label className="SuggestedKind__description">
          Describe it in a few words
          <input
            type="text"
            value={description}
            onChange={event => onChange({ description: event.target.value })}
            placeholder={kind.example}
            maxLength={200}
            disabled={disabled}
          />
        </label>
      )}
    </div>
  );
};

export default SuggestedKindChoices;
