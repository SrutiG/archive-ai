import React, { useState } from 'react';
import { useShopVersions } from '../hooks/useShopVersions';
import { reportFailure } from '../utils/errorReports';
import type { FoundItem } from '../utils/findItems';
import { describePiece, type ShopVersion } from '../utils/shopVersions';

interface VersionStripProps {
  item: FoundItem;
  onChoose: (version: ShopVersion) => Promise<void>;
  onNoneTheirs: () => void;
  disabled: boolean;
}

/** Shop photos to pick from, right under a found piece. */
const VersionStrip: React.FC<VersionStripProps> = ({ item, onChoose, onNoneTheirs, disabled }) => {
  const { title } = item.values;
  const { versions, isSearching } = useShopVersions({ description: describePiece(item.values), enabled: true });
  const [isChoosing, setIsChoosing] = useState(false);
  const [chooseFailed, setChooseFailed] = useState(false);

  const choose = async (version: ShopVersion) => {
    setIsChoosing(true);
    setChooseFailed(false);
    try {
      await onChoose(version);
    } catch (error) {
      reportFailure('Could not use a shop listing', error);
      setChooseFailed(true);
    } finally {
      setIsChoosing(false);
    }
  };

  if (isSearching) {
    return <p className="VersionStrip" role="status">Looking for it in shops…</p>;
  }
  // "Find photo" is still there, and says more
  if (!versions?.length) {
    return null;
  }

  return (
    <div className="VersionStrip" role="group" aria-label={`Which ${title} is yours?`}>
      <p>{chooseFailed ? "We couldn't use that one. Please try again." : 'Which one is yours?'}</p>
      <ul>
        {versions.map(version => (
          <li key={version.imageUrl}>
            <button type="button" onClick={() => choose(version)} disabled={disabled || isChoosing} aria-label={version.title}>
              <img src={version.imageUrl} alt="" referrerPolicy="no-referrer" />
            </button>
          </li>
        ))}
        <li>
          <button type="button" onClick={onNoneTheirs} disabled={disabled || isChoosing}>None of these</button>
        </li>
      </ul>
    </div>
  );
};

export default VersionStrip;
