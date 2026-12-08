// BreezeLab 2.0 – Web Worker for Off-Thread Numerical Simulation
// Prevents UI blocking during multi-step Eulerian PDE integration.

import type { SimulationParams } from '../simulation/simulationTypes';
import { stepSolverWithStats } from '../simulation/solver';

export interface WorkerStepRequest {
  type: 'STEP_BATCH';
  requestId: number;
  C: Float64Array;
  params: SimulationParams;
  steps: number;
  currentTimeS: number;
}

export interface WorkerStepResponse {
  type: 'STEP_RESULT' | 'STEP_ERROR';
  requestId: number;
  nextC?: Float64Array;
  newTimeS?: number;
  injectedMassUg?: number;
  boundaryOutflowUg?: number;
  decayedMassUg?: number;
  error?: string;
}

self.onmessage = (e: MessageEvent<WorkerStepRequest>) => {
  const msg = e.data;
  if (msg.type !== 'STEP_BATCH') return;

  try {
    let current = msg.C;
    let t = msg.currentTimeS;
    let totalInjected = 0;
    let totalOutflow = 0;
    let totalDecayed = 0;

    for (let s = 0; s < msg.steps; s++) {
      if (t >= msg.params.duration) break;
      const res = stepSolverWithStats(current, msg.params, t);
      current = res.nextC;
      t = Number((t + msg.params.dt).toFixed(4));
      totalInjected += res.injectedMassUg;
      totalOutflow += res.boundaryOutflowUg;
      totalDecayed += res.decayedMassUg;
    }

    const reply: WorkerStepResponse = {
      type: 'STEP_RESULT',
      requestId: msg.requestId,
      nextC: current,
      newTimeS: t,
      injectedMassUg: totalInjected,
      boundaryOutflowUg: totalOutflow,
      decayedMassUg: totalDecayed,
    };

    (self as unknown as Worker).postMessage(reply, [current.buffer]);
  } catch (err: unknown) {
    const reply: WorkerStepResponse = {
      type: 'STEP_ERROR',
      requestId: msg.requestId,
      error: err instanceof Error ? err.message : 'Unknown solver worker error',
    };
    (self as unknown as Worker).postMessage(reply);
  }
};
