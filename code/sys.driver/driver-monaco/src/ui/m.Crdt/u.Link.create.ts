import { Err, Is, type t } from './common.ts';

export const create: t.EditorCrdt.Link.CreateDoc = async (ctx, repo, bounds) => {
  const { editor } = ctx;
  const fail = (message: string): t.EditorCrdt.Link.CreateResult => ({
    ok: false,
    error: { ...Err.std(message), kind: 'UNKNOWN' },
  });

  const model = editor.getModel();
  if (Is.nil(model)) return fail('The editor does not have a model');
  if (model.uri.toString() !== bounds.model.uri.toString()) {
    return fail("The editor's model URI does not match the URI on the clicked link");
  }

  const result = await repo.create({});
  if (!result.ok) return result;
  if (editor.getModel() !== model) {
    return fail('The editor changed models while creating the document');
  }

  const { range, startOffset } = bounds;
  const token = `crdt:${result.doc.id}`;
  editor.executeEdits('crdt.link.create', [{ range, text: token, forceMoveMarkers: true }]);

  const after = model.getPositionAt(startOffset + token.length);
  editor.setPosition(after);
  editor.revealPositionInCenterIfOutsideViewport?.(after);
  return result;
};
