import { defineSheet } from "../parse";

// Core CS subjects, following the GeeksforGeeks tutorial outlines the plan is based on.
// Groups marked "(interview essentials)" fill gaps the source pages only list as a single article.

export const os = defineSheet(
  {
    id: "os",
    title: "Operating Systems",
    short: "OS",
    area: "cs",
    kind: "topics",
    sources: [{ label: "geeksforgeeks.org", url: "https://www.geeksforgeeks.org/operating-systems/operating-systems/" }],
    blurb: "Processes, threads, scheduling, synchronization, deadlock and memory come up most in interviews.",
  },
  `
## Basics
Introduction to OS
Types of OS
Kernel in OS
System Call
System Initialization
## Process scheduling
Process Introduction
Process Control Block
Process Table
Process Management Introduction
Process States
Process Scheduler
CPU Scheduling Algorithms
Preemptive vs Non-Preemptive
Dispatcher vs Scheduler
Starvation and Aging
## Process synchronization
Inter Process Communication
Process Synchronization
Race Condition
Critical Section
Solutions to Process Synchronization Problems
Peterson's Algorithm
Dekker's Algorithm
Bakery Algorithm
Hardware Based Solutions
Semaphores
Mutex vs Semaphore
Monitors
Priority Inversion
Classical IPC Problems (producer-consumer, readers-writers, dining philosophers)
## Deadlock
Introduction to Deadlock
Deadlock Handling
Deadlock Prevention
Banker's Algorithm for Deadlock Avoidance
Deadlock Detection and Recovery
Starvation and Livelock
Resource Allocation Graph (RAG)
Methods of Resource Allocation
## Multithreading
Threads
User Level vs Kernel Level Threads
Process-based and Thread-based Multitasking
Multithreading Models
Benefits of Multithreading
## Memory management
Memory Management in OS
Contiguous Allocation & Fragmentation (interview essentials)
Paging (interview essentials)
Segmentation (interview essentials)
Virtual Memory & Demand Paging (interview essentials)
Page Replacement Algorithms: FIFO, LRU, Optimal (interview essentials)
Thrashing (interview essentials)
TLB & Multi-level Page Tables (interview essentials)
## Disk & file management
File Systems
Unix File System
File Directory & Path Name
Structures of Directory
File Allocation Methods
File Access Methods
Secondary Memory
Hard Disk Drive
Disk Scheduling Algorithms
SSTF Disk Scheduling
Spooling
Spooling vs Buffering
Free Space Management
## Revision
Last Minute Notes: Operating Systems
Commonly Asked OS Interview Questions
`
);

export const dbms = defineSheet(
  {
    id: "dbms",
    title: "Database Management Systems",
    short: "DBMS",
    area: "cs",
    kind: "topics",
    sources: [{ label: "geeksforgeeks.org", url: "https://www.geeksforgeeks.org/dbms/dbms/" }],
    blurb: "Keys, normalization, transactions, indexing and SQL are what interviewers actually ask.",
  },
  `
## Introduction
DBMS Introduction
Need for DBMS
File System vs DBMS
DBMS Architectures (1, 2 and 3 tier)
Data Abstraction and Data Independence
## Entity relationship model
ER Model
Enhanced ER Model
Minimization of ER Diagram
Generalization, Specialization and Aggregation
Recursive Relationships
Structural Constraints of Relationships
## Relational model & functional dependencies
Relational Model and Codd's Rules
Keys (candidate, super, primary, alternate, foreign)
Functional Dependency
Armstrong's Axioms
Attribute Closure
Equivalence of Functional Dependencies
Canonical Cover
Anomalies in Relational Model
Mapping from ER Model to Relational Model
Strategies for Schema Design
## Normalization
Introduction to Normalization
Normal Forms (1NF, 2NF, 3NF, BCNF)
The Problem of Redundancy
Dependency Preserving Decomposition
Lossless Join Decomposition
Finding the Highest Normal Form of a Relation
Domain Key Normal Form
Denormalization
## Relational algebra & calculus
Relational Algebra Basic Operators
Extended Operators
SQL Joins (inner, left, right, full)
Join Operation vs Nested Query
Tuple Relational Calculus
Domain Relational Calculus
Row-oriented vs Column-oriented Stores
## Transactions & concurrency control
Transactions Introduction
ACID Properties
Types of Schedules (serializability, recoverability)
Concurrency Control
Lock Based Protocol (2PL)
Graph Based Protocol
Multiple Granularity Locking
Timestamp Ordering Protocols
Thomas Write Rule
Deadlock in DBMS
Log Based Recovery
Database Recovery Techniques
## File organization & indexing
File Organization
Indexing in Databases
Clustered vs Non-Clustered Indexes
B-Tree
B+ Tree
Bitmap Indexing
Inverted Index
## Advanced topics
RAID
Distributed Database Systems
Query Optimization
Data Replication
## SQL
SQL Tutorial
SQL Interview Questions
DBMS Interview Questions
Last Minute Notes: DBMS
`
);

export const cn = defineSheet(
  {
    id: "cn",
    title: "Computer Networks",
    short: "CN",
    area: "cs",
    kind: "topics",
    sources: [{ label: "geeksforgeeks.org", url: "https://www.geeksforgeeks.org/computer-networks/computer-network-tutorials/" }],
    blurb: "Focus on OSI/TCP-IP, TCP vs UDP, IP addressing, DNS, HTTP/HTTPS. The rest is breadth.",
  },
  `
## Fundamentals
Basics of Computer Networks
Network Devices
Types of Computer Networks
## Network models
OSI Model
TCP/IP Model
## Physical layer
Physical Layer
Types of Network Topology
Modes of Transmission
Transmission Media
## Data link layer
Data Link Layer
Switching Techniques
Virtual LAN
Link Aggregation
Framing
Error Control
Error Detection
Error Correction
Flow Control
Stop and Wait ARQ
Go-Back-N
Selective Repeat
Piggybacking
## Network layer: addressing
Network Layer
Classful Addressing
Classless Addressing (CIDR)
IPv4 Header Format
IPv4 vs IPv6
Private vs Public IP Addresses
Introduction to Subnetting
Role of Subnet Mask
Network, Broadcast and Host Addresses
Variable Length Subnet Masking (VLSM)
Supernetting
## Network layer: routing
What is Routing
Static vs Dynamic Routing
Link State Routing
Distance Vector Routing
Network Address Translation (NAT)
## Network layer protocols
ARP
RARP
DHCP
ICMP
IGMP
RIP
OSPF
IS-IS
EIGRP
BGP
MPLS
Internet Protocol (IP)
GRE
## Transport layer
Transport Layer
TCP Protocol
TCP 3-Way Handshake
TCP Services and Segment Structure
TCP Connection Establishment
TCP Termination
Congestion Control in TCP
UDP Protocol
TCP vs UDP
SCTP
DCCP
RUDP
QUIC
## Session & presentation layers
Session Layer
Functions of Session Layer
Remote Procedure Call (RPC)
PPTP
Presentation Layer
Services of Presentation Layer
AFP
NCP
SSL
MIME
## Application layer
Application Layer
Client-Server Model
World Wide Web
E-Mail
Content Distribution Network (CDN)
DNS
FTP
SMTP
SNMP
HTTP
HTTPS
POP3
IMAP
LDAP
NTP
TFTP
NNTP
MQTT
SIP
SMB
## Performance & QoS
Congestion Control
QoS and Multimedia
Techniques for Achieving QoS
Token Bucket
Leaky Bucket
## Network security
Authentication
Encryption
Firewalls
MAC Address Filtering
Intrusion Detection System
Intrusion Prevention System
VPN
## Wireless & modern networking
Wi-Fi Standards
Wireless LAN
Bluetooth
Zigbee
Mobile Networks
Software Defined Networking (SDN)
Network Function Virtualization (NFV)
Types of Cloud Services
IoT Networking
Network Slicing in 5G
## Interview classic
What happens when you type a URL in the browser (interview essentials)
`
);

export const oop = defineSheet(
  {
    id: "oop",
    title: "Object-Oriented Programming",
    short: "OOP",
    area: "cs",
    kind: "topics",
    sources: [{ label: "geeksforgeeks.org", url: "https://www.geeksforgeeks.org/cpp/object-oriented-programming-in-cpp/" }],
    blurb: "Know the four pillars cold and be able to write a small class hierarchy on a whiteboard.",
  },
  `
## Characteristics of OOP
Class
Object
Constructor
Default Constructor
Parameterized Constructor
Copy Constructor
Move Constructor (C++11)
Destructor
Access Specifiers
Data Hiding
## Four pillars
Abstraction
How to Achieve Abstraction in C++
Encapsulation
Inheritance
Single Inheritance
Multiple Inheritance
Multilevel Inheritance
Hierarchical Inheritance
Hybrid Inheritance
Polymorphism
Compile-time Polymorphism (overloading)
Run-time Polymorphism (overriding)
## Virtual functions & relationships
Virtual Functions
Pure Virtual Functions & Abstract Classes
Virtual Destructor (interview essentials)
Diamond Problem & Virtual Inheritance (interview essentials)
Association
Aggregation
Composition
## Also asked in interviews (interview essentials)
this Pointer
Static Members
Friend Functions & Classes
Operator Overloading
Shallow vs Deep Copy
Interfaces vs Abstract Classes
Advantages and Limitations of OOP
`
);

export const systemDesign = defineSheet(
  {
    id: "sd",
    title: "System Design",
    short: "System design",
    area: "sd",
    kind: "topics",
    sources: [{ label: "geeksforgeeks.org", url: "https://www.geeksforgeeks.org/system-design/system-design-tutorial/" }],
    blurb: "Lighter for new-grad roles, but LLD/OOD and the HLD building blocks still come up.",
  },
  `
# Basics
## Foundations
System Design Introduction: HLD & LLD
Functional and Non-Functional Requirements
Back-of-the-Envelope Estimation (interview essentials)

# High level design
## Introduction
Introduction to High Level Design
High Level Design Diagram
## Architectural styles
Monolithic Architecture
Microservices
Monolithic vs Microservices
Event-Driven Architecture
Serverless Architecture
Stateless and Stateful Systems
Pub/Sub Architecture
## Scalability
Scalability in System Design
Horizontal and Vertical Scaling
Choosing the Right Scalability Approach
Designing Highly Scalable Systems
Primary Scalability Bottlenecks
## Databases
Designing the Database
Types of Database
Choosing a Database: SQL or NoSQL
File and Database Storage Systems
Database Replication
Types of Database Replication
Database Sharding
Data Partitioning
Block, Object and File Storage
SQL Query Optimization
Denormalization
Intro to Redis
## Consistency, availability & reliability
Availability
Achieving High Availability
Consistency
Consistency Patterns
CAP Theorem
Reliability
Fault Tolerance
Maintainability
## Load balancing
Load Balancer
Types of Load Balancer
Load Balancing Algorithms
Concurrency and Parallelism
Stateless vs Stateful Load Balancing
Load Balancing vs Failover
Consistent Hashing
## Latency, throughput & caching
Latency and Throughput
Caching in System Design
Distributed Cache
Design a Distributed Cache
Edge Caching
CDN vs Edge Server
Cache Eviction Policies
Cold and Warm Cache
## API gateway, queues & rate limiting
API Gateway
Message Queues
Rate Limiting
Rate Limiting Algorithms
## Protocols, CDN, proxies & WebSockets
Communication Protocols
Domain Name System
DNS Caching & TTL
Content Delivery Network (CDN)
Proxies
Forward Proxy vs Reverse Proxy
Web and Application Servers
Long Polling and Short Polling
WebSockets
## Event-driven systems
Event Sourcing Pattern
Event Sourcing vs Event Streaming
Event-Driven APIs in Microservices
Error Handling in Event-Driven Architecture
Request-driven vs Event-driven Microservices
Message-Driven vs Event-Driven Architecture
## Testing & delivery
Unit Testing
Integration Testing
Load Testing
Stress Testing
CI/CD Pipeline
## Security
Security Measures in System Design
Authentication and Authorization
SSL and TLS
Secure SDLC
Data Backup and Disaster Recovery
## Distributed systems
Introduction to Distributed Systems
Consensus Algorithms
Distributed Tracing
Secure Communication in Distributed Systems
Design Issues of Distributed Systems
## Cost & performance
Software Cost Estimation
Performance Optimization Techniques
Cost vs Performance

# Low level design
## Core concepts
OOP Concepts for LLD
Modularity and Interfaces
What is Low Level Design
HLD vs LLD
## Design principles
SOLID Principles
DRY Principle
KISS Principle
YAGNI Principle
## UML & patterns
Unified Modeling Language (UML)
Design Patterns overview
Singleton, Factory & Builder (interview essentials)
Observer, Strategy & Decorator (interview essentials)

# Practice designs
## Classic HLD questions (interview essentials)
Design a URL Shortener
Design a Rate Limiter
Design a Key-Value Store
Design a News Feed
Design a Chat System
Design a Web Crawler
Design a Notification System
Design YouTube / File Storage
## Classic LLD questions (interview essentials)
Design a Parking Lot
Design an Elevator System
Design a Library Management System
Design Splitwise
## Interview approach
Cracking the System Design Round
Tips for Low-Level Design Interviews
Approaching Object-Oriented Design Questions
`
);
