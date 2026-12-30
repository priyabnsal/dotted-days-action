const query = `query ($login: String!, $from: DateTime!, $to: DateTime!, $prs: String, $reviews: String, $issues: String) {
  user(login: $login) {
    login
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
      commitContributionsByRepository(maxRepositories: 100) { contributions(first: 100) { nodes { occurredAt } } }
      prs: pullRequestContributions(first: 100, after: $prs) { nodes { occurredAt } pageInfo { hasNextPage endCursor } }
      reviews: pullRequestReviewContributions(first: 100, after: $reviews) { nodes { occurredAt } pageInfo { hasNextPage endCursor } }
      issues: issueContributions(first: 100, after: $issues) { nodes { occurredAt } pageInfo { hasNextPage endCursor } }
    }
  }
}`;
const paged = ['prs', 'reviews', 'issues'];

/** Makes a function that gives a time's calendar day, as `YYYY-MM-DD`, in a time zone. */
export function dayIn(timeZone) {
  let format;
  try { format = new Intl.DateTimeFormat('en', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }); }
  catch { throw new Error('`timezone` must be a name such as `Asia/Kolkata`.'); }
  return (time) => {
    const parts = Object.fromEntries(format.formatToParts(time).map(({ type, value }) => [type, value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  };
}

/** Turns `current`, `previous` or `YYYY-MM` into `YYYY-MM`. */
export function pickMonth(value, today) {
  if (value === 'current') return today.slice(0, 7);
  if (value === 'previous') return new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 1)).toISOString().slice(0, 7);
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(value)) throw new Error('`month` must be `current`, `previous`, or a month such as `2026-12`.');
  return value;
}

export const daysIn = (month) => {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
};

/** The days someone committed, opened a pull request, reviewed or opened an issue, and each day's total. */
export async function fetchMonth({ username, month, timezone = 'UTC', token, request = fetch }) {
  if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(username)) throw new Error('`username` must be a GitHub username.');
  if (!token) throw new Error('`token` is missing.');
  // A day extra on each side, because the month starts and ends at different moments around the world.
  const [year, number] = month.split('-').map(Number);
  const variables = {
    login: username,
    from: new Date(Date.UTC(year, number - 1, 0)).toISOString(),
    to: new Date(Date.UTC(year, number, 1, 23, 59, 59)).toISOString(),
  };
  const local = dayIn(timezone);
  const days = { commits: new Set(), prs: new Set(), reviews: new Set(), issues: new Set() };
  const totals = {};
  const add = (set, nodes, toDay) => nodes.forEach((node) => {
    const day = node && toDay(node.occurredAt);
    if (day?.startsWith(month)) set.add(day);
  });
  let login = username;
  for (let more = true; more;) {
    const response = await request(process.env.GITHUB_GRAPHQL_URL || 'https://api.github.com/graphql', {
      method: 'POST',
      headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'dotted-days-action' },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`GitHub answered with status ${response.status}. Check \`token\`, or try again later.`);
    const { data, errors } = await response.json();
    if (!data?.user) {
      throw new Error(!errors || errors.some(({ type }) => type === 'NOT_FOUND')
        ? `There is no GitHub user called ${username}. For an organization's repository, set \`username\` to a person.`
        : errors[0].message);
    }
    login = data.user.login;
    const found = data.user.contributionsCollection;
    for (const { contributionDays } of found.contributionCalendar.weeks) {
      for (const { date, contributionCount } of contributionDays) if (date.startsWith(month)) totals[date] = contributionCount;
    }
    for (const { contributions } of found.commitContributionsByRepository) {
      // GitHub dates commits by day, not by time, so these must not be moved to another time zone.
      add(days.commits, contributions.nodes, (time) => time.slice(0, 10));
    }
    more = false;
    for (const kind of paged) {
      add(days[kind], found[kind].nodes, (time) => local(new Date(time)));
      const { hasNextPage, endCursor } = found[kind].pageInfo;
      if (endCursor) variables[kind] = endCursor;
      more ||= hasNextPage;
    }
  }
  return { username: login, days, totals };
}
