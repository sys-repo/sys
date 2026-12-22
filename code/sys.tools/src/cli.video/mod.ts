/**
 * @module
 * CLI utilities for processing and transforming video files.
 */
import { Fs } from './common.ts';
import { cli } from './m.cli.ts';
import { toolMain } from '../u.root/u.upgradeAdvisory.ts';
/**
 * Run the video tools CLI.
 */
export { cli };

/**
 * Library:
 */
export { VideoTools } from './m.VideoTools.ts';

/**
 * CLI entry-point:
 */
if (import.meta.main) await toolMain((argv) => cli(Fs.cwd('terminal'), argv));
