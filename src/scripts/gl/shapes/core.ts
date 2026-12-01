import { Shape, type ShapeId } from './ids';
import { ShapeBuilder, mulberry32, type Vec3 } from './util';
import { globe } from './globe';
import { turbine } from './turbine';
import { network } from './network';
import { drop } from './drop';
import { fish } from './fish';
import { phone } from './phone';
import { specimen } from './specimen';
import { terrain } from './terrain';
import { galaxy, nebula, tunnel } from './space';

export type Generator = (b: ShapeBuilder) => Float32Array;

/**
 * Formas de la historia. Son cálculo puro: dependen solo del número de partículas y de la
 * semilla de cada una, así que dan lo mismo en el hilo principal y en el worker.
 */
export const CORE: [ShapeId, Generator][] = [
  [Shape.NEBULA, nebula],
  [Shape.GLOBE, globe],
  [Shape.TURBINE, turbine],
  [Shape.NETWORK, network],
  [Shape.DROP, drop],
  [Shape.FISH, fish],
  [Shape.PHONE, phone],
  [Shape.SPECIMEN, specimen],
  [Shape.TERRAIN, terrain],
  [Shape.TUNNEL, tunnel],
  [Shape.GALAXY, galaxy],
];

export const builder = (count: number, id: number) => new ShapeBuilder(count, mulberry32(1000 + id * 7919));

/** Mensajes de shapes.worker.ts al hilo principal. */
export type ShapeWorkerMessage =
  | { type: 'shape'; id: ShapeId; data: Float32Array }
  /** Al final: las puntas de los postes del terreno, que usan las etiquetas. */
  | { type: 'done'; pins: Vec3[] };
