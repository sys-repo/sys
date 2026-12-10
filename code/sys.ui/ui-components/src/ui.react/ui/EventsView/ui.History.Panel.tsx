import { Component, createRef } from 'react';
import { css, type t } from './common.ts';
import { activeElementInScope, requestDisclosureArrow } from './u.ts';

type Props = {
  readonly panel?: t.Panel;
  readonly children?: t.ReactNode;
};

/** Keep the disclosure target mounted. Recover focus when collapse removes a focused history row. */
export class HistoryPanel extends Component<Props, object, boolean> {
  readonly #ref = createRef<HTMLElement>();

  override getSnapshotBeforeUpdate(prev: Props) {
    if (!prev.panel?.expanded || this.props.panel?.expanded) return false;
    // Sample focus before React removes the open history and the browser blurs it.
    const panel = this.#ref.current;
    return panel ? panel.contains(activeElementInScope(panel)) : false;
  }

  override componentDidUpdate(_: Props, _state: object, recoverFocus: boolean) {
    const panel = this.props.panel;
    const viewer = this.#ref.current?.parentElement;
    if (!recoverFocus || !panel || !viewer) return;
    // Check the document here: focus can have moved to a different DOM tree during collapse.
    const { activeElement, body } = viewer.ownerDocument;
    if (activeElement && activeElement !== body) return;
    const toggle = [...viewer.querySelectorAll<HTMLElement>('[aria-controls]')]
      .find((el) => el.getAttribute('aria-controls') === panel.controls);
    toggle?.focus({ preventScroll: true });
  }

  override render() {
    const { panel, children } = this.props;
    if (!panel) return null;
    const styles = { base: css({ marginTop: 6, minWidth: 0 }) };
    return (
      <section
        ref={this.#ref}
        id={panel.controls}
        aria-label='Event history'
        hidden={!panel.expanded}
        className={styles.base.class}
        onKeyDown={(e) => requestDisclosureArrow(e, 'ArrowLeft', panel.onToggle)}
      >
        {children}
      </section>
    );
  }
}
