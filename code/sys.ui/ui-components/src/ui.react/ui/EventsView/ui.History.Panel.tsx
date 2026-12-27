import { Component, createRef } from 'react';
import { css, Dom, type t } from './common.ts';
import { requestDisclosureArrow } from './u.ts';

type Props = {
  readonly panel?: t.Panel;
  readonly children?: t.ReactNode;
};

/** Return stranded focus to open history, or to its count after collapse. */
export class HistoryPanel extends Component<Props, object, Element | null> {
  readonly #ref = createRef<HTMLElement>();

  override getSnapshotBeforeUpdate(prev: Props) {
    const panel = this.#ref.current;
    if (!prev.panel?.expanded || !panel) return null;
    // Sample before React removes the focused row and the browser blurs it.
    const active = Dom.activeElement(panel);
    return active && panel.contains(active) ? active : null;
  }

  override componentDidUpdate(_: Props, _state: object, previous: Element | null) {
    const panel = this.props.panel;
    const section = this.#ref.current;
    const viewer = section?.parentElement;
    if (!previous || previous.isConnected || !panel || !viewer) return;
    // Focus may have moved to a different DOM tree during the commit.
    const { activeElement, body } = viewer.ownerDocument;
    if (activeElement && activeElement !== body) return;
    if (panel.expanded) {
      section.querySelector<HTMLElement>(':scope > *')?.focus({ preventScroll: true });
      return;
    }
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
