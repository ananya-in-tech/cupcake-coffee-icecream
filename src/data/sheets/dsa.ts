import { defineSheet } from "../parse";

// One DSA track organised by skill. It merges the takeUforward A2Z sheet and the
// GeeksforGeeks DSA learning path: a problem covered by both is listed once with
// links to both, and anything covered by only one sits under the topic it belongs to.
//
// Sources per item: s = takeUforward, g = GeeksforGeeks.
// Items without a difficulty are concepts to learn; items with one are problems.
export default defineSheet(
  {
    id: "dsa",
    title: "Data Structures & Algorithms",
    short: "DSA",
    area: "dsa",
    kind: "problems",
    idBySection: true,
    sources: [
      { label: "takeuforward.org", url: "https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet?page=sheet" },
      { label: "geeksforgeeks.org", url: "https://www.geeksforgeeks.org/dsa/dsa-tutorial-learn-data-structures-and-algorithms/" },
    ],
    blurb: "Every DSA topic in one place, in learning order. Each problem links to every source that covers it.",
  },
  `
# Basics
## Language fundamentals
User Input / Output | sg
Data Types | s
If Else statements | sg
Switch Statement | s
Arrays and strings basics | s
For loops | sg
While loops | sg
Functions (pass by reference and value) | sg
Classes and Objects | g
## Complexity analysis
Order of Growth | g
Asymptotic Analysis | g
Big-O, Theta and Big-Omega | g
Time Complexity | sg
Space Complexity | g
## C++ STL / Java Collections
C++ STL | s
Java Collections | s

# Patterns (logic building)
## Star and number patterns
Pattern 1 · Rectangular Star (Solid Rectangle) | E | sg
Pattern 2 · Right-Angled Triangle | E | s
Pattern 3 · Right-Angled Number Pyramid | E | s
Pattern 4 · Right-Angled Number Pyramid II | E | s
Pattern 5 · Inverted Right Pyramid | E | s
Pattern 6 · Inverted Numbered Right Pyramid | E | s
Pattern 7 · Star Pyramid | E | sg
Pattern 8 · Inverted Star Pyramid | E | s
Pattern 9 · Diamond Star | E | s
Pattern 10 · Half Diamond Star | E | s
Pattern 11 · Binary Number Triangle | E | s
Pattern 12 · Number Crown | E | s
Pattern 13 · Increasing Number Triangle (Floyd's Triangle) | E | sg
Pattern 14 · Increasing Letter Triangle | E | s
Pattern 15 · Reverse Letter Triangle | E | s
Pattern 16 · Alpha-Ramp | E | s
Pattern 17 · Alpha-Hill | E | s
Pattern 18 · Alpha-Triangle | E | s
Pattern 19 · Symmetric-Void | E | s
Pattern 20 · Symmetric-Butterfly | M | sg
Pattern 21 · Hollow Rectangle | E | sg
Pattern 22 · The Number Pattern | M | s
Hollow Diamond | M | g

# Maths | lc=math
## Basic maths
Count Digits | E | sg
Reverse a Number | E | s
Palindrome Number | E | sg
GCD or HCF | E | sg
Armstrong Numbers | E | sg
Print all Divisors | E | sg
Check for Prime | E | sg
Even or Odd | E | g
Sum of Natural Numbers | E | g
Closest Number | E | g
Sum of Consecutive Numbers | E | g
Trailing Zeros in Factorial | M | g
## Number theory
Print Prime Factors | M | sg
Sieve of Eratosthenes | M | sg
Prime Factorisation using Sieve | M | s
Segmented Sieve | H | g
nCr | E | g
Euler's Totient | E | g
Modular Exponentiation | M | g
## Classic puzzles
Tower of Hanoi | H | g
Josephus Problem | H | g
Non-Attacking Knights | H | g
Water Jug | H | g

# Recursion | lc=recursion
## Concepts
Recursion basics | sg
Analysis of Recursion | g
## Basic recursion
Print name N times | E | s
Print 1 to N | E | sg
Print N to 1 | E | sg
Sum of first N numbers | E | s
Factorial of N | E | sg
Reverse an array using recursion | E | s
Check if a string is a palindrome using recursion | E | s
Fibonacci Number | E | s
## Get a strong hold
Recursive implementation of atoi() | M | s
Pow(x, n) | M | sg
Count Good Numbers | M | s
Sort a stack using recursion | M | sg
Reverse a stack using recursion | M | sg

# Hashing | lc=hash-table
## Concepts
Hashing basics | sg
Linear Probing | g
Separate Chaining | g
Quadratic Probing | g
## Basic hashing
Count frequencies of array elements | E | sg
Highest / lowest frequency element | E | sg
Distinct elements in an array | E | g
Is Subset | E | g
Union of two unsorted arrays | E | g
Intersection of two unsorted arrays | E | g
Fizz Buzz | E | g
Pair sums divisible by K | M | g
## Frequency and sequence problems
Max distinct subsets | M | g
Consecutive Subsequence | M | g

# Sorting | lc=sorting
## Sorting algorithms
Selection Sort | E | s
Bubble Sort | E | s
Insertion Sort | E | s
Merge Sort | M | sg
Quick Sort | M | sg
Recursive Bubble Sort | M | s
Recursive Insertion Sort | M | s
Cycle Sort | H | g
## Sorting problems
Wave Form | E | g
Sort by Length | E | g
Min Difference Pair | E | g
Sort a Binary Array | E | g
Form the Largest Number | M | g
Tywin's War Strategy | M | g
Candy Cost | M | g
Minimize Moves | M | g
Max Sum of i*arr[i] | M | g
Surpasser Count | H | g
First Missing Positive | H | g
Min Swaps to Sort | H | g

# Arrays | lc=array
## Concepts
Array basics | g
Matrix basics | g
## Easy
Largest Element | E | sg
Second Largest Element (without sorting) | E | sg
Check if the array is sorted | E | sg
Remove duplicates from sorted array | E | sg
Left rotate an array by one place | E | s
Rotate an array by D places | E | sg
Move Zeros to end | E | sg
Linear Search | E | s
Union of two sorted arrays | E | sg
Intersection of two sorted arrays | E | g
Find the missing number | E | sg
Maximum Consecutive Ones | E | sg
Single Number (appears once, others twice) | E | s
Longest subarray with sum K (positives) | M | sg
Local Min and Max | E | g
Reverse an array | E | g
Reverse an array in groups | E | g
Multiply with Adjacent | E | g
Generate all subarrays | E | g
## Medium
Two Sum | E | sg
Sort an array of 0s, 1s and 2s | M | sg
Majority Element (> n/2) | M | sg
Kadane's Algorithm: maximum subarray sum | M | sg
Print the subarray with maximum sum | M | s
Best Time to Buy and Sell Stock | E | sg
Rearrange array elements by sign | M | sg
Next Permutation | M | sg
Leaders in an Array | E | sg
Longest Consecutive Sequence | M | sg
Count subarrays with sum K | M | sg
Longest subarray with sum K (positives and negatives) | M | sg
Sorted subsequence of size 3 | M | g
Count strictly increasing subarrays | M | g
Sum of all subarrays | M | g
## Hard
Pascal's Triangle | M | sg
Majority Element II (> n/3) | M | sg
3 Sum | M | sg
4 Sum | H | sg
Largest subarray with 0 sum | M | sg
Count subarrays with XOR K | H | sg
Merge two sorted arrays without extra space | H | sg
Find the repeating and missing number | H | sg
Count Inversions | H | sg
Reverse Pairs | H | s
Maximum Product Subarray | M | sg
Maximum Circular Subarray Sum | H | g
Next Smallest Palindrome | H | g
Lexicographic Rank of a string | H | g
Text Justification | H | g
## Matrix (2D arrays)
Set Matrix Zeros | M | sg
Rotate Matrix by 90 degrees | M | sg
Spiral Matrix | M | sg
Diagonal Traversal | M | g
Magic Square | M | g
Boundary Traversal of a matrix | E | g
Toeplitz Matrix | E | g
Matrix Zig-Zag Traversal | M | g
Transpose of a Matrix | E | g
Conway's Game of Life | M | g
Queries in a Matrix | M | g

# Binary search | lc=binary-search
## Concepts
Binary search basics | g
## On 1D arrays
Binary search to find X | E | s
Lower Bound | E | sg
Upper Bound | E | sg
Search Insert Position | E | sg
Floor and Ceil in a sorted array | E | s
First and last occurrence | E | s
Count occurrences in a sorted array | E | sg
Search in Rotated Sorted Array I | M | sg
Search in Rotated Sorted Array II | M | sg
Minimum in Rotated Sorted Array | M | s
How many times has the array been rotated | E | s
Single element in a sorted array | M | sg
Find Peak Element | H | sg
Missing natural number | E | g
K Closest Elements | M | g
Search in an almost sorted array | M | g
Range based counts | M | g
## On answers
Square root of a number | E | sg
Nth root of a number | M | sg
Koko Eating Bananas | M | sg
Minimum days to make M bouquets | M | sg
Smallest divisor given a threshold | M | s
Capacity to Ship Packages within D Days | M | s
Kth Missing Positive Number | E | sg
Aggressive Cows | H | sg
Book Allocation | H | sg
Split Array Largest Sum | H | s
Painter's Partition | H | s
Minimize Max Distance to Gas Station | H | s
Check Power | M | g
Pick K | M | g
N Trailing Zeroes | M | g
Kth Smallest in a Multiplication Table | H | g
Maximize Median | H | g
Min Time for Orders | H | g
Equalize Towers | H | g
## On two sorted arrays
Median of two sorted arrays | H | sg
Kth element of two sorted arrays | M | sg
## On 2D arrays
Row with maximum 1s | E | s
Search in a 2D matrix | M | sg
Search in a row and column wise sorted matrix | M | sg
Peak element in a 2D matrix | H | sg
Matrix Median | H | sg
Kth smallest in a row and column sorted matrix | H | g

# Strings | lc=string
## Concepts
String basics | g
## Easy
Remove outermost parentheses | E | s
Reverse words in a string | M | sg
Largest odd number in a string | E | s
Longest Common Prefix | E | s
Isomorphic Strings | E | sg
Rotate String | E | s
Valid Anagram | E | sg
Palindrome string | E | g
Same strings | E | g
Toggle case | E | g
Remove occurrences | E | g
Remove spaces | E | g
Check subsequence | E | g
First non-repeating character | E | g
Pangram | E | g
## Medium
Sort characters by frequency | M | sg
Maximum nesting depth of parentheses | E | s
Roman to Integer and back | E | sg
Implement atoi | M | sg
Count substrings with K distinct characters | M | s
Longest Palindromic Substring | M | sg
Sum of beauty of all substrings | M | s
URLify | E | g
Multiply large numbers | M | g
Count and Say | M | s
Minimum bracket reversals | M | s

# Linked list | lc=linked-list
## Concepts
Singly linked list: nodes and representation | sg
Doubly and circular linked lists | sg
## Singly linked list basics
Insert a node | E | s
Delete a node | E | s
Length of a linked list | E | s
Search in a linked list | E | s
## Doubly linked list basics
Insert a node in a DLL | E | s
Delete a node in a DLL | E | s
Reverse a DLL | M | sg
## Reversal
Reverse a linked list (iterative) | E | sg
Reverse a linked list (recursive) | M | s
Reverse nodes in groups of K | H | sg
Reorder List | M | g
Rotate a linked list | M | sg
## Fast and slow pointers
Middle of a linked list | E | sg
Detect a loop | M | sg
Starting point of the loop | M | s
Length of the loop | M | sg
Check if a linked list is a palindrome | M | sg
Remove Nth node from the end | M | sg
Delete the middle node | M | s
Intersection of Y-shaped lists | M | sg
## Sorting and arithmetic
Odd-even linked list | M | s
Sort a linked list | M | s
Sort a linked list of 0s, 1s and 2s | M | sg
Add 1 to a number in a linked list | M | s
Add two numbers | M | sg
Merge K sorted lists | H | sg
## Doubly linked list problems
Delete all occurrences of a key in a DLL | M | s
Pairs with a given sum in a DLL | M | s
Remove duplicates from a sorted DLL | M | s
## Hard and design
Flatten a linked list | H | sg
Clone a list with random pointers | H | sg
LRU Cache | H | sg
LFU Cache | H | sg
Design Browser History | M | g
Design Twitter | H | sg

# Backtracking | lc=backtracking
## Concepts
Backtracking basics | g
Patterns of subsequences | s
## Subsequences
Generate all binary strings | M | s
Generate Parentheses | M | s
Print all subsequences / power set | M | sg
Count subsequences with sum K | M | s
Check if a subsequence with sum K exists | M | s
Combination Sum | M | s
Combination Sum II | M | s
Subset Sum I | M | s
Subset Sum II | M | s
Combination Sum III | M | s
Letter Combinations of a Phone Number | M | s
Permutations | M | g
## Hard
Palindrome Partitioning | H | sg
Word Search | H | sg
N-Queens | H | sg
Rat in a Maze | H | sg
Word Break (backtracking) | H | sg
M-Coloring | H | sg
Sudoku Solver | H | sg
Expression Add Operators | H | s
Knight's Tour | H | g

# Bit manipulation | lc=bit-manipulation
## Concepts
Bit manipulation basics | sg
## Basics
Check if the i-th bit is set | E | sg
Check if a number is odd | E | s
Power of two | E | sg
Count set bits | E | sg
Set the rightmost unset bit | E | s
Swap two numbers without a third variable | E | sg
Divide two integers without * / % | M | s
Number with only one set bit | E | g
Sort by set bit count | E | g
## Interview problems
Bits to flip to convert A to B | E | sg
Number appearing an odd number of times | E | sg
Two numbers appearing an odd number of times | M | sg
Power set using bits | M | sg
XOR of numbers from L to R | M | s
Power of 4 | M | g
Binary representation is a palindrome | M | g
Rotate bits | M | g
Swap odd and even bits | M | g
Count total set bits from 1 to N | M | g
Iterative power | M | g
Unique Numbers II | M | g
N-bit Gray Codes | M | g
Sum of pair XORs | M | g
Sum of subset XORs | M | g
Subarray XORs | M | g
Palindrome Permutation | M | g
Valid Sudoku | M | g

# Stacks and queues | lc=stack
## Concepts
Stack basics | g
Queue basics | g
Deque basics | g
## Implementation
Stack using arrays | E | s
Queue using arrays (circular queue) | E | sg
Stack using queues | E | sg
Queue using stacks | E | sg
Stack using a linked list | E | s
Queue using a linked list | E | s
Min Stack | M | sg
Two stacks in an array | M | g
K stacks in an array | H | g
K queues in an array | H | g
Circular deque | E | g
## Expressions
Balanced parentheses | E | sg
Infix to Postfix | M | sg
Prefix to Infix | M | s
Prefix to Postfix | M | s
Postfix to Prefix | M | s
Postfix to Infix | M | s
Infix to Prefix | M | s
Evaluate a postfix expression | M | g
Infix evaluation | H | g
Redundant brackets | M | g
Longest Valid Parentheses | H | g
Score of Balanced Parentheses | M | g
Decode String | M | g
## Monotonic stack
Next Greater Element | M | sg
Next Greater Element II | M | s
Next Smaller Element | M | s
Previous Smaller Element | M | g
Number of NGEs to the right | M | s
Trapping Rain Water | H | sg
Sum of Subarray Minimums | M | s
Asteroid Collision | M | s
Sum of Subarray Ranges | M | sg
Remove K Digits | M | sg
Largest Rectangle in Histogram | H | sg
Maximal Rectangle | H | sg
Stock Span | M | sg
Buildings facing the sun | E | g
Max of mins for every window size | H | g
Replace adjacent opposites | M | g
Longest subarray length | M | g
## Queue and deque problems
Sliding Window Maximum | H | sg
The Celebrity Problem | M | sg
Reverse a queue | E | g
Reverse the first K elements of a queue | E | g
FIFO page replacement | E | g
Interleave a queue | M | g
First non-repeating character in a stream | M | g
Minimum knight steps to a target | M | g
Lexicographically largest permutation | M | g
Nth term of a recurrence relation | M | g
Generate a bitonic sequence | M | g
Longest subarray with difference ≤ X | H | g
Max subarray length with K increments | H | g
Minimum deques to sort an array | H | g

# Two pointers and sliding window | lc=sliding-window
## Concepts
Two pointer technique | g
Sliding window technique | g
## Two pointers
Two Sum in a sorted array | E | g
Smallest subarray | E | g
Sentence palindrome | E | g
Container With Most Water | M | g
Closest pair from two arrays | M | g
Common elements in three sorted arrays | M | g
Policemen catch thieves | M | g
Closest triplet | H | g
Count triplets | H | g
## Fixed-size window
Max sum subarray of size K | E | g
Max XOR of a window of size K | M | g
Distinct elements in every window | M | g
MEX of subarrays | M | g
Min swaps to group all 1s | M | g
First negative in every window | E | g
Chocolate Distribution | E | g
## Variable-size window
Longest substring without repeating characters | M | sg
Max Consecutive Ones III | M | sg
Fruit Into Baskets | M | sg
Longest repeating character replacement | M | sg
Binary subarrays with sum | M | s
Count number of nice subarrays | M | sg
Substrings containing all three characters | M | s
Maximum points from cards | M | s
Longest substring with at most K distinct characters | M | sg
Subarrays with K different integers | H | sg
Equal substrings within cost K | M | g
Subarrays with product less than K | M | g
Substrings with all vowels | M | g
Subarrays with sum less than K | M | g
Count subarrays with K equal-value pairs | H | g
Count anagram occurrences | M | g
Full distinct subarrays | M | g
Smallest window with all distinct characters | M | g
## Minimum window
Minimum Window Substring | H | sg
Minimum Window Subsequence | H | sg
Smallest subarray with sum greater than X | M | g
Smallest substring containing 0, 1 and 2 | M | g

# Prefix sums | lc=prefix-sum
## Concepts
Prefix sum technique | g
## Prefix sum
Prefix sum array | E | g
2D prefix sum | M | g
Range sum queries | E | g
Equilibrium index | E | g
Mean of a range | E | g
Split an array into equal sums | M | g
Largest submatrix | H | g
Max sum rectangle | H | g
Product of Array Except Self | M | g
Original array from prefix sums | E | g
Longest span with the same sum | M | g
## Difference array
Difference array | M | g
2D difference array | M | g
Max occurring element in ranges | M | g
Compute the before matrix | M | g
Point counts from intervals | M | g
## Prefix sum with hashing
Subarray with 0 sum | E | g
Largest subarray with equal 0s and 1s | M | g
Largest subarray with sum divisible by K | M | g
Count subarrays with sum divisible by K | M | g

# Greedy | lc=greedy
## Concepts
Greedy basics | g
## Easy
Assign Cookies | E | sg
Fractional Knapsack | M | sg
Minimum coins (greedy) | E | sg
Lemonade Change | E | s
Valid Parenthesis String | M | s
Min and max cost to buy all candies | E | g
Smallest subset with a greater sum | E | g
## Medium and hard
Jump Game | M | sg
Jump Game II | M | s
Minimum platforms | M | sg
Job Sequencing | M | sg
Candy | H | s
Shortest Job First scheduling | M | s
LRU page replacement | M | s
Huffman Coding | M | g
Gas Station | M | g
Stable Marriage | H | g
Minimize the max height difference | M | g
No two adjacent are the same | H | g
Minimize cash flow | H | g
Min time to finish all jobs | H | g
Min cost to cut a board into squares | H | g
## Intervals
N meetings in one room (activity selection) | M | sg
Merge Intervals | M | sg
Insert Interval | M | sg
Non-overlapping Intervals | M | sg
Meeting Rooms | M | g

# Heaps | lc=heap-priority-queue
## Concepts
Priority queues and binary heaps | sg
## Basics
Min heap and max heap implementation | E | s
Check if an array is a min-heap | E | sg
Convert a min heap to a max heap | M | s
Heap Sort | M | g
Height of a heap | E | g
## Medium
Kth largest element | M | sg
Kth smallest element | M | s
K largest elements | M | g
Sort a K-sorted array | M | sg
Merge K sorted arrays | H | g
Replace elements by their rank | E | s
Task Scheduler | M | s
Hand of Straights | M | s
BST to min heap | M | g
## Hard
Connect N ropes with minimum cost | M | sg
Kth largest in a stream | E | sg
Maximum sum combinations | M | sg
Median of a data stream | H | sg
Top K frequent elements | M | s
Smallest range covering K lists | H | g
The Skyline Problem | H | g

# Binary trees | lc=binary-tree
## Concepts
Introduction to trees | sg
Binary tree representation | s
Traversal techniques | sg
## Traversals
Preorder traversal | E | sg
Inorder traversal | E | sg
Postorder traversal | E | sg
Level order traversal | M | sg
Iterative preorder | M | sg
Iterative inorder | M | sg
Postorder with 2 stacks | M | sg
Postorder with 1 stack | M | s
All three traversals in one pass | M | s
Morris inorder traversal | M | sg
Morris preorder traversal | M | s
## Easy and medium
Height of a binary tree | E | sg
Size of a tree | E | g
Check if a tree is balanced | E | sg
Diameter of a binary tree | E | sg
Maximum path sum | H | sg
Identical trees | E | sg
Zigzag (spiral) level order | M | sg
Boundary traversal | M | sg
Symmetric tree | E | s
Mirror tree | E | g
Invert a tree | E | g
Sum tree | E | g
Path sum | E | g
Maximum width | M | sg
Longest root-to-leaf path sum | M | g
Leaves at the same level | M | g
Connect nodes at the same level | M | g
Nodes without siblings | E | g
Max difference between a node and its ancestor | M | g
## Views and vertical order
Vertical order traversal | H | sg
Top view | M | sg
Bottom view | M | sg
Left view | M | sg
Right view | M | s
Diagonal traversal | M | g
## Hard
Root to node path | M | s
Lowest common ancestor | M | sg
Children sum property | M | s
All nodes at distance K | M | sg
Minimum time to burn the tree | H | s
Count nodes in a complete tree | M | s
When is a binary tree unique | E | s
Construct from inorder and preorder | M | sg
Construct from inorder and postorder | M | s
Serialize and deserialize | H | sg
Flatten a binary tree to a linked list | M | sg
Distribute candies in a tree | H | g
Subtree of another tree | M | g

# Binary search trees | lc=binary-search-tree
## Concepts
Binary search tree basics | sg
## Operations
Search in a BST | E | sg
Min and max in a BST | E | s
Ceil in a BST | M | sg
Floor in a BST | M | sg
Insert into a BST | M | sg
Delete from a BST | M | sg
## Problems
Kth smallest / largest in a BST | M | sg
Validate a BST | M | sg
LCA in a BST | M | sg
BST from preorder | M | s
Inorder successor / predecessor | M | sg
BST Iterator | M | s
Sorted array to BST | E | g
Merge two BSTs | H | sg
Two Sum in a BST | M | sg
Recover a BST | H | sg
Largest BST in a binary tree | H | sg

# Graphs | lc=graph
## Concepts
Graphs and their types | s
Graph representation | sg
Connected components | s
## Traversal
Breadth-first search (BFS) | E | sg
Depth-first search (DFS) | E | sg
## BFS and DFS problems
Number of provinces | M | sg
Number of islands | M | sg
Rotten Oranges | M | sg
Flood Fill | E | sg
Cycle in an undirected graph (BFS) | M | sg
Cycle in an undirected graph (DFS) | M | s
0/1 matrix (distance of nearest 1) | M | sg
Surrounded regions | M | s
Number of enclaves | M | s
Word Ladder I | H | sg
Word Ladder II | H | s
Number of distinct islands | M | s
Bipartite graph | M | sg
Cycle in a directed graph (DFS) | M | sg
Open the Lock | M | g
Remove Invalid Parentheses | H | g
## Topological sort
Topological sort (DFS) | M | sg
Kahn's algorithm | M | s
Cycle in a directed graph (BFS) | M | s
Course Schedule I | M | sg
Course Schedule II | M | sg
Find eventual safe states | M | s
Alien Dictionary | H | sg
## Shortest paths
Shortest path with unit weights | M | s
Shortest path in a DAG | M | s
Dijkstra's algorithm | M | sg
Why Dijkstra uses a priority queue | M | s
Shortest path in a binary maze | M | s
Path with minimum effort | M | s
Cheapest flights within K stops | M | s
Network delay time | M | s
Number of ways to arrive at the destination | M | s
Minimum multiplications to reach the end | M | s
Bellman-Ford algorithm | M | sg
Floyd-Warshall algorithm | M | sg
City with the fewest neighbours within a threshold | M | s
Minimum cost path | H | g
Minimizing infection time | H | g
Shortest path with one curved edge | H | g
Shortest cycle in an undirected graph | H | g
## MST and disjoint set
Minimum spanning tree | M | s
Prim's algorithm | M | sg
Disjoint set (union by rank and size) | M | sg
Kruskal's algorithm | M | sg
Detect a cycle using DSU | M | g
Number of connected components | M | g
Operations to make a network connected | M | s
Most stones removed | M | s
Accounts merge | M | s
Number of islands II | H | s
Making a large island | H | s
Swim in rising water | H | s
Total spanning trees | H | g
## Advanced
Bridges in a graph | H | s
Articulation points | H | s
Kosaraju's algorithm | H | s

# Dynamic programming | lc=dynamic-programming
## Concepts
Introduction to DP | sg
## 1D DP
Climbing Stairs | E | sg
Frog Jump | E | sg
Frog Jump with K distances | M | s
Maximum sum of non-adjacent elements | M | s
House Robber | M | sg
Weighted climbing stairs | E | g
Binary strings without consecutive 1s | M | g
Max segments | M | g
Decode Ways | M | g
Word Break (DP) | M | g
Derangements | M | g
## 2D and grid DP
Ninja's training | M | s
Grid unique paths | M | sg
Unique paths II (with obstacles) | M | sg
Minimum path sum in a grid | M | sg
Triangle minimum path sum | M | s
Minimum / maximum falling path sum | M | sg
Cherry pickup (3D DP) | H | s
Longest increasing path in a matrix | H | g
Largest square of 1s | M | g
## Subsequences
Subset sum equal to target | M | sg
Partition equal subset sum | M | sg
Partition with minimum difference | H | s
Count subsets with sum K | M | sg
Count partitions with a given difference | M | s
0/1 Knapsack | M | sg
Minimum coins | M | sg
Target Sum | M | sg
Coin Change II | M | sg
Unbounded knapsack | M | s
Rod cutting | M | sg
## Strings
Longest common subsequence | M | sg
Print the longest common subsequence | M | s
Longest common substring | M | sg
Longest palindromic subsequence | M | s
Minimum insertions to make a palindrome | H | s
Minimum insertions/deletions to convert a string | M | s
Shortest common supersequence | H | sg
Distinct subsequences | H | sg
Edit distance | H | sg
Wildcard matching | H | sg
Interleaving string | H | g
## Stocks
Buy and Sell Stock II | M | sg
Buy and Sell Stock III | H | sg
Buy and Sell Stock IV | H | sg
Buy and Sell with cooldown | M | sg
Buy and Sell with transaction fee | M | sg
## Longest increasing subsequence
Longest increasing subsequence | M | sg
Print the LIS | M | s
LIS with binary search | M | s
Largest divisible subset | M | sg
Longest string chain | M | sg
Longest bitonic subsequence | M | sg
Number of LIS | H | sg
Russian doll envelopes | H | g
## Partition DP
Matrix chain multiplication | H | sg
MCM bottom-up | H | s
Minimum cost to cut a stick | H | sg
Burst balloons | H | s
Boolean parenthesization | H | sg
Palindrome partitioning II | H | sg
Partition array for maximum sum | M | sg
Egg dropping | H | g
Optimal strategy for a game | H | g
## DP on squares
Maximal rectangle of 1s (DP) | H | s
Count square submatrices of 1s | M | s

# Tries | lc=trie
## Concepts
Trie basics | sg
## Problems
Implement Trie | M | sg
Implement Trie II (prefix count) | M | s
Longest word with all prefixes | M | sg
Count distinct substrings | H | sg
Maximum XOR of two numbers | H | sg
Maximum XOR with an element | H | sg
Duplicate rows in a binary matrix | M | g
Pairs with XOR less than K | H | g
Search Suggestions System | M | g
Palindrome Pairs | H | g

# String algorithms | lc=string-matching
## Concepts
String hashing | s
Substring search basics | g
## Pattern matching
Rabin-Karp | H | sg
Z-function | H | sg
KMP / LPS array | H | sg
Longest happy prefix | H | sg
Shortest palindrome | H | s
Manacher's algorithm | H | g
Subarray search | M | g
Palindrome substring queries | H | g
Minimum repeats for a substring | H | g

# Range queries | lc=segment-tree
## Concepts
Segment tree basics | g
Fenwick tree basics | g
## Segment tree
Range min/max queries | H | g
Range LCM queries | H | g
Range XOR queries | H | g
Lazy propagation | H | g
Flipping sign | H | g
Segment tree on an N-ary tree | H | g
Max of all subarrays of size K with a segment tree | H | g
## Fenwick tree
Sum and update queries on a 3D matrix | H | g
`
);
