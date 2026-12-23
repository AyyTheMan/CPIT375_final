# CPIT-375 Final Exam Course Map

**Course:** CPIT-375 — Data Network Design and Evaluation
**Final Exam Scope:** Theory Chapters 7, 8, and 9 (plus two high-priority potential exam exercises and relevant theory takeaways from Labs 07, 08, and 09).
**Excluded Out-of-Scope Material:** Assignment 1 (Ch 1), Lab Assignment 01 (Ch 5 non-relationship Qs & Ch 6 VLSM), Lab Assignment 02 (Ch 10), and hands-on Packet Tracer CLI/cabling tasks.

## Ordered Chapter Sequence

1. **Chapter 7 — Network Management Architecture** (`chapter-07.html`)
   - **Sources:** Ch 7 Slides (1-44), Potential Exam Exercise 1 (Monitoring Traffic Calculations & Scaling), Lab 07 troubleshooting context, Ch 5 external-relationship tie-in.
   - **Why first:** Introduces SNMP/SNMPv3, MIBs, FCAPS, and network-wide monitoring overhead trade-offs referenced later in Chapters 8 and 9.
   - **Key Exercise Focus:** Step-by-step Monitoring Traffic Overhead (bits/session, kb/s, Gb/day, MB/day raw storage) and LAN/WAN Scaling rules (2%-5% target, 10% limit, Rec 1 & Rec 2).

2. **Chapter 8 — Performance Architecture** (`chapter-08.html`)
   - **Sources:** Ch 8 Slides (1-22), Potential Exam Exercise 2 (WFQ Bandwidth Allocation), Lab 08 theory notes (Flow-based WFQ vs. CBWFQ bandwidth weights).
   - **Why second:** Explains capacity/delay/RMA goals, QoS models (IntServ/RSVP vs. DiffServ), queuing/scheduling, SLAs, and policies before Chapter 9 examines how security degrades performance.
   - **Key Exercise Focus:** Weighted Fair Queuing (WFQ) proportional bandwidth allocation and active/idle class redistribution.

3. **Chapter 9 — Security Architecture** (`chapter-09.html`)
   - **Sources:** Ch 9 Slides (1-37), Lab 09 theory notes (Standard ACLs & Static NAT), Ch 5 external-relationship tie-in.
   - **Why third:** Builds directly on SNMPv3/MIBs from Ch 7 and Access/Distribution/Core + performance trade-offs from Ch 8.
