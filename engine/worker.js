import { fit, BY_ID } from './fit.js';
onmessage = ({ data: { job, id, points } }) => {
  try { postMessage({ job, id, r: fit(BY_ID[id], points) }); }
  catch (e) { postMessage({ job, error: String(e) }); }
};
