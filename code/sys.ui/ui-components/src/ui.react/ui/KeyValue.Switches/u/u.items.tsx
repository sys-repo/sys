import { css, type t } from '../common.ts';
import { toRowGestureTarget } from '../../KeyValue/m.Cursor/u/u.dom.ts';
import { SwitchValue } from '../ui.Switch.tsx';
import { type SwitchRowInteraction, toInteraction } from './u.interaction.ts';
import { SwitchesIs } from './u.is.ts';

type InteractionOptions = Pick<t.KeyValueSwitches.Props, 'cursor' | 'onToggle'>;
type RenderOptions = t.KeyValueSwitches.ToItems.Options & InteractionOptions;
type ToItemsRenderOptions = RenderOptions & { labelIdScope: string };
type ToItemsInternalOptions = RenderOptions & {
  labelIdScope?: string;
  path?: readonly number[];
  targetPath?: t.ObjectPath;
};
type ToItemInternalOptions = t.KeyValueSwitches.ToItem.Options & InteractionOptions & {
  labelId?: string;
  target?: t.KeyValue.Cursor.Target;
};

/** Convert one switch input into a KeyValue row using only public conversion options. */
export const toItem: t.KeyValueSwitches.ToItem = (item, options = {}) => {
  const { enabled, theme, switch: switchOptions, index } = options;
  return toItemInternal(item, { enabled, theme, switch: switchOptions, index });
};

function toItemInternal(
  item: t.KeyValueSwitches.Row,
  options: ToItemInternalOptions = {},
): t.KeyValue.Item.Row {
  const { enabled, cursor, onToggle, labelId, target, index = 0 } = options;
  const interaction = toInteraction({ item, index, enabled, target, onToggle }, cursor);

  return {
    id: item.id,
    kind: 'row',
    k: <SwitchLabel item={item} interaction={interaction} labelId={labelId} />,
    v: (
      <SwitchValue
        item={item}
        interaction={interaction}
        labelId={labelId}
        theme={options.theme}
        switch={options.switch}
      />
    ),
    opacity: item.opacity,
    x: item.x,
    y: item.y,
  };
}

type SwitchLabelProps = {
  item: t.KeyValueSwitches.Row;
  interaction: SwitchRowInteraction;
  labelId?: string;
};

const SwitchLabel: t.FC<SwitchLabelProps> = (props) => {
  const { item, interaction, labelId } = props;
  const label = item.label ?? item.id;
  const styles = {
    base: css({
      cursor: interaction.enabled ? 'pointer' : undefined,
      userSelect: 'none',
    }),
  };

  return (
    <span
      id={labelId}
      className={styles.base.class}
      data-component='KeyValue.Switches.Label'
      aria-disabled={interaction.enabled ? undefined : true}
      onClick={interaction.enabled
        ? (e) => {
          if (toRowGestureTarget(e)) interaction.toggle(e);
        }
        : undefined}
    >
      {label}
    </span>
  );
};

/** Convert switch inputs into KeyValue items using only public conversion options. */
export const toItems: t.KeyValueSwitches.ToItems = (items = [], options = {}) => {
  const { enabled, theme, switch: switchOptions } = options;
  return toItemsInternal(items, { enabled, theme, switch: switchOptions });
};

/** Convert switch inputs for the render-owned `Switches.UI` surface. */
export function toItemsForRender(
  items: t.KeyValueSwitches.Item[] | undefined,
  options: ToItemsRenderOptions,
): t.KeyValue.Item[] {
  return toItemsInternal(items, { ...options, path: [] });
}

/**
 * Helpers:
 */
function toItemsInternal(
  items: t.KeyValueSwitches.Item[] = [],
  options: ToItemsInternalOptions = {},
): t.KeyValue.Item[] {
  const path = options.path ?? [];
  const targetPath = options.targetPath ?? [];

  return items.map((item, index) => {
    const itemPath = [...path, index];
    if (SwitchesIs.hr(item)) return item;

    const itemTargetPath = [...targetPath, item.id];
    if (SwitchesIs.group(item)) {
      return {
        id: item.id,
        kind: 'group',
        items: toItemsInternal(item.items, {
          ...options,
          path: itemPath,
          targetPath: itemTargetPath,
        }),
      };
    }

    const labelId = options.labelIdScope
      ? toLabelId(options.labelIdScope, itemPath, item.id)
      : undefined;
    return toItemInternal(item, {
      enabled: options.enabled,
      theme: options.theme,
      switch: options.switch,
      cursor: options.cursor,
      onToggle: options.onToggle,
      index,
      labelId,
      target: { path: itemTargetPath },
    });
  });
}

function toLabelId(scope: string, path: readonly number[], id: string): string {
  return `${scope}:KeyValue.Switches.Label:${path.join('.')}:${encodeURIComponent(id)}`;
}
