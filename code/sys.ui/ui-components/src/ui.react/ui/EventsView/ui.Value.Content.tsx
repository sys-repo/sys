import type { KeyboardEvent } from 'react';
import { KeyValue } from '../KeyValue/mod.ts';
import { css, D, Is, Keyboard, type t } from './common.ts';
import { newest, shownCount } from './u.ts';
import { Count } from './ui.Value.Count.tsx';
import { Items } from './ui.Value.Items.tsx';

type Props<E extends t.EventWithKind> = Omit<t.EventsView.ValueProps<E>, 'disclosure'> & {
  readonly panel?: t.Panel;
  readonly externalHistory?: boolean;
};

export const valueContentStyle = css({ minWidth: 0, maxWidth: '100%', overflowWrap: 'anywhere' });

export function ValueContent<E extends t.EventWithKind>(props: Props<E>) {
  const content = renderContent(props);
  if (Is.nil(content)) return null;
  const { externalHistory, panel, style } = props;
  const onKeyDown = externalHistory && panel
    ? (e: KeyboardEvent<HTMLDivElement>) => handleDisclosureArrow(e, panel)
    : undefined;
  return <div className={css(valueContentStyle, style).class} onKeyDown={onKeyDown}>{content}</div>;
}

/** Let the focused count request open on Right and close on Left. */
function handleDisclosureArrow(e: KeyboardEvent<HTMLDivElement>, panel: t.Panel) {
  const key = panel.expanded ? 'ArrowLeft' : 'ArrowRight';
  if (e.key !== key || e.defaultPrevented || e.nativeEvent.isComposing) return;
  if (Keyboard.Is.modified(Keyboard.modifiers(e))) return;
  const { currentTarget, target } = e;
  // The standalone value contains only the count control.
  if (target !== currentTarget.firstElementChild) return;
  const scope = currentTarget.getRootNode();
  if (!('activeElement' in scope) || scope.activeElement !== target) return;
  e.preventDefault();
  if (!e.repeat) panel.onToggle();
}

function renderContent<E extends t.EventWithKind>(props: Props<E>) {
  const { items, renderItem, mode = D.mode, tail, theme, panel, externalHistory } = props;
  const total = items.length;
  if (total === 0) return mode === 'list' ? null : <KeyValue.EmptyValue />;

  const shown = shownCount(total, tail);
  if (mode === 'list') return <Items items={newest(items, shown)} renderItem={renderItem} />;

  return (
    <>
      <Count {...{ total, shown, theme, panel }} showChevron={externalHistory} />
      {panel && !externalHistory && (
        <div id={panel.controls} hidden={!panel.expanded}>
          {panel.expanded && <Items items={newest(items, shown)} renderItem={renderItem} />}
        </div>
      )}
    </>
  );
}
