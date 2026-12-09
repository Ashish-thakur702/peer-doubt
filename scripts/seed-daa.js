import crypto from 'node:crypto';
import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const NAMESPACE = 'seed:daa:';
const COURSE_CODE = 'DAA';
const COURSE_KEY = `${NAMESPACE}course`;
const FACULTY_EMAIL = 'neha.sharma@unstuck.edu';
const FACULTY_NAME = 'Dr. Neha Sharma';
const PLAYLIST_URL = 'https://youtube.com/playlist?list=PLUSvSJDQz7nHjo_JLzl_b56GThCoi6EU9';
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;
const MILLISECONDS_PER_DAY = 24 * MILLISECONDS_PER_HOUR;
const VERIFIED_STATUS = 'VERIFIED';
const DEMO_QUERY = { isDemoData: true, demoKey: { $regex: /^seed:daa:/ } };
const FLAGGED_REPORT_FIXTURES = [
    { status: 'OPEN', category: 'OUTDATED', reason: 'Outdated explanation', details: 'The recurrence shown should state the current algorithm assumptions.', reporterIndex: 0 },
    { status: 'OPEN', category: 'INCORRECT', reason: 'Incorrect step', details: 'The update step uses the wrong intermediate vertex.', reporterIndex: 1 },
    { status: 'OPEN', category: 'OTHER', reason: 'Unclear explanation', details: 'Please explain why the dynamic-programming state is sufficient.', reporterIndex: 2 },
    { status: 'OPEN', category: 'INCORRECT', reason: 'Incorrect complexity', details: 'The stated bound does not follow from the nested loops.', reporterIndex: 3 },
    { status: 'OPEN', category: 'OTHER', reason: 'Unclear explanation', details: 'A worked example would make the proof easier to follow.', reporterIndex: 4 },
    { status: 'RESOLVED', category: 'OUTDATED', reason: 'Outdated explanation', details: 'Superseded by the updated recurrence.', reporterIndex: 1 },
    { status: 'DISMISSED', category: 'OTHER', reason: 'Unclear explanation', details: 'The report was reviewed and no change was needed.', reporterIndex: 2 },
];

export const UNITS = [
    {
        unitNumber: 1,
        title: 'Analysis of Algorithms and Divide-and-Conquer',
        topics: ['Complexity Analysis', 'Insertion Sort', 'Merge Sort', 'Recurrences: Substitution', 'Recurrences: Recursion Tree', 'Recurrences: Master Method', 'Master Theorem', 'Strassen Matrix Multiplication', 'Quickselect'],
    },
    {
        unitNumber: 2,
        title: 'String Matching and Computational Geometry',
        topics: ['Naive String Matching', 'Rabin-Karp', 'Knuth-Morris-Pratt', 'Tries', 'Closest Pair of Points', 'Convex Hull'],
    },
    {
        unitNumber: 3,
        title: 'Dynamic Programming',
        topics: ['Binomial Coefficients', 'Memory Functions', '0/1 Knapsack', 'Matrix-Chain Multiplication', 'Longest Common Subsequence', 'Optimal Binary Search Trees'],
    },
    {
        unitNumber: 4,
        title: 'Graph Algorithms and Greedy Technique',
        topics: ['Breadth-First Search', 'Depth-First Search', 'Topological Sort', 'Fractional Knapsack', 'Activity Selection', 'Prim Minimum Spanning Tree', 'Kruskal Minimum Spanning Tree', 'Single-Source Shortest Paths', 'All-Pairs Shortest Paths', 'Huffman Coding'],
    },
    {
        unitNumber: 5,
        title: 'Transform-and-Conquer and Advanced Techniques',
        topics: ['Balanced Search Trees', 'Counting Sort', 'Radix Sort', 'Bucket Sort', 'Monotonic Stack', 'Monotonic Queue', 'Two Pointers'],
    },
    {
        unitNumber: 6,
        title: 'Backtracking, Approximation and Complexity Classes',
        topics: ['N-Queens', 'Hamiltonian Circuit', 'Subset Sum', 'Branch and Bound', 'Vertex Cover', 'Set Cover', 'Bin Packing', 'P and NP', 'NP-Hard and NP-Complete'],
    },
].map((unit) => ({ ...unit, resources: [{ type: 'playlist', title: 'Reference video playlist', url: PLAYLIST_URL }] }));

const KNOWLEDGE_CONTENT = [
    [
        ['Complexity Analysis', 'Counting work in a triangular loop', 'What is the asymptotic running time of a loop whose j-th iteration visits j elements for j = 1 through n?', 'The operation count is 1 + 2 + … + n = n(n + 1)/2, so the time is Θ(n²). For n = 4 the loop performs 10 visits. The common mistake is to treat the nested-looking work as n·n without checking the changing bound; here that gives the right order, but not the exact count.', 'easy', 2],
        ['Insertion Sort', 'Tracing one insertion-sort pass', 'After sorting the prefix [2, 5, 8], what does insertion sort do when the next key is 4?', 'It shifts 8 and 5 one position right, then inserts 4, producing [2, 4, 5, 8]. Insertion sort is Θ(n²) in the average and worst cases, and Θ(n) on already sorted input; it is stable when equal keys are not shifted past one another. A common mistake is to shift the key before saving it.', 'easy', 2],
        ['Merge Sort', 'Why every merge-sort level costs linear work', 'Why does merge sort take Θ(n log n) time even though each merge only combines two sorted halves?', 'The recursion has Θ(log n) levels, and merging all subarrays at one level processes Θ(n) total items. For [7, 2, 6, 3], the halves become [2, 7] and [3, 6], then merge to [2, 3, 6, 7]. Its time is Θ(n log n) in every case and auxiliary storage is Θ(n); stable merging takes equal keys from the left half first.', 'easy', 2],
        ['Recurrences: Substitution', 'Solving a balanced recurrence by substitution', 'What asymptotic bound follows from T(n) = 2T(n/2) + n with T(1) = Θ(1)?', 'Expanding one level gives 2[2T(n/4) + n/2] + n = 4T(n/4) + 2n. After k levels there are 2^k subproblems of size n/2^k and k·n work; setting k = log₂ n gives Θ(n log n). A substitution proof can verify the bound by induction; do not omit the cost contributed at each level.', 'medium', 5],
        ['Recurrences: Recursion Tree', 'Reading a non-balanced recursion tree', 'What is the order of T(n) = 3T(n/2) + n, and why is it not n log n?', 'At depth i the nonrecursive work is n(3/2)^i. There are Θ(log n) levels, and the leaves contribute Θ(n^(log₂3)); the geometric level costs are dominated by the bottom, so T(n) = Θ(n^(log₂3)) ≈ Θ(n^1.585). Treating every level as cost n incorrectly ignores that the branching factor is 3 while sizes halve.', 'hard', 10],
        ['Recurrences: Master Method', 'Choosing the right Master-Theorem case', 'Use the Master Theorem to solve T(n) = 4T(n/2) + n^1.5.', 'Here a = 4, b = 2, so n^(log_b a) = n². Since n^1.5 = O(n^(2−0.5)), the smaller-work case gives T(n) = Θ(n²). For example, with n = 8 the recursion has 64 leaves. A common mistake is to compare f(n) with n rather than with n^(log_b a).', 'medium', 5],
        ['Master Theorem', 'Checking the Master-Theorem regularity condition', 'What is the solution to T(n) = 2T(n/2) + n when the nonrecursive term matches the critical term?', 'The critical term is n^(log₂2) = n, so the equal-term case gives Θ(n log n), assuming the standard regularity conditions. With n = 8, each of the three internal levels contributes a total proportional to 8. Do not apply the theorem mechanically when f(n) is irregular or the recurrence does not fit its form.', 'medium', 5],
        ['Strassen Matrix Multiplication', 'Why Strassen reduces the multiplication count', 'What recurrence explains Strassen matrix multiplication’s asymptotic improvement over the standard algorithm?', 'Strassen combines seven half-size matrix multiplications with Θ(n²) additions, giving T(n) = 7T(n/2) + Θ(n²) = Θ(n^(log₂7)) ≈ Θ(n^2.807). It uses 7 recursive products where the classical block method uses 8. Padding and extra additions mean it can lose to the classical method on small matrices; its asymptotic bound is not a promise of faster practical time at every size.', 'hard', 10],
        ['Quickselect', 'Expected cost of randomized quickselect', 'How does randomized quickselect find the 3rd smallest value in [9, 2, 7, 4, 1] without sorting the whole array?', 'Partition around a random pivot and recurse only into the side containing rank 3; the answer is 4. Expected time is Θ(n), while consistently poor pivots give Θ(n²) worst-case time; partitioning can be in place. The common mistake is to recurse into both sides as quicksort does.', 'medium', 5],
        ['Insertion Sort', 'Best and worst cases for insertion sort', 'Why can insertion sort be linear on one input but quadratic on another?', 'A sorted input makes each key need only one comparison, for Θ(n) total work. A reverse-sorted input shifts about 1 + 2 + … + (n−1) items, for Θ(n²); for [3, 2, 1] there are three shifts. “Insertion sort is quadratic” describes its worst and average cases, not its best case.', 'easy', 2],
    ],
    [
        ['Naive String Matching', 'Counting naive pattern comparisons', 'What is the worst-case running time of checking a length-m pattern at every position in a length-n text?', 'There are n−m+1 alignments and each may compare m characters, so the worst case is Θ((n−m+1)m), or Θ(nm). For text “aaaaa” and pattern “aaa”, adjacent alignments repeat most comparisons. The common mistake is to claim the method is always linear because the text is scanned left to right.', 'easy', 2],
        ['Rabin-Karp', 'Why Rabin-Karp verifies hash matches', 'If a Rabin-Karp window hash equals the pattern hash, can the algorithm report a match immediately?', 'No. Hash collisions are possible, so compare the window characters after a hash match. With a rolling hash the expected running time is Θ(n + m) for a suitable hash and ordinary inputs, but the worst case is Θ(nm) if many windows collide. A hash match is a candidate, not proof of string equality.', 'medium', 5],
        ['Knuth-Morris-Pratt', 'Building a KMP prefix table', 'What prefix-function values does KMP compute for the pattern “abab”?', 'The longest proper prefix that is also a suffix has lengths [0, 0, 1, 2]. After matching “ab” and seeing a mismatch, KMP can reuse the border of length 0 for this pattern prefix rather than moving the text index backward. Preprocessing plus search is Θ(n + m); the mistake is to store the longest suffix rather than a proper prefix that is also a suffix.', 'medium', 5],
        ['Tries', 'Prefix lookup in a trie', 'How does a trie support checking whether “algo” is a prefix of stored words?', 'Follow one edge per character from the root; reaching the node for “algo” means it is a stored prefix if that node’s subtree contains a word. Lookup takes Θ(L) for a query of length L, independent of the number of stored words, while space is proportional to stored characters and node representation. A path alone does not mean the full query is a stored word unless terminal status is checked.', 'easy', 2],
        ['Closest Pair of Points', 'The strip step in closest-pair divide and conquer', 'After solving the left and right halves, why does closest-pair search inspect only a narrow strip near the dividing line?', 'Let δ be the smaller half’s closest distance; any cross-half better pair must have both points within δ of the split, and geometric packing limits how many nearby y-ordered points need comparison (at most a constant, commonly bounded by 7). Sorting initially and merging by y gives Θ(n log n). Comparing every point in the strip with every other one would lose the bound.', 'hard', 10],
        ['Convex Hull', 'Orientation with a cross product', 'How can the sign of a cross product tell whether three planar points make a left or right turn?', 'For A, B, C compute (Bx−Ax)(Cy−Ay) − (By−Ay)(Cx−Ax). A positive result is a counterclockwise turn, a negative result clockwise, and zero means collinear. For A=(0,0), B=(2,0), C=(1,1), the result is 2. The sign convention assumes this operand order; reversing it flips the interpretation.', 'medium', 5],
        ['Rabin-Karp', 'Updating a rolling hash in constant time', 'What makes a rolling hash cheaper than recomputing the hash for every shifted text window?', 'Remove the outgoing character’s weighted contribution, multiply by the base, and add the incoming character, reducing each window update to O(1) arithmetic for a fixed-size modulus. With text “abcde” and a length-3 window, moving from “abc” to “bcd” drops a and appends d. Hash arithmetic must normalize negative remainders; candidate windows still need verification.', 'medium', 5],
        ['Knuth-Morris-Pratt', 'KMP avoids rescanning matched text', 'Why does KMP never move its text position backward after a mismatch?', 'The prefix table gives the longest suffix of the matched pattern prefix that can still align with a pattern prefix, so KMP resumes from that state while retaining the text position. Each character is advanced past or reconsidered only a bounded number of times, yielding Θ(n + m) search. Resetting the pattern index to zero after every mismatch can discard this information and degrade to Θ(nm).', 'hard', 10],
        ['Tries', 'Trie space versus hash-table lookup', 'When is a trie useful even if a hash table can test an exact word quickly?', 'A trie supports prefix queries and lexicographic traversal by sharing common prefixes. For “car”, “card”, and “care”, the first three character nodes are shared; searching a prefix costs Θ(L). A hash table is often more space-efficient for exact lookup, so a trie should be chosen for prefix operations or ordered enumeration rather than assumed to be universally smaller.', 'medium', 5],
        ['Convex Hull', 'Why a hull algorithm removes clockwise turns', 'Why does the monotone-chain convex-hull algorithm pop the middle point when the last turn is clockwise?', 'A clockwise turn means the middle point lies inside the boundary formed by the two outer points and cannot be a vertex of the lower convex chain. Sorting points then scanning each once gives Θ(n log n) time; each point is pushed and popped at most once after sorting. Collinear boundary points need a consistent policy, controlled by whether zero cross products are also popped.', 'hard', 10],
    ],
    [
        ['Binomial Coefficients', 'A dynamic program for binomial coefficients', 'How can C(6,2) be computed from Pascal’s recurrence without evaluating factorials?', 'Use C(n,k)=C(n−1,k−1)+C(n−1,k), with C(n,0)=C(n,n)=1. Thus C(6,2)=C(5,1)+C(5,2)=5+10=15. Filling a table takes Θ(nk) time and space for 0≤k≤n; factorial division is less convenient and may overflow even when the final value fits.', 'easy', 2],
        ['Memory Functions', 'Memoization avoids repeated Fibonacci work', 'How does a memory-function implementation reduce the work for Fibonacci numbers?', 'Store each computed F(i) and return it on later calls; F(6)=8 is computed from cached smaller values rather than recomputing the same subtree. For n states this takes Θ(n) time and Θ(n) space. The common mistake is to call plain recursion “dynamic programming” without caching repeated subproblems.', 'easy', 2],
        ['0/1 Knapsack', 'Reading the 0/1 knapsack table', 'With capacity 5 and items (weight,value)=(2,3),(3,4),(4,5), what is the best 0/1 value?', 'Choose the first two items: total weight 5 and value 7, better than the third item’s value 5. The usual table takes Θ(nW) time and space for n items and capacity W; this is pseudo-polynomial because W is numeric input, not its bit length. Do not reuse an item in the same 0/1 row as if it were unbounded knapsack.', 'medium', 5],
        ['Matrix-Chain Multiplication', 'Choosing matrix multiplication parentheses', 'For dimensions 10×30, 30×5, and 5×60, which parenthesization is cheaper?', 'Computing (A₁A₂)A₃ costs 10·30·5 + 10·5·60 = 4,500 scalar multiplications. A₁(A₂A₃) costs 30·5·60 + 10·30·60 = 27,000. The interval dynamic program runs in Θ(n³) time and Θ(n²) space; it optimizes parentheses, not the matrix values.', 'medium', 5],
        ['Longest Common Subsequence', 'Finding an LCS for short strings', 'What is the LCS length of “ABC” and “ACB”, and why is a substring different?', 'The LCS length is 2: “AB” and “AC” are both valid subsequences. The characters need not be adjacent, unlike a common substring. The standard dynamic program takes Θ(mn) time and space; confusing subsequence with substring can lead to an incorrect answer.', 'easy', 2],
        ['Optimal Binary Search Trees', 'The objective in an optimal BST', 'What does an optimal binary search tree minimize when keys have different access frequencies?', 'It minimizes expected search cost, the sum of each key’s access probability times its depth-based comparison cost (with unsuccessful-search probabilities included in the full model). For two keys with frequencies 9 and 1, putting the frequent key nearer the root is usually beneficial. The standard interval DP is Θ(n³) time and Θ(n²) space; minimizing tree height alone is not the objective.', 'hard', 10],
        ['Binomial Coefficients', 'Reducing binomial-table memory', 'How can Pascal’s triangle compute one row using O(k) rather than O(nk) stored values?', 'Update a one-dimensional array from right to left: C[j] ← C[j] + C[j−1]. For row 4 this produces [1,4,6,4,1]. Time remains Θ(nk) while storage becomes Θ(k); updating left to right would reuse already-updated values and compute a different recurrence.', 'medium', 5],
        ['0/1 Knapsack', 'Why knapsack dynamic programming is pseudo-polynomial', 'Why does an O(nW) knapsack algorithm not prove the problem is polynomial in the input size?', 'W contributes its numeric value, but its binary representation needs only Θ(log W) bits. If W=10^9, an O(nW) table is impractical despite a short input encoding. The algorithm is pseudo-polynomial; treating W as if it were a count of input bits is the common complexity mistake.', 'hard', 10],
        ['Matrix-Chain Multiplication', 'The matrix-chain recurrence', 'What state and recurrence are used to find the least scalar multiplication cost for matrices i through j?', 'Let m[i,j] be the minimum cost; set m[i,i]=0 and try each split k: m[i,j]=min₍i≤k<j₎(m[i,k]+m[k+1,j]+pᵢ₋₁pₖpⱼ). For dimensions 10,30,5,60, the split after the second matrix costs 4,500. There are Θ(n³) candidate splits overall; choosing a greedy adjacent pair is not generally safe.', 'hard', 10],
        ['Longest Common Subsequence', 'LCS recurrence on a matching character', 'What does the LCS table do when the final characters of two prefixes match?', 'If the characters match, L[i,j]=1+L[i−1,j−1]; otherwise take max(L[i−1,j],L[i,j−1]). For “AG” and “A” the matching A gives length 1. This recurrence is Θ(mn); the common error is to use the diagonal plus one even when the characters differ.', 'medium', 5],
    ],
    [
        ['Breadth-First Search', 'BFS shortest paths in an unweighted graph', 'Why does BFS find a shortest path measured in number of edges from a source?', 'A FIFO queue explores vertices in nondecreasing distance layers, so the first discovery of a vertex uses the fewest edges. In a path s–a–t and a longer route s–b–c–t, BFS records distance 2 for t. With adjacency lists its time is Θ(V+E); using a stack instead would give DFS, not the same guarantee.', 'easy', 2],
        ['Depth-First Search', 'What DFS timestamps reveal', 'How can DFS finishing times help identify a cycle in a directed graph?', 'During a DFS, an edge to a gray vertex (currently on the recursion stack) is a back edge and proves a directed cycle. For a DAG, reverse finishing order is a topological order. DFS is Θ(V+E) with adjacency lists; an edge to any already visited vertex is not automatically a cycle, since it may lead to a finished vertex.', 'medium', 5],
        ['Topological Sort', 'Detecting when topological order is impossible', 'When does a directed graph have no topological ordering?', 'A directed graph has a topological ordering exactly when it is acyclic. Kahn’s algorithm repeatedly removes zero-indegree vertices; if fewer than V are removed, the remaining graph contains a cycle. Runtime is Θ(V+E); forgetting to check that all vertices were emitted can make a cyclic graph look successfully sorted.', 'easy', 2],
        ['Fractional Knapsack', 'The ratio rule for fractional knapsack', 'For items that may be split, which item should be taken first and why?', 'Sort by value/weight and take the largest ratio first, taking a fraction of the last item if needed. With capacity 5 and items (10,60),(20,100),(30,120), take the first and 4/20 of the second for value 80. Sorting costs O(n log n); this ratio proof does not apply to indivisible 0/1 items.', 'medium', 5],
        ['Prim Minimum Spanning Tree', 'Prim’s algorithm and a disconnected graph', 'What happens if Prim’s algorithm starts at one vertex of a disconnected weighted graph?', 'It grows a minimum spanning tree only for that vertex’s connected component; a disconnected graph has no single spanning tree, so run it from each component to get a minimum spanning forest. With a binary heap and adjacency lists, the usual bound is O(E log V). A low edge is safe only when it crosses the current tree cut.', 'medium', 5],
        ['Kruskal Minimum Spanning Tree', 'Using disjoint sets in Kruskal’s algorithm', 'Why does Kruskal skip an edge whose endpoints are already in the same disjoint set?', 'Those endpoints are already connected by selected edges, so adding this edge creates a cycle. Sort edges by weight and use union-find with path compression and union by rank; total time is O(E log E), dominated by sorting. A tie in edge weight can yield a different but equally light MST.', 'medium', 5],
        ['Single-Source Shortest Paths', 'Dijkstra’s nonnegative-weight requirement', 'Why can Dijkstra’s algorithm fail when an edge has negative weight?', 'Dijkstra finalizes the smallest tentative distance under the assumption that later paths cannot improve it. With s→a=2, s→b=5, and b→a=−10, it may finalize a at 2 before discovering the path of −5. Use Bellman–Ford when negative edges exist; Dijkstra is correct for nonnegative edge weights.', 'hard', 10],
        ['Single-Source Shortest Paths', 'Bellman-Ford’s relaxation passes', 'How many full edge-relaxation passes suffice for shortest simple paths in a graph with V vertices?', 'At most V−1 passes suffice because a simple path has at most V−1 edges, and each pass propagates paths with one more edge. Runtime is Θ(VE); a further successful relaxation from a reachable vertex signals a reachable negative cycle. Do not report unreachable negative cycles as affecting this source’s distances.', 'hard', 10],
        ['All-Pairs Shortest Paths', 'Floyd–Warshall’s intermediate-vertex invariant', 'What does the k-th stage of Floyd–Warshall allow a path to use?', 'At stage k, paths may use only vertices 1 through k as internal vertices: dᵢⱼ ← min(dᵢⱼ, dᵢₖ+dₖⱼ). For a three-vertex graph, initialize direct edges and zero diagonals before trying each k. The algorithm is Θ(V³) time and Θ(V²) space; initialize missing edges to infinity and avoid adding infinity as an ordinary finite value.', 'hard', 10],
        ['Activity Selection', 'Why earliest finish time is a safe greedy choice', 'Why does choosing the compatible activity that finishes earliest maximize the number of scheduled activities?', 'Replace the first activity in an optimal schedule with the earliest-finishing compatible choice; this leaves at least as much time for every later activity. Repeating the exchange proves optimality. Sorting by finish time costs O(n log n), followed by a linear scan; sorting by start time does not provide the same guarantee.', 'medium', 5],
    ],
    [
        ['Balanced Search Trees', 'AVL height and lookup complexity', 'Why does an AVL tree support logarithmic lookup even after many insertions?', 'AVL balance keeps the subtree heights of each node within one, which bounds the total height by O(log n). Searching follows one root-to-leaf path, so lookup is O(log n); rotations restore balance after updates. A balanced tree is not necessarily perfectly complete, and its height bound comes from the invariant rather than periodic full rebuilding.', 'medium', 5],
        ['Counting Sort', 'When counting sort is linear', 'What time and space does counting sort need for n integer keys in a range of k values?', 'It counts each key and uses prefix totals to place items, taking Θ(n+k) time and Θ(n+k) space in the stable output-array version. For n=5 keys [2,1,2,0,1], the output is [0,1,1,2,2]. It is not comparison-sort O(n log n), and a huge key range can make it wasteful.', 'easy', 2],
        ['Radix Sort', 'Why each radix-sort pass must be stable', 'Why must the digit-level sort be stable in least-significant-digit radix sort?', 'Stability preserves the order established by lower-significance digits while sorting the current digit. Sorting [21,13,12] by ones and then stably by tens yields [12,13,21]. With d digits and base b, stable counting passes take O(d(n+b)); an unstable pass can destroy the ordering from earlier digits.', 'medium', 5],
        ['Bucket Sort', 'Expected time assumptions for bucket sort', 'When does bucket sort have expected linear time?', 'With values spread roughly uniformly over a bounded interval, distributing n values among Θ(n) buckets keeps the expected bucket work linear, for expected Θ(n) time plus bucket setup. Sorting the values [0.2,0.8,0.3] within their buckets returns [0.2,0.3,0.8]. Highly clustered inputs can put many values in one bucket and cause quadratic behavior.', 'medium', 5],
        ['Monotonic Stack', 'Next-greater-element with a stack', 'How can a monotonic stack find the next greater value for every array element?', 'Scan left to right and keep unresolved indices whose values decrease from bottom to top; when a new value exceeds the top, it is the next greater value for that index. For [2,1,3], both 2 and 1 resolve to 3. Each index is pushed and popped once, so time is O(n); rescanning the suffix per item would take O(n²).', 'medium', 5],
        ['Monotonic Queue', 'Sliding-window maximum in linear time', 'How does a decreasing deque compute every window maximum in an array?', 'Remove expired indices from the front and smaller-or-equal values from the back before adding the new index; the front is the current maximum. For [1,3,−1,−3,5] with window 3, maxima are [3,3,5]. Each index enters and leaves once, giving O(n); store indices so expiration can be checked.', 'hard', 10],
        ['Two Pointers', 'Two pointers for a sorted two-sum problem', 'How can two pointers find a pair summing to 10 in sorted values [1,3,4,6,8]?', 'Start at both ends: 1+8=9 is too small, so advance the left pointer; 3+8=11 is too large, so move the right pointer; 3+6=9 is too small, then 4+6=10 succeeds. Time is O(n) and extra space O(1). The discard rule relies on sorted order.', 'easy', 2],
        ['Balanced Search Trees', 'Why rotations preserve a search tree', 'How can a rotation rebalance a search tree without changing its in-order key order?', 'A rotation changes a local parent-child shape while preserving the ordering constraints of the involved subtrees. For keys A<B<C, rotating a skewed arrangement can lower height while in-order traversal remains A,B,C. The operation is O(1); a rotation is safe only when the subtrees are reattached to preserve their key ranges.', 'hard', 10],
        ['Counting Sort', 'Stable placement from prefix counts', 'How do prefix sums make counting sort stable?', 'Prefix counts give each key’s final range; placing input items from right to left into the last free position for each key preserves equal-key order. For records (2,a),(1,b),(2,c), the result keeps a before c. The pass is Θ(n+k); placing equal keys arbitrarily can make the sort unstable.', 'hard', 10],
        ['Two Pointers', 'When a two-pointer proof does not apply', 'Can the sorted-array two-sum pointer rule be used unchanged on an unsorted array?', 'No. If the sum is too small, moving the left pointer is safe only because sorted order guarantees every later left value is larger. For unsorted [8,1,6], the endpoint decision gives no such guarantee. Sorting first costs O(n log n), or a hash set gives expected O(n) time with extra space.', 'medium', 5],
    ],
    [
        ['N-Queens', 'Backtracking with column and diagonal checks', 'How can backtracking place queens row by row without testing every board arrangement?', 'Place one queen per row and reject a column already used or either diagonal identified by row−column or row+column. For a 4×4 board, this prunes partial placements until the two solutions remain. The worst-case search is exponential (often bounded above by O(n!)); checking only columns misses diagonal attacks.', 'medium', 5],
        ['Hamiltonian Circuit', 'Why Hamiltonian-cycle search is exponential', 'Why does a backtracking Hamiltonian-cycle solver try many vertex orders?', 'A candidate must visit every vertex exactly once and close an edge back to the start, so a partial path can have many possible next vertices. In a complete graph, fixing a start still leaves (n−1)! orders to consider, giving factorial worst-case search. A cycle that visits all vertices but does not return to the start is only a Hamiltonian path.', 'hard', 10],
        ['Subset Sum', 'Pruning a positive subset-sum search', 'With positive numbers [2,3,7] and target 5, which subset solves the problem?', 'The subset {2,3} sums to 5. A backtracking search can include or exclude each element, with O(2ⁿ) worst-case time; when all values are positive, a partial sum above 5 can be pruned. That pruning is not valid when negative values remain possible.', 'medium', 5],
        ['Branch and Bound', 'An admissible bound for maximization', 'Why may a branch-and-bound solver discard a node whose upper bound is no better than the best solution found?', 'The bound is an optimistic estimate of the best value any completion of the partial choice can achieve. If it is at most the incumbent, exploring the node cannot improve the answer. For knapsack, a fractional-fill relaxation supplies an upper bound; a bound that underestimates the true best completion can incorrectly prune an optimum.', 'hard', 10],
        ['Vertex Cover', 'A simple 2-approximation for vertex cover', 'How does repeatedly choosing an uncovered edge and adding both endpoints guarantee a 2-approximation?', 'Chosen edges are disjoint because their endpoints are removed from further consideration. Any vertex cover must select at least one endpoint from each chosen edge, while the algorithm selects two, so its size is at most twice optimum. The method is O(V+E) with suitable data structures; it is an approximation, not an exact minimum-cover algorithm.', 'hard', 10],
        ['Set Cover', 'The greedy set-cover choice', 'What does the greedy set-cover algorithm select at each step?', 'Choose the set covering the largest number of currently uncovered elements, then repeat. For universe {1,2,3,4}, choosing {1,2,3} first may leave only {4} for the next set. Greedy has a logarithmic approximation guarantee, about Hₙ; choosing the largest set by its original size can be poor after many elements are already covered.', 'hard', 10],
        ['Bin Packing', 'First-Fit Decreasing and its guarantee', 'What is the basic First-Fit Decreasing strategy for bin packing?', 'Sort items by decreasing size, then place each in the first existing bin with enough room, opening a bin if needed. For capacity 10 and items 6,5,4,3, the sorted process places 6+4 and 5+3 in two bins. Sorting costs O(n log n); FFD uses at most 11/9·OPT + 1 bins, not necessarily an optimal packing.', 'medium', 5],
        ['P and NP', 'The meaning of membership in NP', 'What does it mean for a decision problem to belong to NP?', 'A yes-instance has a certificate verifiable in polynomial time by a deterministic algorithm. For Hamiltonian cycle, a proposed vertex order can be checked for uniqueness and edges in polynomial time. NP does not mean “non-polynomial”; whether P equals NP is unknown.', 'easy', 2],
        ['NP-Hard and NP-Complete', 'Distinguishing NP-hard from NP-complete', 'What extra condition makes an NP-hard decision problem NP-complete?', 'An NP-complete problem is both in NP and NP-hard under the chosen polynomial-time reductions. SAT is NP-complete; an NP-hard optimization problem need not itself be a decision problem or belong to NP. A reduction from a known hard problem must map its instances to the new problem in the correct direction.', 'medium', 5],
        ['NP-Hard and NP-Complete', 'Using reductions to compare problems', 'If every problem in NP reduces to problem X in polynomial time and X is in NP, what follows?', 'X is NP-hard because it is at least as hard as every NP problem, and it is NP-complete because it is also in NP. The reduction must preserve yes/no answers and run in polynomial time. A reduction from X to an already hard problem alone does not prove X is hard.', 'hard', 10],
    ],
];

const DUPLICATE_CLUSTERS = [
    { index: 1, label: 'insertion-trace', variants: ['Can someone show the array after inserting 4 into the sorted prefix 2, 5, 8?', 'I am confused about the insertion-sort shift when the new key is 4.', 'What is the result of the next insertion-sort step for [2,5,8,4]?'] },
    { index: 11, label: 'rabin-karp-collision', variants: ['Does an equal Rabin-Karp hash prove the pattern occurs?', 'Why must Rabin-Karp compare characters after a hash match?', 'Can two different windows have the same rolling hash?'] },
    { index: 22, label: 'knapsack-capacity-five', variants: ['For weights 2, 3, and 4, which 0/1 knapsack choice is best at capacity 5?', 'I get value 7 for the capacity-5 knapsack; is that correct?', 'Can the first two items beat the 4-weight item in this knapsack example?'] },
    { index: 36, label: 'dijkstra-negative-edge', variants: ['Why does a negative edge break Dijkstra’s algorithm?', 'Can Dijkstra finalize a distance too early when negative weights are present?', 'What shortest-path method should replace Dijkstra when edges can be negative?'] },
];

const OPEN_DOUBTS = [
    { unitNumber: 1, topic: 'Recurrences: Substitution', title: 'How do I choose an induction hypothesis for a recurrence bound?', description: 'I can expand T(n)=T(n−1)+n, but I am unsure how to choose a tight induction hypothesis and handle the base case.' },
    { unitNumber: 2, topic: 'Knuth-Morris-Pratt', title: 'How should I trace KMP after a partial match?', description: 'Could someone trace the prefix-table fallback when a mismatch occurs after several matched characters?' },
    { unitNumber: 2, topic: 'Closest Pair of Points', title: 'Why is the closest-pair strip checked in y-order?', description: 'I understand the split by x coordinate, but not why sorting the strip by y bounds the comparisons.' },
    { unitNumber: 3, topic: 'Optimal Binary Search Trees', title: 'Where do unsuccessful-search probabilities enter an optimal BST?', description: 'My recurrence includes key frequencies but not dummy leaves. How should unsuccessful searches affect the expected cost?' },
    { unitNumber: 4, topic: 'Topological Sort', title: 'Can a DAG have more than one topological order?', description: 'What graph property tells whether a topological ordering is unique?' },
    { unitNumber: 4, topic: 'Prim Minimum Spanning Tree', title: 'How do equal-weight edges affect the MST?', description: 'If two edges have the same weight across a cut, can Prim choose either and still produce an MST?' },
    { unitNumber: 5, topic: 'Monotonic Queue', title: 'How do I remove expired indices from a sliding-window deque?', description: 'I am implementing a sliding maximum and need help with the order of expiration and monotonicity checks.' },
    { unitNumber: 6, topic: 'Set Cover', title: 'How do I calculate the greedy set-cover approximation step?', description: 'For a small universe, how can I count only newly covered elements when comparing candidate sets?' },
];

function loadLocalEnvironment() {
    if (process.env.MONGODB_URI) return;
    const envPath = path.resolve(process.cwd(), '.env.local');
    if (!fs.existsSync(envPath)) return;
    if (typeof process.loadEnvFile === 'function') {
        process.loadEnvFile(envPath);
        if (process.env.MONGODB_URI) return;
    }
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
        const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
        if (!match || Object.hasOwn(process.env, match[1])) continue;
        process.env[match[1]] = match[2].replace(/^("|')(.*)\1$/, '$2');
    }
}

loadLocalEnvironment();
if (process.env.MONGODB_DNS_SERVERS) {
    try {
        const servers = process.env.MONGODB_DNS_SERVERS.split(',').map((server) => server.trim()).filter(Boolean);
        if (servers.length) dns.setServers(servers);
    } catch { /* The application database helper applies its own DNS defaults. */ }
}

const { default: connectDB } = await import('../src/lib/db.js');
const { default: User } = await import('../src/models/User.js');
const { default: Course } = await import('../src/models/Course.js');
const { default: Doubt } = await import('../src/models/Doubt.js');
const { default: Answer } = await import('../src/models/Answer.js');
const { default: KnowledgeEntry } = await import('../src/models/KnowledgeEntry.js');
const { default: Report } = await import('../src/models/Report.js');
const { COURSE_CATALOG } = await import('../src/lib/courses.mjs');
const { DAA_SEEDED_KNOWLEDGE } = await import('../src/lib/daa-seed-metadata.mjs');

function stableReferenceDate() {
    const date = new Date();
    date.setUTCHours(12, 0, 0, 0);
    return date;
}

function plusMilliseconds(date, milliseconds) {
    return new Date(date.getTime() + milliseconds);
}

function minusMilliseconds(date, milliseconds) {
    return new Date(date.getTime() - milliseconds);
}

function asValidDate(value) {
    const date = value ? new Date(value) : null;
    return date && Number.isFinite(date.getTime()) ? date : null;
}

export function makeKnowledgeRecords() {
    return KNOWLEDGE_CONTENT.flatMap((unitRecords, unitIndex) => unitRecords.map(([topic, title, question, answer, difficulty, marks], recordIndex) => ({
        unitNumber: unitIndex + 1,
        topic,
        title,
        question,
        answer,
        difficulty,
        marks,
        tags: [topic.toLocaleLowerCase(), `daa-unit-${unitIndex + 1}`],
        index: unitIndex * 10 + recordIndex,
    })));
}

function keyFor(kind, suffix) {
    return `${NAMESPACE}${kind}:${suffix}`;
}

const operationCounts = { created: 0, modified: 0, unchanged: 0 };

async function upsertDemo(Model, demoKey, values) {
    const conflicting = await Model.findOne({ demoKey }).select('_id isDemoData').lean();
    if (conflicting && conflicting.isDemoData !== true) {
        throw new Error(`Refusing to modify non-demo document with demoKey ${demoKey}.`);
    }
    const result = await Model.updateOne(
        { demoKey, isDemoData: true },
        { $set: { ...values, isDemoData: true, demoKey } },
        { upsert: true, runValidators: true, setDefaultsOnInsert: true, timestamps: false },
    );
    if (result.upsertedCount) operationCounts.created += result.upsertedCount;
    else if (result.modifiedCount) operationCounts.modified += result.modifiedCount;
    else operationCounts.unchanged += 1;
}

async function loadExistingAccounts() {
    const [faculty, helpers, students, cr] = await Promise.all([
        User.findOne({ email: FACULTY_EMAIL, $or: [{ roles: 'faculty' }, { role: 'faculty' }], status: 'active', isSuspended: { $ne: true } })
            .select('_id name email roles role isDemoData').lean(),
        User.find({ $or: [{ roles: 'helper' }, { isHelper: true }, { 'helperProfile.isHelper': true }, { 'helperProfile.isWilling': true }], status: { $ne: 'suspended' }, isSuspended: { $ne: true }, isDemoData: { $ne: true } })
            .select('_id name email').sort({ createdAt: 1, email: 1, _id: 1 }).lean(),
        User.find({ $or: [{ roles: 'student' }, { role: 'student' }], $nor: [{ roles: 'admin' }, { roles: 'faculty' }, { roles: 'cr' }], status: { $ne: 'suspended' }, isSuspended: { $ne: true }, isDemoData: { $ne: true } })
            .select('_id name email').sort({ createdAt: 1, email: 1, _id: 1 }).lean(),
        User.findOne({ $or: [{ roles: 'cr' }, { role: 'cr' }], status: 'active', isSuspended: { $ne: true } })
            .select('_id').lean(),
    ]);
    if (!faculty || faculty.name !== FACULTY_NAME || faculty.isDemoData !== true) {
        throw new Error(`The existing demo faculty account ${FACULTY_EMAIL} (${FACULTY_NAME}) is required; no users will be created.`);
    }
    if (!helpers.length) throw new Error('No existing helper account was found; no users will be created.');
    if (!students.length) throw new Error('No existing student account was found; no users will be created.');
    return { faculty, helpers, students, cr };
}

function comparableUnits(units) {
    return JSON.stringify((units || []).map((unit) => ({
        unitNumber: unit.unitNumber,
        title: unit.title,
        topics: unit.topics || [],
        resources: unit.resources || [],
    })));
}

async function ensureDaaCourse(faculty, referenceDate) {
    const courseDefinition = COURSE_CATALOG.find((course) => course.code === COURSE_CODE);
    if (!courseDefinition || comparableUnits(courseDefinition.units) !== comparableUnits(UNITS)) {
        throw new Error('The application DAA course catalog and seed unit definitions must match.');
    }
    const existing = await Course.findOne({ code: COURSE_CODE }).lean();
    if (existing) {
        if (!existing.isDemoData && comparableUnits(existing.units) !== comparableUnits(UNITS)) {
            throw new Error('The existing DAA course is non-demo and has different units; refusing to edit non-demo data.');
        }
        if (existing.isDemoData) {
            const courseFilter = existing.demoKey
                ? { demoKey: existing.demoKey, isDemoData: true, code: COURSE_CODE }
                : { _id: existing._id, isDemoData: true, code: COURSE_CODE };
            const update = await Course.updateOne(
                courseFilter,
                { $set: { units: UNITS, updatedAt: referenceDate } },
                { runValidators: true, timestamps: false },
            );
            if (update.modifiedCount) operationCounts.modified += 1;
            else operationCounts.unchanged += 1;
        }
        return existing;
    }
    const course = {
        code: courseDefinition.code,
        title: courseDefinition.title,
        department: courseDefinition.department,
        semester: courseDefinition.semester,
        units: UNITS,
        assignedFaculty: [faculty._id],
        active: true,
        createdAt: referenceDate,
        updatedAt: referenceDate,
    };
    await upsertDemo(Course, COURSE_KEY, course);
    return Course.findOne({ demoKey: COURSE_KEY, isDemoData: true }).lean();
}

function fixtureDates(index, referenceDate) {
    const daysAgo = Math.round((59 - index) * 56 / 59);
    const verifiedAt = minusMilliseconds(referenceDate, daysAgo * MILLISECONDS_PER_DAY + (index % 4) * 15 * 60 * 1000);
    const submittedAt = minusMilliseconds(verifiedAt, 4 * MILLISECONDS_PER_HOUR);
    const forwardedAt = minusMilliseconds(verifiedAt, 45 * 60 * 1000);
    return { submittedAt, forwardedAt, verifiedAt };
}

function duplicateCountFor(index) {
    return DUPLICATE_CLUSTERS.find((cluster) => cluster.index === index)?.variants.length || 0;
}

async function seedKnowledge({ faculty, helpers, students, cr }, referenceDate) {
    const records = makeKnowledgeRecords();
    const doubtsByIndex = new Map();
    for (const record of records) {
        const keySuffix = `U${record.unitNumber}:${String(record.index % 10 + 1).padStart(2, '0')}`;
        const doubtKey = keyFor('doubt', keySuffix);
        const answerKey = keyFor('answer', keySuffix);
        const knowledgeKey = keyFor('knowledge', keySuffix);
        const dates = fixtureDates(record.index, referenceDate);
        const author = students[record.index % students.length];
        const helper = helpers[record.index % helpers.length];
        const doubtValues = {
            title: record.title,
            description: record.question,
            course: COURSE_CODE,
            topic: record.topic,
            unitNumber: record.unitNumber,
            tags: record.tags,
            author: author._id,
            isAnonymous: false,
            status: VERIFIED_STATUS,
            duplicateLinkCount: duplicateCountFor(record.index),
            createdAt: dates.submittedAt,
            updatedAt: dates.verifiedAt,
        };
        await upsertDemo(Doubt, doubtKey, doubtValues);
        const doubt = await Doubt.findOne({ demoKey: doubtKey, isDemoData: true }).select('_id').lean();
        doubtsByIndex.set(record.index, { doubt, doubtKey, record });
        await upsertDemo(Answer, answerKey, {
            doubt: doubt._id,
            helper: helper._id,
            content: record.answer,
            status: VERIFIED_STATUS,
            submittedAt: dates.submittedAt,
            forwardedAt: dates.forwardedAt,
            verifiedBy: faculty._id,
            verifiedAt: dates.verifiedAt,
            moderationHistory: [
                { moderator: cr?._id || faculty._id, action: 'FORWARDED_TO_FACULTY', createdAt: dates.forwardedAt },
                { moderator: faculty._id, action: VERIFIED_STATUS, createdAt: dates.verifiedAt, feedback: 'Reviewed for correctness and clarity.' },
            ],
            createdAt: dates.submittedAt,
            updatedAt: dates.verifiedAt,
        });
        const answer = await Answer.findOne({ demoKey: answerKey, isDemoData: true }).select('_id').lean();
        await upsertDemo(KnowledgeEntry, knowledgeKey, {
            answer: answer._id,
            doubt: doubt._id,
            verifiedBy: faculty._id,
            verifiedAt: dates.verifiedAt,
            title: record.title,
            course: COURSE_CODE,
            topic: record.topic,
            unitNumber: record.unitNumber,
            question: record.question,
            answerContent: record.answer,
            tags: record.tags,
            difficulty: record.difficulty,
            marks: record.marks,
            helpfulCount: 7 + (record.index * 17) % 94,
            viewCount: 45 + (record.index * 37) % 620,
            status: 'ACTIVE',
            createdAt: dates.verifiedAt,
            updatedAt: dates.verifiedAt,
        });
    }
    return doubtsByIndex;
}

async function repairLegacyDemoKnowledge() {
    for (const [demoKey, metadata] of Object.entries(DAA_SEEDED_KNOWLEDGE)) {
        const unit = UNITS.find(({ unitNumber }) => unitNumber === metadata.unitNumber);
        if (!unit?.topics.includes(metadata.topic) || /^Academic doubt/i.test(metadata.title) || /^Academic doubt/i.test(metadata.question)) {
            throw new Error(`Invalid seeded DAA topic or question for ${demoKey}.`);
        }

        const entry = await KnowledgeEntry.findOne({ demoKey }).select('_id doubt course isDemoData').lean();
        if (!entry) continue;
        if (entry.isDemoData !== true || entry.course !== COURSE_CODE) {
            throw new Error(`Refusing to modify non-demo or non-DAA knowledge entry ${demoKey}.`);
        }
        const doubt = await Doubt.findById(entry.doubt).select('_id isDemoData').lean();
        if (!doubt || doubt.isDemoData !== true) {
            throw new Error(`Refusing to modify missing or non-demo doubt linked to ${demoKey}.`);
        }

        const knowledgeUpdate = await KnowledgeEntry.updateOne(
            { _id: entry._id, demoKey, course: COURSE_CODE, isDemoData: true },
            { $set: { ...metadata, course: COURSE_CODE } },
            { runValidators: true, timestamps: false },
        );
        const doubtUpdate = await Doubt.updateOne(
            { _id: doubt._id, isDemoData: true },
            {
                $set: {
                    title: metadata.title,
                    description: metadata.question,
                    course: COURSE_CODE,
                    topic: metadata.topic,
                    unitNumber: metadata.unitNumber,
                    tags: metadata.tags,
                },
            },
            { runValidators: true, timestamps: false },
        );
        operationCounts.modified += knowledgeUpdate.modifiedCount + doubtUpdate.modifiedCount;
    }
}

async function seedDuplicateClusters(doubtsByIndex, students, referenceDate) {
    for (const cluster of DUPLICATE_CLUSTERS) {
        const canonical = doubtsByIndex.get(cluster.index);
        const unitNumber = canonical.record.unitNumber;
        for (const [variantIndex, title] of cluster.variants.entries()) {
            const date = minusMilliseconds(referenceDate, (12 + variantIndex * 3 + unitNumber) * MILLISECONDS_PER_DAY);
            await upsertDemo(Doubt, keyFor('duplicate', `${cluster.label}:${variantIndex + 1}`), {
                title,
                description: `This question asks the same DAA concept as “${canonical.record.title}”.`,
                course: COURSE_CODE,
                topic: canonical.record.topic,
                unitNumber,
                tags: [canonical.record.topic.toLocaleLowerCase(), 'duplicate-question'],
                author: students[(cluster.index + variantIndex) % students.length]._id,
                isAnonymous: false,
                status: 'DUPLICATE',
                duplicateOf: canonical.doubt._id,
                duplicateLinkCount: 0,
                createdAt: date,
                updatedAt: date,
            });
        }
    }
}

async function seedOpenDoubts(students, referenceDate) {
    for (const [index, item] of OPEN_DOUBTS.entries()) {
        const createdAt = minusMilliseconds(referenceDate, (index + 1) * MILLISECONDS_PER_DAY);
        await upsertDemo(Doubt, keyFor('open-doubt', String(index + 1).padStart(2, '0')), {
            title: item.title,
            description: item.description,
            course: COURSE_CODE,
            topic: item.topic,
            unitNumber: item.unitNumber,
            tags: [item.topic.toLocaleLowerCase(), 'daa-question'],
            author: students[index % students.length]._id,
            isAnonymous: false,
            status: 'OPEN',
            createdAt,
            updatedAt: createdAt,
        });
    }
}

async function seedFlaggedReports({ faculty, helpers, students }, referenceDate) {
    const entries = await KnowledgeEntry.find({
        course: COURSE_CODE,
        isDemoData: true,
        demoKey: { $regex: /^seed:daa:knowledge:/ },
    }).sort({ demoKey: 1 }).limit(FLAGGED_REPORT_FIXTURES.length).select('answer').lean();
    if (entries.length !== FLAGGED_REPORT_FIXTURES.length) {
        throw new Error('The DAA knowledge entries required for report fixtures were not seeded.');
    }

    const reporters = [...students, ...helpers];
    for (const [index, fixture] of FLAGGED_REPORT_FIXTURES.entries()) {
        const entry = entries[index];
        const reporter = reporters[fixture.reporterIndex % reporters.length];
        const createdAt = minusMilliseconds(referenceDate, (index + 1) * MILLISECONDS_PER_DAY);
        const reportKey = keyFor('report', `${fixture.status.toLowerCase()}:${String(index + 1).padStart(2, '0')}`);
        const reportValues = {
            targetType: 'answer',
            target: entry.answer,
            reporter: reporter._id,
            reasonCategory: fixture.category,
            reason: fixture.reason,
            details: fixture.details,
            status: fixture.status,
            createdAt,
            ...(fixture.status !== 'OPEN' ? {
                handledBy: faculty._id,
                decisionNote: fixture.details,
                resolvedAt: createdAt,
                decisionHistory: [{
                    moderator: faculty._id,
                    action: fixture.status,
                    reason: fixture.details,
                    createdAt,
                }],
            } : {}),
        };
        await upsertDemo(Report, reportKey, reportValues);
        if (fixture.status === 'OPEN') {
            await Answer.updateOne(
                { _id: entry.answer, isDemoData: true },
                { $set: { flaggedForReview: true, flaggedBy: reporter._id, flaggedAt: createdAt } },
                { timestamps: false },
            );
        }
    }
}

async function repairDemoDaaReviewTimes(referenceDate) {
    const doubts = await Doubt.find({ course: COURSE_CODE, isDemoData: true }).distinct('_id');
    const answers = await Answer.find({ doubt: { $in: doubts }, isDemoData: true, status: VERIFIED_STATUS })
        .select('_id submittedAt forwardedAt verifiedAt moderationHistory createdAt').lean();
    let modified = 0;
    for (const answer of answers) {
        const verifiedHistory = [...(answer.moderationHistory || [])].reverse().find((item) => item.action === VERIFIED_STATUS);
        const verifiedAt = asValidDate(answer.verifiedAt) || asValidDate(verifiedHistory?.createdAt) || asValidDate(answer.createdAt) || referenceDate;
        const submittedAt = asValidDate(answer.submittedAt);
        const safeSubmittedAt = submittedAt && submittedAt <= verifiedAt ? submittedAt : minusMilliseconds(verifiedAt, 2 * MILLISECONDS_PER_HOUR);
        const forwardedAt = asValidDate(answer.forwardedAt);
        const safeForwardedAt = forwardedAt && forwardedAt >= safeSubmittedAt && forwardedAt <= verifiedAt
            ? forwardedAt
            : plusMilliseconds(safeSubmittedAt, Math.floor((verifiedAt.getTime() - safeSubmittedAt.getTime()) / 2));
        if (asValidDate(answer.submittedAt)?.getTime() === safeSubmittedAt.getTime()
            && asValidDate(answer.forwardedAt)?.getTime() === safeForwardedAt.getTime()
            && asValidDate(answer.verifiedAt)?.getTime() === verifiedAt.getTime()) continue;
        const result = await Answer.updateOne(
            { _id: answer._id, isDemoData: true },
            { $set: { submittedAt: safeSubmittedAt, forwardedAt: safeForwardedAt, verifiedAt, updatedAt: referenceDate } },
            { timestamps: false },
        );
        modified += result.modifiedCount;
    }
    operationCounts.modified += modified;
}

async function cleanupDemoRecords() {
    const [knowledge, answers, doubts, reports, course] = await Promise.all([
        KnowledgeEntry.deleteMany(DEMO_QUERY),
        Answer.deleteMany(DEMO_QUERY),
        Doubt.deleteMany(DEMO_QUERY),
        Report.deleteMany(DEMO_QUERY),
        Course.deleteOne({ demoKey: COURSE_KEY, isDemoData: true }),
    ]);
    return {
        knowledge: knowledge.deletedCount,
        answers: answers.deletedCount,
        doubts: doubts.deletedCount,
        reports: reports.deletedCount,
        course: course.deletedCount,
    };
}

async function printDatabaseCounts() {
    const database = (await connectDB()).db;
    const collections = await database.listCollections().toArray();
    const counts = await Promise.all(collections.map(async ({ name }) => [name, await database.collection(name).countDocuments({})]));
    console.info('Database document counts by collection:');
    for (const [name, count] of counts.sort(([left], [right]) => left.localeCompare(right))) console.info(`  ${name}: ${count}`);

    console.info('DAA demo document counts by unit:');
    for (const unit of UNITS) {
        const prefix = `^seed:daa:`;
        const [knowledgeTotal, knowledgeSeed, answers, doubts, duplicates, openDoubts] = await Promise.all([
            KnowledgeEntry.countDocuments({ course: COURSE_CODE, unitNumber: unit.unitNumber }),
            KnowledgeEntry.countDocuments({ course: COURSE_CODE, unitNumber: unit.unitNumber, isDemoData: true, demoKey: { $regex: new RegExp(`${prefix}knowledge:U${unit.unitNumber}:`) } }),
            Answer.countDocuments({ isDemoData: true, demoKey: { $regex: new RegExp(`${prefix}answer:U${unit.unitNumber}:`) } }),
            Doubt.countDocuments({ course: COURSE_CODE, unitNumber: unit.unitNumber, isDemoData: true, demoKey: { $regex: new RegExp(`${prefix}doubt:U${unit.unitNumber}:`) } }),
            Doubt.countDocuments({ course: COURSE_CODE, unitNumber: unit.unitNumber, isDemoData: true, demoKey: { $regex: new RegExp(`${prefix}duplicate:`) } }),
            Doubt.countDocuments({ course: COURSE_CODE, unitNumber: unit.unitNumber, isDemoData: true, demoKey: { $regex: new RegExp(`${prefix}open-doubt:`) } }),
        ]);
        console.info(`  Unit ${unit.unitNumber} — ${unit.title}: knowledgeTotal=${knowledgeTotal}, knowledgeSeeded=${knowledgeSeed}, answersSeeded=${answers}, canonicalDoubtsSeeded=${doubts}, duplicateDoubtsSeeded=${duplicates}, openDoubtsSeeded=${openDoubts}`);
        const samples = makeKnowledgeRecords().filter((record) => record.unitNumber === unit.unitNumber).slice(0, 3);
        for (const record of samples) console.info(`    Sample question: ${record.question}`);
    }
    const [ownedKnowledge, ownedAnswers, ownedDoubts, ownedReports] = await Promise.all([
        KnowledgeEntry.countDocuments(DEMO_QUERY), Answer.countDocuments(DEMO_QUERY), Doubt.countDocuments(DEMO_QUERY), Report.countDocuments(DEMO_QUERY),
    ]);
    console.info(`DAA totals: courses=${await Course.countDocuments({ code: COURSE_CODE })}; seed-owned=${JSON.stringify({ courses: await Course.countDocuments({ demoKey: COURSE_KEY, isDemoData: true }), knowledge: ownedKnowledge, answers: ownedAnswers, doubts: ownedDoubts, reports: ownedReports })}`);

    const daaDemoDoubts = await Doubt.find({ course: COURSE_CODE, isDemoData: true }).distinct('_id');
    const [knowledgeSnapshot, answerSnapshot, repairedAnswerSnapshot, doubtSnapshot, reportSnapshot, course] = await Promise.all([
        KnowledgeEntry.find(DEMO_QUERY).sort({ demoKey: 1 }).lean(),
        Answer.find(DEMO_QUERY).sort({ demoKey: 1 }).lean(),
        Answer.find({ doubt: { $in: daaDemoDoubts }, isDemoData: true, status: VERIFIED_STATUS })
            .select('_id demoKey submittedAt forwardedAt verifiedAt updatedAt').sort({ _id: 1 }).lean(),
        Doubt.find(DEMO_QUERY).sort({ demoKey: 1 }).lean(),
        Report.find(DEMO_QUERY).sort({ demoKey: 1 }).lean(),
        Course.findOne({ code: COURSE_CODE }).select('_id units').lean(),
    ]);
    const snapshot = crypto.createHash('sha256')
        .update(JSON.stringify({ knowledgeSnapshot, answerSnapshot, repairedAnswerSnapshot, doubtSnapshot, reportSnapshot, course }))
        .digest('hex');
    console.info(`DAA seed snapshot SHA-256: ${snapshot}`);
}

async function main() {
    if (process.env.NODE_ENV === 'production' || process.env.VERCEL === '1') {
        throw new Error('The DAA demo seed is disabled in production environments.');
    }
    await connectDB();
    if (process.argv.includes('--cleanup')) {
        const removed = await cleanupDemoRecords();
        console.info(`Removed seed-owned demo records: ${JSON.stringify(removed)}`);
        return;
    }

    const referenceDate = stableReferenceDate();
    const accounts = await loadExistingAccounts();
    await ensureDaaCourse(accounts.faculty, referenceDate);
    const doubtsByIndex = await seedKnowledge(accounts, referenceDate);
    await repairLegacyDemoKnowledge();
    await seedDuplicateClusters(doubtsByIndex, accounts.students, referenceDate);
    await seedOpenDoubts(accounts.students, referenceDate);
    await seedFlaggedReports(accounts, referenceDate);
    await repairDemoDaaReviewTimes(referenceDate);
    console.info(`Upsert operations: ${JSON.stringify(operationCounts)}`);
    console.info(`Linked to ${accounts.faculty.name}, ${accounts.helpers.length} existing helper account(s), and ${accounts.students.length} existing student account(s).`);
    await printDatabaseCounts();
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    try {
        await main();
    } catch (error) {
        console.error(`DAA seed failed: ${error?.message || 'Unknown error'}`);
        process.exitCode = 1;
    } finally {
        const mongoose = await import('mongoose');
        await mongoose.default.disconnect();
    }
}
