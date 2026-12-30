import { Component, type RefObject } from 'react';
import { Arr, DataAttr } from '../common.ts';
import type { ProjectionAnimationModel } from '../u/mod.ts';

type Props = ProjectionAnimationModel & {
  readonly root: RefObject<HTMLDivElement | null>;
};
type Snapshot = { element: HTMLElement; top: number }[];

/** Observe the shells, never wrap them: projection can disappear on any sibling edit. */
export class Projection extends Component<Props, object, Snapshot | null> {
  #animations: Animation[] = [];

  override getSnapshotBeforeUpdate(prev: Props) {
    const { order, root, transition } = this.props;
    const table = root.current;
    if (!table || Arr.equal(order, prev.order)) return null;

    // An empty snapshot stops the previous move; null above leaves it running.
    const view = table.ownerDocument.defaultView;
    const reduced = view?.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || transition.duration === 0) return [];

    // Measure before cancelling: an interrupted move starts at its visible position.
    const shells = table.querySelectorAll<HTMLElement>(`:scope > [${DataAttr.projection}]`);
    return Array.from(shells, (element) => ({ element, top: element.getBoundingClientRect().top }));
  }

  override componentDidUpdate(_: Props, _state: object, before: Snapshot | null) {
    if (!before) return;
    this.#cancel();
    // Read all destinations before starting any new animation.
    const moves = before.filter(({ element }) => element.isConnected).map(({ element, top }) => ({
      element,
      dy: top - element.getBoundingClientRect().top,
    }));
    for (const { element, dy } of moves) {
      if (!dy) continue;
      const frames = { translate: [`0 ${dy}px`, 'none'] };
      this.#animations.push(element.animate(frames, this.props.transition));
    }
  }

  override componentWillUnmount() {
    this.#cancel();
  }

  #cancel() {
    for (const animation of this.#animations) animation.cancel();
    this.#animations = [];
  }

  override render() {
    return null;
  }
}
