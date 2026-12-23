/**
 * Keyed sequential mutation queue with latest-sequence tracking.
 * Prevents rapid-click race conditions where earlier API responses overwrite
 * newer optimistic UI state.
 */
export function createKeyedMutationQueue() {
  const seqByKey = new Map();
  const queueByKey = new Map();

  function enqueue(key, taskFn, { onSettled, onError } = {}) {
    const k = String(key ?? '__default__');
    const seq = (seqByKey.get(k) || 0) + 1;
    seqByKey.set(k, seq);

    const prev = queueByKey.get(k) || Promise.resolve();
    const next = prev
      .catch(() => {})
      .then(async () => {
        const isLatest = () => seqByKey.get(k) === seq;
        try {
          const result = await taskFn(isLatest);
          if (isLatest() && typeof onSettled === 'function') {
            onSettled(result);
          }
          return result;
        } catch (err) {
          if (isLatest() && typeof onError === 'function') {
            onError(err);
          }
          throw err;
        }
      });

    queueByKey.set(k, next.catch(() => {}));
    return next;
  }

  return { enqueue };
}

const defaultMutationQueue = createKeyedMutationQueue();

/**
 * Enqueue a keyed API mutation sequentially so rapid clicks on the same item
 * execute in order and only the latest settled response updates UI state.
 */
export function enqueueKeyedMutation(key, taskFn, options) {
  return defaultMutationQueue.enqueue(key, taskFn, options);
}

const ACTION_SUFFIX_RE = /\/(toggle-complete|toggle|complete|reschedule|cancel|read|mark-all-read|clear-all)$/;

/**
 * Derive a stable entity queue key from an API endpoint URL so rapid mutations
 * on the same resource (toggle, update, delete) always execute sequentially.
 */
export function getMutationKeyFromUrl(url) {
  const path = String(url || '').split('?')[0].replace(/\/+$/, '');
  return path.replace(ACTION_SUFFIX_RE, '') || '__default__';
}
