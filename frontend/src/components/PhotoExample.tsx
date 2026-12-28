import React from 'react';
import './PhotoExample.css';

const FOLDER = '/static/photo-example';

const PIECES = [
  { file: 'sweater', name: 'Cream sweater' },
  { file: 'tee', name: 'White tee' },
  { file: 'jeans', name: 'Blue jeans' },
  { file: 'sneakers', name: 'White sneakers' },
  { file: 'bag', name: 'Black bag' },
];

/** Shows that one photo of several clothes becomes a piece for each of them. */
const PhotoExample: React.FC = () => (
  <div className="PhotoExample">
    <img
      className="PhotoExample__photo"
      src={`${FOLDER}/photo.webp`}
      alt="One photo of a sweater, a T-shirt, jeans, sneakers and a bag laid on a bed"
    />
    <svg className="PhotoExample__arrow" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M3 12h18M14 5l7 7-7 7" />
    </svg>
    <ul aria-label="The pieces found in it">
      {PIECES.map(({ file, name }) => (
        <li key={file}>
          <img src={`${FOLDER}/${file}.webp`} alt="" />
          {name}
        </li>
      ))}
    </ul>
  </div>
);

export default PhotoExample;
