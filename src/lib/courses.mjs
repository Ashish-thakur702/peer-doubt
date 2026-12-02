const REFERENCE_PLAYLIST = [{ type: 'playlist', title: 'Reference video playlist', url: 'https://youtube.com/playlist?list=PLUSvSJDQz7nHjo_JLzl_b56GThCoi6EU9' }];

export const COURSE_CATALOG = [
    {
        code: 'DAA', title: 'Design and Analysis of Algorithms', department: 'Computer Science', semester: 4,
        units: [
            { unitNumber: 1, title: 'Analysis of Algorithms and Divide-and-Conquer', topics: ['Complexity Analysis', 'Insertion Sort', 'Merge Sort', 'Recurrences: Substitution', 'Recurrences: Recursion Tree', 'Recurrences: Master Method', 'Master Theorem', 'Strassen Matrix Multiplication', 'Quickselect'], resources: REFERENCE_PLAYLIST },
            { unitNumber: 2, title: 'String Matching and Computational Geometry', topics: ['Naive String Matching', 'Rabin-Karp', 'Knuth-Morris-Pratt', 'Tries', 'Closest Pair of Points', 'Convex Hull'], resources: REFERENCE_PLAYLIST },
            { unitNumber: 3, title: 'Dynamic Programming', topics: ['Binomial Coefficients', 'Memory Functions', '0/1 Knapsack', 'Matrix-Chain Multiplication', 'Longest Common Subsequence', 'Optimal Binary Search Trees'], resources: REFERENCE_PLAYLIST },
            { unitNumber: 4, title: 'Graph Algorithms and Greedy Technique', topics: ['Breadth-First Search', 'Depth-First Search', 'Topological Sort', 'Fractional Knapsack', 'Activity Selection', 'Prim Minimum Spanning Tree', 'Kruskal Minimum Spanning Tree', 'Single-Source Shortest Paths', 'All-Pairs Shortest Paths', 'Huffman Coding'], resources: REFERENCE_PLAYLIST },
            { unitNumber: 5, title: 'Transform-and-Conquer and Advanced Techniques', topics: ['Balanced Search Trees', 'Counting Sort', 'Radix Sort', 'Bucket Sort', 'Monotonic Stack', 'Monotonic Queue', 'Two Pointers'], resources: REFERENCE_PLAYLIST },
            { unitNumber: 6, title: 'Backtracking, Approximation and Complexity Classes', topics: ['N-Queens', 'Hamiltonian Circuit', 'Subset Sum', 'Branch and Bound', 'Vertex Cover', 'Set Cover', 'Bin Packing', 'P and NP', 'NP-Hard and NP-Complete'], resources: REFERENCE_PLAYLIST },
        ],
    },
    {
        code: 'OS', title: 'Operating Systems', department: 'Computer Science', semester: 4,
        units: [
            { unitNumber: 1, title: 'Operating-system foundations', topics: ['System Calls', 'Kernel Modes', 'Operating-System Structures', 'Processes'] },
            { unitNumber: 2, title: 'Process management', topics: ['Process Scheduling', 'Threads', 'Context Switching', 'Interprocess Communication'] },
            { unitNumber: 3, title: 'Concurrency and deadlocks', topics: ['Deadlocks', 'Semaphores', 'Monitors', 'Race Conditions'] },
            { unitNumber: 4, title: 'Memory management', topics: ['Memory Management', 'Paging', 'Virtual Memory', 'Page Replacement'] },
            { unitNumber: 5, title: 'Storage and file systems', topics: ['File Systems', 'Disk Scheduling', 'I/O Systems', 'File Allocation'] },
        ],
    },
    {
        code: 'DBMS', title: 'Database Management Systems', department: 'Computer Science', semester: 4,
        units: [
            { unitNumber: 1, title: 'Database foundations', topics: ['ER Model', 'Relational Model', 'Keys and Constraints', 'Relational Algebra'] },
            { unitNumber: 2, title: 'SQL and queries', topics: ['SQL', 'Joins', 'Subqueries', 'Views'] },
            { unitNumber: 3, title: 'Database design', topics: ['Normalization', 'Functional Dependencies', 'BCNF', 'Decomposition'] },
            { unitNumber: 4, title: 'Transactions', topics: ['Transactions', 'ACID Properties', 'Serializability', 'Concurrency Control'] },
            { unitNumber: 5, title: 'Storage and recovery', topics: ['Indexing', 'B-Trees', 'Query Optimization', 'Recovery'] },
        ],
    },
    {
        code: 'CN', title: 'Computer Networks', department: 'Computer Science', semester: 5,
        units: [
            { unitNumber: 1, title: 'Network foundations', topics: ['OSI/TCP-IP', 'Network Topologies', 'Layered Models', 'Transmission Media'] },
            { unitNumber: 2, title: 'Link and network layers', topics: ['Ethernet', 'IP Addressing', 'Subnetting', 'Routing'] },
            { unitNumber: 3, title: 'Transport layer', topics: ['Transport Layer', 'TCP', 'UDP', 'Congestion Control'] },
            { unitNumber: 4, title: 'Application protocols', topics: ['DNS', 'HTTP', 'SMTP', 'Client-Server Systems'] },
            { unitNumber: 5, title: 'Network security', topics: ['TLS', 'Firewalls', 'Cryptography Basics', 'Network Attacks'] },
        ],
    },
    {
        code: 'WD', title: 'Web Development', department: 'Computer Science', semester: 5,
        units: [
            { unitNumber: 1, title: 'Web foundations', topics: ['HTTP and HTTPS', 'HTML Semantics', 'Browser Rendering', 'Accessibility'] },
            { unitNumber: 2, title: 'Client-side development', topics: ['CSS Layout', 'JavaScript Modules', 'DOM Events', 'Responsive Design'] },
            { unitNumber: 3, title: 'React applications', topics: ['React Components', 'State and Effects', 'Forms', 'Client Routing'] },
            { unitNumber: 4, title: 'Server-side web', topics: ['REST APIs', 'Authentication', 'Validation', 'Server Rendering'] },
            { unitNumber: 5, title: 'Web data and delivery', topics: ['JSON', 'Caching', 'Security Headers', 'Deployment'] },
        ],
    },
    {
        code: 'CC', title: 'Cloud Computing', department: 'Computer Science', semester: 6,
        units: [
            { unitNumber: 1, title: 'Cloud foundations', topics: ['Cloud Service Models', 'Deployment Models', 'Virtualization', 'Shared Responsibility'] },
            { unitNumber: 2, title: 'Compute and storage', topics: ['Virtual Machines', 'Containers', 'Object Storage', 'Block Storage'] },
            { unitNumber: 3, title: 'Cloud networking', topics: ['Virtual Networks', 'Load Balancing', 'DNS', 'Content Delivery Networks'] },
            { unitNumber: 4, title: 'Distributed cloud systems', topics: ['Auto Scaling', 'Fault Tolerance', 'Distributed Databases', 'Serverless Computing'] },
            { unitNumber: 5, title: 'Cloud security and operations', topics: ['Identity and Access Management', 'Monitoring', 'Backup and Recovery', 'Cost Management'] },
        ],
    },
    {
        code: 'OOP', title: 'Object-Oriented Programming', department: 'Computer Science', semester: 3,
        units: [
            { unitNumber: 1, title: 'Object-oriented foundations', topics: ['Classes and Objects', 'Encapsulation', 'Constructors', 'Access Modifiers'] },
            { unitNumber: 2, title: 'Inheritance and polymorphism', topics: ['Inheritance', 'Method Overriding', 'Polymorphism', 'Abstract Classes'] },
            { unitNumber: 3, title: 'Interfaces and composition', topics: ['Interfaces', 'Composition', 'Dependency Inversion', 'Generics'] },
            { unitNumber: 4, title: 'Exceptions and collections', topics: ['Exception Handling', 'Collections', 'Iterators', 'Type Safety'] },
        ],
    },
    {
        code: 'COA', title: 'Computer Organization and Architecture', department: 'Computer Science', semester: 3,
        units: [
            { unitNumber: 1, title: 'Digital representation', topics: ['Number Systems', 'Binary Arithmetic', 'Boolean Algebra', 'Logic Circuits'] },
            { unitNumber: 2, title: 'Processor organization', topics: ['Instruction Sets', 'CPU Datapath', 'Control Unit', 'Pipelining'] },
            { unitNumber: 3, title: 'Memory systems', topics: ['Cache Memory', 'Memory Hierarchy', 'Virtual Addressing', 'Main Memory'] },
            { unitNumber: 4, title: 'Input and output', topics: ['I/O Interfaces', 'Interrupts', 'DMA', 'Bus Arbitration'] },
        ],
    },
];

export const COURSE_BY_CODE = Object.freeze(Object.fromEntries(COURSE_CATALOG.map((course) => [course.code, course])));

export const COURSES = Object.freeze(Object.fromEntries(COURSE_CATALOG.map((course) => [
    course.code,
    [...new Set(course.units.flatMap((unit) => unit.topics))],
])));

export function isValidCourseTopic(courseCode, topic, unitNumber) {
    const course = COURSE_BY_CODE[courseCode];
    if (!course || !course.units.some((unit) => unit.topics.includes(topic))) return false;
    if (unitNumber === undefined || unitNumber === null || unitNumber === '') return true;
    return course.units.some((unit) => unit.unitNumber === Number(unitNumber) && unit.topics.includes(topic));
}
