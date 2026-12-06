import type { t } from './common.ts';

export function playbackFromNormalized(
  docid: string,
  normalized: t.SequenceNormalized,
): t.SpecTimelineManifest {
  const { meta } = normalized;
  type B = t.Timecode.Playback.Beat<t.SequenceBeatPayload>;
  const beats: readonly B[] = normalized.beats.map(({ pause, payload, src }) => ({
    ...(pause === undefined ? {} : { pause }),
    payload,
    src: { kind: 'video', logicalPath: src.ref, time: src.time },
  }));

  const composition = normalized.timecode;
  return { docid, composition, beats, meta } as t.SpecTimelineManifest;
}
