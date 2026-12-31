import React from 'react';
import './HowToDialog.css';
import type { HowToGuide } from '../constants/howToGuides';
import DialogWindow from './DialogWindow';

interface HowToDialogProps {
  /** Also the start of the file name of each drawing. */
  name: string;
  guide: HowToGuide;
  onClose: () => void;
}

/** Shows step by step, with drawings, how to wear a piece in a way that words do not explain well. */
const HowToDialog: React.FC<HowToDialogProps> = ({ name, guide, onClose }) => (
  <DialogWindow title={guide.title} size="large" onRequestClose={onClose}>
    <div className="HowToDialog">
      <p>{guide.intro}</p>
      <ul className="HowToDialog__colors" aria-label="Colors in the drawings">
        <li><span className="HowToDialog__swatch HowToDialog__swatch--blue">Blue:</span> {guide.blue}</li>
        <li><span className="HowToDialog__swatch HowToDialog__swatch--orange">Orange:</span> {guide.orange}</li>
      </ul>
      <div className="HowToDialog__cells">
        <ol className="HowToDialog__steps">
          {guide.steps.map(({ title, text, view, drawing, isAlternative }, index) => (
            <li key={title}>
              <div className="HowToDialog__drawing">
                <img src={`/static/how-to/${name}-${index + 1}.svg`} alt={drawing} width="300" height="300" />
                <span>{view}</span>
              </div>
              <h3>{isAlternative ? title : `${index + 1}. ${title}`}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        <div className="HowToDialog__tips">
          {guide.tips.map(({ title, paragraphs }) => (
            <section key={title}>
              <h3>{title}</h3>
              {paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            </section>
          ))}
        </div>
      </div>
      <p className="HowToDialog__sources">
        {guide.sourcesIntro}{' '}
        {guide.sources.map(({ name: source, url }, index) => (
          <React.Fragment key={url}>
            {index > 0 && ' and '}
            <a href={url} target="_blank" rel="noopener noreferrer">{source}</a>
          </React.Fragment>
        ))}
        .
      </p>
    </div>
  </DialogWindow>
);

export default HowToDialog;
