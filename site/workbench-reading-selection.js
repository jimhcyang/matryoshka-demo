// An intended missing argument should not lose to an ancillary source fact.
import {initialReading} from './workbench-standard-view.js?v=20261202-local1';

export function recordedInitialReading(readings, {selectedReadingId, producerSelectedReadingId} = {}) {
  const rows = Array.isArray(readings) ? readings : [];
  const id = row => row.reading?.id ?? row.id;
  if (typeof selectedReadingId === 'string' && rows.some(row => id(row) === selectedReadingId))
    return initialReading(rows, {selectedReadingId});
  const planned = typeof producerSelectedReadingId === 'string'
    ? rows.find(row => id(row) === producerSelectedReadingId) : null;
  const nonempty = row => Array.isArray(row.candidates) && row.candidates.length > 0;
  const argument = (planned?.reading ?? planned)?.function === 'argument';
  if (planned && (argument && nonempty(planned) || !rows.some(nonempty)))
    return initialReading(rows, {selectedReadingId: producerSelectedReadingId});
  return initialReading(rows);
}
