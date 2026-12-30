import assert from 'node:assert/strict';
import test from 'node:test';
import { dayIn, fetchMonth, pickMonth } from './contributions.mjs';
import { draw } from './page.mjs';

const page = (nodes = [], endCursor = null, hasNextPage = false) => ({ nodes: nodes.map((occurredAt) => ({ occurredAt })), pageInfo: { hasNextPage, endCursor } });
const answer = (body, ok = true) => ({ ok, status: ok ? 200 : 401, json: async () => body });
const user = (parts) => ({ data: { user: { login: 'Ada', contributionsCollection: {
  contributionCalendar: { weeks: [{ contributionDays: [{ date: '2024-02-29', contributionCount: 3 }, { date: '2024-03-01', contributionCount: 9 }] }] },
  commitContributionsByRepository: [{ contributions: page(['2024-02-29T08:00:00Z']) }], prs: page(), reviews: page(), issues: page(), ...parts,
} } } });

test('months', () => {
  const now = '2025-01-15';
  assert.equal(pickMonth('current', now), '2025-01');
  assert.equal(pickMonth('previous', now), '2024-12');
  assert.equal(pickMonth('2024-02', now), '2024-02');
  assert.throws(() => pickMonth('2024-13', now), /`month` must be/);
});

test('reads every page and leaves out other months', async () => {
  const sent = [];
  const replies = [user({ prs: page(['2024-02-01T01:00:00Z'], 'next', true) }), user({ prs: page(['2024-02-02T01:00:00Z', '2024-03-01T01:00:00Z'], 'end') })];
  const marks = await fetchMonth({ username: 'ada', month: '2024-02', token: 'x', request: async (_url, { body }) => {
    sent.push(JSON.parse(body).variables);
    return answer(replies[sent.length - 1]);
  } });
  assert.deepEqual(sent.map(({ prs }) => prs), [undefined, 'next']);
  assert.deepEqual([...marks.days.prs], ['2024-02-01', '2024-02-02']);
  assert.deepEqual([...marks.days.commits], ['2024-02-29']);
  assert.deepEqual(marks.totals, { '2024-02-29': 3 });
});

test('uses the time zone for everything but commits', async () => {
  const marks = await fetchMonth({ username: 'ada', month: '2024-02', timezone: 'Asia/Kolkata', token: 'x', request: async (_url, { body }) => {
    const { from, to } = JSON.parse(body).variables;
    assert.deepEqual([from, to], ['2024-01-31T00:00:00.000Z', '2024-03-01T23:59:59.000Z']);
    return answer(user({ issues: page(['2024-01-31T20:00:00Z', '2024-02-10T20:00:00Z', '2024-02-29T20:00:00Z']) }));
  } });
  assert.deepEqual([...marks.days.issues], ['2024-02-01', '2024-02-11']);
  assert.deepEqual([...marks.days.commits], ['2024-02-29']);
  assert.throws(() => dayIn('Mars/Base'), /`timezone` must be/);
});

test('explains an unknown user, such as an organization, and a refused token', async () => {
  const ask = (reply) => fetchMonth({ username: 'acme', month: '2024-02', token: 'x', request: async () => reply });
  await assert.rejects(ask(answer({ data: { user: null }, errors: [{ type: 'NOT_FOUND', message: 'x' }] })), /set `username` to a person/);
  await assert.rejects(ask(answer({}, false)), /status 401/);
});

test('draws a cross per marked day and nothing after today', () => {
  const day = (number) => `2024-02-0${number}`;
  const marks = { username: 'ada', month: '2024-02', totals: { [day(1)]: 2, [day(2)]: 0 },
    days: { commits: new Set([day(1), day(3)]), prs: new Set([day(1)]), reviews: new Set(), issues: new Set() } };
  const svg = draw({ ...marks, today: day(2) });
  assert.equal(svg.match(/translate\(/g).length, 2);
  assert.equal(svg.match(/<circle/g).length, 2);
  assert.match(svg, /FEBRUARY 2024/);
  assert.match(svg, />29</);
  assert.doesNotMatch(svg, /NaN|undefined/);
});
