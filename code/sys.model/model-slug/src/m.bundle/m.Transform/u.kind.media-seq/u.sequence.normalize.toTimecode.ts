import { Is, type t } from './common.ts';

export function sequenceToTimecode(
  sequence: readonly t.SequenceItem[],
  opts: { docid?: string; yamlPath?: t.ObjectPath } = {},
): t.SequenceNormalized {
  const { docid, yamlPath } = opts;
  const timecode: t.Timecode.Composite.Spec = [];
  const beats: t.SequenceBeat[] = [];

  for (const item of sequence) {
    if (!('video' in item) || item.video === undefined) continue;
    const { video, slice, timestamps } = item;
    const src = String(video).trim();
    if (!src) continue;

    timecode.push({ src, ...(slice === undefined ? {} : { slice }) });
    for (const beat of beatsFromTimestamps(src, timestamps)) beats.push(beat);
  }

  return {
    timecode,
    beats,
    meta: { docid, path: yamlPath ? { yaml: yamlPath } : undefined },
  };
}

function* beatsFromTimestamps(
  ref: t.StringRef,
  timestamps?: t.SequenceTimestamps,
): Iterable<t.SequenceBeat> {
  if (Is.nil(timestamps)) return;
  for (const [label, entry] of Object.entries(timestamps)) {
    const time = parseTimestamp(label);
    if (Is.nil(time)) continue;
    yield {
      src: { ref, time },
      pause: parsePause(entry.pause),
      payload: timestampPayload(entry),
    };
  }
}

function timestampPayload(entry: t.SequenceTimestampEntry): t.SequenceBeatPayload {
  const { title, image, text } = entry;
  return {
    ...(title === undefined ? {} : { title }),
    ...(image === undefined ? {} : { image }),
    ...(text === undefined ? {} : { text: timestampText(text) }),
  };
}

function timestampText(text: t.SequenceTimestampText): t.SequenceTimestampText {
  const { headline, tagline, body } = text;
  return {
    ...(headline === undefined ? {} : { headline }),
    ...(tagline === undefined ? {} : { tagline }),
    ...(body === undefined ? {} : { body }),
  };
}

function parsePause(input?: string): t.Msecs | undefined {
  const match = /^\s*(\d+(?:\.\d+)?)s\s*$/i.exec(input ?? '');
  if (Is.nil(match)) return undefined;
  const seconds = Number(match[1]);
  return Is.numeric(seconds) ? seconds * 1_000 : undefined;
}

function parseTimestamp(input: string): t.Msecs | undefined {
  // Sequence timestamps also allow short clock fields and fractional seconds (e.g. 1:02:03.4).
  const match = /^(?:(\d{1,2}):)?([0-5]?\d):([0-5]?\d)(?:\.(\d{1,3}))?$/.exec(input.trim());
  if (Is.nil(match)) return undefined;
  const [, hours = '0', minutes, seconds, fraction = ''] = match;
  const millis = Number(fraction.padEnd(3, '0'));
  return Number(hours) * 3_600_000 + Number(minutes) * 60_000 + Number(seconds) * 1_000 + millis;
}
