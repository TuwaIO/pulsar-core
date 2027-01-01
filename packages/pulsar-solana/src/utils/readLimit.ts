/**
 * @file The longest one read over an RPC may take.
 */

/**
 * In milliseconds. A client over several URLs leaves a silent one after 10 seconds by itself, and this gives it the time to ask
 * others.
 */
const READ_LIMIT_MS = 30_000;

/**
 * What a read is sent with, so that it fails when it takes too long. A node can take a request and never answer: nothing else
 * ends such a read for minutes, and what waits for it stands still.
 *
 * @returns The options of `send`, with the clock started.
 */
export const readLimit = () => ({ abortSignal: AbortSignal.timeout(READ_LIMIT_MS) });
