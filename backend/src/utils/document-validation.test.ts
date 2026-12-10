import assert from 'node:assert/strict';
import test from 'node:test';
import { validateDocumentMime } from './document-validation.js';
import { parsePositiveId } from './validation.js';

test('accepts a content-verified PDF marksheet', () => {
  assert.doesNotThrow(() =>
    validateDocumentMime('grade_12_marksheet', 'application/pdf', 'application/pdf')
  );
});

test('rejects PDF files for passport photos', () => {
  assert.throws(
    () => validateDocumentMime('passport_photo', 'application/pdf', 'application/pdf'),
    { code: 'UNSUPPORTED_FILE_TYPE' }
  );
});

test('rejects a declared MIME type that does not match the detected file content', () => {
  assert.throws(
    () => validateDocumentMime('id_proof', 'image/png', 'application/pdf'),
    { code: 'INVALID_FILE_CONTENT' }
  );
});

test('accepts a positive 64-bit integer ID and rejects an out-of-range ID', () => {
  assert.equal(parsePositiveId('9223372036854775807'), '9223372036854775807');
  assert.throws(
    () => parsePositiveId('9223372036854775808'),
    { statusCode: 400 }
  );
});
