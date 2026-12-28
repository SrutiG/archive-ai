import React from 'react';
import { Button, Message } from '../design-system';
import { isWebPage, type ShopPage } from '../hooks/useShopPage';

interface ShopLinkFieldProps {
  link: string;
  onChange: (link: string) => void;
  /** Reads the page into the form. Left out where the item came from a shop's page already. */
  shopPage?: ShopPage;
  disabled: boolean;
}

const ShopLinkField: React.FC<ShopLinkFieldProps> = ({ link, onChange, shopPage, disabled }) => {
  const change = (event: React.ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value);
    // A pasted link is complete, while a typed one is not until the user leaves the field
    if ((event.nativeEvent as InputEvent).inputType === 'insertFromPaste') {
      shopPage?.readNewLink(event.target.value.trim());
    }
  };

  return (
    <div className="form-group">
      <label htmlFor="productUrl">Link to the shop</label>
      <input
        id="productUrl"
        type="url"
        value={link}
        onChange={change}
        onBlur={() => shopPage?.readNewLink(link.trim())}
        placeholder="https://"
        disabled={disabled || shopPage?.isReading}
      />
      {isWebPage(link.trim()) && (
        <div className="shop-link-actions">
          <a href={link.trim()} target="_blank" rel="noreferrer">See it in the shop</a>
          {shopPage && !shopPage.isReading && (
            <Button type="button" variant="secondary" size="small" onClick={() => shopPage.takeAll(link.trim())} disabled={disabled}>
              Use this page&apos;s photo and details
            </Button>
          )}
        </div>
      )}
      {shopPage?.isReading && (
        <div className="shop-link-actions" role="status">
          Reading the shop&apos;s page...
          <Button type="button" variant="secondary" size="small" onClick={shopPage.stop}>Don&apos;t wait</Button>
        </div>
      )}
      {shopPage?.outcome && <Message tone={shopPage.outcome.tone} inline>{shopPage.outcome.text}</Message>}
    </div>
  );
};

export default ShopLinkField;
