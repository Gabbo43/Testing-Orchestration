# Project brief: "QuickSplit" — a bill-splitting web app

We want a small web app where a group of friends can split a restaurant bill.
A user creates a "table", adds the people, enters the items with prices, and
assigns each item to one or more people. The app shows how much each person owes,
including a shared tip and tax split proportionally.

Users should be able to share a link so others can see the result without logging in.
We eventually want to support multiple currencies and exporting the split as an image.

Constraints we care about:
- It must load fast on a phone (most people open it at the table).
- No account required to view a shared split.
- We handle money, so the math must be exact (no floating point rounding surprises).

Out of scope for v1: payments/settling up, receipt photo scanning.
