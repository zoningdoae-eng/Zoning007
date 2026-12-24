import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GOOGLE_SHEET_GID,
  DEFAULT_GOOGLE_SHEET_ID,
  DEFAULT_SHEET_TABS,
  MONTHLY_SHEET_TABS,
  buildGoogleSheetCsvUrl,
  buildGoogleSheetGidCsvUrl,
  getEnvSheetConfig,
} from './dataService';

test('getEnvSheetConfig defaults to DOAE Sheet ID, gid=1484762986, and All tab', () => {
  const cfg = getEnvSheetConfig();
  assert.equal(cfg.sheetId, DEFAULT_GOOGLE_SHEET_ID);
  assert.equal(cfg.sheetId, '1-RRFp9bLsazdQXD6QeDPC5b5BdQ2hoUMg8WMmaKFU7M');
  assert.equal(cfg.gid, DEFAULT_GOOGLE_SHEET_GID);
  assert.equal(cfg.gid, '1484762986');
  assert.deepEqual(cfg.tabs, DEFAULT_SHEET_TABS);
  assert.deepEqual(cfg.tabs, ['All']);
});

test('MONTHLY_SHEET_TABS contains exact 13 monthly Thai tab names (including มกราคม2569 without space)', () => {
  assert.equal(MONTHLY_SHEET_TABS.length, 13);
  assert.equal(MONTHLY_SHEET_TABS[0], 'มกราคม2569');
  assert.equal(MONTHLY_SHEET_TABS[1], 'กุมภาพันธ์ 2569');
  assert.equal(MONTHLY_SHEET_TABS[8], 'กันยายน 2569');
  assert.equal(MONTHLY_SHEET_TABS[12], 'มกราคม 2570');
});

test('buildGoogleSheetGidCsvUrl constructs direct gid=1484762986 export URL with optional cache-busting', () => {
  const base = buildGoogleSheetGidCsvUrl(DEFAULT_GOOGLE_SHEET_ID, '1484762986');
  assert.equal(
    base,
    'https://docs.google.com/spreadsheets/d/1-RRFp9bLsazdQXD6QeDPC5b5BdQ2hoUMg8WMmaKFU7M/export?format=csv&gid=1484762986'
  );

  const busted = buildGoogleSheetGidCsvUrl(
    DEFAULT_GOOGLE_SHEET_ID,
    '1484762986',
    1766360000000
  );
  assert.equal(
    busted,
    'https://docs.google.com/spreadsheets/d/1-RRFp9bLsazdQXD6QeDPC5b5BdQ2hoUMg8WMmaKFU7M/export?format=csv&gid=1484762986&t=1766360000000'
  );
});

test('buildGoogleSheetCsvUrl constructs gviz CSV export endpoint with optional cache-busting', () => {
  const url = buildGoogleSheetCsvUrl(DEFAULT_GOOGLE_SHEET_ID, 'มกราคม2569');
  assert.equal(
    url,
    'https://docs.google.com/spreadsheets/d/1-RRFp9bLsazdQXD6QeDPC5b5BdQ2hoUMg8WMmaKFU7M/gviz/tq?tqx=out:csv&sheet=%E0%B8%A1%E0%B8%81%E0%B8%A3%E0%B8%B2%E0%B8%84%E0%B8%A12569'
  );

  const busted = buildGoogleSheetCsvUrl(
    DEFAULT_GOOGLE_SHEET_ID,
    'กุมภาพันธ์ 2569',
    1766360000001
  );
  assert.ok(busted.endsWith('&t=1766360000001'));
});
