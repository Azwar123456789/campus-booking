// End-to-end check of the live API (docs/DEPLOYMENT.md). Run from the Mac:
//   node scripts/verify-production.mjs https://api.booking.campuskoreskole.dk <demo password>
// Uses only fictive demo users. Bookings it makes are cancelled again (the lessons are > 3 days ahead).
const [base, password] = process.argv.slice(2);
if (!base || !password) {
  console.error(
    'usage: node scripts/verify-production.mjs <base url> <demo password>',
  );
  process.exit(1);
}
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ check: name, ok, detail });
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ` – ${detail}` : ''}`);
};
const call = async (method, path, token, body) => {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, json, headers: res.headers };
};
const login = async (email) => {
  const r = await call('POST', '/auth/login', null, { email, password });
  return r.status === 200 ? r.json : null;
};

const health = await call('GET', '/health');
check(
  'GET /api/health',
  health.status === 200 && health.json?.database === 'up',
  JSON.stringify(health.json),
);
for (const h of [
  'strict-transport-security',
  'x-content-type-options',
  'x-frame-options',
]) {
  check(
    `header ${h}`,
    Boolean(health.headers.get(h)),
    health.headers.get(h) ?? 'missing',
  );
}

check('401 without token', (await call('GET', '/auth/me')).status === 401);
const badLogin = await call('POST', '/auth/login', null, {
  email: 'emma.hansen@example.com',
  password: 'wrong-password',
});
check('401 on wrong password', badLogin.status === 401);
// After a password change the old demo password must be refused (given only via the environment).
if (process.env.DEMO_PASSWORD_OLD) {
  const oldLogin = await call('POST', '/auth/login', null, {
    email: 'emma.hansen@example.com',
    password: process.env.DEMO_PASSWORD_OLD,
  });
  check('old demo password refused (401)', oldLogin.status === 401);
}

const student = await login('emma.hansen@example.com');
const instructor = await login('anna.kjaer@example.com');
check('login student', Boolean(student?.accessToken));
check('login instructor', Boolean(instructor?.accessToken));
if (!student || !instructor) {
  console.log(
    'Stopping: demo users could not log in (seed not run, or another demo password?).',
  );
  process.exit(1);
}
const s = student.accessToken;
const studentId = student.user.id;
check(
  '403 student creates lesson',
  (
    await call('POST', '/lessons', s, {
      type: 'theory',
      startsAt: '2031-01-01T10:00:00Z',
      endsAt: '2031-01-01T11:00:00Z',
      capacity: 5,
    })
  ).status === 403,
);
const ai = await call(
  'POST',
  `/students/${studentId}/ai-summaries`,
  instructor.accessToken,
);
check(
  'AI disabled in production (503 AI_DISABLED)',
  ai.status === 503 && ai.json?.error === 'AI_DISABLED',
  `${ai.status}`,
);
const summaries = await call('GET', `/students/${studentId}/ai-summaries`, s);
check(
  'stored (synthetic) AI summaries readable',
  summaries.status === 200 && Array.isArray(summaries.json),
  `${summaries.json?.length ?? 0} rows`,
);

// The same question to all three databases must give the same answer.
const from = new Date(Date.now() + 3 * 86400000).toISOString();
const prefixes = { postgres: '', mongodb: '/mongo', neo4j: '/neo4j' };
const lists = {};
const progress = {};
for (const [db, prefix] of Object.entries(prefixes)) {
  const l = await call(
    'GET',
    `${prefix}/lessons?from=${encodeURIComponent(from)}&limit=20`,
    s,
  );
  lists[db] =
    l.status === 200 ? l.json.items.map((i) => `${i.id}:${i.seatsLeft}`) : null;
  check(
    `${db}: GET lessons`,
    l.status === 200 && l.json.items.length > 0,
    `${l.status}, ${l.json?.items?.length ?? 0} items`,
  );
  const p = await call('GET', `${prefix}/students/${studentId}/progress`, s);
  progress[db] = p.json;
  check(`${db}: GET progress`, p.status === 200, JSON.stringify(p.json));
}
check(
  'lessons identical in MongoDB and Postgres',
  JSON.stringify(lists.mongodb) === JSON.stringify(lists.postgres),
);
check(
  'lessons identical in Neo4j and Postgres',
  JSON.stringify(lists.neo4j) === JSON.stringify(lists.postgres),
);
check(
  'progress identical in all three',
  JSON.stringify(progress.mongodb) === JSON.stringify(progress.postgres) &&
    JSON.stringify(progress.neo4j) === JSON.stringify(progress.postgres),
);

// Book and cancel a theory class in each database (rules: overlap, capacity, deadline).
for (const [db, prefix] of Object.entries(prefixes)) {
  const l = await call(
    'GET',
    `${prefix}/lessons?from=${encodeURIComponent(from)}&type=theory&onlyAvailable=true&limit=10`,
    s,
  );
  let booked = null;
  let lastError = '';
  for (const lesson of l.json?.items ?? []) {
    const b = await call('POST', `${prefix}/lessons/${lesson.id}/bookings`, s);
    if (b.status === 201) {
      booked = b.json;
      break;
    }
    lastError = `${b.status} ${b.json?.error ?? ''}`;
  }
  check(
    `${db}: book a theory class`,
    Boolean(booked),
    booked ? booked.id : lastError,
  );
  if (booked) {
    const again = await call(
      'POST',
      `${prefix}/lessons/${booked.lessonId}/bookings`,
      s,
    );
    check(
      `${db}: same class twice → 409 ALREADY_BOOKED`,
      again.status === 409 && again.json?.error === 'ALREADY_BOOKED',
      `${again.status} ${again.json?.error ?? ''}`,
    );
    const c = await call(
      'POST',
      `${prefix}/bookings/${booked.id}/cancellation`,
      s,
    );
    check(
      `${db}: cancel in time`,
      c.status === 200 && c.json?.status === 'cancelled',
      `${c.status}`,
    );
  }
}

const failed = results.filter((r) => !r.ok);
console.log(
  `\n${results.length - failed.length}/${results.length} checks passed`,
);
process.exit(failed.length ? 1 : 0);
