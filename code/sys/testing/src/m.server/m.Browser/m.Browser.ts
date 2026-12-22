import type { t } from './common.ts';
import { Executable } from './m.Executable.ts';
import { load } from './m.Load.ts';
import { Proof } from './m.Proof.ts';
import { ServiceWorker } from './m.ServiceWorker.ts';

/** Isolated browser loads, bundled package proofs and Service Worker observations. */
export const Browser: t.Browser.Lib = Object.freeze({ Executable, Proof, load, ServiceWorker });
