# Module 3 + DAA Cheatsheet

Scope: moderation, repeated-question identification, Knowledge Repository, and DAA exam prep. Paths cross-checked against imports and commits `729bec2`, `46c419e`, and `139ce13`.

| Group | Paths | Purpose (max 6 words) | Next.js / React concept |
|---|---|---|---|
| Pages | `src/app/moderation/`; `src/app/knowledge/` (incl. `exam-prep/`, `revision-pack/`) | Moderation and verified-knowledge screens | App Router, dynamic segments, `searchParams` |
| API routes | `src/app/api/moderation/`; `src/app/api/knowledge/` | Reviews, search, progress, flags | GET/PATCH/PUT Route Handlers |
| API routes | `src/app/api/doubts/similar/route.js`; `src/app/api/doubts/[id]/duplicate/route.js` | Finds and links repeated doubts | Text search, dynamic route |
| Components | `src/components/moderation/`; `src/components/knowledge/`; `src/components/KnowledgeExamPrep.jsx` | Queue, library, DAA interactions | Client Components, hooks |
| Models | `src/models/Knowledge*.js`; `src/models/ModerationLog.js` | Repository and moderation records | Mongoose schemas, references |
| Lib/services | `src/lib/answer-moderation.js`; `src/lib/moderation.js`; `src/lib/moderation-stats.js`; `src/lib/flagged-report-service.mjs` | Enforces reviews, metrics, reports | Server services, transactions |
| Lib/services | `src/lib/duplicate-suggestions.js`; `src/lib/similarity.js`; `src/lib/knowledge-service.js`; `src/lib/knowledge-search.mjs`; `src/lib/knowledge-constants.js`; `src/lib/course-service.js`; `src/lib/daa-seed-metadata.mjs` | Matches doubts; filters DAA entries | Text search, aggregation, ES modules |
| Scripts | `scripts/seed-daa.js`; `scripts/verify-module3-persistence.mjs` | Seeds DAA; verifies persistence | Node.js scripts |

**Shared files changed in history/imports - edit carefully:** `src/lib/db.js`; `src/models/{Answer,Doubt,User,Report,Notification,AuditLog}.js`; `src/lib/session.js`, `src/lib/auth/roles.mjs`, `src/lib/navigation.mjs`, `src/components/Navbar.jsx`; `src/app/layout.jsx`, `src/app/globals.css`, `src/styles/theme.css`; `src/lib/{api-errors,moderation,notifications,audit-log,courses,course-service}.js`; `src/components/{StatusBadge,MarkdownContent,ReportButton}.jsx`; `src/app/api/reports/`, `src/app/api/doubts/similar/route.js`, `src/app/api/doubts/[id]/duplicate/route.js`; `scripts/seed-improvements.js`, `scripts/seed-development.mjs`. The doubt routes and seed scripts span modules.

## Five screen-ready snippets

1. **Verify permission** - `src/lib/answer-moderation.js:42-45`
```js
const requiredPermission = action === 'REJECTED' ? 'canRejectAnswer' : 'canVerifyAnswer';
const { session, user, error, status } = await requirePermission(requiredPermission);
if (error) return Response.json({ msg: error }, { status });
```

2. **Verify doubt; upsert KnowledgeEntry** - `src/lib/answer-moderation.js:137,145,172`
```js
{ $set: { status: 'VERIFIED' } },
...
await KnowledgeEntry.findOneAndUpdate(
    { answer: answer._id },
...
{ upsert: true, new: true, setDefaultsOnInsert: true, session: transaction }
```

3. **Similar-doubts query** - `src/app/api/doubts/similar/route.js:22-31`
```js
const filter = { $text: { $search: q }, status: 'VERIFIED', flaggedForReview: { $ne: true } };
if (course) filter.course = course;
if (topic) filter.topic = topic;
if (unitNumber && /^\d{1,2}$/.test(unitNumber)) filter.unitNumber = Number(unitNumber);
const results = await Doubt.find(
    filter,
    { score: { $meta: 'textScore' }, title: 1, course: 1, topic: 1, unitNumber: 1, status: 1 }
).sort({ score: { $meta: 'textScore' } }).limit(5);
```

4. **Exam-prep API filter** - `src/app/api/knowledge/exam-prep/route.js:47-54`
```js
const sharedConditions = [ACTIVE_ENTRY_STATUS];
if (courseCode) sharedConditions.push({ course: courseCode });
if (difficulty) sharedConditions.push({ difficulty });
if (marksValue) sharedConditions.push({ marks: Number(marksValue) });
if (query) sharedConditions.push(buildKnowledgeSearchFilter(query));
const conditions = [...sharedConditions];
if (unassignedUnit) conditions.push({ $or: [{ unitNumber: { $exists: false } }, { unitNumber: null }] });
else if (unitValue) conditions.push({ unitNumber: Number(unitValue) });
```

5. **React state + effect cleanup** - `src/components/moderation/AnswerQueue.jsx:18,46-49`
```js
const [items, setItems] = useState([]);
...
useEffect(() => {
    const timer = setTimeout(load, 200);
    return () => clearTimeout(timer);
}, [load]);
```

## Viva: React (4) and Next.js (4)

| Question | Two-line answer |
|---|---|
| **React - What does `useState` do?** | Keeps component data between renders.<br>`setItems` updates the queue after fetching. |
| **React - Why use `useEffect` here?** | Runs loading when dependencies change.<br>Cleanup clears its pending timeout. |
| **React - Why `useCallback` for `load`?** | Memoizes the loader for its dependencies.<br>The effect can depend on that callback. |
| **React - Why debounce queue loading?** | `setTimeout` delays the request by 200 ms.<br>Cleanup cancels it if dependencies change. |
| **Next.js - What is `route.js` for?** | It defines an App Router API endpoint.<br>Exported `PATCH` handles verification. |
| **Next.js - What does `[id]` mean?** | It is a dynamic route segment.<br>The handler receives that record ID in `params`. |
| **Next.js - How does exam prep read filters?** | The server page awaits `searchParams`.<br>It passes normalized values to the client component. |
| **Next.js - What does `withApiErrors` add?** | It wraps the exported route handler.<br>The wrapper centralizes API error handling. |
