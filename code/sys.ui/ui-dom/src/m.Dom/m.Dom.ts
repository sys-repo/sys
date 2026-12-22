import type { t } from './common.ts';

import { UserHas } from '../m.Events/mod.ts';
import { Event } from './m.Dom.Event.ts';
import { Interactive } from './m.Dom.Interactive.ts';

/**
 * DOM focus, event containment, interactive targets and user interaction state.
 */
export const Dom: t.Dom.Lib = {
  Event,
  Interactive,
  UserHas,

  /**
   * Read focus as seen from the element's own document or shadow root.
   */
  activeElement(element) {
    // Named controls can mask DOM members on a form. Use the inherited operations.
    const node: Node = Object.getPrototypeOf(element);
    if (!Reflect.get(node, 'isConnected', element)) return null;

    // A connected element's root is a document or shadow root, even after adoption.
    const root = node.getRootNode.call(element);
    const scope: DocumentOrShadowRoot = Object.getPrototypeOf(root);
    return Reflect.get(scope, 'activeElement', root);
  },
};
