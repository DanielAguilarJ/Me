/**
 * Genera las formas de la historia fuera del hilo principal. Recibe el número de
 * partículas y devuelve cada forma en cuanto está lista (el búfer se transfiere, no se copia).
 */
import { CORE, builder, type ShapeWorkerMessage } from './shapes/core';
import { terrainPins } from './shapes/terrain';

const send = (msg: ShapeWorkerMessage, transfer: Transferable[] = []) => self.postMessage(msg, { transfer });

self.onmessage = (e: MessageEvent<number>) => {
  const count = e.data;
  for (const [id, gen] of CORE) {
    const data = gen(builder(count, id));
    send({ type: 'shape', id, data }, [data.buffer]);
  }
  send({ type: 'done', pins: terrainPins() });
};
