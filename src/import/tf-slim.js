// Only the parts of TensorFlow.js that basic-pitch needs.
export * from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-core/dist/register_all_gradients';
import '@tensorflow/tfjs-core/dist/public/chained_ops/register_all_chained_ops';
export { loadGraphModel, GraphModel } from '@tensorflow/tfjs-converter';
import '@tensorflow/tfjs-backend-cpu'; import '@tensorflow/tfjs-backend-webgl';
