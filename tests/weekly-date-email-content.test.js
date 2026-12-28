// Content-integrity guard for the 52 Dates weekly email send
// (worker/email-list-weekly.ts). The email copy in
// worker/weekly-date-email-content.ts is generated verbatim from the
// approved drafts (o2ol-52-dates-2027-weekly-emails-v1.md); this test
// fails if the generated content drifts from the campaign shape:
// 52 weeks, Mondays 7 days apart from 2027-01-04, subject/body/subject
// title in agreement, unsubscribe line present, and the known
// draft-vs-seasonal-map disagreement count unchanged (46 of 52 — the
// drafts were written in a different week order than the seasonal map;
// the mismatch is flagged in run records, never silently reconciled).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../worker/weekly-date-email-content.ts', import.meta.url), 'utf8');
const match = src.match(/export const WEEKLY_DATE_EMAILS = (\[[\s\S]*\]);/);
assert.ok(match, 'generated content array is present');
const weeks = JSON.parse(match[1]);

test('exactly 52 weekly emails, weeks numbered 1..52', () => {
  assert.equal(weeks.length, 52);
  weeks.forEach((w, i) => assert.equal(w.week, i + 1));
});

test('send Mondays start 2027-01-04 and step 7 days', () => {
  assert.equal(weeks[0].monday, '2027-01-04');
  assert.equal(weeks[51].monday, '2027-12-27');
  for (let i = 1; i < 52; i += 1) {
    const prev = Date.parse(`${weeks[i - 1].monday}T12:00:00Z`);
    const cur = Date.parse(`${weeks[i].monday}T12:00:00Z`);
    assert.equal(cur - prev, 7 * 24 * 3600 * 1000, `week ${weeks[i].week} Monday spacing`);
    assert.equal(new Date(cur).getUTCDay(), 1, `week ${weeks[i].week} is a Monday`);
  }
});

test('subject, body title and unsubscribe line agree in every week', () => {
  for (const w of weeks) {
    assert.equal(w.subject, `Week ${w.week} of 52: Your date this week is ${w.dateTitle}`);
    assert.ok(w.body.includes(`It's Week ${w.week} of the 52 Dates in 52 Weeks Challenge.`), `week ${w.week} body opener`);
    assert.ok(w.body.includes(`Your date this week: ${w.dateTitle}`), `week ${w.week} body title`);
    assert.ok(w.body.includes('Unsubscribe at any time'), `week ${w.week} unsubscribe line`);
    assert.ok(w.preview.length > 0, `week ${w.week} preview present`);
  }
});

test('draft-vs-seasonal-map title mismatch count is the known 46', () => {
  assert.equal(weeks.filter((w) => w.titleMismatch).length, 46);
  const agreeing = weeks.filter((w) => !w.titleMismatch).map((w) => w.week);
  assert.deepEqual(agreeing, [1, 11, 19, 31, 48, 50]);
});
