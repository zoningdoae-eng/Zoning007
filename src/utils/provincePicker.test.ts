import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProvincePickerGroups,
  formatProvincePickerLabel,
  getAllowedProvincesForSskIds,
  resolveSelectedProvinceForSsk,
} from './provincePicker';

test('getAllowedProvincesForSskIds cascades accurately for all SSKs and individual SSKs', () => {
  const all = getAllowedProvincesForSskIds([]);
  assert.equal(all.length, 77);

  const ssk1 = getAllowedProvincesForSskIds([1]);
  assert.equal(ssk1.length, 9);
  assert.ok(ssk1.includes('ลพบุรี'));
  assert.ok(ssk1.includes('ชัยนาท'));
  assert.ok(!ssk1.includes('เชียงใหม่'));

  const ssk4 = getAllowedProvincesForSskIds([4]);
  assert.equal(ssk4.length, 20);
  assert.ok(ssk4.includes('นครราชสีมา'));
  assert.ok(!ssk4.includes('ลพบุรี'));
});

test('formatProvincePickerLabel reflects exact SSK scope and province counts', () => {
  assert.equal(formatProvincePickerLabel([]), 'เลือกจังหวัด (77 จังหวัด)');
  assert.equal(formatProvincePickerLabel([1]), 'เลือกจังหวัดใน สสก.1 (9 จังหวัด)');
  assert.equal(formatProvincePickerLabel([6]), 'เลือกจังหวัดใน สสก.6 (17 จังหวัด)');
  assert.equal(
    formatProvincePickerLabel([1, 2]),
    'เลือกจังหวัดใน สสก.1, สสก.2 (17 จังหวัด)'
  );
});

test('buildProvincePickerGroups groups by SSK 1-6 when all selected, sorts by Range A count desc then Thai alphabetical, and filters by search query', () => {
  const counts = new Map<string, number>([
    ['ลพบุรี', 45],
    ['สระบุรี', 12],
    ['นครสวรรค์', 183],
    ['พิจิตร', 145],
  ]);

  // All SSKs -> 6 groups
  const allGroups = buildProvincePickerGroups([], counts, '');
  assert.equal(allGroups.length, 6);
  assert.equal(allGroups[0].sskName, 'สสก.1 ชัยนาท');
  assert.equal(allGroups[0].options[0].province, 'ลพบุรี');
  assert.equal(allGroups[0].options[0].countA, 45);
  assert.equal(allGroups[0].options[1].province, 'สระบุรี');
  assert.equal(allGroups[0].options[1].countA, 12);
  // Zero-count provinces sorted Thai alphabetically (กรุงเทพมหานคร before ชัยนาท)
  assert.equal(allGroups[0].options[2].province, 'กรุงเทพมหานคร');
  assert.equal(allGroups[0].options[2].countA, 0);

  // SSK 6 only -> 1 group with 17 provinces, นครสวรรค์ first
  const ssk6Groups = buildProvincePickerGroups([6], counts, '');
  assert.equal(ssk6Groups.length, 1);
  assert.equal(ssk6Groups[0].options.length, 17);
  assert.equal(ssk6Groups[0].options[0].province, 'นครสวรรค์');
  assert.equal(ssk6Groups[0].options[1].province, 'พิจิตร');

  // Search query with or without "จ." prefix
  const searchRes = buildProvincePickerGroups([], counts, 'จ.ลพ');
  assert.equal(searchRes.length, 1);
  assert.equal(searchRes[0].options.length, 1);
  assert.equal(searchRes[0].options[0].province, 'ลพบุรี');
});

test('resolveSelectedProvinceForSsk keeps valid province in scope and auto-switches to highest Range A province on SSK change', () => {
  const counts = new Map<string, number>([
    ['ลพบุรี', 45],
    ['สระบุรี', 12],
    ['นครราชสีมา', 89],
    ['ขอนแก่น', 123],
  ]);

  // Keep when still inside SSK 4
  assert.equal(
    resolveSelectedProvinceForSsk('นครราชสีมา', [4], counts),
    'นครราชสีมา'
  );

  // Switch from นครราชสีมา (SSK 4) to SSK 1 -> auto-picks ลพบุรี (45, highest in SSK 1)
  assert.equal(
    resolveSelectedProvinceForSsk('นครราชสีมา', [1], counts),
    'ลพบุรี'
  );

  // Switch to SSK 5 where all counts are 0 -> picks first alphabetically in SSK 5 (กระบี่)
  assert.equal(
    resolveSelectedProvinceForSsk('ลพบุรี', [5], counts),
    'กระบี่'
  );

  // Empty selection in SSK 4 -> picks ขอนแก่น (123)
  assert.equal(resolveSelectedProvinceForSsk('', [4], counts), 'ขอนแก่น');
});
