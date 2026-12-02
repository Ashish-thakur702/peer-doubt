import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { DAA_SEEDED_KNOWLEDGE } from '../src/lib/daa-seed-metadata.mjs';

const NAMESPACE = 'improvements:';
const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

function loadLocalEnvironment() {
    if (process.env.MONGODB_URI) return;
    const envPath = path.resolve(process.cwd(), '.env.local');
    if (!fs.existsSync(envPath)) return;
    if (typeof process.loadEnvFile === 'function') {
        process.loadEnvFile(envPath);
        return;
    }
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
        if (!match || Object.hasOwn(process.env, match[1])) continue;
        process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, '$2');
    }
}

loadLocalEnvironment();
if (process.env.MONGODB_DNS_SERVERS) {
    try {
        const servers = process.env.MONGODB_DNS_SERVERS.split(',').map((server) => server.trim()).filter(Boolean);
        if (servers.length) dns.setServers(servers);
    } catch { /* The app DB helper applies its own DNS defaults. */ }
}

const { default: connectDB } = await import('../src/lib/db.js');
const { default: User } = await import('../src/models/User.js');
const { default: Course } = await import('../src/models/Course.js');
const { default: CourseFollow } = await import('../src/models/CourseFollow.js');
const { default: Doubt } = await import('../src/models/Doubt.js');
const { default: Answer } = await import('../src/models/Answer.js');
const { default: KnowledgeEntry } = await import('../src/models/KnowledgeEntry.js');
const { default: KnowledgeBookmark } = await import('../src/models/KnowledgeBookmark.js');
const { default: KnowledgeView } = await import('../src/models/KnowledgeView.js');
const { default: Report } = await import('../src/models/Report.js');
const { default: ModerationLog } = await import('../src/models/ModerationLog.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');
const { default: Notification } = await import('../src/models/Notification.js');
const { default: NotificationPreference } = await import('../src/models/NotificationPreference.js');
const { default: RateLimitBucket } = await import('../src/models/RateLimitBucket.js');
const { COURSE_CATALOG } = await import('../src/lib/courses.mjs');
const { writeAuditLog } = await import('../src/lib/audit-log.js');

const SEEDED_MODELS = [
    ['courses', Course], ['courseFollows', CourseFollow], ['doubts', Doubt], ['answers', Answer],
    ['knowledgeentries', KnowledgeEntry], ['reports', Report], ['moderationlogs', ModerationLog],
    ['auditlogs', AuditLog], ['notifications', Notification],
];

const INDEX_MODELS = [
    Course, CourseFollow, Doubt, Answer, KnowledgeEntry, KnowledgeBookmark, KnowledgeView,
    Report, ModerationLog, AuditLog, Notification, NotificationPreference, RateLimitBucket,
];

const KNOWLEDGE_CONTENT = [
    {
        course: 'DAA', ...DAA_SEEDED_KNOWLEDGE['improvements:knowledge:01'],
        answer: 'Here a = 2, b = 2, and f(n) = n. Since n^(log_b a) = n^(log_2 2) = n, f(n) matches the critical term. The balanced case gives T(n) = Θ(n log n), assuming the recurrence has a constant-size base case and the usual regularity conditions.',
    },
    {
        course: 'DAA', ...DAA_SEEDED_KNOWLEDGE['improvements:knowledge:02'],
        answer: 'Each level splits the input into halves, so there are Θ(log n) levels. Merging all subarrays at one level processes Θ(n) elements, giving Θ(n log n) total work. The merge is stable when equal keys are copied from the left subarray before equal keys from the right, preserving their original relative order.',
    },
    {
        course: 'DAA', ...DAA_SEEDED_KNOWLEDGE['improvements:knowledge:03'],
        answer: 'Take an optimal schedule and compare its first activity with the activity that finishes earliest. Replacing the optimal schedule’s first activity with the earliest-finishing one cannot reduce the time available for the remaining activities. The same argument applies to the remaining compatible suffix, proving the greedy choice is safe by induction.',
    },
    {
        course: 'DAA', ...DAA_SEEDED_KNOWLEDGE['improvements:knowledge:04'],
        answer: 'Dijkstra finalizes the unvisited vertex with the smallest tentative distance and assumes no later path can improve it. A negative edge can make a path through a later vertex cheaper after that finalization. Use Bellman–Ford when negative edges may occur; it also detects a reachable negative-weight cycle.',
    },
    {
        course: 'OS', unitNumber: 3, topic: 'Semaphores', title: 'Binary and counting semaphore use cases',
        question: 'When should a binary semaphore be used instead of a counting semaphore?',
        answer: 'A binary semaphore has values 0 or 1 and can coordinate exclusive access or signal an event. A counting semaphore tracks a nonnegative number of identical available resources, such as connection slots. Correctness depends on pairing each successful acquire with a release and protecting the shared state consistently.',
        tags: ['concurrency', 'synchronization'],
    },
    {
        course: 'OS', unitNumber: 3, topic: 'Deadlocks', title: 'The four necessary conditions for deadlock',
        question: 'What four conditions must hold at the same time for a deadlock to be possible?',
        answer: 'The conditions are mutual exclusion, hold and wait, no preemption, and circular wait. A system can prevent deadlock by ensuring at least one condition cannot hold. For example, a global lock ordering prevents circular wait when every thread acquires locks in the same order.',
        tags: ['deadlocks', 'resource allocation'],
    },
    {
        course: 'OS', unitNumber: 4, topic: 'Page Replacement', title: 'Why FIFO can show Belady’s anomaly',
        question: 'How can adding a frame increase page faults under FIFO replacement?',
        answer: 'FIFO evicts the page that has been resident the longest, regardless of how recently it was used. Its frame sets are not guaranteed to be nested as capacity grows, so an additional frame can change the eviction sequence and produce more faults. This is Belady’s anomaly; stack algorithms such as LRU do not exhibit it.',
        tags: ['virtual memory', 'page faults'],
    },
    {
        course: 'OS', unitNumber: 4, topic: 'Virtual Memory', title: 'Effective access time with a TLB',
        question: 'How do I calculate effective memory access time when a TLB hit avoids one memory read?',
        answer: 'Let the TLB lookup take ε, memory access take m, and hit ratio be h. If a hit needs one memory access and a miss needs two, then EAT = h(ε + m) + (1 − h)(ε + 2m). Include the TLB lookup in both paths unless the hardware overlaps it with another operation.',
        tags: ['TLB', 'address translation'],
    },
    {
        course: 'DBMS', unitNumber: 3, topic: 'Normalization', title: 'Choosing between 3NF and BCNF',
        question: 'What is the practical difference between 3NF and BCNF during decomposition?',
        answer: 'For every nontrivial functional dependency X → A, BCNF requires X to be a superkey. 3NF also permits the dependency when A is a prime attribute. BCNF removes more redundancy, but a BCNF decomposition may lose dependency preservation; a 3NF synthesis can preserve dependencies while remaining lossless.',
        tags: ['functional dependencies', 'database design'],
    },
    {
        course: 'DBMS', unitNumber: 4, topic: 'ACID Properties', title: 'What isolation guarantees in a transaction',
        question: 'Does the ACID isolation property mean transactions always run one at a time?',
        answer: 'No. Isolation requires concurrent executions to behave consistently with the database’s chosen isolation level; it does not require physical serialization. Serializable isolation aims for equivalence to some serial order, while weaker levels may allow anomalies such as nonrepeatable reads or phantoms.',
        tags: ['transactions', 'concurrency control'],
    },
    {
        course: 'DBMS', unitNumber: 4, topic: 'Serializability', title: 'Testing conflict serializability with a precedence graph',
        question: 'How does a cycle in a precedence graph tell me whether a schedule is conflict-serializable?',
        answer: 'Create one node per transaction and add an edge Ti → Tj when conflicting operations from Ti occur before operations from Tj on the same item. A cycle means the schedule is not conflict-serializable. An acyclic graph has a topological order, which gives an equivalent serial schedule.',
        tags: ['serial schedules', 'transactions'],
    },
    {
        course: 'DBMS', unitNumber: 5, topic: 'B-Trees', title: 'Why B+ tree data pages are linked',
        question: 'What is the main difference between a B+ tree and a B-tree for range queries?',
        answer: 'A B+ tree stores search keys and child pointers in internal nodes while records or record pointers live in leaves. Leaves are linked in key order, so a range scan finds its first leaf and then walks sequentially. A B-tree may store records in internal nodes, but does not get this same leaf-scan property by default.',
        tags: ['indexing', 'range queries'],
    },
    {
        course: 'CN', unitNumber: 3, topic: 'TCP', title: 'The sequence numbers in TCP’s three-way handshake',
        question: 'What do SYN, SYN-ACK, and ACK establish in a TCP connection?',
        answer: 'The client sends SYN with initial sequence number x. The server replies SYN-ACK with its initial sequence number y and acknowledgment x + 1. The client sends ACK y + 1. This confirms both directions and synchronizes sequence-number state; it does not itself encrypt the connection.',
        tags: ['transport layer', 'connection setup'],
    },
    {
        course: 'CN', unitNumber: 2, topic: 'Subnetting', title: 'Usable addresses in a /27 subnet',
        question: 'For 192.168.10.64/27, what are the network, broadcast, and usable host addresses?',
        answer: 'A /27 leaves 5 host bits, so each block contains 2^5 = 32 addresses. This block spans 192.168.10.64 through 192.168.10.95. The network address is .64, the broadcast address is .95, and the usual usable host range is .65 through .94.',
        tags: ['IP addressing', 'CIDR'],
    },
    {
        course: 'CN', unitNumber: 4, topic: 'DNS', title: 'Recursive and iterative DNS lookups',
        question: 'How does a recursive DNS resolver differ from an iterative DNS server?',
        answer: 'A recursive resolver returns the final answer or an error to its client, doing the work of contacting other DNS servers. An iterative server returns the best information it has, often a referral to another server. A recursive resolver commonly follows iterative referrals through root, TLD, and authoritative servers, then caches the result according to its TTL.',
        tags: ['name resolution', 'caching'],
    },
    {
        course: 'WD', unitNumber: 1, topic: 'HTTP and HTTPS', title: 'Choosing HTTP PUT or PATCH for an update',
        question: 'When is PUT preferable to PATCH in a REST API?',
        answer: 'PUT represents replacement of the target resource with the supplied representation and is defined as idempotent: repeating the same request has the same intended effect. PATCH applies partial modifications; it is not automatically idempotent, so the patch format and operation semantics determine whether retries are safe.',
        tags: ['REST', 'idempotency'],
    },
    {
        course: 'WD', unitNumber: 3, topic: 'State and Effects', title: 'Why an effect cleanup runs before the next effect',
        question: 'Why should a React effect that subscribes to an event remove the old listener?',
        answer: 'React runs an effect’s cleanup before re-running that effect with changed dependencies and when the component unmounts. Removing the old listener prevents duplicate subscriptions and stale closures. For asynchronous fetches, abort the request or ignore its result during cleanup so an outdated response cannot overwrite newer state.',
        tags: ['React', 'effects', 'cleanup'],
    },
    {
        course: 'WD', unitNumber: 5, topic: 'Security Headers', title: 'Defending a web form against stored XSS',
        question: 'Why should a web app escape user text even when it also has a Content-Security-Policy?',
        answer: 'A Content-Security-Policy is defense in depth and may reduce what injected scripts can do, but it does not make unsafe HTML rendering safe. Render untrusted text as text, sanitize any supported markup with a strict allowlist, and avoid APIs that insert raw HTML. Use CSP to further restrict script sources and framing.',
        tags: ['XSS', 'content security policy'],
    },
    {
        course: 'CC', unitNumber: 1, topic: 'Shared Responsibility', title: 'How cloud shared responsibility changes by service model',
        question: 'Which security tasks remain the customer’s responsibility in a managed cloud service?',
        answer: 'The provider secures the underlying infrastructure, but customers still manage identities, permissions, data classification, and configuration. Responsibility for operating systems and runtime components varies by IaaS, PaaS, and SaaS. Check the provider’s model for the exact service rather than assuming that “managed” means all controls are handled for you.',
        tags: ['cloud security', 'IAM'],
    },
    {
        course: 'CC', unitNumber: 2, topic: 'Object Storage', title: 'Choosing object storage or block storage',
        question: 'Why is object storage a better fit for images than a database server’s boot disk?',
        answer: 'Object storage exposes whole objects with metadata through an API and is designed to scale for durable, often unstructured data such as images and backups. Block storage presents an addressable disk to a virtual machine and suits filesystems or databases needing low-latency random reads and writes. The application should store object identifiers and access policy separately from the blob.',
        tags: ['cloud storage', 'object storage'],
    },
    {
        course: 'CC', unitNumber: 4, topic: 'Auto Scaling', title: 'Why stateless services scale horizontally more easily',
        question: 'What should an application do with session state before adding more stateless instances?',
        answer: 'Move session state out of an individual instance into a shared store or use signed client-side session data when appropriate. Then any healthy instance can handle the next request. Also make background jobs idempotent and ensure shared dependencies, database capacity, and health checks can handle the added concurrency.',
        tags: ['scalability', 'sessions'],
    },
    {
        course: 'OOP', unitNumber: 1, topic: 'Encapsulation', title: 'Encapsulation compared with abstraction',
        question: 'How are encapsulation and abstraction different in object-oriented design?',
        answer: 'Encapsulation keeps an object’s state and invariants behind a controlled interface. Abstraction exposes the essential operations while hiding implementation details. A class can provide abstraction through its public methods and use encapsulation to prevent callers from placing the object in an invalid state.',
        tags: ['object-oriented design', 'classes'],
    },
    {
        course: 'OOP', unitNumber: 4, topic: 'Collections', title: 'The equals and hashCode contract in Java',
        question: 'What must be true about hashCode when two Java objects are equal?',
        answer: 'If a.equals(b) is true, a.hashCode() must equal b.hashCode(). Unequal objects may share a hash code, so collisions are allowed. If equals uses mutable fields that also contribute to hashCode, changing those fields while an object is in a HashSet or HashMap can make it unreachable by lookup.',
        tags: ['Java', 'hashing'],
    },
    {
        course: 'OOP', unitNumber: 2, topic: 'Inheritance', title: 'Applying the Liskov substitution principle',
        question: 'What kind of behavior violates the Liskov substitution principle?',
        answer: 'A subtype violates the principle when callers relying on the base type’s documented guarantees cannot safely use the subtype. For example, a subtype that rejects inputs the base type promises to accept strengthens preconditions and can break clients. Prefer a new interface or composition when the subtype cannot honor the base contract.',
        tags: ['inheritance', 'substitutability'],
    },
    {
        course: 'COA', unitNumber: 2, topic: 'Pipelining', title: 'Data, control, and structural pipeline hazards',
        question: 'How do forwarding and stalls solve different pipeline hazards?',
        answer: 'Forwarding routes a result directly from a later pipeline stage to a dependent instruction, reducing data-hazard stalls when the value is available in time. A load-use dependency may still need a stall. Control hazards from branches are handled by prediction or by waiting for the branch result; structural hazards require enough hardware resources or scheduled stalls.',
        tags: ['processor pipeline', 'hazards'],
    },
    {
        course: 'COA', unitNumber: 3, topic: 'Cache Memory', title: 'Address fields in a direct-mapped cache',
        question: 'How many offset, index, and tag bits are used for 32-bit addresses, 64 cache lines, and 16-byte blocks?',
        answer: 'A 16-byte block needs log2(16) = 4 offset bits. Sixty-four lines need log2(64) = 6 index bits. The remaining 32 − 4 − 6 = 22 bits form the tag. The index selects one line, the tag checks whether that line contains the requested memory block, and the offset selects a byte within it.',
        tags: ['cache mapping', 'address fields'],
    },
];

const REVISION_INDICES = new Set([2, 9, 17]);
const PENDING_ANSWER_DAYS_AGO = [5, 4, 2];
const REPORT_REASON_LABELS = {
    INCORRECT: 'Incorrect or misleading content',
    OUTDATED: 'Outdated explanation',
    DUPLICATE: 'Duplicate question',
    OTHER: 'Other concern',
};

const dateDaysAgo = (days, offsetMs = 0) => new Date(Date.now() - days * MS_PER_DAY + offsetMs);

function stableKey(section, suffix) {
    return `${NAMESPACE}${section}:${suffix}`;
}

async function upsertDemo(Model, demoKey, values) {
    const stamp = values.createdAt || new Date();
    return Model.findOneAndUpdate(
        { demoKey, isDemoData: true },
        { $set: { ...values, isDemoData: true, demoKey, createdAt: stamp, updatedAt: values.updatedAt || stamp } },
        { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true, timestamps: false },
    );
}

function matchingUnit(courseCode, topic) {
    const course = COURSE_CATALOG.find((item) => item.code === courseCode);
    if (!course) return null;
    const normalizedTopic = String(topic || '').toLocaleLowerCase().replace(/[^a-z0-9]/g, '');
    return course.units.find((unit) => unit.topics.some((item) => {
        const normalizedItem = item.toLocaleLowerCase().replace(/[^a-z0-9]/g, '');
        return normalizedTopic === normalizedItem || normalizedItem.includes(normalizedTopic) || normalizedTopic.includes(normalizedItem);
    })) || course.units[0];
}

async function backfillDemoUnitAssignments() {
    const courseCodes = COURSE_CATALOG.map(({ code }) => code);
    const [demoDoubts, demoEntries] = await Promise.all([
        Doubt.find({ isDemoData: true, course: { $in: courseCodes }, $or: [{ unitNumber: { $exists: false } }, { unitNumber: null }] }).select('_id course topic').lean(),
        KnowledgeEntry.find({ isDemoData: true, course: { $in: courseCodes }, $or: [{ unitNumber: { $exists: false } }, { unitNumber: null }] }).select('_id course topic').lean(),
    ]);
    const doubtOps = demoDoubts.flatMap((item) => {
        const unit = matchingUnit(item.course, item.topic);
        return unit ? [{ updateOne: { filter: { _id: item._id, isDemoData: true }, update: { $set: { unitNumber: unit.unitNumber } } } }] : [];
    });
    const entryOps = demoEntries.flatMap((item) => {
        const unit = matchingUnit(item.course, item.topic);
        return unit ? [{ updateOne: { filter: { _id: item._id, isDemoData: true }, update: { $set: { unitNumber: unit.unitNumber } } } }] : [];
    });
    if (doubtOps.length) await Doubt.bulkWrite(doubtOps, { ordered: false });
    if (entryOps.length) await KnowledgeEntry.bulkWrite(entryOps, { ordered: false });
    return { doubts: doubtOps.length, knowledgeEntries: entryOps.length };
}

async function ensureCourseCatalog(facultyUsers) {
    const result = new Map();
    for (const item of COURSE_CATALOG) {
        const existing = await Course.findOne({ code: item.code }).lean();
        const ownKey = stableKey('course', item.code.toLocaleLowerCase());
        if (existing && (!existing.isDemoData || existing.demoKey !== ownKey)) {
            result.set(item.code, existing);
            continue;
        }
        const assignedFaculty = facultyUsers
            .filter((person) => (person.assignedCourses || []).includes(item.code))
            .map(({ _id }) => _id);
        const course = await upsertDemo(Course, ownKey, {
            code: item.code,
            title: item.title,
            department: item.department,
            semester: item.semester,
            units: item.units,
            assignedFaculty,
            active: true,
            createdAt: existing?.createdAt || dateDaysAgo(60),
        });
        result.set(item.code, course.toObject());
    }
    return result;
}

async function seedKnowledgeEntries(users) {
    const records = [];
    for (const [index, item] of KNOWLEDGE_CONTENT.entries()) {
        const course = COURSE_CATALOG.find(({ code }) => code === item.course);
        const unit = course?.units.find(({ unitNumber }) => unitNumber === item.unitNumber);
        if (!unit?.topics.includes(item.topic)) throw new Error(`The seed topic ${item.course}/${item.topic} is not in the course catalog.`);
        const key = stableKey('knowledge', String(index + 1).padStart(2, '0'));
        const createdAt = dateDaysAgo(34 - (index % 23));
        const submittedAt = new Date(createdAt.getTime() + 5 * MS_PER_MINUTE);
        const forwardedAt = new Date(submittedAt.getTime() + 35 * MS_PER_MINUTE);
        const verifiedAt = new Date(forwardedAt.getTime() + (35 + (index % 5) * 20) * MS_PER_MINUTE);
        const student = users.students[index % users.students.length];
        const helper = users.helpers[index % users.helpers.length];
        const revisionHistory = REVISION_INDICES.has(index);
        const initialDraft = `Initial draft for ${item.topic}: the explanation missed an important assumption and needed a clearer example.`;
        const revisions = revisionHistory ? [{
            content: initialDraft,
            text: initialDraft,
            editedBy: helper._id,
            createdAt: new Date(verifiedAt.getTime() - 50 * MS_PER_MINUTE),
            editedAt: new Date(verifiedAt.getTime() - 50 * MS_PER_MINUTE),
        }] : [];
        const moderationHistory = [
            ...(revisionHistory ? [{
                moderator: users.faculty._id,
                action: 'NEEDS_IMPROVEMENT',
                reason: 'Clarify the reasoning and state the assumptions.',
                feedback: 'Clarify the reasoning and state the assumptions.',
                rating: 3,
                createdAt: new Date(verifiedAt.getTime() - 65 * MS_PER_MINUTE),
            }] : []),
            { moderator: users.faculty._id, action: 'VERIFIED', reason: '', rating: 4 + (index % 2), feedback: 'Reviewed against the course material.', createdAt: verifiedAt },
        ];
        const doubt = await upsertDemo(Doubt, `${key}:doubt`, {
            title: item.title,
            description: item.question,
            course: item.course,
            topic: item.topic,
            unitNumber: item.unitNumber,
            tags: item.tags,
            author: student._id,
            isAnonymous: false,
            status: 'VERIFIED',
            duplicateLinkCount: 0,
            createdAt,
        });
        const answer = await upsertDemo(Answer, `${key}:answer`, {
            doubt: doubt._id,
            helper: helper._id,
            content: item.answer,
            status: 'VERIFIED',
            submittedAt,
            forwardedAt,
            verifiedBy: users.faculty._id,
            verifiedAt,
            returnToQueue: 'CR',
            moderationHistory,
            revisions,
            createdAt: submittedAt,
        });
        const entry = await upsertDemo(KnowledgeEntry, key, {
            answer: answer._id,
            doubt: doubt._id,
            verifiedBy: users.faculty._id,
            verifiedAt,
            title: item.title,
            course: item.course,
            topic: item.topic,
            unitNumber: item.unitNumber,
            question: item.question,
            answerContent: item.answer,
            tags: item.tags,
            viewCount: 19 + ((index * 43) % 251),
            helpfulCount: 3 + ((index * 11) % 35),
            status: 'ACTIVE',
            createdAt: verifiedAt,
        });
        records.push({ item, doubt, answer, entry, createdAt, submittedAt, forwardedAt, verifiedAt });
    }
    return records;
}

async function seedDuplicateClusters(records, students) {
    const clusterIndices = [0, 4, 8, 12, 16];
    const clusterDoubts = [];
    for (const [clusterIndex, recordIndex] of clusterIndices.entries()) {
        const canonical = records[recordIndex];
        const duplicates = [];
        for (let duplicateIndex = 0; duplicateIndex < 3; duplicateIndex += 1) {
            const createdAt = dateDaysAgo(44 - clusterIndex * 5 - duplicateIndex);
            const duplicate = await upsertDemo(Doubt, stableKey('duplicate', `${clusterIndex + 1}-${duplicateIndex + 1}`), {
                title: `Question about ${canonical.item.topic.toLocaleLowerCase()} (${duplicateIndex + 1})`,
                description: `I am reviewing ${canonical.item.topic.toLocaleLowerCase()} in ${canonical.item.course}. Could someone explain the same idea with a small example?`,
                course: canonical.item.course,
                topic: canonical.item.topic,
                unitNumber: canonical.item.unitNumber,
                tags: canonical.item.tags,
                author: students[(clusterIndex + duplicateIndex) % students.length]._id,
                status: 'DUPLICATE',
                duplicateOf: canonical.doubt._id,
                duplicateLinkCount: 0,
                createdAt,
            });
            duplicates.push(duplicate);
        }
        await Doubt.updateOne(
            { _id: canonical.doubt._id, isDemoData: true, demoKey: `${stableKey('knowledge', String(recordIndex + 1).padStart(2, '0'))}:doubt` },
            { $set: { duplicateLinkCount: duplicates.length } },
        );
        clusterDoubts.push({ canonical: canonical.doubt, duplicates });
    }
    return clusterDoubts;
}

async function seedPendingQueue(users) {
    const codes = ['DAA', 'OS', 'DBMS'];
    const pending = [];
    for (const [index, daysAgo] of PENDING_ANSWER_DAYS_AGO.entries()) {
        const course = COURSE_CATALOG.find(({ code }) => code === codes[index]);
        const unit = course.units[index];
        const topic = unit.topics[0];
        const submittedAt = dateDaysAgo(daysAgo, 0);
        const forwardedAt = new Date(submittedAt.getTime() + 20 * MS_PER_MINUTE);
        const doubt = await upsertDemo(Doubt, stableKey('sla-doubt', String(index + 1)), {
            title: `A pending review question about ${topic}`,
            description: `Can someone explain the key steps for ${topic.toLocaleLowerCase()} in ${course.title}? I have included the assumptions from the lecture notes and would appreciate a checked explanation.`,
            course: course.code,
            topic,
            unitNumber: unit.unitNumber,
            author: users.students[index % users.students.length]._id,
            status: 'ANSWERED',
            assignedHelper: users.helpers[index % users.helpers.length]._id,
            createdAt: submittedAt,
        });
        const answer = await upsertDemo(Answer, stableKey('sla-answer', String(index + 1)), {
            doubt: doubt._id,
            helper: users.helpers[index % users.helpers.length]._id,
            content: `I have drafted a course-specific explanation of ${topic.toLocaleLowerCase()}. The main idea is to state the assumptions first, show each step, and then check the result against the definition.`,
            status: 'FACULTY_PENDING',
            submittedAt,
            forwardedAt,
            returnToQueue: 'FACULTY',
            moderationHistory: [{ moderator: users.cr._id, action: 'FORWARDED_TO_FACULTY', reason: '', createdAt: forwardedAt }],
            createdAt: submittedAt,
        });
        pending.push({ doubt, answer });
    }
    return pending;
}

async function seedReports(records, duplicates, users) {
    const openReportData = [
        ['INCORRECT', 'Please check whether this question was already covered in the canonical thread.'],
        ['DUPLICATE', 'This question appears to repeat a classmate’s earlier question.'],
        ['OTHER', 'The question may need a clearer course or unit reference.'],
        ['DUPLICATE', 'The same topic was discussed in the linked canonical question.'],
    ];
    const reports = [];
    for (const [index, [reasonCategory, details]] of openReportData.entries()) {
        const cluster = duplicates[index];
        const target = cluster.duplicates[index % cluster.duplicates.length];
        const createdAt = dateDaysAgo(8 - index);
        const report = await upsertDemo(Report, stableKey('report', `open-${index + 1}`), {
            targetType: 'doubt',
            target: target._id,
            reporter: users.students[index % users.students.length]._id,
            reasonCategory,
            reason: REPORT_REASON_LABELS[reasonCategory],
            details,
            status: 'OPEN',
            decisionHistory: [],
            createdAt,
        });
        reports.push(report);
    }

    const dismissedDoubt = duplicates[4].duplicates[0];
    reports.push(await upsertDemo(Report, stableKey('report', 'dismissed'), {
        targetType: 'doubt',
        target: dismissedDoubt._id,
        reporter: users.students[0]._id,
        reasonCategory: 'OTHER',
        reason: REPORT_REASON_LABELS.OTHER,
        details: 'The report was reviewed and the question remains useful to the course.',
        status: 'DISMISSED',
        handledBy: users.faculty._id,
        decisionNote: 'The question is distinct enough to keep.',
        resolvedAt: dateDaysAgo(3),
        decisionHistory: [{ moderator: users.faculty._id, action: 'DISMISSED', reason: 'The question is distinct enough to keep.', createdAt: dateDaysAgo(3) }],
        createdAt: dateDaysAgo(6),
    }));

    const revisionTarget = records[5];
    const revisionAt = dateDaysAgo(2);
    const revisionNote = 'Please add the edge case and explain the conditions under which the method works.';
    await Answer.updateOne(
        { _id: revisionTarget.answer._id, isDemoData: true, demoKey: `${stableKey('knowledge', '06')}:answer` },
        {
            $set: { status: 'REVISION_REQUESTED', returnToQueue: 'FACULTY', flaggedForReview: false },
            $push: { moderationHistory: { moderator: users.faculty._id, action: 'REVISION_REQUESTED', reason: revisionNote, feedback: revisionNote, createdAt: revisionAt } },
            $unset: { flaggedBy: 1, flaggedAt: 1 },
        },
    );
    await KnowledgeEntry.updateOne(
        { _id: revisionTarget.entry._id, isDemoData: true, demoKey: stableKey('knowledge', '06') },
        { $set: { status: 'ARCHIVED', archivedBy: users.faculty._id, archivedAt: revisionAt, archiveReason: 'Sent back for a clarity revision.' } },
    );
    reports.push(await upsertDemo(Report, stableKey('report', 'sent-back'), {
        targetType: 'answer',
        target: revisionTarget.answer._id,
        reporter: users.students[1 % users.students.length]._id,
        reasonCategory: 'INCORRECT',
        reason: REPORT_REASON_LABELS.INCORRECT,
        details: revisionNote,
        status: 'RESOLVED',
        handledBy: users.faculty._id,
        decisionNote: revisionNote,
        resolvedAt: revisionAt,
        decisionHistory: [{ moderator: users.faculty._id, action: 'SENT_BACK_FOR_REVISION', reason: revisionNote, createdAt: revisionAt }],
        createdAt: dateDaysAgo(4),
    }));
    return { reports, revisionTarget };
}

async function seedCourseFollows(courseDocuments, users) {
    let created = 0;
    const followCourses = ['DAA', 'OS', 'DBMS', 'CN', 'WD', 'CC'];
    for (const [studentIndex, student] of users.students.entries()) {
        const selections = followCourses.filter((_, index) => (index + studentIndex) % 2 === 0);
        for (const code of selections) {
            const course = courseDocuments.get(code);
            const demoKey = stableKey('follow', `${student._id}:${code}`);
            const existing = await CourseFollow.findOne({ user: student._id, courseCode: code }).lean();
            if (existing && (!existing.isDemoData || existing.demoKey !== demoKey)) continue;
            await upsertDemo(CourseFollow, demoKey, {
                user: student._id,
                course: course?._id,
                courseCode: code,
                createdAt: dateDaysAgo(18 + (studentIndex * 2)),
            });
            created += 1;
        }
    }
    return created;
}

async function seedNotifications(records, reportData, users) {
    const verified = records[0];
    const rejected = records[3];
    const courseAnswer = records[8];
    const flagged = reportData.revisionTarget;
    const notificationData = [
        { recipient: users.students[0], type: 'ANSWER_VERIFIED', answer: verified.answer, doubt: verified.doubt, message: `Faculty verified your ${verified.item.course} explanation and added it to the knowledge library.`, href: `/knowledge/${verified.entry._id}`, ageDays: 3, read: false },
        { recipient: users.helpers[0], type: 'ANSWER_REJECTED', answer: rejected.answer, doubt: rejected.doubt, message: 'Your answer was returned with feedback: add the missing assumption and show a worked step.', href: `/doubts/${rejected.doubt._id}`, ageDays: 9, read: true },
        { recipient: users.students[1 % users.students.length], type: 'FOLLOWED_COURSE_ANSWER', answer: courseAnswer.answer, doubt: courseAnswer.doubt, message: `A new verified ${courseAnswer.item.course} answer is available in a course you follow.`, href: `/courses/${courseAnswer.item.course}`, ageDays: 1, read: false },
        { recipient: users.faculty, type: 'ANSWER_FLAGGED', answer: flagged.answer, doubt: flagged.doubt, message: 'A student reported a verified explanation. Review the report and revision note in the moderation desk.', href: '/moderation/flagged', ageDays: 2, read: false },
        { recipient: users.helpers[users.helpers.length - 1], type: 'REVISION_REQUESTED', answer: flagged.answer, doubt: flagged.doubt, message: 'Faculty requested a clarity revision with a specific note before this answer can be republished.', href: `/doubts/${flagged.doubt._id}`, ageDays: 2, read: true },
        { recipient: users.students[0], type: 'REPORT_RESOLVED', answer: flagged.answer, doubt: flagged.doubt, message: 'Faculty reviewed your report and sent the explanation back for revision.', href: `/doubts/${flagged.doubt._id}`, ageDays: 2, read: false },
        { recipient: users.students[0], type: 'DUPLICATE_CONFIRMED', doubt: reportData.reports[0].target, message: 'A moderator linked your repeated question to the canonical course thread.', href: `/doubts/${reportData.reports[0].target}`, ageDays: 7, read: true },
        { recipient: users.helpers[0], type: 'ANSWER_SUBMITTED', answer: verified.answer, doubt: verified.doubt, message: 'A helper answer is waiting for course staff review.', href: `/doubts/${verified.doubt._id}`, ageDays: 4, read: true },
    ];
    for (const [index, item] of notificationData.entries()) {
        const userId = item.recipient._id;
        const demoKey = stableKey('notification', `${index + 1}:${userId}`);
        const createdAt = dateDaysAgo(item.ageDays);
        await upsertDemo(Notification, demoKey, {
            recipient: userId,
            type: item.type,
            ...(item.doubt ? { doubt: item.doubt._id || item.doubt } : {}),
            ...(item.answer ? { answer: item.answer._id } : {}),
            message: item.message,
            href: item.href,
            ...(item.read ? { readAt: dateDaysAgo(Math.max(0, item.ageDays - 1)) } : { readAt: undefined }),
            inAppVisible: true,
            digestEligible: false,
            dedupeKey: demoKey,
            createdAt,
        });
    }
    return notificationData.length;
}

function auditTemplates(records, clusters, reports, users) {
    const answers = records.map(({ answer }) => answer);
    const doubts = clusters.flatMap(({ canonical, duplicates }) => [canonical, ...duplicates]);
    const reportDocs = reports.reports;
    return [
        { role: 'faculty', action: 'VERIFIED', entityType: 'answer', entity: answers[0], details: 'Verified the explanation after checking the worked example.' },
        { role: 'faculty', action: 'REJECTED', entityType: 'answer', entity: answers[3], details: 'Rejected a draft that used an invalid assumption.' },
        { role: 'cr', action: 'FORWARDED_TO_FACULTY', entityType: 'answer', entity: answers[4], details: 'Forwarded a clear answer for final faculty verification.' },
        { role: 'cr', action: 'REJECTED', entityType: 'answer', entity: answers[6], details: 'Returned an off-topic answer with a course-specific note.' },
        { role: 'faculty', action: 'NEEDS_IMPROVEMENT', entityType: 'answer', entity: answers[9], details: 'Requested a clearer explanation of the transaction assumptions.' },
        { role: 'faculty', action: 'ANSWER_FLAG_DISMISSED', entityType: 'answer', entity: answers[10], details: 'Reviewed the flag and retained the verified explanation.' },
        { role: 'faculty', action: 'ANSWER_SENT_BACK_FOR_REVISION', entityType: 'answer', entity: reports.revisionTarget.answer, details: 'Sent the flagged explanation back for a focused revision.' },
        { role: 'cr', action: 'DUPLICATE_CONFIRMED', entityType: 'doubt', entity: doubts[1], details: 'Linked a repeated class question to its canonical thread.' },
        { role: 'cr', action: 'DUPLICATE_DISMISSED', entityType: 'doubt', entity: doubts[5], details: 'Kept a related question separate because it asks a distinct concept.' },
        { role: 'faculty', action: 'REPORT_FLAGGED_FOR_REVIEW', entityType: 'report', entity: reportDocs[0], details: 'Flagged a question report for course review.' },
        { role: 'faculty', action: 'RESOLVED', entityType: 'report', entity: reportDocs[4], details: 'Resolved a report after reviewing the content.' },
        { role: 'admin', action: 'USER_ROLE_CHANGED', entityType: 'user', entity: users.cr, details: 'Recorded a course-representative role assignment for audit history.' },
        { role: 'admin', action: 'USER_SUSPENDED', entityType: 'user', entity: users.students[0], details: 'Sample audit entry for a temporary access review.' },
        { role: 'admin', action: 'USER_REACTIVATED', entityType: 'user', entity: users.students[0], details: 'Sample audit entry for restored access after review.' },
        { role: 'admin', action: 'USER_COURSES_ASSIGNED', entityType: 'user', entity: users.faculty, details: 'Recorded course-scope assignment history.' },
    ];
}

async function seedAuditAndModerationLogs(records, clusters, reportData, users) {
    const templates = auditTemplates(records, clusters, reportData, users);
    for (let index = 0; index < 30; index += 1) {
        const template = templates[index % templates.length];
        const daysAgo = Math.round(index * 55 / 29);
        const createdAt = dateDaysAgo(daysAgo, -(index % 4) * MS_PER_HOUR);
        const actor = users[template.role];
        const key = stableKey('audit', String(index + 1).padStart(2, '0'));
        await writeAuditLog({
            actorId: actor._id,
            actorRole: template.role,
            action: template.action,
            entityType: template.entityType,
            entityId: template.entity._id,
            details: template.details,
            demoKey: key,
            isDemoData: true,
            createdAt,
        });
        const moderationAction = template.action === 'NEEDS_IMPROVEMENT' ? 'REVISION_REQUESTED' : template.action;
        await upsertDemo(ModerationLog, stableKey('moderation', String(index + 1).padStart(2, '0')), {
            entityType: template.entityType,
            entityId: template.entity._id,
            action: moderationAction,
            moderator: actor._id,
            reason: template.details,
            ...(template.entityType === 'answer' && template.entity.doubt ? { relatedEntity: template.entity.doubt, relatedEntityType: 'doubt' } : {}),
            idempotencyKey: stableKey('moderation-idempotency', String(index + 1).padStart(2, '0')),
            createdAt,
        });
    }
    return 30;
}

async function seedPending() {
    const [students, helpers, faculty, cr, admin] = await Promise.all([
        User.find({ $or: [{ roles: 'student' }, { role: 'student' }], $nor: [{ roles: 'admin' }, { roles: 'faculty' }, { roles: 'cr' }], status: { $ne: 'suspended' }, isSuspended: { $ne: true } })
            .select('name role roles isHelper helperProfile assignedCourses').sort({ createdAt: 1 }).limit(8).lean(),
        User.find({ $or: [{ roles: 'helper' }, { isHelper: true }, { 'helperProfile.isHelper': true }, { 'helperProfile.isWilling': true }], status: { $ne: 'suspended' }, isSuspended: { $ne: true } })
            .select('name role roles isHelper helperProfile assignedCourses').sort({ createdAt: 1 }).limit(8).lean(),
        User.findOne({ email: 'neha.sharma@unstuck.edu', $or: [{ roles: 'faculty' }, { role: 'faculty' }], status: { $ne: 'suspended' }, isSuspended: { $ne: true } })
            .select('name role roles assignedCourses').lean(),
        User.findOne({ email: 'aman.cr@unstuck.edu', $or: [{ roles: 'cr' }, { role: 'cr' }], status: { $ne: 'suspended' }, isSuspended: { $ne: true } })
            .select('name role roles assignedCourses').lean(),
        User.findOne({ email: 'admin@unstuck.edu', $or: [{ roles: 'admin' }, { role: 'admin' }], status: { $ne: 'suspended' }, isSuspended: { $ne: true } })
            .select('name role roles assignedCourses').lean(),
    ]);
    if (!students.length) throw new Error('No existing active student account was found; no user account will be created.');
    if (!helpers.length) throw new Error('No existing active helper account was found; no user account will be created.');
    if (!faculty || !cr || !admin) throw new Error('The existing faculty, CR, and admin demo accounts must all be present and active.');
    return {
        students,
        helpers,
        faculty,
        cr,
        admin,
        helper: helpers[0],
        get helpersList() { return helpers; },
    };
}

async function createIndexes() {
    for (const Model of INDEX_MODELS) await Model.createIndexes();
}

async function printCounts() {
    const rows = await Promise.all(SEEDED_MODELS.map(async ([collection, Model]) => {
        const [managedDocuments, totalDocuments] = await Promise.all([
            Model.countDocuments({ isDemoData: true, demoKey: { $regex: `^${NAMESPACE}` } }),
            Model.countDocuments({}),
        ]);
        return { collection: Model.collection.collectionName, managedDemoDocuments: managedDocuments, totalDocuments };
    }));
    const totalUsers = await User.countDocuments({});
    rows.push({ collection: 'users (read only)', managedDemoDocuments: 0, totalDocuments: totalUsers });
    console.info('Improvement seed collection counts:');
    console.table(rows);
    const indexes = [];
    for (const Model of INDEX_MODELS) {
        const values = await Model.collection.indexes();
        for (const index of values) indexes.push({ collection: Model.collection.collectionName, index: index.name, unique: Boolean(index.unique), ttlSeconds: index.expireAfterSeconds ?? '' });
    }
    console.info('Indexes created or confirmed:');
    console.table(indexes);
}

async function cleanOwnSeedData() {
    const own = { isDemoData: true, demoKey: { $regex: `^${NAMESPACE}` } };
    const reportResults = await Promise.all([
        Notification.deleteMany(own),
        KnowledgeView.deleteMany(own),
        Report.deleteMany(own),
        AuditLog.deleteMany(own),
        ModerationLog.deleteMany(own),
        CourseFollow.deleteMany(own),
    ]);

    const entries = await KnowledgeEntry.find(own).select('_id answer').lean();
    const entryIds = entries.map(({ _id }) => _id);
    const [bookmarkedEntries, viewedEntries, externalKnowledgeAudits] = await Promise.all([
        KnowledgeBookmark.distinct('entry', { entry: { $in: entryIds } }),
        KnowledgeView.distinct('entry', { entry: { $in: entryIds } }),
        AuditLog.distinct('entityId', { entityType: 'knowledge', entityId: { $in: entryIds }, isDemoData: { $ne: true } }),
    ]);
    const protectedEntryIds = new Set([...bookmarkedEntries, ...viewedEntries, ...externalKnowledgeAudits].map(String));
    const removableEntryIds = entryIds.filter((id) => !protectedEntryIds.has(id.toString()));
    if (removableEntryIds.length) await KnowledgeEntry.deleteMany({ ...own, _id: { $in: removableEntryIds } });

    const answers = await Answer.find(own).select('_id doubt').lean();
    const answerIds = answers.map(({ _id }) => _id);
    const [externalKnowledgeAnswers, externalAnswerReports, externalAnswerNotifications, answerFeedback, externalAnswerAudits] = await Promise.all([
        KnowledgeEntry.distinct('answer', { answer: { $in: answerIds } }),
        Report.distinct('target', { targetType: 'answer', target: { $in: answerIds }, isDemoData: { $ne: true } }),
        Notification.distinct('answer', { answer: { $in: answerIds }, isDemoData: { $ne: true } }),
        mongoose.connection.collection('answerfeedbacks').distinct('answer', { answer: { $in: answerIds } }),
        AuditLog.distinct('entityId', { entityType: 'answer', entityId: { $in: answerIds }, isDemoData: { $ne: true } }),
    ]);
    const protectedAnswerIds = new Set([
        ...externalKnowledgeAnswers, ...externalAnswerReports, ...externalAnswerNotifications, ...answerFeedback, ...externalAnswerAudits,
    ].map(String));
    const removableAnswerIds = answerIds.filter((id) => !protectedAnswerIds.has(id.toString()));
    if (removableAnswerIds.length) await Answer.deleteMany({ ...own, _id: { $in: removableAnswerIds } });

    const doubts = await Doubt.find(own).select('_id').lean();
    const doubtIds = doubts.map(({ _id }) => _id);
    const [remainingAnswers, externalDoubtReports, externalDoubtNotifications, externalDoubtAudits] = await Promise.all([
        Answer.distinct('doubt', { doubt: { $in: doubtIds } }),
        Report.distinct('target', { targetType: 'doubt', target: { $in: doubtIds }, isDemoData: { $ne: true } }),
        Notification.distinct('doubt', { doubt: { $in: doubtIds }, isDemoData: { $ne: true } }),
        AuditLog.distinct('entityId', { entityType: 'doubt', entityId: { $in: doubtIds }, isDemoData: { $ne: true } }),
    ]);
    const protectedDoubtIds = new Set([...remainingAnswers, ...externalDoubtReports, ...externalDoubtNotifications, ...externalDoubtAudits].map(String));
    const removableDoubtIds = doubtIds.filter((id) => !protectedDoubtIds.has(id.toString()));
    if (removableDoubtIds.length) await Doubt.deleteMany({ ...own, _id: { $in: removableDoubtIds } });

    const courses = await Course.find(own).select('_id').lean();
    const courseIds = courses.map(({ _id }) => _id);
    const [externalCourseFollows, externalCourseAudits] = await Promise.all([
        CourseFollow.distinct('course', { course: { $in: courseIds }, isDemoData: { $ne: true } }),
        AuditLog.distinct('entityId', { entityType: 'course', entityId: { $in: courseIds }, isDemoData: { $ne: true } }),
    ]);
    const protectedCourseIds = new Set([...externalCourseFollows, ...externalCourseAudits].map(String));
    const removableCourseIds = courseIds.filter((id) => !protectedCourseIds.has(id.toString()));
    if (removableCourseIds.length) await Course.deleteMany({ ...own, _id: { $in: removableCourseIds } });

    console.info('Cleanup removed only namespaced demo records; externally referenced seeded content was retained.');
    console.table([
        { collection: 'notifications, reports, auditlogs, moderationlogs, courseFollows', deleted: reportResults.reduce((sum, item) => sum + item.deletedCount, 0) },
        { collection: 'knowledgeentries', deleted: removableEntryIds.length, retainedForReferences: entryIds.length - removableEntryIds.length },
        { collection: 'answers', deleted: removableAnswerIds.length, retainedForReferences: answerIds.length - removableAnswerIds.length },
        { collection: 'doubts', deleted: removableDoubtIds.length, retainedForReferences: doubtIds.length - removableDoubtIds.length },
        { collection: 'courses', deleted: removableCourseIds.length, retainedForReferences: courseIds.length - removableCourseIds.length },
    ]);
}

async function seed() {
    if (process.env.NODE_ENV === 'production' || process.env.VERCEL)
        throw new Error('This additive seed is restricted to a local development environment.');
    await connectDB();
    await createIndexes();
    if (process.argv.includes('--cleanup')) {
        await cleanOwnSeedData();
        await printCounts();
        return;
    }

    const users = await seedPending();
    const helpers = users.helpersList;
    const actors = { ...users, helpers };
    const courseDocuments = await ensureCourseCatalog([users.faculty]);
    const backfill = await backfillDemoUnitAssignments();
    const records = await seedKnowledgeEntries(actors);
    const duplicates = await seedDuplicateClusters(records, users.students);
    const pending = await seedPendingQueue(actors);
    const reportData = await seedReports(records, duplicates, actors);
    const followCount = await seedCourseFollows(courseDocuments, actors);
    const notificationCount = await seedNotifications(records, reportData, actors);
    const auditCount = await seedAuditAndModerationLogs(records, duplicates, reportData, actors);

    console.info(`Improvement seed upserts completed: ${records.length} knowledge examples, ${duplicates.length} duplicate clusters, ${pending.length} overdue-review answers, ${followCount} course follows, ${notificationCount} notifications, and ${auditCount} audit events.`);
    console.info(`Backfilled ${backfill.doubts} existing demo doubts and ${backfill.knowledgeEntries} existing demo knowledge entries with catalog unit numbers.`);
    await printCounts();
}

try {
    await seed();
} catch (error) {
    console.error('SEED_IMPROVEMENTS_FAILED', { name: error?.name || 'Error', code: error?.code || 'UNKNOWN', message: error?.message || 'Seed failed.', stack: error?.stack });
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
