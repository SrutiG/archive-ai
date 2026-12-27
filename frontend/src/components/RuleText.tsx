import React from 'react';
import type { WardrobeItem } from '../App';
import { Text } from '../design-system';
import type { StyleRuleDraft } from '../hooks/useStyleRules';

/** A rule in words, with the items it keeps apart that are still in the wardrobe. */
const RuleText: React.FC<{ rule: StyleRuleDraft; items: WardrobeItem[] }> = ({ rule, items }) => {
  const [firstTitles, secondTitles] = (rule.neverTogether ?? []).map(ids =>
    items.filter(item => ids.includes(item.id)).map(item => item.title).join(', ')
  );
  return (
    <>
      <Text>{rule.text}</Text>
      {firstTitles && secondTitles && (
        <Text variant="small">Never {firstTitles} with {secondTitles}</Text>
      )}
    </>
  );
};

export default RuleText;
