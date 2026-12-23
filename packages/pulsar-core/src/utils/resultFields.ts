/**
 * @file The fields that make up the final result of a transaction.
 */

import { UpdatableTransactionFields } from '../types';

/**
 * The fields of a final result: a later write does not change them, and a record that is open again, or goes on under a new
 * hash, starts without them.
 *
 * @internal
 */
export const RESULT_FIELDS = [
  'status',
  'pending',
  'isError',
  'error',
  'mightHaveLanded',
  'finishedTimestamp',
  'replacedTxHash',
  'replacedReason',
] as const satisfies readonly (keyof UpdatableTransactionFields)[];
