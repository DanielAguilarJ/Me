import type { Particles } from './Particles';
import { Shape, type ShapeId } from './shapes/ids';
import { CORE, builder, type Generator, type ShapeWorkerMessage } from './shapes/core';
import { setTerrainPins } from './shapes/terrain';
import type { Vec3 } from './shapes/util';
import { textShape, type TextLine, type ViewInfo } from './shapes/text';
import { yieldToMain } from '../core/env';

export const CORE_LAYERS = 12;
export const CAPTURE_LAYERS = 19;

interface CoreShapes {
  shapes: [ShapeId, Float32Array][];
  pins: Vec3[];
}

export interface ShapeJob {
  count: number;
  result: Promise<CoreShapes>;
  /** Detiene el worker si el resultado ya no se va a usar (p. ej. sin WebGL). */
  cancel: () => void;
}

/**
 * Empieza a generar las formas de la historia en un worker, para que el hilo principal
 * quede libre mientras cargan las fuentes y se prepara WebGL. El resultado es el mismo
 * que en el hilo principal (mismo código y mismas semillas).
 */
export function startShapes(count: number, onProgress: (p: number) => void): ShapeJob {
  let cancel = () => {};
  const result = new Promise<CoreShapes>((resolve, reject) => {
    const worker = new Worker(new URL('./shapes.worker.ts', import.meta.url), { type: 'module' });
    const fail = (reason: unknown) => {
      worker.terminate();
      reject(reason);
    };
    cancel = () => fail(new Error('shapes: cancelado'));
    const shapes: [ShapeId, Float32Array][] = [];
    worker.onmessage = (e: MessageEvent<ShapeWorkerMessage>) => {
      const msg = e.data;
      if (msg.type === 'shape') {
        shapes.push([msg.id, msg.data]);
        onProgress(shapes.length / CORE.length);
        return;
      }
      worker.terminate();
      resolve({ shapes, pins: msg.pins });
    };
    worker.onerror = fail;
    // Un mensaje que no se pudo deserializar nunca llega a onmessage: sin esto, la espera no acabaría.
    worker.onmessageerror = fail;
    worker.postMessage(count);
  });
  // Si nadie llega a usar el resultado (p. ej. sin WebGL), un fallo no debe salir en consola.
  result.catch(() => undefined);
  return { count, result, cancel: () => cancel() };
}

/**
 * Copia a la textura las formas del worker. Si no hay worker (o falló), las genera en el
 * hilo principal, una por tarea.
 */
export async function buildShapes(
  particles: Particles,
  opts: { extra: boolean; job: ShapeJob | null; onProgress: (p: number) => void },
) {
  const usable = !!opts.job && opts.job.count === particles.count;
  if (opts.job && !usable) opts.job.cancel();
  const fromWorker = usable && opts.job ? await opts.job.result.catch(() => null) : null;
  const list: [ShapeId, Generator][] = [];
  if (fromWorker) {
    for (const [id, data] of fromWorker.shapes) particles.setShape(id, data);
    setTerrainPins(fromWorker.pins);
  } else {
    list.push(...CORE);
  }
  if (opts.extra) {
    const [extra, products] = await Promise.all([import('./shapes/extra'), import('./shapes/products')]);
    list.push(
      [Shape.GEARS, extra.gears],
      [Shape.BARS, extra.bars],
      [Shape.SOLAR, products.solar],
      [Shape.SHAFT, products.shaft],
      [Shape.WEEKS, products.weeks],
      [Shape.BRAIN, products.brain],
      [Shape.CITYMAP, products.cityMap],
    );
  }
  for (let i = 0; i < list.length; i++) {
    const [id, gen] = list[i];
    await yieldToMain();
    particles.setShape(id, gen(builder(particles.count, id)));
    opts.onProgress((i + 1) / list.length);
  }
  await yieldToMain();
}

/** Forma del nombre en partículas (depende de la posición del texto en pantalla). */
export function buildTextShape(particles: Particles, lines: TextLine[], view: ViewInfo) {
  particles.setShape(Shape.TEXT, textShape(builder(particles.count, Shape.TEXT), lines, view));
}
